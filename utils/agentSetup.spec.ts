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

import { describe, expect, it } from "vitest";
import { claudeCodeCommand, cursorConfig } from "./agentSetup";

describe("agent setup", () => {
  it("registers the helper for every Claude Code project", () => {
    expect(claudeCodeCommand("/Users/me/kanri/agent-helper/dist/kanri-agent.js")).toBe(
      "claude mcp add --scope user kanri -- node /Users/me/kanri/agent-helper/dist/kanri-agent.js",
    );
  });

  it("quotes a helper path the shell would split or expand", () => {
    expect(claudeCodeCommand("/Users/me/My Code/kanri/kanri-agent.js")).toBe(
      "claude mcp add --scope user kanri -- node '/Users/me/My Code/kanri/kanri-agent.js'",
    );
    expect(claudeCodeCommand("/home/o'brien/$kanri/kanri-agent.js")).toBe(
      "claude mcp add --scope user kanri -- node '/home/o'\\''brien/$kanri/kanri-agent.js'",
    );
  });

  it("gives Cursor an mcp.json entry that runs the helper with node", () => {
    expect(JSON.parse(cursorConfig("/Users/me/My Code/kanri-agent.js"))).toEqual({
      mcpServers: { kanri: { command: "node", args: ["/Users/me/My Code/kanri-agent.js"] } },
    });
  });

  it("quotes a Windows helper path for PowerShell", () => {
    expect(claudeCodeCommand("C:\\Users\\me\\My Code\\kanri-agent.js", undefined, "windows")).toBe(
      'claude mcp add --scope user kanri -- node "C:\\Users\\me\\My Code\\kanri-agent.js"',
    );
  });

  it("points a Windows development build at the debug named pipe", () => {
    const pipe = "\\\\.\\pipe\\tech.trobonox.kanri.agent-dev";
    expect(claudeCodeCommand("C:\\kanri\\kanri-agent.js", pipe, "windows")).toBe(
      'claude mcp add --scope user kanri --env "KANRI_SOCKET=\\\\.\\pipe\\tech.trobonox.kanri.agent-dev" -- node C:\\kanri\\kanri-agent.js',
    );
    expect(JSON.parse(cursorConfig("C:\\kanri\\kanri-agent.js", pipe))).toEqual({
      mcpServers: { kanri: { command: "node", args: ["C:\\kanri\\kanri-agent.js"], env: { KANRI_SOCKET: pipe } } },
    });
  });

  describe("for a development build", () => {
    const socket = "/Users/me/Library/Application Support/tech.trobonox.kanri/agent-dev.sock";

    it("points Claude Code at the development socket", () => {
      expect(claudeCodeCommand("/Users/me/kanri/kanri-agent.js", socket)).toBe(
        "claude mcp add --scope user kanri " +
          "--env 'KANRI_SOCKET=/Users/me/Library/Application Support/tech.trobonox.kanri/agent-dev.sock' " +
          "-- node /Users/me/kanri/kanri-agent.js",
      );
    });

    it("points Cursor at the development socket", () => {
      expect(JSON.parse(cursorConfig("/Users/me/kanri/kanri-agent.js", socket))).toEqual({
        mcpServers: { kanri: { command: "node", args: ["/Users/me/kanri/kanri-agent.js"], env: { KANRI_SOCKET: socket } } },
      });
    });
  });
});
