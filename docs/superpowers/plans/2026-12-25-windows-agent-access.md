<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Windows agent access Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Windows the same agent access as macOS and Linux: Settings switch, Claude Code and Cursor setup, and the existing tools while Kanri is open.

**Architecture:** Keep the stdio helper, webview handler, and newline-delimited JSON protocol. macOS and Linux keep the owner-only Unix socket. Windows listens on a named pipe with a current-user DACL. The helper file is bundled as a Tauri resource on every platform; Settings shows that installed path and still launches it with `node`.

**Tech Stack:** Tauri 2, Tokio named pipes, Node `net`, Nuxt 4, Vitest, Playwright.

**Spec:** `.scratch/windows-agent-access/spec.md`  
Design copy: `docs/superpowers/specs/2026-12-25-windows-agent-access-design.md`

## Global Constraints

- This is a personal fork. Never open a pull request to upstream.
- Work on the current feature branch, not on `main`, unless the user names another branch.
- Do not commit unless the user asks. Plan steps that say Commit are skipped.
- Do not change MCP tools, card-number rules, or the no-delete policy.
- Agent writes still go through boards-store actions and `boards.whenSaved()`. Never write `boards` to the Tauri store outside `stores/boards.ts`.
- Node.js remains required. Do not ship a helper `.exe`. Do not add localhost HTTP, tokens, or a WSL bridge.
- WSL is out of scope. Native Windows Cursor or Claude Code talking to native Windows Kanri is the target.
- Every new source file copies the SPDX header from a neighbour, keeping trobonox's attribution. Contributors changing 3+ lines add their GitHub username to the header.
- `pnpm lint` edits files. Use `pnpm exec eslint <path>` to check without editing.
- Unit tests: `pnpm exec vitest run <path>`
- Playwright: `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test <file> --project=chromium`
- TDD: write the failing test, run it, watch it fail for the expected reason, then write the minimal production change.
- A Windows named-pipe ACL smoke test needs a Windows host. This Mac can prove helper path logic, Settings, and Unix relay behaviour only.

## File map

| File | Job |
| --- | --- |
| `agent-helper/src/socket-path.ts` | Resolve the Unix socket or Windows pipe, and the off-marker path |
| `agent-helper/src/socket-path.spec.ts` | Path and marker resolution, including `win32` |
| `agent-helper/src/kanri-socket.ts` | Connect, treat missing listeners as closed/off, read the marker path |
| `agent-helper/src/server.ts` | Pass the resolved endpoint and marker into calls and presence |
| `agent-helper/src/server.spec.ts` | Existing helper behaviour still holds when `KANRI_SOCKET` is set |
| `utils/agentSetup.ts` | Claude Code quoting for POSIX and PowerShell |
| `utils/agentSetup.spec.ts` | Windows quoting and pipe `KANRI_SOCKET` |
| `utils/platform.ts` | Agent access supported on Windows |
| `utils/agentEndpoint.ts` | Settings endpoint for installed vs debug, Unix vs Windows |
| `components/AgentAccessSetup.vue` | Installed helper path, debug endpoint, Windows Cursor path text |
| `pages/settings.vue` | Show Agents on Windows |
| `plugins/agentAccess.client.ts` | Start the handler on Windows |
| `i18n/locales/en.json` | Windows Cursor config path wording |
| `test/e2e/agent-settings.spec.ts` | Windows Settings shows Agents and the debug pipe |
| `test/e2e/fixtures.ts` | Windows app-data stub if the Windows test needs it |
| `src-tauri/tauri.conf.json` | Bundle `kanri-agent.js` |
| `nuxt.config.ts` | Stop baking the build-machine helper path as the only source |
| `src-tauri/Cargo.toml` | Tokio on desktop; `windows-sys` on Windows |
| `src-tauri/src/lib.rs` | Start and stop the relay on Windows too |
| `src-tauri/src/agent_relay.rs` | Shared request loop; platform listener |
| `src-tauri/src/agent_pipe_windows.rs` | Named-pipe create, DACL, accept loop |
| `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md` | Record Windows named-pipe support |
| `CLAUDE.md` | Relay and bundled helper notes |
| `.scratch/windows-agent-access/issues/01-manual-windows-smoke.md` | Manual Windows checklist |

