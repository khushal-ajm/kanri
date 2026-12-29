# Kanri Windows build, release, and CI setup

Research date: 2026-12-25. Scope: the local checkout at `/Users/khushal/code-playground/kanri` plus primary upstream GitHub / kanriapp.com / Tauri docs. No production Windows build was attempted.

Local git facts used throughout: branch `fix/high-priority-upgrades` at `969b26c7d04bb48bcd8b448a1369996c090ee75d`; `origin` is `git@github.com-khushal-ajm:khushal-ajm/kanri.git`; `origin/main` and local `main` are both `d831aef`; HEAD is 1 commit ahead of `origin/main` and that commit does not touch Windows-build files (`git diff --name-only origin/main...HEAD` lists only `components/kanban/Column.vue`, `pages/kanban/[id].vue`, `test/e2e/board.spec.ts`, `utils/cardFilter.spec.ts`, `utils/cardFilter.ts`). Local tags: none.

This checkout is a fork of upstream `kanriapp/kanri` (GitHub API: `khushal-ajm/kanri` `fork: true`, parent/source `kanriapp/kanri`). `https://github.com/trobonox/kanri` currently resolves to `kanriapp/kanri`. Upstream `main` HEAD is `48f19e3a593f7c4e118bcfb76346193ca16297b2` (2026-10-17). The fork `main` `d831aef` is later (2026-12-18) and already contains agent-access code that upstream `main` does not.

---

## What is the current repo state relevant to Windows builds: Tauri config, Cargo.toml, package.json scripts, capabilities, icons, bundle identifiers, and Windows-specific settings?

### Takeaway
This checkout already has a Windows-capable Tauri 2 bundle config (`targets: "all"`, `icons/icon.ico`, identifier `tech.trobonox.kanri`) and no platform-specific Tauri overlay files. Windows signing is explicitly unsigned. A Windows production build of *this* checkout also has to run `pnpm build:agent-helper` because that command is now `beforeBuildCommand`.

