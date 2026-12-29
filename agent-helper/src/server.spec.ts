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

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer, type Server as NetServer, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client, InMemoryTransport } from "@modelcontextprotocol/client";
import { afterEach, describe, expect, it } from "vitest";
import { messages } from "../../agent/protocol";
import { createHelperServer } from "./server";

// Unix socket paths are limited to about 100 bytes, and macOS's temp folder is long
const tempDirs: string[] = [];
const tempDir = () => {
  const dir = mkdtempSync("/tmp/kanri-test-");
  tempDirs.push(dir);
  return dir;
};

const fakes: NetServer[] = [];

/** Stands in for Kanri's socket relay. Answers each request line with `reply(request)`, unless that is undefined. */
const fakeKanri = async (path: string, reply: (request: Record<string, unknown>) => unknown = (request) => ({
  id: request.id,
  result: { content: [{ type: "text", text: "{}" }], structuredContent: {} },
})) => {
  const requests: Record<string, unknown>[] = [];
  const requestConnections: number[] = [];
  let connections = 0;
  let open = 0;
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    const connection = ++connections;
    open++;
    sockets.add(socket);
    socket.on("close", () => open--);
    let buffer = "";
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        const request = JSON.parse(buffer.slice(0, newline));
        buffer = buffer.slice(newline + 1);
        requests.push(request);
        requestConnections.push(connection);
        const answer = reply(request);
        if (answer !== undefined) socket.write(JSON.stringify(answer) + "\n");
      }
    });
  });
  fakes.push(server);
  await new Promise<void>((resolve) => server.listen(path, resolve));
  /** Quits, dropping every connection as a quitting Kanri does. */
  const quit = async () => {
    fakes.splice(fakes.indexOf(server), 1);
    for (const socket of sockets) socket.destroy();
    await new Promise((resolve) => server.close(resolve));
  };
  return { requests, requestConnections, open: () => open, quit };
};

/** An agent connected to the helper, as Claude Code is over stdio. */
const clients: Client[] = [];
const agent = async (
  env: Record<string, string | undefined>,
  replyTimeoutMs?: number,
  name = "test-agent",
  platform: NodeJS.Platform = "darwin",
) => {
  const server = createHelperServer({ env, platform, reconnectMs: 20, replyTimeoutMs });
  const [serverSide, clientSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name, version: "1.0.0" });
  await client.connect(clientSide);
  clients.push(client);
  return client;
};