---

### Task 1: Helper endpoint and off-marker paths

**Files:**
- Create: `agent-helper/src/socket-path.spec.ts`
- Modify: `agent-helper/src/socket-path.ts`

**Interfaces:**
- Consumes: `KANRI_SOCKET`, `HOME`, `APPDATA`, `USERPROFILE`, `XDG_DATA_HOME`, `NodeJS.Platform`
- Produces:
  - `resolveSocketPath(env, platform): string` — connection path; `KANRI_SOCKET` wins
  - `resolveOffMarkerPath(endpoint, env, platform): string` — marker file path
  - Windows default endpoint: `\\.\pipe\tech.trobonox.kanri.agent`
  - Windows app data: `APPDATA` or `%USERPROFILE%\AppData\Roaming`, then `tech.trobonox.kanri`

- [ ] **Step 1: Write the failing test**

Create `agent-helper/src/socket-path.spec.ts`:

```typescript
// @vitest-environment node

import { describe, expect, it } from "vitest";
import { resolveOffMarkerPath, resolveSocketPath } from "./socket-path";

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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run agent-helper/src/socket-path.spec.ts`

Expected: FAIL because `resolveOffMarkerPath` is not exported, and the Windows default path is still a Unix-style socket path.

- [ ] **Step 3: Write minimal implementation**

Replace the body of `agent-helper/src/socket-path.ts` after the identifier constant with:

```typescript
const windowsAppDataDir = (env: Record<string, string | undefined>): string => {
  const roaming = env.APPDATA || join(env.USERPROFILE || homedir(), "AppData", "Roaming");
  return join(roaming, identifier);
};

export const resolveSocketPath = (env: Record<string, string | undefined>, platform: NodeJS.Platform): string => {
  if (env.KANRI_SOCKET) return env.KANRI_SOCKET;
  if (platform === "win32") return "\\\\.\\pipe\\tech.trobonox.kanri.agent";

  const home = env.HOME || homedir();
  const dataDir =
    platform === "darwin"
      ? join(home, "Library", "Application Support")
      : env.XDG_DATA_HOME || join(home, ".local", "share");
  return join(dataDir, identifier, "agent.sock");
};

export const resolveOffMarkerPath = (
  endpoint: string,
  env: Record<string, string | undefined>,
  platform: NodeJS.Platform,
): string => {
  if (platform !== "win32") return `${endpoint}.off`;
  const marker = endpoint.endsWith(".agent-dev") ? "agent-dev.off" : "agent.off";
  return join(windowsAppDataDir(env), marker);
};
```

Keep the existing license header and `homedir` / `join` imports.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm exec vitest run agent-helper/src/socket-path.spec.ts`

Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add agent-helper/src/socket-path.ts agent-helper/src/socket-path.spec.ts
git commit -m "feat(agent): resolve the Windows named pipe and off marker"
```

Skip this step unless the user asked to commit.

---

### Task 2: Helper reads the resolved off marker

**Files:**
- Modify: `agent-helper/src/kanri-socket.ts`
- Modify: `agent-helper/src/server.ts`
- Modify: `agent-helper/src/server.spec.ts`

**Interfaces:**
- Consumes: `resolveSocketPath`, `resolveOffMarkerPath` from Task 1
- Produces: `callKanri(socketPath, tool, args, { agent, replyTimeoutMs, markerPath })` reads `markerPath` when deciding off vs closed. If `markerPath` is omitted, keep today's `${socketPath}.off` fallback so existing tests stay valid.

- [ ] **Step 1: Write the failing test**

Add to `agent-helper/src/server.spec.ts`. Extend `agent()` so it can pass `platform`:

```typescript
const agent = async (
  env: Record<string, string | undefined>,
  replyTimeoutMs?: number,
  name = "test-agent",
  platform: NodeJS.Platform = "darwin",
) => {
  const server = createHelperServer({ env, platform, reconnectMs: 20, replyTimeoutMs });
  // existing transport setup
};
```

Add this test:

```typescript
it("on Windows, reads the app-data off marker rather than a file next to the pipe", async () => {
  const appData = tempDir();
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
});
```

`tempDir()` currently uses `/tmp/kanri-test-`. On this Mac that is fine; the test never needs a real Windows pipe because the helper should see the marker after the connect fails.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run agent-helper/src/server.spec.ts`

Expected: FAIL. The helper still looks for `\\.\pipe\tech.trobonox.kanri.agent.off` and reports that Kanri isn't running.

- [ ] **Step 3: Write minimal implementation**

In `agent-helper/src/kanri-socket.ts`, change `callKanri` to accept `markerPath` and pass it to `accessSwitchedOff`. Keep the current `${socketPath}.off` fallback.

Add Windows missing-listener codes to `notListening`: `ENOENT`, `ECONNREFUSED`, `ENOTSOCK`. If a Windows run later shows another code for a missing pipe, add that code only after seeing it.

In `createHelperServer`:

```typescript
const socketPath = resolveSocketPath(env, platform);
const markerPath = resolveOffMarkerPath(socketPath, env, platform);
// callKanri(..., { agent, replyTimeoutMs, markerPath })
// stayConnected(socketPath, reconnectMs) stays on the connection path
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run agent-helper/src/server.spec.ts agent-helper/src/socket-path.spec.ts`

Expected: PASS. Existing Unix off-marker tests still pass.

- [ ] **Step 5: Commit**

```bash
git add agent-helper/src/kanri-socket.ts agent-helper/src/server.ts agent-helper/src/server.spec.ts
git commit -m "feat(agent): look up the Windows off marker in app data"
```

Skip unless the user asked to commit.

---

### Task 3: Windows Settings setup text and quoting

**Files:**
- Modify: `utils/agentSetup.ts`
- Modify: `utils/agentSetup.spec.ts`
- Create: `utils/agentEndpoint.ts`
- Create: `utils/agentEndpoint.spec.ts`
- Modify: `utils/platform.ts`
- Modify: `pages/settings.vue`
- Modify: `plugins/agentAccess.client.ts`
- Modify: `components/AgentAccessSetup.vue`
- Modify: `i18n/locales/en.json`
- Modify: `test/e2e/agent-settings.spec.ts`
- Modify: `test/e2e/fixtures.ts` if the Windows stub needs a Windows app-data path

**Interfaces:**
- Consumes: `@tauri-apps/plugin-os` `platform()` values `"macos" | "linux" | "windows"`
- Produces:
  - `claudeCodeCommand(helperPath, socketPath?, os?: "macos" | "linux" | "windows")`
  - `cursorConfig(helperPath, socketPath?)` unchanged JSON shape
  - `supportsAgentAccess(): boolean` returns `true`
  - `devAgentEndpoint(os, appDataDir): string`

- [ ] **Step 1: Write the failing tests**

Add to `utils/agentSetup.spec.ts`:

```typescript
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
```

Create `utils/agentEndpoint.spec.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { devAgentEndpoint } from "./agentEndpoint";