### Cited Findings
- App version is `0.8.2` in `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and `version_info.json` (`buildMajor`/`buildMinor`/`buildRevision` = 0/8/2). — [package.json](/Users/khushal/code-playground/kanri/package.json); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml); [version_info.json](/Users/khushal/code-playground/kanri/version_info.json)
- `src-tauri/tauri.conf.json` `$schema` is `"..\\node_modules/@tauri-apps/cli\\schema.json"`. Build block: `beforeDevCommand` `pnpm dev`; `beforeBuildCommand` `pnpm build:agent-helper`; `frontendDist` `../.output/public`; `devUrl` `http://localhost:3000`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Bundle: `active: true`, `category` Productivity, `targets: "all"`, `externalBin: []`, `resources: []`, `productName`/`mainBinaryName` `kanri`, identifier `tech.trobonox.kanri`. Icons listed: `icons/32x32.png`, `icons/128x128.png`, `icons/128x128@2x.png`, `icons/icon.icns`, `icons/icon.ico`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Windows bundle settings present: `certificateThumbprint: null`, `digestAlgorithm: "sha256"`, `timestampUrl: ""`. No `webviewInstallMode`, NSIS, WiX, or installer-language keys. macOS `signingIdentity: null`. Linux only sets `deb.depends: []`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- No `tauri.windows.conf.json`, `tauri.macos.conf.json`, or `tauri.linux.conf.json` exists in this checkout (glob of those names returned 0). — local glob of `/Users/khushal/code-playground/kanri/src-tauri/`
- Window config: one window, 1400×800, centered, resizable, `visible: true`, title `Kanri`. CSP `connect-src` includes `'self' ipc: http://ipc.localhost`; `img-src` includes `http://asset.localhost`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- `package.json` scripts relevant to building: `dev` `nuxt dev`; `generate` `nuxt generate`; `build:agent-helper` `pnpm --filter kanri-agent-helper build`; ARM Docker scripts `init:armv7`/`init:arm64`/`build:armv7`/`build:arm64`. There is no `tauri` script in `package.json`; `pnpm tauri …` relies on the `@tauri-apps/cli` binary. `packageManager` is `pnpm@11.9.0+sha512.bd682d5d03fe525ef7c9fd6780c6884d1e756ac4c9c9fe00c538782824310dcf90e3ddc4f53835f06dfaebd5085e41855e0bcbb3b60de2ac5bbab89e5036f03b`. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- `pnpm-workspace.yaml` includes workspace package `agent-helper` and `allowBuilds` for `@parcel/watcher`, `esbuild`, `unrs-resolver`, `vue-demi`. — [pnpm-workspace.yaml](/Users/khushal/code-playground/kanri/pnpm-workspace.yaml)
- Frontend is a Nuxt SPA (`ssr: false`). `nuxt.config.ts` sets `runtimeConfig.public.agentHelperPath` to the source-tree file `agent-helper/dist/kanri-agent.js` and comments that the helper is not bundled. — [nuxt.config.ts](/Users/khushal/code-playground/kanri/nuxt.config.ts)
- Rust crate `kanri` 0.8.2, edition 2021, `rust-version = "1.83"`, `default-run = "kanri"`, lib `app_lib` with crate-types `staticlib`, `cdylib`, `rlib`. Direct Tauri dep: `tauri = { version = "2.10.3", features = ["protocol-asset"] }`. Desktop-only plugins: `tauri-plugin-autostart` 2.5.1, `tauri-plugin-single-instance` 2.4.0, `tauri-plugin-window-state` 2.4.1. Unix-only: `tokio` with comment “The agent access relay listens on a Unix socket, so it is not built on Windows”. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- `src-tauri/build.rs` only calls `tauri_build::build()`. — [src-tauri/build.rs](/Users/khushal/code-playground/kanri/src-tauri/build.rs)
- `src-tauri/src/main.rs` sets `windows_subsystem = "windows"` for non-debug builds and calls `app_lib::run()`. `lib.rs` repeats the Windows subsystem attribute, gates `mod agent_relay` and relay start/shutdown with `#[cfg(unix)]`, and registers opener, os, fs, dialog, log, window-state, store, persisted-scope, autostart (`MacosLauncher::LaunchAgent`), and desktop single-instance. Linux has WebKit env workarounds; Windows has no analogous block. — [src-tauri/src/main.rs](/Users/khushal/code-playground/kanri/src-tauri/src/main.rs); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Only capability file: `src-tauri/capabilities/main.json` for window `main`. Permissions include core, store, dialog, autostart, log, fs, window-state, opener. It does **not** list `os:default` or any `os:*` permission, even though the generated ACL manifest on this machine includes an `os` plugin whose default set includes `allow-platform`. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json); generated [src-tauri/gen/schemas/acl-manifests.json](/Users/khushal/code-playground/kanri/src-tauri/gen/schemas/acl-manifests.json) (gitignored; present locally)
- Icons directory includes `icon.ico` (31733 bytes), `icon.icns`, PNGs, and Windows Store-style square logos (`StoreLogo.png`, `Square30x30Logo.png` … `Square310x310Logo.png`). `tauri.conf.json` references the standard PNG/icns/ico set, not the Store logos. — local listing of [src-tauri/icons/](/Users/khushal/code-playground/kanri/src-tauri/icons); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- `src-tauri/.gitignore` ignores `/target/`, `WixTools`, and `/gen/schemas/*`. — [src-tauri/.gitignore](/Users/khushal/code-playground/kanri/src-tauri/.gitignore)
- Upstream `kanriapp/kanri` `main` `tauri.conf.json` matches this checkout’s bundle/Windows/signing/identifier settings, except it has **no** `beforeBuildCommand`. Upstream `Cargo.toml` lacks the Unix `tokio` block and `log = "0.4"`. Upstream `package.json` lacks `build:agent-helper`. Upstream `pnpm-workspace.yaml` has `allowBuilds` only, not `packages: ["agent-helper"]`. Upstream has no `agent-helper/package.json` (HTTP 404). — [https://raw.githubusercontent.com/kanriapp/kanri/main/src-tauri/tauri.conf.json](https://raw.githubusercontent.com/kanriapp/kanri/main/src-tauri/tauri.conf.json); [https://raw.githubusercontent.com/kanriapp/kanri/main/src-tauri/Cargo.toml](https://raw.githubusercontent.com/kanriapp/kanri/main/src-tauri/Cargo.toml); [https://raw.githubusercontent.com/kanriapp/kanri/main/package.json](https://raw.githubusercontent.com/kanriapp/kanri/main/package.json); [https://raw.githubusercontent.com/kanriapp/kanri/main/pnpm-workspace.yaml](https://raw.githubusercontent.com/kanriapp/kanri/main/pnpm-workspace.yaml); [https://raw.githubusercontent.com/kanriapp/kanri/main/agent-helper/package.json](https://raw.githubusercontent.com/kanriapp/kanri/main/agent-helper/package.json)
- Published tag `app-v0.8.2` `tauri.conf.json` still used `beforeDevCommand: "yarn dev"`, no `beforeBuildCommand`, copyright year 2022-2025, and window `visible: false`. — [https://raw.githubusercontent.com/kanriapp/kanri/app-v0.8.2/src-tauri/tauri.conf.json](https://raw.githubusercontent.com/kanriapp/kanri/app-v0.8.2/src-tauri/tauri.conf.json)

### Inferences
- With `bundle.targets: "all"` and `icon.ico` present, a native Windows `tauri build` is configured to emit Tauri’s default Windows artifacts (NSIS `-setup.exe` and WiX `.msi`), matching the names already published for 0.8.2. The repo itself does not name those output files.
- Because `beforeBuildCommand` is only the agent-helper build, a person following CLAUDE.md / the release workflow still has to run `pnpm generate` separately; Tauri will not generate the frontend.
- Building **this** checkout on Windows is not identical to building upstream `main` or tag 0.8.2: helper build, workspace package, and Unix-gated relay code are extra.
- Missing `os:default` in capabilities is a runtime-permission concern for `utils/platform.ts` (`platform()` from `@tauri-apps/plugin-os`), including the Windows check that hides agent access. It was not runtime-tested here.
- Store-logo PNGs are present but unused by `tauri.conf.json`; they do not by themselves enable a Microsoft Store package.

### Gaps
- No Windows build of this checkout was run, so it is unknown whether `pnpm tauri build` currently succeeds on Windows.
- This macOS checkout’s generated schemas include `macOS-schema.json` and `desktop-schema.json` and no `windows-schema.json`; Windows schema defaults were taken from Tauri docs, not from a Windows-generated schema.
- Whether `plugin-os` currently works without `os:default` was not verified in a running app.

---

## What GitHub Actions / CI / release workflows exist, and do any of them already produce Windows artifacts? Quote the relevant job matrices, runners, and artifact names.

### Takeaway
The release workflow already has a `windows-latest` matrix job and is the only workflow that builds a Windows app. Upstream GitHub Releases for 0.8.2 already publish `kanri_0.8.2_x64-setup.exe` and `kanri_0.8.2_x64_en-US.msi`. PR CI does not build Windows.

### Cited Findings
- This checkout contains five workflow files: `release.yml`, `test_tauri.yml`, `test_frontend.yml`, `provenance_check.yml`, `devskim.yml`. Local `release.yml` and `test_tauri.yml` are byte-identical to upstream `kanriapp/kanri` `main`. — [.github/workflows/](/Users/khushal/code-playground/kanri/.github/workflows); [https://api.github.com/repos/kanriapp/kanri/contents/.github/workflows](https://api.github.com/repos/kanriapp/kanri/contents/.github/workflows); [https://raw.githubusercontent.com/kanriapp/kanri/main/.github/workflows/release.yml](https://raw.githubusercontent.com/kanriapp/kanri/main/.github/workflows/release.yml)
- `release.yml` (“Create Release”) triggers on `push` to branch `release`. Job `publish-kanri` uses `fail-fast: false` and matrix:
  - `platform: "macos-latest"`, `args: "--target aarch64-apple-darwin"`
  - `platform: "macos-latest"`, `args: "--target x86_64-apple-darwin"`
  - `platform: "ubuntu-22.04"`, `args: ""`
  - `platform: "windows-latest"`, `args: ""`
  `runs-on: ${{ matrix.platform }}`. Steps: checkout@v5; setup-node@v4 `node-version: lts/*`; `dtolnay/rust-toolchain@stable` with extra Apple targets only on macOS; Ubuntu-only apt packages; `pnpm install --frozen-lockfile`; `pnpm generate`; Ubuntu-only linuxdeploy pin; `tauri-apps/tauri-action@v0` with `GITHUB_TOKEN`, `tagName: app-v__VERSION__`, `releaseName: "Kanri v__VERSION__"`, `releaseDraft: true`, `args: ${{ matrix.args }}`. No Windows signing secrets, no `pnpm/action-setup` / corepack step. Second job `publish-kanri-arm` builds Linux ARM debs on `ubuntu-22.04` only. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- Tag `app-v0.8.2` used the same Windows matrix entry (`windows-latest`, empty args) but installed JS deps with Yarn (`yarn install --frozen-lockfile`, `yarn generate`). Current `main` switched those steps to pnpm. — [https://raw.githubusercontent.com/kanriapp/kanri/app-v0.8.2/.github/workflows/release.yml](https://raw.githubusercontent.com/kanriapp/kanri/app-v0.8.2/.github/workflows/release.yml)
- `test_tauri.yml` runs only on PRs opened/reopened against `main`, matrix `platform: [ubuntu-22.04]`, Node 22, `actions-rs/toolchain@v1` stable, then `pnpm i && pnpm generate` and `tauri-apps/tauri-action@v0` with no release inputs. Path filter includes `.github/workflows/**`, `src/**`, `src-tauri/**` (this Nuxt app has no `src/` tree). — [.github/workflows/test_tauri.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_tauri.yml)
- `test_frontend.yml` is Ubuntu 22.04 / Node 22 / `pnpm i && pnpm generate`, triggered by `package.json` or `pnpm-lock.yaml` changes. `provenance_check.yml` and `devskim.yml` run on Ubuntu and do not produce app artifacts. — [.github/workflows/test_frontend.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_frontend.yml); [.github/workflows/provenance_check.yml](/Users/khushal/code-playground/kanri/.github/workflows/provenance_check.yml); [.github/workflows/devskim.yml](/Users/khushal/code-playground/kanri/.github/workflows/devskim.yml)
- GitHub-hosted runner docs list `windows-latest` as a standard **x64** Windows runner (also `windows-2025`, `windows-2022`). ARM Windows labels are separate (`windows-11-arm`). — [https://docs.github.com/en/actions/reference/runners/github-hosted-runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- Latest upstream release `app-v0.8.2` (published 2025-09-24T16:46:02Z, not draft/prerelease) assets:
  - Windows: `kanri_0.8.2_x64-setup.exe` (3135452 bytes), `kanri_0.8.2_x64_en-US.msi` (4505600 bytes)
  - Also: aarch64/x64 dmg, x64/aarch64 `.app.tar.gz`, amd64 AppImage, amd64/arm64/armhf deb, x86_64 rpm
  Same Windows pair exists on 0.8.1 and 0.8.0. Tags 0.6.1 and earlier in the fetched page listed MSI but not `-setup.exe`. — [https://api.github.com/repos/kanriapp/kanri/releases/latest](https://api.github.com/repos/kanriapp/kanri/releases/latest); [https://api.github.com/repos/kanriapp/kanri/releases?per_page=8](https://api.github.com/repos/kanriapp/kanri/releases?per_page=8); [https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)
- Official download page “Download for Windows” links only the MSI: `https://github.com/kanriapp/kanri/releases/download/app-v0.8.2/kanri_0.8.2_x64_en-US.msi`. The NSIS exe is on the GitHub release but not on that download button. — [https://kanriapp.com/download](https://kanriapp.com/download)
- GitHub API on 2026-12-25: workflow “Create Release” id 33195836 is `active`; `GET .../actions/workflows/release.yml/runs` and `GET .../actions/runs?branch=release` both returned `total_count: 0`. Tag `app-v0.8.2` peels to commit `612be4929d36ac4a27884a4de95527bda0490dc7`, which is also the current `release` branch tip. Recent public Actions runs are DevSkim, CodeQL “Scheduled”, provenance, and PR checks. Latest “Test Tauri app” runs sampled were failures at `pnpm i && pnpm generate` on ubuntu-22.04. — [https://api.github.com/repos/kanriapp/kanri/actions/workflows](https://api.github.com/repos/kanriapp/kanri/actions/workflows); [https://api.github.com/repos/kanriapp/kanri/actions/workflows/release.yml/runs](https://api.github.com/repos/kanriapp/kanri/actions/workflows/release.yml/runs); [https://api.github.com/repos/kanriapp/kanri/git/ref/tags/app-v0.8.2](https://api.github.com/repos/kanriapp/kanri/git/ref/tags/app-v0.8.2); [https://api.github.com/repos/kanriapp/kanri/branches/release](https://api.github.com/repos/kanriapp/kanri/branches/release); [https://github.com/kanriapp/kanri/actions/runs/39426947118](https://github.com/kanriapp/kanri/actions/runs/39426947118)
- `tauri-action` in `release.yml` does not set `assetName` or upload-artifact steps; published asset names come from the action/Tauri defaults plus the later ARM job’s deb upload. The workflow file itself never spells `kanri_*_x64-setup.exe` or `*.msi`. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)

### Inferences
- A Windows artifact is already part of upstream’s intended release pipeline: push to `release` → `windows-latest` → Tauri action → NSIS exe + MSI, matching 0.8.2.
- Pushing this fork’s current branch will not run `release.yml` unless a `release` branch is pushed. This fork currently has no GitHub Releases (`khushal-ajm/kanri` releases list length 0).
- Because `release.yml` is unchanged from upstream `main`, a release of **this** checkout on `windows-latest` would additionally execute `beforeBuildCommand` (`pnpm build:agent-helper`). Upstream `main` would not.
- Absence of current Create Release run logs is consistent with no `release` push since 0.8.2 and/or GitHub’s run retention; it is not evidence that Windows artifacts were never produced.
- PR “Test Tauri” never exercises Windows. A Windows-only compile break could land on `main` without that check.

### Gaps
- No surviving Create Release job log was available, so the exact runner image, NSIS/WiX tool versions, and per-job Windows success for 0.8.2 were not re-read from Actions.
- Whether `windows-latest` on a future run still means the same VS/WebView2 image as in September 2025 was not independently verified beyond current GitHub runner docs.
- The workflow does not install pnpm explicitly; whether current `windows-latest` images already provide a pnpm matching `packageManager` `pnpm@11.9.0` was not verified.

---

## What does the repo documentation say about building for Windows or other platforms?

### Takeaway
Repo docs describe a generic Tauri desktop build (`pnpm install`, `pnpm tauri dev`, `pnpm generate` then `pnpm tauri build`) and state that Kanri ships for Windows, macOS, and Linux. They do not give Windows-specific compiler, WebView2, NSIS/MSI, or signing steps. Agent-access docs say Windows agent access is out of scope.

### Cited Findings
- README Download: “Kanri is available for Windows, macOS and Linux (only supporting more recent versions of the respective operating systems).” Recommended download is [https://kanriapp.com/download](https://kanriapp.com/download); GitHub releases link is [https://github.com/kanriapp/kanri/releases/](https://github.com/kanriapp/kanri/releases/). macOS Homebrew cask and unsigned Apple Silicon `xattr` note are documented; there is no Windows SmartScreen note in the README. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- README build setup: install Node.js (latest LTS recommended), a package manager like yarn, and the Tauri development environment at `https://tauri.app/start/prerequisites/`. Commands: `pnpm install`, `pnpm tauri dev`, `pnpm generate`, `pnpm tauri build`. `main` is the development branch; `release` is the stable/latest-release branch. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- CONTRIBUTING recommended setup: VS Code + Volar/ESLint, Node.js LTS, “NPM”, “Pnpm Package Manager”, and Tauri v1 prerequisites URL `https://tauri.app/v1/guides/getting-started/prerequisites/`. No Windows subsection. — [CONTRIBUTING.md](/Users/khushal/code-playground/kanri/CONTRIBUTING.md)
- CLAUDE.md: use pnpm; Tauri needs a Rust toolchain plus platform prerequisites. `pnpm generate` builds frontend to `.output/public`. `pnpm tauri build` “also builds the agent helper, but run `pnpm generate` first, Tauri does not do that”. Helper is built by `beforeBuildCommand`; `pnpm tauri dev` needs `pnpm build:agent-helper` first. Relay is Unix-only. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- CLAUDE.md also says pushing to `release` triggers the release build; PRs target `main`. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- `version_info.json` is only the changelog-modal version triple 0.8.2. Changelog copy lives in `i18n/locales/en.json` (`modals.changelog.changeItem1`–`4`) and does not mention Windows packaging. There is no `CHANGELOG.md`. — [version_info.json](/Users/khushal/code-playground/kanri/version_info.json); [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json); [components/modal/Changelog.vue](/Users/khushal/code-playground/kanri/components/modal/Changelog.vue)
- ADR-0001: “Windows is unsupported until the socket is replaced or joined by a named pipe with restricted permissions.” Spec: agent access on macOS and Linux only; on Windows the Settings switch is hidden and the relay does not start. — [docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md](/Users/khushal/code-playground/kanri/docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md); [.scratch/agent-access/spec.md](/Users/khushal/code-playground/kanri/.scratch/agent-access/spec.md)
- Settings UI string: `pnpm tauri build` builds the helper; dev builds need `pnpm build:agent-helper`. Cursor setup text still shows Unix path `~/.cursor/mcp.json`. — [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- `docs/agents/*` cover issue tracker / triage / domain, not Windows builds. `GLOSSARY.md` had no Windows/build matches. Bug report template asks for OS examples including Windows 11. `SECURITY.md` supports only 0.8.2. — [docs/agents/](/Users/khushal/code-playground/kanri/docs/agents); [GLOSSARY.md](/Users/khushal/code-playground/kanri/GLOSSARY.md); [.github/ISSUE_TEMPLATE/bug_report.md](/Users/khushal/code-playground/kanri/.github/ISSUE_TEMPLATE/bug_report.md); [SECURITY.md](/Users/khushal/code-playground/kanri/SECURITY.md)
- Official site: “Kanri is an offline Kanban board app for Windows, macOS, and Linux built using Tauri and Nuxt.” FAQ data path: Windows `%appdata%\tech.trobonox.kanri\.kanri.dat`. FAQ: unsigned binaries because certificates cost money; 0.8.2 claimed 0 VirusTotal detections. — [https://www.kanriapp.com/getting-started/what-is-kanri](https://www.kanriapp.com/getting-started/what-is-kanri); [https://www.kanriapp.com/getting-started/faq](https://www.kanriapp.com/getting-started/faq)
- Tauri prerequisites (the page README points at): Windows needs Microsoft C++ Build Tools (“Desktop development with C++”) and Microsoft Edge WebView2; WebView2 is already installed on Windows 10 1803+; MSI builds need VBSCRIPT; Rust on Windows should use the MSVC toolchain (`rustup default stable-msvc`); Node.js LTS; pnpm via `corepack enable`. — [https://v2.tauri.app/start/prerequisites/](https://v2.tauri.app/start/prerequisites/)
- Tauri Windows installer docs: Windows apps ship as WiX `.msi` or NSIS `-setup.exe`; `.msi` can only be created on Windows; default documented `webviewInstallMode` is `downloadBootstrapper`; cross-compiling NSIS from Linux/macOS is possible with caveats (`nsis`, LLVM/`lld`/`llvm-rc`, `x86_64-pc-windows-msvc`, `cargo-xwin`) and “should only be used as a last resort” versus VMs or GitHub Actions. Output path given: `target/x86_64-pc-windows-msvc/release/bundle/nsis/`. — [https://v2.tauri.app/distribute/windows-installer/](https://v2.tauri.app/distribute/windows-installer/)
- Upstream README and CONTRIBUTING match this checkout’s copies (diff empty for those two files). Upstream has no `CLAUDE.md` (HTTP 404). — [https://raw.githubusercontent.com/kanriapp/kanri/main/README.md](https://raw.githubusercontent.com/kanriapp/kanri/main/README.md); [https://raw.githubusercontent.com/kanriapp/kanri/main/CONTRIBUTING.md](https://raw.githubusercontent.com/kanriapp/kanri/main/CONTRIBUTING.md); [https://raw.githubusercontent.com/kanriapp/kanri/main/CLAUDE.md](https://raw.githubusercontent.com/kanriapp/kanri/main/CLAUDE.md)

### Inferences
- A person building Windows from repo docs is expected to satisfy Tauri’s Windows prerequisites themselves; Kanri does not restate MSVC, WebView2, or VBSCRIPT.
- README still says “package manager like yarn” while scripts/CI use pnpm; 0.8.2 actually released with Yarn. Current docs/commands are pnpm-first.
- CONTRIBUTING’s Tauri v1 prerequisites link is stale relative to this Tauri 2 app.
- Documented path for a macOS developer who wants a Windows-runnable build is not in-repo. Official Tauri docs prefer a Windows machine, VM, or CI over macOS cross-compile, and MSI cannot be produced on macOS.

### Gaps
- No in-repo Windows troubleshooting page. `https://www.kanriapp.com/troubleshooting` returned 404.
- README does not mention WebView2 runtime requirements for end users, nor SmartScreen for unsigned Windows installers (FAQ covers unsigned “executable” generically).
- Whether kanriapp.com install docs exist beyond Download / FAQ / What is Kanri was not fully crawled.

---

## How is the agent helper built (`pnpm build:agent-helper`, `beforeBuildCommand`), and is that path Windows-aware (file names, `.exe`, Unix-only relay)?

### Takeaway
The helper is a Node ESM bundle `agent-helper/dist/kanri-agent.js`, not a Windows `.exe`. `pnpm tauri build` always runs `pnpm build:agent-helper` on every OS, including Windows, but the Unix socket relay is compiled out on Windows and the helper’s default socket path has no Windows branch.

### Cited Findings
- Root script: `"build:agent-helper": "pnpm --filter kanri-agent-helper build"`. Helper package `kanri-agent-helper` 0.1.0 script: `esbuild src/main.ts --bundle --platform=node --format=esm --target=node20 --outfile=dist/kanri-agent.js`. Dev deps include `esbuild` 0.25.12. — [package.json](/Users/khushal/code-playground/kanri/package.json); [agent-helper/package.json](/Users/khushal/code-playground/kanri/agent-helper/package.json)
- Tauri `beforeBuildCommand` is exactly `pnpm build:agent-helper`. `beforeDevCommand` is `pnpm dev` and does not build the helper. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- `tauri.conf.json` `externalBin` and `resources` are empty, so the helper is not configured as a sidecar or bundled resource. `nuxt.config.ts` says the helper isn’t bundled and Settings should show the source-folder path. A built copy exists locally at `agent-helper/dist/kanri-agent.js`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [nuxt.config.ts](/Users/khushal/code-playground/kanri/nuxt.config.ts)
- Helper entry comment: run as `node kanri-agent.js`. — [agent-helper/src/main.ts](/Users/khushal/code-playground/kanri/agent-helper/src/main.ts)
- `resolveSocketPath`: `KANRI_SOCKET` wins; otherwise macOS uses `~/Library/Application Support/tech.trobonox.kanri/agent.sock`; every non-darwin platform uses `XDG_DATA_HOME` or `~/.local/share` plus the same identifier and `agent.sock`. There is no `win32` / `%APPDATA%` branch. — [agent-helper/src/socket-path.ts](/Users/khushal/code-playground/kanri/agent-helper/src/socket-path.ts)
- Helper talks to Kanri with `node:net` `createConnection(socketPath)` and treats `ENOENT` / `ECONNREFUSED` / `ENOTSOCK` as “not listening”. — [agent-helper/src/kanri-socket.ts](/Users/khushal/code-playground/kanri/agent-helper/src/kanri-socket.ts)
- Relay module is `#[cfg(unix)]` only. It uses `std::os::unix::net::UnixListener`, `tokio::net::{UnixListener,UnixStream}`, and Unix `PermissionsExt` mode `0o600`. Socket names: `agent.sock` release, `agent-dev.sock` debug. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/src/agent_relay.rs](/Users/khushal/code-playground/kanri/src-tauri/src/agent_relay.rs); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- Frontend: `supportsAgentAccess()` is `platform() !== "windows"`; Settings wraps the Agents group in `v-if="agentAccessSupported"`. E2E “on Windows” asserts the Agents heading/switch are absent. — [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts); [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue); [test/e2e/agent-settings.spec.ts](/Users/khushal/code-playground/kanri/test/e2e/agent-settings.spec.ts)
- `pnpm-lock.yaml` records Windows optional packages used by this JS toolchain, including `@tauri-apps/cli-win32-x64-msvc@2.11.4`, `@tauri-apps/cli-win32-arm64-msvc@2.11.4`, `@tauri-apps/cli-win32-ia32-msvc@2.11.4`, and `@esbuild/win32-x64@0.25.12`. — [pnpm-lock.yaml](/Users/khushal/code-playground/kanri/pnpm-lock.yaml)
- Upstream `main` has no helper package and no `beforeBuildCommand`. — upstream files cited in the first section.

### Inferences
- A Windows `tauri build` of this checkout will fail if `pnpm --filter kanri-agent-helper build` fails (missing workspace install, esbuild, or Node), even though Windows Kanri never starts the relay and never ships the helper inside the installer.
- The helper build itself is largely platform-agnostic JS; Windows awareness is missing in socket-path resolution, not in the esbuild outfile name.
- Shipping a Windows Kanri binary does not give Windows users agent access. That is an intentional product gap, not a packaging omission of an `.exe` helper.
- `pnpm-lock.yaml` already contains win32 CLI/esbuild artifacts, so a Windows `pnpm install` is expected to resolve native optional deps without lockfile changes.

### Gaps
- Helper unit tests were not run on Windows. Whether `esbuild` 0.25.12 successfully writes `dist/kanri-agent.js` on Windows for this tree is unverified.
- Whether `beforeBuildCommand` is invoked for `tauri-action` on `windows-latest` the same way as local `tauri build` was not observed in a live run.

---

## Are there Windows-specific gaps: Unix-only code, missing WebView2 notes, missing NSIS/MSI config, missing icons, signing secrets, or platform-gated plugins?

### Takeaway
The app itself is written to compile on Windows: Unix relay code is `cfg`-gated, `icon.ico` exists, and desktop plugins are enabled for non-mobile targets. Remaining gaps are unsigned installers, no repo WebView2/NSIS/MSI procedure, no Windows CI except release, no in-repo cross-compile path, and agent access fully unavailable on Windows.

### Cited Findings
- Unix-only compile gates: `agent_relay` module, `agent_relay::init` / `shutdown`, and `tokio` dependency. Comment in `lib.rs`: “Agent access needs Unix sockets, so it does not start on Windows”. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- `icon.ico` is present and listed in bundle icons. — [src-tauri/icons/icon.ico](/Users/khushal/code-playground/kanri/src-tauri/icons/icon.ico); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- No custom NSIS/WiX templates, no `bundle.windows.nsis` / `wix` keys, no `webviewInstallMode`. `targets: "all"` is the only Windows bundler selector. Tauri docs: `targets: "all"` includes MSI and therefore needs VBSCRIPT on the Windows builder; default WebView2 install mode is downloadBootstrapper. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [https://v2.tauri.app/start/prerequisites/](https://v2.tauri.app/start/prerequisites/); [https://v2.tauri.app/distribute/windows-installer/](https://v2.tauri.app/distribute/windows-installer/)
- Signing: Windows `certificateThumbprint` null and empty `timestampUrl`; release workflow env is only `GITHUB_TOKEN`. FAQ says Kanri is unsigned. README documents only the macOS unsigned workaround. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml); [https://www.kanriapp.com/getting-started/faq](https://www.kanriapp.com/getting-started/faq); [README.md](/Users/khushal/code-playground/kanri/README.md)
- Platform-gated Cargo plugins: autostart, single-instance, and window-state are `cfg(not(android/ios))`, so they are included on Windows. Autostart is initialized with `MacosLauncher::LaunchAgent`. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Cargo.lock on this checkout contains Windows-facing crates even on macOS: `tauri-winres` 0.3.6, `webview2-com` 0.38.2, `windows` 0.61.3, plus `wry` 0.55.1. — [src-tauri/Cargo.lock](/Users/khushal/code-playground/kanri/src-tauri/Cargo.lock)
- Cross-compile support in-repo is Linux ARM Docker only (`Dockerfile.arm64`, `Dockerfile.armv7`, `pnpm build:arm64` / `build:armv7`). Those ARM scripts use Unix `` `pwd` ``. There is no Windows Dockerfile, no `cargo-xwin` script, and no `--target *-pc-windows-*` in workflows. — [package.json](/Users/khushal/code-playground/kanri/package.json); [Dockerfile.arm64](/Users/khushal/code-playground/kanri/Dockerfile.arm64); [Dockerfile.armv7](/Users/khushal/code-playground/kanri/Dockerfile.armv7); [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- `scripts/delete-window-state-macos.sh` is macOS-only (`$HOME/Library/Application Support/tech.trobonox.kanri`). — [scripts/delete-window-state-macos.sh](/Users/khushal/code-playground/kanri/scripts/delete-window-state-macos.sh)
- Capabilities omit `os:default` while `utils/platform.ts` calls `platform()`. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json); [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts)
- Helper/socket Windows gaps: no named pipe, helper default path is Linux-style on non-macOS, Settings agent UI hidden on Windows. — files cited in the previous section; [docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md](/Users/khushal/code-playground/kanri/docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md)
- Release workflow has no Authenticode / `TAURI_SIGNING_PRIVATE_KEY` / Windows certificate secrets. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- `test/e2e/fixtures.ts` stubs `platform: "windows"` with `family: "windows"`. — [test/e2e/fixtures.ts](/Users/khushal/code-playground/kanri/test/e2e/fixtures.ts)

### Inferences
- Unix-only relay code is not a Windows compile blocker if `cfg(unix)` / `cfg(not(windows))` continue to exclude it.
- Missing in-repo NSIS/MSI customization is not the same as missing installers: `targets: "all"` plus historical 0.8.2 exe/msi assets indicate Tauri defaults are enough to produce Windows packages on a Windows host.
- A macOS-hosted Windows build is undocumented in Kanri and, per Tauri, cannot produce MSI; NSIS cross-compile is possible but unsupported as a first-line path. The existing release workflow already uses `windows-latest`, which is the repo’s real Windows build path.
- Unsigned 0.8.2 Windows installers are the current published state; a local Windows build from this config would likewise be unsigned unless signing is added outside the repo.
- `MacosLauncher::LaunchAgent` is passed on every desktop OS; whether Windows autostart still works is a runtime question, not a missing Cargo dependency.

### Gaps
- No Windows compile was run, so “fails to build” is unproven either way for this checkout.
- Whether Windows autostart works with `MacosLauncher::LaunchAgent` was not tested.
- End-user WebView2 requirement is documented by Tauri, not by Kanri; whether 0.8.2 installers embed or download the bootstrapper follows Tauri defaults because the repo does not set `webviewInstallMode`.
- GitHub issue history for Windows packaging was not exhaustively reviewed in this research pass.

---

## What Node, pnpm, Rust, and Tauri versions does this checkout pin, and would those affect a Windows build?

### Takeaway
The checkout pins pnpm 11.9.0, Tauri JS CLI 2.11.4 / API 2.11.1, and a Cargo.lock resolving `tauri` 2.11.5, with MSRV `rust-version = 1.83`. There is no `engines` field and no `.nvmrc` / `rust-toolchain` file. Release CI uses Node `lts/*` and Rust stable; PR CI uses Node 22. Those pins matter on Windows mainly because the lockfile and `packageManager` field must be honored and the MSVC Rust target is required.

### Cited Findings
- `package.json`: `packageManager` pnpm@11.9.0 with integrity hash; no `engines`; `@tauri-apps/cli` `2.11.4`; `@tauri-apps/api` `^2.11.1`; Nuxt `4.2.2`; `@types/node` `25.9.4`. Plugin JS versions include autostart 2.5.1, dialog 2.7.1, fs 2.5.1, log 2.8.0, opener ~2.5.4, os 2.3.2, store 2.4.3. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- `pnpm-lock.yaml` `lockfileVersion: '9.0'`; resolved `@tauri-apps/api@2.11.1` and `@tauri-apps/cli@2.11.4`, including win32 CLI optional packages at 2.11.4. — [pnpm-lock.yaml](/Users/khushal/code-playground/kanri/pnpm-lock.yaml)
- `Cargo.toml` `rust-version = "1.83"`; declared `tauri` 2.10.3, `tauri-plugin-store` 2.4.2, `tauri-plugin-dialog` 2.6.0, `tauri-plugin-fs` 2.4.2, `tauri-plugin-persisted-scope` 2.3.5. No `rust-toolchain.toml`. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- `Cargo.lock` resolved versions: `tauri` 2.11.5, `tauri-build` 2.6.3, `wry` 0.55.1, `webview2-com` 0.38.2, `windows` 0.61.3, `tauri-plugin-dialog` 2.7.1, `tauri-plugin-fs` 2.5.1, `tauri-plugin-store` 2.4.3, `tauri-plugin-os` 2.3.2, `tauri-plugin-opener` 2.5.4, `tauri-plugin-persisted-scope` 2.3.7, `tauri-plugin-single-instance` 2.4.2, `tauri-plugin-window-state` 2.4.1, `tauri-plugin-autostart` 2.5.1, `tauri-winres` 0.3.6. Lockfile format version 4. — [src-tauri/Cargo.lock](/Users/khushal/code-playground/kanri/src-tauri/Cargo.lock)
- Release workflow: Node `lts/*`, Rust `stable`. PR workflows: Node 22. No corepack/pnpm setup action. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml); [.github/workflows/test_tauri.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_tauri.yml); [.github/workflows/test_frontend.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_frontend.yml)
- README: Node latest LTS recommended. Tauri prerequisites: Node LTS; Windows Rust MSVC default. Helper esbuild target is `node20`. — [README.md](/Users/khushal/code-playground/kanri/README.md); [https://v2.tauri.app/start/prerequisites/](https://v2.tauri.app/start/prerequisites/); [agent-helper/package.json](/Users/khushal/code-playground/kanri/agent-helper/package.json)
- Research machine (macOS, not a Windows builder): `node v24.22.1`, `pnpm 11.9.0`, `rustc 1.100.1`, `cargo 1.100.1`. — local `node --version` / `pnpm --version` / `rustc --version` on 2026-12-25
- No `.nvmrc`, `.node-version`, or `rust-toolchain*` file in the checkout. — local glob

### Inferences
- Windows builds should use pnpm 11.9.0 (or Corepack honoring `packageManager`) and `--frozen-lockfile` as release CI does; npm/yarn would diverge from the current lockfile.
- Declared Cargo versions lag the lockfile (`tauri` 2.10.3 vs 2.11.5; several plugins). A Windows build that respects `Cargo.lock` will compile the locked 2.11.5 stack, which is the relevant pin.
- `rust-version = 1.83` is a floor; CI’s `stable` and this Mac’s 1.100.1 are both newer. Windows still needs the MSVC toolchain, not GNU.
- Node 20+ is enough for the helper bundle target; the Nuxt 4 / `@types/node` 25 stack may want a current Node. Release CI’s floating `lts/*` can move over time and is not pinned to 22, unlike PR CI.
- Tauri 2.11.x on Windows uses WebView2 (`webview2-com` in the lockfile). That affects the runtime machine more than the compiler host, except the Windows builder also needs WebView2 per Tauri prerequisites.

### Gaps
- Exact Node LTS version that `lts/*` would install on a 2026-12-25 `windows-latest` runner was not queried from the runner image.
- Whether pnpm 11.9.0 is preinstalled on current GitHub-hosted Windows images was not verified.
- No Windows `rustc`/`node` versions were measured because no Windows build host was used.

---

## What is the current git branch / remote, and does upstream already publish Windows releases?

### Takeaway
This working tree is the fork `khushal-ajm/kanri` on `fix/high-priority-upgrades`, one commit ahead of the fork’s `main`. Upstream `kanriapp/kanri` already publishes Windows x64 NSIS and MSI installers; the latest is 0.8.2 from 2025-09-24. This checkout is newer than that release and newer than current upstream `main` because of fork-only agent-access work.

### Cited Findings
- `git status -sb`: `## fix/high-priority-upgrades`. Untracked research/docs only; no modified tracked Windows-build files. — local `git status`
- Remotes: only `origin` → `khushal-ajm/kanri`. Local branches: `agent-access`, `fix/high-priority-upgrades` (current), `main`, `ui-redesign`. `origin/HEAD` → `origin/main`. No local `release` branch and no tags. — local `git remote -v`, `git branch -a`, `git tag`
- HEAD `969b26c` “fix(kanban): restore column reorder and case-insensitive tag filter”. Parent / `origin/main` `d831aef` “fix(build): import isDivider from one module”. — local `git log`
- Fork GitHub metadata: `khushal-ajm/kanri`, fork of `kanriapp/kanri`, default branch `main`, last push 2026-12-18T05:25:32Z, zero releases. — [https://api.github.com/repos/khushal-ajm/kanri](https://api.github.com/repos/khushal-ajm/kanri); [https://api.github.com/repos/khushal-ajm/kanri/releases?per_page=3](https://api.github.com/repos/khushal-ajm/kanri/releases?per_page=3)
- Upstream GitHub metadata: `kanriapp/kanri`, description “Modern offline Kanban board app for Windows, MacOS and Linux…”, homepage `https://kanriapp.com`, default branch `main`, `pushed_at` 2026-12-19T17:49:00Z. `trobonox/kanri` API resolves to the same `kanriapp/kanri` repo. — [https://api.github.com/repos/kanriapp/kanri](https://api.github.com/repos/kanriapp/kanri); [https://api.github.com/repos/trobonox/kanri](https://api.github.com/repos/trobonox/kanri)
- Upstream `main` latest commit at research time: `48f19e3` 2026-10-17 “Merge pull request #981…”. Upstream `release` branch tip equals tag `app-v0.8.2` commit `612be49`. — [https://api.github.com/repos/kanriapp/kanri/commits?sha=main&per_page=5](https://api.github.com/repos/kanriapp/kanri/commits?sha=main&per_page=5); [https://api.github.com/repos/kanriapp/kanri/branches/release](https://api.github.com/repos/kanriapp/kanri/branches/release)
- Latest published Windows artifacts: `kanri_0.8.2_x64-setup.exe` and `kanri_0.8.2_x64_en-US.msi` at [https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2). Download page Windows button uses the MSI. — [https://kanriapp.com/download](https://kanriapp.com/download)
- This checkout differs from upstream `main` in Windows-relevant ways already listed: `beforeBuildCommand`, agent-helper workspace, Unix relay, extra tests. Bundle identifier, version 0.8.2, Windows signing nulls, icons, and `release.yml` Windows matrix match upstream `main`. — diffs performed against raw upstream `main` files cited above
- README still badges `github/v/release/trobonox/kanri` and links contributing docs under `trobonox/kanri`, while the releases URL in the Download section is `kanriapp/kanri`. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- Upstream already ships Windows builds of released 0.8.2; a person who only needs to *run* Kanri on Windows can use those published x64 installers rather than compiling.
- A Windows build of **this** checkout would not match the published 0.8.2 binaries: same version string, different source (agent access and later fork commits).
- The fork cannot currently reuse upstream’s `release` branch tip; that tip is the 0.8.2 release commit, while this tree is post-agent-access fork work.
- Because the only configured Windows CI is upstream’s `release` workflow on `kanriapp/kanri`, producing a new official Windows artifact still means a `release` push on the repo that owns the workflow and `GITHUB_TOKEN` release permissions.

### Gaps
- Whether `kanriapp/kanri` `main` (October 2026) still builds on `windows-latest` was not tested; last published Windows binaries are from September 2025.
- The 2026-12-19 `pushed_at` on upstream vs `main` HEAD dated 2026-10-17 suggests other refs/PRs moved; those refs were not enumerated.
- This research did not download or hash the published MSI/exe.

---

## Procedure inventory a person would need (compiled from the sources above)

These are the repo-owned or officially linked steps, not a verified Windows run.

1. Use a Windows builder if the goal is MSI as well as NSIS; Tauri states MSI/WiX is Windows-only. Kanri’s own Windows CI runner is `windows-latest`. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml); [https://v2.tauri.app/distribute/windows-installer/](https://v2.tauri.app/distribute/windows-installer/)
2. Install Tauri Windows prerequisites: MSVC C++ Build Tools, WebView2, Rust MSVC, Node LTS; enable VBSCRIPT if MSI/`targets: "all"`. Enable pnpm (repo pins 11.9.0). — [README.md](/Users/khushal/code-playground/kanri/README.md); [https://v2.tauri.app/start/prerequisites/](https://v2.tauri.app/start/prerequisites/); [package.json](/Users/khushal/code-playground/kanri/package.json)
3. `pnpm install` (workspace includes `agent-helper` in this checkout). — [package.json](/Users/khushal/code-playground/kanri/package.json); [pnpm-workspace.yaml](/Users/khushal/code-playground/kanri/pnpm-workspace.yaml)
4. `pnpm generate` to produce `.output/public`. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
5. `pnpm tauri build`. This checkout’s `beforeBuildCommand` runs `pnpm build:agent-helper` first. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
6. Expect unsigned NSIS/MSI unless signing is added; config has null thumbprint. Official 0.8.2 Windows downloads already exist if a from-source build is unnecessary. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)
7. Agent access will not work on the resulting Windows app. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md](/Users/khushal/code-playground/kanri/docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md)