afterEach(async () => {
  await Promise.all(clients.splice(0).map((client) => client.close()));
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

  it("tells the agent to follow its project's issue-tracker doc, while Kanri is closed", async () => {
    const client = await agent({ KANRI_SOCKET: join(tempDir(), "agent.sock") });
    const instructions = client.getInstructions();

    expect(instructions).toMatch(/no built-in workflow/i);
    expect(instructions).toContain("docs/agents/issue-tracker.md");
    expect(instructions).toContain("kanri_add_comment");
  });

  it("marks every read tool read-only", async () => {
    const client = await agent({ KANRI_SOCKET: join(tempDir(), "agent.sock") });
    const { tools } = await client.listTools();

    for (const name of ["kanri_list_boards", "kanri_get_board", "kanri_get_card", "kanri_search_cards"]) {
      expect(tools.find((tool) => tool.name === name)?.annotations, name).toMatchObject({ readOnlyHint: true, destructiveHint: false });
    }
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
      { id: expect.any(String), tool: "kanri_list_boards", arguments: {}, agent: "test-agent" },
      { id: expect.any(String), tool: "kanri_list_boards", arguments: {}, agent: "test-agent" },
    ]);
    expect(kanri.requests[0]!.id).not.toBe(kanri.requests[1]!.id);
    const [firstConnection, secondConnection] = kanri.requestConnections;
    expect(firstConnection).not.toBe(secondConnection);
  });

  it("sends the agent's client name with each call, so Kanri can name it as a comment's author", async () => {
    const socket = join(tempDir(), "agent.sock");
    const kanri = await fakeKanri(socket);
    const client = await agent({ KANRI_SOCKET: socket }, undefined, "claude-code");

    await client.callTool({ name: "kanri_add_comment", arguments: { cardNumber: 1, text: "Done" } });

    expect(kanri.requests).toEqual([
      { id: expect.any(String), tool: "kanri_add_comment", arguments: { cardNumber: 1, text: "Done" }, agent: "claude-code" },
    ]);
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

  it("warns that a change may have been applied when Kanri doesn't answer in time", async () => {
    const socket = join(tempDir(), "agent.sock");
    await fakeKanri(socket, () => undefined);
    const client = await agent({ KANRI_SOCKET: socket }, 50);

    const result = await client.callTool({ name: "kanri_update_card", arguments: { cardNumber: 1, version: "v", name: "x" } });
    expect(result.isError).toBe(true);
    expect((result.content as { text: string }[])[0]!.text).toMatch(/may still have been applied.*kanri_get_card/);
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

  it("tells the agent agent access is off when Kanri is open with the switch off", async () => {
    const socket = join(tempDir(), "agent.sock");
    // Kanri leaves this marker, holding its process ID, while agent access is off
    writeFileSync(`${socket}.off`, String(process.pid));
    const client = await agent({ KANRI_SOCKET: socket });

    expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Agent access is turned off in Kanri's Settings." }],
    });
  });

  // Path lookup is covered on every host in socket-path.spec.ts. Creating the
  // Windows app-data layout needs a real Windows filesystem: path.win32.join on
  // a POSIX temp dir writes backslash filenames into the checkout.
  it.skipIf(process.platform !== "win32")(
    "on Windows, reads the app-data off marker rather than a file next to the pipe",
    async () => {
      const appData = mkdtempSync(join(tmpdir(), "kanri-test-"));
      tempDirs.push(appData);
      mkdirSync(join(appData, "tech.trobonox.kanri"), { recursive: true });
      writeFileSync(join(appData, "tech.trobonox.kanri", "agent.off"), String(process.pid));
      const client = await agent(
        { APPDATA: appData, KANRI_SOCKET: "\\\\.\\pipe\\tech.trobonox.kanri.agent" },
        undefined,
        "test-agent",
        "win32",
      );

      expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
        isError: true,
        content: [{ type: "text", text: "Agent access is turned off in Kanri's Settings." }],
      });
    },
  );

  it("says Kanri isn't running when the off marker was left behind by a Kanri that has quit", async () => {
    const socket = join(tempDir(), "agent.sock");
    const quitKanri = spawnSync("true").pid;
    writeFileSync(`${socket}.off`, String(quitKanri));
    const client = await agent({ KANRI_SOCKET: socket });

    expect(await client.callTool({ name: "kanri_list_boards", arguments: {} })).toMatchObject({
      isError: true,
      content: [{ type: "text", text: "Kanri isn't running. Open Kanri and retry." }],
    });
  });

  it("stays connected to Kanri while the agent is, so Kanri can show it as connected", async () => {
    const socket = join(tempDir(), "agent.sock");
    const kanri = await fakeKanri(socket);
    const client = await agent({ KANRI_SOCKET: socket });

    await expect.poll(kanri.open).toBe(1);
    await client.close();
    await expect.poll(kanri.open).toBe(0);
  });

  it("connects once Kanri opens, and again after Kanri restarts", async () => {
    const socket = join(tempDir(), "agent.sock");
    await agent({ KANRI_SOCKET: socket });

    const first = await fakeKanri(socket);
    await expect.poll(first.open).toBe(1);

    await first.quit();
    const second = await fakeKanri(socket);
    await expect.poll(second.open).toBe(1);
  });

  const attach = (client: Client, attachments: unknown = [{ path: "shot.png" }]) =>
    client.callTool({ name: "kanri_add_attachment", arguments: { cardNumber: 60, attachments } });

  /** A fake Kanri and an agent whose project holds shot.png. */
  const withFile = async (reply: Parameters<typeof fakeKanri>[1], replyTimeoutMs?: number) => {
    const dir = tempDir();
    const [project, data] = [join(dir, "project"), join(dir, "data")];
    for (const folder of [project, data]) mkdirSync(folder);
    writeFileSync(join(project, "shot.png"), "pixels");
    const socket = join(data, "agent.sock");
    const kanri = await fakeKanri(socket, reply);
    const client = await agent({ KANRI_SOCKET: socket, CLAUDE_PROJECT_DIR: project }, replyTimeoutMs);
    return { dir, project, data, kanri, client, incoming: () => readdirSync(join(data, "attachments", "incoming")) };
  };

  it("stages files before calling Kanri, and removes them if Kanri refuses", async () => {
    const refusal = { content: [{ type: "text", text: "No card #60" }], isError: true };
    const { dir, kanri, client, incoming } = await withFile((request) => ({ id: request.id, result: refusal }));

    const result = await attach(client);

    expect(result).toMatchObject(refusal);
    const sent = kanri.requests[0]!.arguments as { attachments: Record<string, unknown>[] };
    expect(sent.attachments[0]).toMatchObject({ fileName: "shot.png", size: 6 });
    expect(JSON.stringify(sent)).not.toContain(dir);
    expect(incoming()).toEqual([]);
  });

  it("removes a staged copy Kanri didn't take, as when the card already has the file", async () => {
    const { client, incoming } = await withFile((request) => ({ id: request.id, result: { content: [{ type: "text", text: "{}" }] } }));

    const result = await attach(client);

    expect(result.isError).toBeFalsy();
    expect(incoming()).toEqual([]);
  });

  it("keeps staged files when Kanri's relay times out, as Kanri may still take them", async () => {
    const { client, incoming } = await withFile((request) => ({ id: request.id, error: messages.timedOut }));

    expect((await attach(client)).isError).toBe(true);
    expect(incoming()).toHaveLength(1);
  });

  it("keeps staged files when Kanri doesn't answer at all", async () => {
    const { client, incoming } = await withFile(() => undefined, 50);

    expect((await attach(client)).isError).toBe(true);
    expect(incoming()).toHaveLength(1);
  });

  it("copies nothing and calls nothing when the call is wrong", async () => {
    const { data, kanri, client } = await withFile(undefined);

    const result = await client.callTool({ name: "kanri_add_comment", arguments: { cardNumber: 60, attachments: [{ path: "shot.png" }] } });

    expect(result).toMatchObject({ isError: true, content: [{ text: expect.stringContaining("Invalid input") }] });
    expect(kanri.requests).toEqual([]);
    expect(readdirSync(data)).not.toContain("attachments");
  });

  it.skipIf(process.platform === "win32")("keeps the project folder it started with when a link takes its place", async () => {
    const { project, kanri, client } = await withFile(undefined);
    renameSync(project, `${project}-old`);
    // The helper's own folder stands in for one outside: not the project, and not temporary
    symlinkSync(join(__dirname, ".."), project);

    const result = await attach(client, [{ path: "package.json" }]);

    expect(result).toMatchObject({ isError: true, content: [{ text: expect.stringContaining("outside your project") }] });
    expect(kanri.requests).toEqual([]);
  });

  it("tells the agent why a file was refused, without calling Kanri", async () => {
    const { project, kanri, client } = await withFile(undefined);
    writeFileSync(join(project, ".env"), "secret");

    const result = await attach(client, [{ path: ".env" }]);

    expect(result).toMatchObject({ isError: true, content: [{ text: expect.stringContaining("attachments[0]: .env looks like it holds secrets") }] });
    expect(kanri.requests).toEqual([]);
  });
});
