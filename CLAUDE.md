# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Kanri is an offline-first Kanban desktop app: a Nuxt 4 SPA (`ssr: false`, root-level source directories, no `src/` or `app/`) inside a Tauri 2 shell.

## Contribution policy

Read `CONTRIBUTING.md` before committing or opening a PR. The points that affect agents most:

- **AI policy**: upstream rejects any commit co-authored by an AI, mostly AI-generated code, AI-written PR descriptions, and all AI-generated contributions from first-time contributors. Raise this with the user before committing or opening a PR intended for upstream.
- Until the storage backend rewrite lands, only small, isolated bug or security fixes are accepted.
- Commits follow Conventional Commits (`fix(i18n): ...`) and must be GPG-signed. PRs target `main`; pushing to `release` triggers the release build.
- Every file carries an SPDX license header (REUSE). New source files copy the GPLv3 header from a neighbour, keeping trobonox's attribution. Contributors changing 3+ lines add their GitHub username to the header. Files that cannot hold comments (JSON, images) get a sibling `<file>.license`.

## Commands

Use pnpm. Tauri needs a Rust toolchain plus the platform prerequisites.

```bash
pnpm install          # also needed before linting: eslint.config.js imports the generated .nuxt/eslint.config.mjs
pnpm tauri dev        # run the app (builds the agent helper, then starts the Nuxt dev server)
pnpm generate         # build the frontend to .output/public; this is the frontend CI check
pnpm tauri build      # production bundle; also builds the agent helper, but run `pnpm generate` first, Tauri does not do that
pnpm build:agent-helper   # needed before cargo/Rust builds: Tauri copies the helper dist as a resource
pnpm lint             # eslint with --fix, so it modifies files
pnpm exec eslint <path>   # lint without modifying
pnpm embed-licenses   # regenerate pages/licenses/{index,rust}.vue; needs cargo-about
```

`pnpm dev` alone serves the UI in a browser, where Tauri plugin calls (storage, dialogs, logging) fail. Use `pnpm tauri dev` to exercise real behaviour.

Unit tests use Vitest (jsdom); end-to-end tests use Playwright against `nuxt dev` with a stubbed Tauri backend (`test/e2e/fixtures.ts`). In a fresh checkout or worktree, run `pnpm exec nuxt prepare` once before Vitest.

```bash
pnpm test                               # every unit spec, including agent-helper/
pnpm exec vitest run utils/agentSetup.spec.ts   # one spec
pnpm test:e2e                           # chromium and webkit, ~6 min
E2E_PORT=3955 pnpm test:e2e             # own port: an existing server on the default 3477 is reused, even another checkout's
```

## Architecture

The Rust side (`src-tauri/src/lib.rs`) registers plugins and the agent relay, and has no custom commands; all app logic is in the frontend, calling `@tauri-apps/plugin-*` directly. New plugin APIs or external URLs must be permitted in `src-tauri/capabilities/main.json`.

### State and persistence

All data lives in one Tauri `LazyStore` file, `.kanri.dat`, exposed by `stores/tauriStore.js`. Pinia stores sit on top of it, and `layouts/default.vue` loads them all on mount.

- **Boards** (`stores/boards.ts`): mutate state through store actions, which also bump `lastEdited`. A deep `$subscribe` autosaves boards and pins 100 ms later, so no explicit save is needed.
- **Settings, theme, layout**: no autosave. Each setter updates state and calls `store.set` itself.
- **Board UI** goes through `composables/useBoard.ts`, a wrapper that binds the boards store to one board ID. `pages/kanban/[id].vue` owns that instance; `Column`, `Card` and `EditCard` emit events up to it instead of touching the store (`MoveTo.vue` is an exception, since it works across boards).

Writing `boards` straight to the Tauri store leaves Pinia stale, and the next autosave overwrites the write. Imports go through `boardsStore.applyImport`, which saves the boards and undoes the import if saving fails. `pages/import.vue` still writes settings and themes straight to the store, so an import path must end in `router.go(0)` to reload. The `custom/no-store-outside-stores` lint rule warns about this pattern.

### Changes that span several files

- **New board/card field**: `types/kanban-types.d.ts` and the Zod schemas in `types/json-schemas.ts`. Zod strips unknown keys, so a field missing from the schema is silently lost on import. Old saved data has no migrations, so make fields optional or backfill them as `_propagateCreatedAtDates` does. Dates come back from disk as strings, hence `Date | string`.
- **New persisted setting**: state, `loadSettings` and a setter in `stores/settings.ts`; the hand-written key lists in `exportJSON` and `importFull` in `pages/import.vue`; and `kanriJsonSchema`.
- **New UI string**: `i18n/locales/en.json`. Other locales fall back to English. Keep interpolation placeholders such as `{boardName}` identical in every locale.
- **Version bump**: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` (and `Cargo.lock`), and `version_info.json`, which decides whether the changelog modal appears.

### UI conventions

- Theme colours are CSS variables set in `layouts/default.vue` from the theme store, used through custom classes defined there (`bg-elevation-1`, `text-dim-2`, `bg-accent`). Use these rather than fixed Tailwind colours so custom themes work.
- `utils/emitter.ts` is a typed mitt bus for signals between distant components: passing data to modals as they open, toggling drag, keyboard shortcuts. Add new events to its `Events` type and unsubscribe on unmount.
- Confirmation modals pair `useConfirmDialog` with an `openModalWithCustomDescription` event that carries the text.

### Agent access

AI coding agents reach a running Kanri over MCP, in three parts:

- **Helper** (`agent-helper/`): the stdio MCP server agents start. It lists tools and forwards each call to Kanri's endpoint unchanged, except that it checks attached files and copies them to `attachments/incoming` in the app data folder first. Installed builds bundle `kanri-agent.js` with a sibling `package.json` (`"type": "module"`) so Node loads the copied file as ESM. `pnpm tauri build` builds the helper (`beforeBuildCommand`). `pnpm tauri dev` builds it first (`beforeDevCommand`). A fresh checkout and Rust builds such as `cargo check` need `agent-helper/dist/` present, because Tauri copies `bundle.resources` on every Rust build.
- **Relay** (`src-tauri/src/agent_relay.rs`): owns a Unix socket in the app data folder on macOS/Linux (`agent.sock`, or `agent-dev.sock` in debug builds) and a named pipe on Windows (`\\.\pipe\tech.trobonox.kanri.agent`, or `\\.\pipe\tech.trobonox.kanri.agent-dev` in debug builds) while agent access is on, and passes requests to the webview as Tauri events.
- **Handler** (`agent/`): runs each request in the webview. One file per tool in `agent/tools/`.

`agent/catalogue.ts` is the single list of tools, descriptions and input schemas, shared by the helper and the handler. It is bundled into the helper, so it must not import UI code. Agent writes go through boards-store actions (`changeCard` in `agent/writes.ts` for existing cards) and await `boards.whenSaved()` before replying.

<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

## Agent skills

### Issue tracker

Issues and specs are local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

The default five-role vocabulary, recorded as a `Status:` line in each issue file. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.
