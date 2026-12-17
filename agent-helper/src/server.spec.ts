/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2026 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

// @vitest-environment node

import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server as NetServer } from "node:net";
import { join } from "node:path";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it } from "vitest";
import { createHelperServer } from "./server";

// Unix socket paths are limited to about 100 bytes, and macOS's temp folder is long
const tempDirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync("/tmp/kanri-test-");
  tempDirs.push(dir);
  return dir;
};

const fakes: NetServer[] = [];

/** Stands in for Kanri's socket relay. Answers each request line with `reply(request)`. */
const fakeKanri = async (path: string, reply: (request: Record<string, unknown>) => unknown = (request) => ({
  id: request.id,
  result: { content: [{ type: "text", text: "{}" }], structuredContent: {} },
})) => {
  const requests: Record<string, unknown>[] = [];
  let connections = 0;
  const server = createServer((socket) => {
    connections++;
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        const request = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        requests.push(request);
        socket.write(JSON.stringify(reply(request)) + "\n");
      }
    });
  });
  fakes.push(server);
  await new Promise<void>((resolve) => server.listen(path, resolve));
  return { requests, connections: () => connections };
};

/** An agent connected to the helper, as Claude Code is over stdio. */
const agent = async (env: Record<string, string | undefined>) => {
  const server = createHelperServer({ env, platform: "darwin" });
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: "test-agent", version: "1.0.0" });
  await client.connect(clientSide);
  return client;
};

afterEach(async () => {
  await Promise.all(fakes.splice(0).map((server) => new Promise((resolve) => server.close(resolve))));
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("helper program", () => {
  it("lists Kanri's tools while Kanri is closed", async () => {
    const client = await agent({ KANRI_SOCKET: join(tempDir(), "agent.sock") });
    const { tools } = await client.listTools();

    const listBoards = tools.find((tool) => tool.name === "kanri_list_boards");
    expect(listBoards?.description).toMatch(/board/i);
    expect(listBoards?.inputSchema.type).toBe("object");
    expect(listBoards?.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  });

  it("tells the agent Kanri isn't running, then works once Kanri opens", async () => {
    const socket = join(tempDir(), "agent.sock");
    const client = await agent({ KANRI_SOCKET: socket });

    expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Kanri isn't running. Open Kanri and retry." }],
    });

    await fakeKanri(socket);
    const result = await client.callTool({ name: "kanri_list_boards", arguments: {} });
    expect(result.isError).toBeFalsy();
  });

  it("forwards each call on a fresh connection and returns Kanri's result unchanged", async () => {
    const socket = join(tempDir(), "agent.sock");
    const boards = { boards: [{ id: "b", title: "Trip", cardCount: 0, columns: [] }] };
    const kanri = await fakeKanri(socket, (request) => ({
      id: request.id,
      result: { content: [{ type: "text", text: JSON.stringify(boards) }], structuredContent: boards },
    }));
    const client = await agent({ KANRI_SOCKET: socket });

    const first = await client.callTool({ name: "kanri_list_boards", arguments: {} });
    await client.callTool({ name: "kanri_list_boards", arguments: {} });

    expect(first).toMatchObject({ content: [{ type: "text", text: JSON.stringify(boards) }], structuredContent: boards });
    expect(kanri.requests).toEqual([
      { id: expect.any(String), tool: "kanri_list_boards", arguments: {} },
      { id: expect.any(String), tool: "kanri_list_boards", arguments: {} },
    ]);
    expect(kanri.requests[0]!.id).not.toBe(kanri.requests[1]!.id);
    expect(kanri.connections()).toBe(2);
  });

  it("passes Kanri's tool errors through as tool errors", async () => {
    const socket = join(tempDir(), "agent.sock");
    await fakeKanri(socket, (request) => ({
      id: request.id,
      result: { content: [{ type: "text", text: "Kanri is still loading, retry shortly." }], isError: true },
    }));
    const client = await agent({ KANRI_SOCKET: socket });

    expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Kanri is still loading, retry shortly." }],
    });
  });

  it("turns an error from the relay into a tool error", async () => {
    const socket = join(tempDir(), "agent.sock");
    await fakeKanri(socket, (request) => ({ id: request.id, error: "Kanri didn't answer in time. Retry shortly." }));
    const client = await agent({ KANRI_SOCKET: socket });

    expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Kanri didn't answer in time. Retry shortly." }],
    });
  });

  it("uses the installed app's socket unless KANRI_SOCKET says otherwise", async () => {
    const home = tempDir();
    const appData = join(home, "Library", "Application Support", "tech.trobonox.kanri");
    mkdirSync(appData, { recursive: true });
    const installed = await fakeKanri(join(appData, "agent.sock"));
    const dev = await fakeKanri(join(appData, "agent-dev.sock"));

    await (await agent({ HOME: home })).callTool({ name: "kanri_list_boards", arguments: {} });
    expect([installed.requests.length, dev.requests.length]).toEqual([1, 0]);

    await (await agent({ HOME: home, KANRI_SOCKET: join(appData, "agent-dev.sock") })).callTool({
      name: "kanri_list_boards",
      arguments: {},
    });
    expect([installed.requests.length, dev.requests.length]).toEqual([1, 1]);
  });
});