describe("devAgentEndpoint", () => {
  it("uses the debug named pipe on Windows", () => {
    expect(devAgentEndpoint("windows", "C:\\Users\\me\\AppData\\Roaming\\tech.trobonox.kanri")).toBe(
      "\\\\.\\pipe\\tech.trobonox.kanri.agent-dev",
    );
  });

  it("uses agent-dev.sock in the app data folder on macOS", () => {
    expect(devAgentEndpoint("macos", "/Users/me/Library/Application Support/tech.trobonox.kanri")).toBe(
      "/Users/me/Library/Application Support/tech.trobonox.kanri/agent-dev.sock",
    );
  });
});
```

Replace the Windows e2e case in `test/e2e/agent-settings.spec.ts`:

```typescript
test.describe("on Windows", () => {
  test.use({ platform: "windows" });

  test("Settings shows agent access and points a development build at the debug pipe", async ({ page }) => {
    await page.goto("/settings");
    await expect(page.getByRole("heading", { name: "Agents" })).toBeVisible();
    await expect(page.getByRole("switch", { name: "Agent access" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Agents" })).toContainText(
      "KANRI_SOCKET=\\\\.\\pipe\\tech.trobonox.kanri.agent-dev",
    );
  });
});
```

If the stub still reports the macOS app-data folder, that is acceptable for this test because the Windows debug endpoint must ignore the folder and use the pipe name.

- [ ] **Step 2: Run tests to verify they fail**

Run:

```bash
pnpm exec vitest run utils/agentSetup.spec.ts utils/agentEndpoint.spec.ts
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/agent-settings.spec.ts --project=chromium -g "on Windows"
```

Expected: FAIL. `claudeCodeCommand` does not take an OS argument, `devAgentEndpoint` does not exist, and Settings still hides Agents on Windows.

- [ ] **Step 3: Write minimal implementation**

`utils/agentSetup.ts`:

```typescript
const posixQuote = (word: string): string =>
  /^[\w@%+=:,./-]+$/.test(word) ? word : `'${word.replaceAll("'", `'\\''`)}'`;

const powershellQuote = (word: string): string =>
  /^[\w@%+=:,.\\/-]+$/.test(word) ? word : `"${word.replaceAll('"', '`"')}"`;

export const claudeCodeCommand = (
  helperPath: string,
  socketPath?: string,
  os: "macos" | "linux" | "windows" = "linux",
): string => {
  const quote = os === "windows" ? powershellQuote : posixQuote;
  return [
    "claude mcp add --scope user kanri",
    ...(socketPath ? [`--env ${quote(`KANRI_SOCKET=${socketPath}`)}`] : []),
    `-- node ${quote(helperPath)}`,
  ].join(" ");
};
```

Keep `cursorConfig` as it is.

`utils/agentEndpoint.ts`:

```typescript
export const devAgentEndpoint = (os: "macos" | "linux" | "windows", appDataDir: string): string =>
  os === "windows" ? "\\\\.\\pipe\\tech.trobonox.kanri.agent-dev" : `${appDataDir}/agent-dev.sock`;
```

`utils/platform.ts`: `export const supportsAgentAccess = (): boolean => true;`

`components/AgentAccessSetup.vue`: in `onMounted`, if `import.meta.dev`, set `devSocketPath` to `devAgentEndpoint(platform(), await appDataDir())`. Pass `platform()` into `claudeCodeCommand`.

`i18n/locales/en.json`: add `agentSetupCursorSubtextWindows`: `Add this to %USERPROFILE%\\.cursor\\mcp.json to give Cursor access in all your projects. If the file already lists servers, add the kanri entry to them.` Use that string when `platform() === "windows"`.

Leave `pages/settings.vue` and `plugins/agentAccess.client.ts` using `supportsAgentAccess()`. After it returns true, Windows shows Agents and starts the handler.

- [ ] **Step 4: Run tests to verify they pass**

Run the same Vitest and Playwright commands as Step 2, plus:

`PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/agent-settings.spec.ts --project=chromium`

Expected: PASS. Existing macOS setup tests still pass.

- [ ] **Step 5: Commit**

```bash
git add utils/agentSetup.ts utils/agentSetup.spec.ts utils/agentEndpoint.ts utils/agentEndpoint.spec.ts utils/platform.ts pages/settings.vue plugins/agentAccess.client.ts components/AgentAccessSetup.vue i18n/locales/en.json test/e2e/agent-settings.spec.ts
git commit -m "feat(agent): show agent access setup on Windows"
```

Skip unless the user asked to commit.

---

### Task 4: Bundle the helper and show the installed path

**Files:**
- Modify: `src-tauri/tauri.conf.json`
- Modify: `nuxt.config.ts`
- Modify: `components/AgentAccessSetup.vue`
- Modify: `test/e2e/fixtures.ts`
- Test: `test/e2e/agent-settings.spec.ts`

**Interfaces:**
- Consumes: `resolveResource` from `@tauri-apps/api/path`
- Produces: development Settings still shows the repo helper path; a production build resolves `kanri-agent.js` from the resource directory

- [ ] **Step 1: Write the failing test**

The Playwright suite runs `nuxt dev`, so `import.meta.dev` is true. Keep the existing development-path assertion. Add a fixture stub and a note that production path resolution is checked by a unit-level helper if one is extracted; otherwise add this e2e stub so a future production-mode check can resolve the resource:

In `test/e2e/fixtures.ts`, handle:

```typescript
if (command === "plugin:path|resolve") return "/Applications/Kanri.app/Contents/Resources/kanri-agent.js";
```

Confirm the current Settings test still expects the source helper path, because e2e is a development build:

```typescript
const command = `claude mcp add --scope user kanri --env 'KANRI_SOCKET=${devSocket}' -- node ${helperPath}`;
```

That test should already pass after Task 3 on macOS. The new work in this task is packaging plus production path resolution. Add a small exported helper and unit test:

Create `utils/agentHelperPath.ts` and `utils/agentHelperPath.spec.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { settingsHelperPath } from "./agentHelperPath";

it("uses the source helper path in development", async () => {
  await expect(
    settingsHelperPath({ isDev: true, sourcePath: "/repo/agent-helper/dist/kanri-agent.js", resolveInstalled: async () => "/installed/kanri-agent.js" }),
  ).resolves.toBe("/repo/agent-helper/dist/kanri-agent.js");
});

it("uses the bundled helper path in an installed build", async () => {
  await expect(
    settingsHelperPath({ isDev: false, sourcePath: "/repo/agent-helper/dist/kanri-agent.js", resolveInstalled: async () => "/installed/kanri-agent.js" }),
  ).resolves.toBe("/installed/kanri-agent.js");
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run utils/agentHelperPath.spec.ts`

Expected: FAIL with module not found.

- [ ] **Step 3: Write minimal implementation**

`utils/agentHelperPath.ts`:

```typescript
export const settingsHelperPath = async ({
  isDev,
  sourcePath,
  resolveInstalled,
}: {
  isDev: boolean;
  sourcePath: string;
  resolveInstalled: () => Promise<string>;
}): Promise<string> => (isDev ? sourcePath : resolveInstalled());
```

`src-tauri/tauri.conf.json` resources, map form so the bundled name is stable:

```json
"resources": {
  "../agent-helper/dist/kanri-agent.js": "kanri-agent.js"
}
```

`beforeBuildCommand` already builds the helper before Tauri copies resources.

`components/AgentAccessSetup.vue`:

```typescript
import { appDataDir, resolveResource } from "@tauri-apps/api/path";
import { settingsHelperPath } from "@/utils/agentHelperPath";

const helperPath = ref(useRuntimeConfig().public.agentHelperPath as string);
onMounted(async () => {
  helperPath.value = await settingsHelperPath({
    isDev: import.meta.dev,
    sourcePath: helperPath.value,
    resolveInstalled: () => resolveResource("kanri-agent.js"),
  });
  if (import.meta.dev) devSocketPath.value = devAgentEndpoint(platform(), await appDataDir());
});
```

Keep `nuxt.config.ts` `agentHelperPath` as the development source path.

- [ ] **Step 4: Run tests to verify they pass**

Run:

```bash
pnpm exec vitest run utils/agentHelperPath.spec.ts
pnpm build:agent-helper
PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/agent-settings.spec.ts --project=chromium
```

Expected: PASS. Development Settings still names `agent-helper/dist/kanri-agent.js`.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/tauri.conf.json nuxt.config.ts components/AgentAccessSetup.vue utils/agentHelperPath.ts utils/agentHelperPath.spec.ts test/e2e/fixtures.ts
git commit -m "feat(agent): bundle the helper and show its installed path"
```

Skip unless the user asked to commit.

---

### Task 5: Windows named-pipe relay

**Files:**
- Modify: `src-tauri/Cargo.toml`
- Modify: `src-tauri/src/lib.rs`
- Modify: `src-tauri/src/agent_relay.rs`
- Create: `src-tauri/src/agent_pipe_windows.rs`

**Interfaces:**
- Consumes: existing `agent://request`, `agent://reply`, `agent://access`, `agent://status` events and the newline-delimited JSON protocol
- Produces:
  - Relay starts on Windows when agent access is on
  - Installed pipe `\\.\pipe\tech.trobonox.kanri.agent`; debug pipe `\\.\pipe\tech.trobonox.kanri.agent-dev`
  - Off markers `agent.off` / `agent-dev.off` in the app data folder
  - Current-user DACL, first-instance flag on the first listener, remote clients rejected, byte mode

- [ ] **Step 1: Write the failing compile/runtime check**

There is no automated Rust relay test today. The failing check on this Mac is: after removing the Unix-only gates, `cargo check` in `src-tauri` still succeeds, and existing helper tests still pass. On Windows, the failing check is: with agent access on, `node agent-helper/dist/kanri-agent.js` cannot list boards because nothing is listening.

On this Mac, first run:

```bash
cd src-tauri && cargo check
```

Expected now: PASS, because Windows code is still gated out. After Step 3, this command must still PASS on macOS.

- [ ] **Step 2: Enable the relay on every desktop target**

In `src-tauri/Cargo.toml`, replace the Unix-only Tokio block with a desktop dependency, and add Windows APIs:

```toml
[target."cfg(not(any(target_os = \"android\", target_os = \"ios\")))".dependencies]
tauri-plugin-autostart = "2.5.1"
tauri-plugin-single-instance = "2.4.0"
tauri-plugin-window-state = { version = "2.4.1" }
tokio = { version = "1", features = ["net", "io-util", "sync", "time"] }

[target."cfg(windows)".dependencies]
windows-sys = { version = "0.59", features = [
  "Win32_Foundation",
  "Win32_Security",
  "Win32_Security_Authorization",
  "Win32_System_Threading",
] }
```

In `src-tauri/src/lib.rs`:

```rust
mod agent_relay;
```

Call `agent_relay::init` in `setup` and `agent_relay::shutdown` on exit with no `#[cfg(unix)]`.

- [ ] **Step 3: Implement the Windows listener**

Create `src-tauri/src/agent_pipe_windows.rs` with the neighbour GPL header.

Required behaviour:

1. Pipe name: `\\.\pipe\tech.trobonox.kanri.agent-dev` when `cfg!(debug_assertions)`, otherwise `\\.\pipe\tech.trobonox.kanri.agent`.
2. Build a security descriptor for the current process user SID only. Convert that SID to SDDL and use `D:(A;;GA;;;<sid>)`. Do not pass a NULL descriptor.
3. First instance:

```rust
let mut options = ServerOptions::new();
options.pipe_mode(PipeMode::Byte);
options.reject_remote_clients(true);
options.first_pipe_instance(true);
// create_with_security_attributes_raw(...)
```

4. If first-instance create fails because the name exists, return the error. The shared `start` function already logs and leaves agent access unavailable.
5. Listen loop from Tokio's named-pipe docs: keep one unconnected server instance available, `connect().await`, then create the next instance with `first_pipe_instance(false)` and the same security descriptor, then serve the connected instance.
6. `serve` stays the shared newline loop. Make `serve` generic over `AsyncRead + AsyncWrite + Unpin` so UnixStream and NamedPipeServer both work.

In `agent_relay.rs`:

- Keep Unix bind, `0o600`, and `agent.sock` / `agent-dev.sock`.
- `#[cfg(windows)] mod` the Windows listener, or `#[path]` include `agent_pipe_windows.rs`.
- Windows `off_marker` writes `agent.off` or `agent-dev.off` in `app_data_dir`.
- Unix `off_marker` stays `<socket>.off`.
- `stop` on Windows drops the pipe instances; there is no socket file to delete.

Shared `serve` sketch:

```rust
async fn serve<R, S>(connection: Connection<R>, stream: S)
where
    R: Runtime,
    S: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin,
{
    let (read, mut write) = tokio::io::split(stream);
    let mut lines = BufReader::new(read).lines();
    while let Ok(Some(line)) = lines.next_line().await {
        let reply = relay(&connection.app, &line).await;
        let mut text = reply.to_string();
        text.push('\n');
        if write.write_all(text.as_bytes()).await.is_err() {
            return;
        }
    }
}
```

- [ ] **Step 4: Verify Unix still works on this Mac**

Run:

```bash
cd src-tauri && cargo check
pnpm exec vitest run agent-helper/src
```

Expected: PASS.

If a Windows machine is available, run `pnpm tauri dev`, turn agent access on, then from another terminal call the helper with `KANRI_SOCKET=\\.\pipe\tech.trobonox.kanri.agent-dev`. Listing boards must succeed. A second Kanri process must fail to take the same pipe name.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock src-tauri/src/lib.rs src-tauri/src/agent_relay.rs src-tauri/src/agent_pipe_windows.rs
git commit -m "feat(agent): listen on a Windows named pipe"
```

Skip unless the user asked to commit.

---

### Task 6: Docs and manual Windows checklist

**Files:**
- Modify: `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md`
- Modify: `CLAUDE.md`
- Create: `.scratch/windows-agent-access/issues/01-manual-windows-smoke.md`

**Interfaces:**
- Consumes: completed Tasks 1-5
- Produces: docs that match the running system; a checklist a person can follow on Windows

- [ ] **Step 1: Update ADR-0001**

Change the Windows consequence from unsupported to: Windows uses a named pipe with a current-user DACL; macOS and Linux keep the owner-only Unix socket. Keep the stdio helper decision.

- [ ] **Step 2: Update CLAUDE.md agent access**

Replace "Unix only" with: the relay owns a Unix socket on macOS/Linux and a named pipe on Windows. The helper is bundled as `kanri-agent.js`. Dev still needs `pnpm build:agent-helper`.

- [ ] **Step 3: Write the manual checklist**

Create `.scratch/windows-agent-access/issues/01-manual-windows-smoke.md` with Status `ready-for-human` and these checks:

- Node.js is on PATH. WSL is not used.
- Settings shows Agents on Windows.
- The copied Claude Code command uses PowerShell quoting and the bundled helper path in an installed build.
- Agent access off reports the off error; Kanri closed reports the closed error.
- Cursor or Claude Code can list boards and change a card; the change is still there after restart.
- The debug build and installed build use different pipes.
- Another user account cannot open the pipe.

- [ ] **Step 4: Commit**

```bash
git add docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md CLAUDE.md .scratch/windows-agent-access/issues/01-manual-windows-smoke.md
git commit -m "docs(agent): record Windows named-pipe agent access"
```

Skip unless the user asked to commit.

---

## Self-review

**Spec coverage**

| Spec requirement | Task |
| --- | --- |
| Named pipe names, JSON protocol, `KANRI_SOCKET` | 1, 5 |
| Current-user DACL, first instance, reject remote, byte mode | 5 |
| Unix sockets unchanged | 1, 5 |
| Off markers | 1, 2, 5 |
| Windows helper default path and errors | 1, 2 |
| Bundle helper, `resolveResource`, Node still required | 4 |
| Settings on Windows, PowerShell quoting, Cursor path | 3 |
| Existing tool errors | 2 |
| Docs | 6 |
| Manual Windows smoke test | 6 |
| WSL / HTTP / helper exe out of scope | Global Constraints |

**Placeholder scan:** no TBD/TODO. Relay automation stays manual, as the spec says.

**Type consistency:** helper platform is `win32`; Settings/plugin-os platform is `windows`. Tasks 1-2 use Node names. Tasks 3-4 use Tauri OS names. Do not mix them.
