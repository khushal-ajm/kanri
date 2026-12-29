// SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

// SPDX-License-Identifier: GPL-3.0-or-later

// @vitest-environment node

import { describe, expect, it } from "vitest";
import { resolveDataDir, resolveOffMarkerPath, resolveSocketPath } from "./socket-path";

describe("resolveSocketPath", () => {
  it("uses KANRI_SOCKET when it is set", () => {
    expect(resolveSocketPath({ KANRI_SOCKET: "\\\\.\\pipe\\custom" }, "win32")).toBe("\\\\.\\pipe\\custom");
  });

  it("uses the installed Windows named pipe by default", () => {
    expect(resolveSocketPath({ APPDATA: "C:\\Users\\me\\AppData\\Roaming" }, "win32")).toBe(
      "\\\\.\\pipe\\tech.trobonox.kanri.agent",
    );
  });

  it("keeps the macOS installed socket path", () => {
    expect(resolveSocketPath({ HOME: "/Users/me" }, "darwin")).toBe(
      "/Users/me/Library/Application Support/tech.trobonox.kanri/agent.sock",
    );
  });
});

describe("resolveOffMarkerPath", () => {
  it("keeps the Unix marker next to the socket", () => {
    expect(
      resolveOffMarkerPath("/Users/me/Library/Application Support/tech.trobonox.kanri/agent.sock", { HOME: "/Users/me" }, "darwin"),
    ).toBe("/Users/me/Library/Application Support/tech.trobonox.kanri/agent.sock.off");
  });

  it("puts the Windows installed marker in the app data folder", () => {
    expect(
      resolveOffMarkerPath("\\\\.\\pipe\\tech.trobonox.kanri.agent", { APPDATA: "C:\\Users\\me\\AppData\\Roaming" }, "win32"),
    ).toBe("C:\\Users\\me\\AppData\\Roaming\\tech.trobonox.kanri\\agent.off");
  });

  it("uses agent-dev.off when the Windows pipe name ends with .agent-dev", () => {
    expect(
      resolveOffMarkerPath("\\\\.\\pipe\\tech.trobonox.kanri.agent-dev", { APPDATA: "C:\\Users\\me\\AppData\\Roaming" }, "win32"),
    ).toBe("C:\\Users\\me\\AppData\\Roaming\\tech.trobonox.kanri\\agent-dev.off");
  });
});

describe("resolveDataDir", () => {
  it("is the folder of Kanri's socket on macOS and Linux", () => {
    expect(resolveDataDir({ HOME: "/Users/me" }, "darwin")).toBe("/Users/me/Library/Application Support/tech.trobonox.kanri");
    expect(resolveDataDir({ HOME: "/home/me" }, "linux")).toBe("/home/me/.local/share/tech.trobonox.kanri");
    expect(resolveDataDir({ HOME: "/home/me", XDG_DATA_HOME: "/data" }, "linux")).toBe("/data/tech.trobonox.kanri");
    expect(resolveDataDir({ KANRI_SOCKET: "/tmp/k/agent.sock" }, "darwin")).toBe("/tmp/k");
  });

  it("is in the roaming app data folder on Windows, whatever the pipe is called", () => {
    expect(resolveDataDir({ APPDATA: "C:\\Users\\me\\AppData\\Roaming", KANRI_SOCKET: "\\\\.\\pipe\\custom" }, "win32")).toBe(
      "C:\\Users\\me\\AppData\\Roaming\\tech.trobonox.kanri",
    );
  });
});