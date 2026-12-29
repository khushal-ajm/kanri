# Tauri 2 Windows build prerequisites and macOS-to-Windows build paths

Research date: 2026-12-25. Scope is producing a Windows desktop build of this Kanri checkout from a macOS development machine. Application source was not modified. No production Windows build was attempted.

Local Kanri versions used only for context:
- App version `0.8.2` in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`.
- `@tauri-apps/cli` `2.11.4`; `@tauri-apps/api` `^2.11.1`.
- Locked `tauri` crate `2.11.5`; `tauri-build` `2.6.3`.
- `src-tauri/Cargo.toml` `rust-version = "1.83"`.
- `package.json` `packageManager` is `pnpm@11.9.0`.

---

## What are the official Tauri 2 prerequisites for building on Windows (Rust MSVC toolchain, Visual Studio Build Tools, WebView2, Node, etc.)?

### Takeaway

On a Windows host, Tauri 2 requires Microsoft C++ Build Tools (Desktop development with C++), Microsoft Edge WebView2, the MSVC Rust toolchain, and Node.js LTS if the frontend is JavaScript. MSI packaging additionally needs the VBSCRIPT optional Windows feature. Kanri also needs pnpm, because that is this project’s package manager.

### Cited Findings

- Tauri 2 lists Windows 7 and later as a supported development OS, and states that Tauri uses Microsoft C++ Build Tools plus Microsoft Edge WebView2; both are required for development on Windows. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/) (page last updated Aug 20, 2026)
- The Windows C++ step is: download the Microsoft C++ Build Tools installer and check “Desktop development with C++”. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/); installer linked by Tauri at [https://visualstudio.microsoft.com/visual-cpp-build-tools/](https://visualstudio.microsoft.com/visual-cpp-build-tools/)
- Microsoft documents that C/C++ command-line tools can come from Visual Studio with a C++ workload, or from the standalone Microsoft C++ Build Tools package, without installing the Visual Studio IDE. For command-line-only installs, select the “Desktop development with C++” workload. — [Build C/C++ code on the command line](https://learn.microsoft.com/en-us/cpp/build/building-on-the-command-line?view=msvc-170)
- Visual Studio’s current downloads page offers Visual Studio 2026 and “Build Tools for Visual Studio 2026”. — [Visual Studio downloads](https://visualstudio.microsoft.com/downloads/)
- Tauri says WebView2 is already installed on Windows 10 from version 1803 onward and later Windows versions, so that development step can be skipped on those OS versions. Otherwise install the Evergreen Bootstrapper from the WebView2 Runtime download section. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/); WebView2 download: [https://developer.microsoft.com/en-us/microsoft-edge/webview2/](https://developer.microsoft.com/en-us/microsoft-edge/webview2/)
- Microsoft says a WebView2 Runtime must be present on the client for both Evergreen and Fixed Version distribution. The Evergreen Runtime is included with Windows 11; most Windows 10 devices already have it, but some do not. — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- MSI package building (`"targets": "msi"` or `"targets": "all"`) requires the VBSCRIPT optional feature. It is enabled by default on most Windows installs, but may have been disabled. Errors such as `failed to run light.exe` can require enabling VBSCRIPT under Settings → Apps → Optional features → More Windows features, then restarting. VBSCRIPT is being deprecated and may be disabled in future Windows versions. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/); [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/); Microsoft VBSCRIPT deprecation note linked by Tauri: [https://techcommunity.microsoft.com/blog/windows-itpro-blog/vbscript-deprecation-timelines-and-next-steps/4148301](https://techcommunity.microsoft.com/blog/windows-itpro-blog/vbscript-deprecation-timelines-and-next-steps/4148301)
- Tauri is built with Rust. On Windows, install rustup from [https://www.rust-lang.org/tools/install](https://www.rust-lang.org/tools/install) or `winget install --id Rustlang.Rustup`. The MSVC Rust toolchain must be the default host triple: `x86_64-pc-windows-msvc`, `i686-pc-windows-msvc`, or `aarch64-pc-windows-msvc`. If Rust is already installed, Tauri says to run `rustup default stable-msvc`. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/)
- rustup on Windows defaults to the MSVC ABI. Targeting MSVC additionally requires Visual Studio so rustc can use its linker and libraries. The GNU ABI is the MinGW/MSYS2 toolchain. rustup recommends MSVC for most purposes because it interoperates best with other Windows software. — [The rustup book: Windows](https://rust-lang.github.io/rustup/installation/windows.html)
- The Rust Windows installer page says Windows users may need to install the Visual Studio C++ Build Tools when prompted. — [Install Rust](https://rust-lang.org/tools/install/)
- rustc documents `x86_64-pc-windows-msvc` and `aarch64-pc-windows-msvc` as Tier 1 with host tools, and `i686-pc-windows-msvc` as Tier 1 without host tools. Client OS requirement is Windows 10+; server is Windows Server 2016+. Minimum Visual Studio is 2017, not actively tested in CI; latest VS (currently VS 2026) is highly recommended. Only 64-bit `*-pc-windows-msvc` targets support host tools. — [rustc book: `*-pc-windows-msvc`](https://doc.rust-lang.org/rustc/platform-support/windows-msvc.html)
- For a JavaScript frontend, Tauri says to install Node.js LTS. npm is the default package manager; pnpm or yarn can be enabled with `corepack enable`. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/)
- Current Node.js LTS lines on 2026-12-25 include v26.15.1 (Lithium), v24.24.0 (Krypton), and v22.24.0 (Jod). — [Node.js dist index](https://nodejs.org/dist/index.json)
- pnpm 12 is a native executable and does not require Node.js after install; the pnpm npm package installs on Node.js 18+; `npx get-pnpm` requires Node.js 22.13+. pnpm 12 ships Windows x64 and arm64 binaries. — [pnpm Installation](https://pnpm.io/installation)
- Kanri’s README says builders need Node.js (latest LTS recommended), a package manager, and the Tauri development environment, then `pnpm install`, `pnpm generate`, and `pnpm tauri build`. — [Kanri README.md](https://github.com/trobonox/kanri/blob/main/README.md) (local copy `/Users/khushal/code-playground/kanri/README.md`)
- Kanri’s `packageManager` field pins `pnpm@11.9.0`. — local `package.json`

### Inferences

- A native Windows Kanri build needs the Windows Tauri prerequisites plus pnpm and Node LTS. Tauri’s Node page is written around npm; Kanri’s own commands use pnpm, so `corepack enable` or another pnpm install is required on a Windows machine that does not already have pnpm.
- Visual Studio / Build Tools are a build-machine requirement because rustc’s MSVC target needs the MSVC linker and libraries. End-user Windows machines need WebView2, not Visual Studio, unless the app also needs the VC++ redistributable. Tauri’s default `build.windows.staticVCRuntime` is `true`, which statically links the VC runtime into the app binary on Windows MSVC targets. — default from [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- rustc’s Windows 10+ client requirement is stricter than Tauri’s “Windows 7 and later” development-OS heading. A Windows 7 build host is not a realistic current target for the MSVC toolchain rustc documents.
- Tauri’s prerequisites page does not separately list the Windows SDK. The MSVC Build Tools / Desktop development with C++ workload is the documented Windows host toolchain; GitHub’s Windows Server 2025 images list Windows SDK `10.0.26100.0` alongside Visual Studio. — [Windows2025-VS2026-Readme.md](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-VS2026-Readme.md); [Windows SDK downloads](https://learn.microsoft.com/en-us/windows/apps/develop/windows-sdk-downloads)

### Gaps

- Tauri’s Windows prerequisites page does not name a minimum Visual Studio / Build Tools year, Windows SDK version, or Node.js minimum beyond “LTS”. Those details come from rustc, Microsoft, and Node/pnpm docs, not from Tauri.
- I did not verify whether a current “Desktop development with C++” install always includes the exact Windows SDK rustc/Tauri expect; Microsoft’s command-line tools page describes the workload as installing compilers, linkers, libraries, and SDKs, without a Tauri-specific SDK pin.
- Kanri does not declare a Node `engines` field, so the exact Node version this checkout requires is not stated in `package.json`.

---

## Can Tauri 2 cross-compile a Windows app from macOS? What do official Tauri docs say, and what are the known limits (MSVC linker, WebView2, NSIS, code signing, WiX)?

### Takeaway

Yes, but only as a documented last resort. Official Tauri 2 docs say Windows apps can be cross-compiled on Linux and macOS with caveats, using NSIS, LLVM/LLD, the MSVC Rust target, and `cargo-xwin`. MSI/WiX cannot be produced off Windows. The path is less tested than a native Windows or CI build, and default Windows signing does not work off Windows.

### Cited Findings

- Tauri’s Windows Installer guide says `.msi` installers can only be created on Windows because WiX can only run on Windows. Cross-compilation for NSIS installers is documented separately. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/) (page last updated Dec 22, 2026)
- The same guide says: “Cross compiling Windows apps on Linux and macOS hosts is possible with caveats when using NSIS. It is not as straight forward as compiling on Windows directly and is not tested as much. Therefore it should only be used as a last resort if local VMs or CI solutions like GitHub Actions don’t work for you.” — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Signing cross-compiled Windows installers requires an external signing tool. Tauri officially only supports the MSVC Windows target, so the setup is more involved. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Documented macOS cross-compile setup:
  1. `brew install nsis`
  2. `brew install llvm`, then add `/opt/homebrew/opt/llvm/bin` to `$PATH` so `lld` / `llvm-rc` are available. Tauri says the default Microsoft linker only works on Windows, and `llvm-rc` is needed to compile the Windows resource file used for the app icon.
  3. `rustup target add x86_64-pc-windows-msvc` for 64-bit Windows.
  4. `cargo install --locked cargo-xwin` instead of setting Windows SDKs up manually. `cargo-xwin` downloads Windows SDKs into a project-local folder by default; `XWIN_CACHE_DIR` can share that cache.
  5. Build with `pnpm tauri build --runner cargo-xwin --target x86_64-pc-windows-msvc`.
  Output is documented as `target/x86_64-pc-windows-msvc/release/bundle/nsis/`.
  — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Historical Tauri 1 docs said Tauri relies on native libraries and toolchains, so “meaningful cross-compilation is not possible at the current moment”, and recommended CI such as GitHub Actions instead. That v1 statement is superseded by the current Tauri 2 Windows Installer cross-compile section. — [Tauri v1 Cross-Platform Compilation](https://v1.tauri.app/v1/guides/building/cross-platform/) (explicitly marked old version)
- rustc states that cross-compilation from a non-Windows host to a `*-windows-msvc` target “may be possible but is not supported.” Architectural cross-compilation from one Windows host to another Windows platform is natively supported by MSVC if the VS Installer components are selected. — [rustc book: `*-pc-windows-msvc`](https://doc.rust-lang.org/rustc/platform-support/windows-msvc.html)
- rustup says `rustup target add` only installs the Rust standard library for a target; a linker and other tools are typically still required to cross-compile. — [The rustup book: Cross-compilation](https://rust-lang.github.io/rustup/cross-compilation.html)
- `cargo-xwin` describes itself as a tool to cross-compile Cargo projects to Windows MSVC targets using `xwin` or `windows-msvc-sysroot`. Prerequisites include clang (`brew install llvm` on macOS) and, for assembly, `llvm-tools` or a full LLVM install. Using it requires accepting the Microsoft license at [https://go.microsoft.com/fwlink/?LinkId=2086102](https://go.microsoft.com/fwlink/?LinkId=2086102). Default architectures include `x86_64` and `aarch64`. crates.io currently lists cargo-xwin `0.25.0` (updated 2026-12-13). — [cargo-xwin README](https://github.com/rust-cross/cargo-xwin); [crates.io cargo-xwin](https://crates.io/crates/cargo-xwin)
- Tauri CLI `tauri build --runner` selects the binary used to build the application; the default is `cargo`. `--target` selects the target triple. — [Tauri 2 CLI reference](https://v2.tauri.app/reference/cli/)
- Default Windows signing uses `signtool.exe`, which exists only on Windows. Cross-compiling and signing from another platform requires another tool such as `osslsigncode` via `bundle.windows.signCommand`. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/); [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Tauri’s Windows signing guide says that when cross-compiling Windows installers from Linux and macOS, a custom sign command must be used because the default implementation only works on Windows. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- WebView2 is a Windows runtime. Tauri’s macOS prerequisites are Xcode / Command Line Tools, not WebView2. Building a Windows binary on macOS does not require WebView2 on the Mac; running the resulting app on Windows does. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/); [WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- Tauri’s Windows Installer guide tells developers to run `tauri build` on a Windows computer for the normal path, and separately documents Linux/macOS NSIS cross-compilation. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)

### Inferences

- Realistic macOS options, in the order official docs prefer:
  1. Windows CI, especially GitHub Actions with a `windows-latest` runner. Tauri 2 GitHub pipeline docs and Kanri’s own `release.yml` already use this.
  2. A local Windows VM or remote Windows machine, which can produce both NSIS and MSI.
  3. NSIS-only cross-compile on the Mac with `cargo-xwin`, accepted by Tauri as last resort.
- A Mac cannot produce an official Tauri MSI. If Kanri’s current `"targets": "all"` is left unchanged, a native Windows/`windows-latest` build can emit both NSIS and MSI; a Mac cross-compile is NSIS-only.
- The Microsoft linker, WiX, VBSCRIPT, and `signtool.exe` are Windows-host limits. `cargo-xwin` + LLVM replace the linker/SDK side for the Rust/C compile; they do not make WiX or `signtool` run on macOS.
- Cross-compiled Kanri artifacts would still be unsigned unless an off-Windows signer is configured. Kanri’s current `certificateThumbprint` is `null`, so official release builds are already unsigned even on Windows CI.
- rustc’s “not supported” cross-compile statement and Tauri’s “possible with caveats / last resort” statement are compatible: Tauri documents an unsupported-by-rustc path that can work, and tells developers not to treat it as the primary path.
- `cargo-xwin` downloads Microsoft CRT/SDK bits under a Microsoft license. That is an extra legal/ops constraint versus building on a Windows machine that already has Visual Studio.
- Path comparison inferred from the findings above, not from a single official Tauri matrix:

| Path | Official status | Windows artifacts | Host needs | Main limits |
| --- | --- | --- | --- | --- |
| GitHub Actions `windows-latest` | Official Tauri 2 recipe; already used by Kanri `release.yml` | Default `"targets": "all"` → NSIS + MSI on Windows | Repo access; pnpm; `pnpm generate`; runner already has VS/SDK/Rust/WiX | Produces x64 unless a Windows ARM runner is added; current Kanri workflow is unsigned; Actions billing on private repos |
| Native Windows PC or Windows VM | Official primary local path: run `tauri build` on a Windows computer | NSIS + MSI | Full Windows Tauri prerequisites | Requires a Windows environment; Mac cannot run WiX |
| macOS NSIS cross-compile with `cargo-xwin` | Officially possible, last resort, less tested | NSIS only; output under `target/x86_64-pc-windows-msvc/release/bundle/nsis/` | NSIS, LLVM/LLD/`llvm-rc`, Windows MSVC rust target, `cargo-xwin`, plus Kanri’s `pnpm generate` | No MSI; rustc says non-Windows→MSVC cross-compile is unsupported; default signing unavailable; ARM64 cross-compile not in Tauri’s recipe |
| Tauri v1 “cross-compilation is not possible” | Historical only | n/a | n/a | Superseded by Tauri 2 NSIS cross-compile docs |

### Gaps

- Official Tauri cross-compile instructions show only `x86_64-pc-windows-msvc`. They do not document an official macOS recipe for `aarch64-pc-windows-msvc`, even though `cargo-xwin` can fetch aarch64 CRT/SDK files.
- Official docs do not state whether NSIS-on-macOS can also emit the updater `.sig` artifacts, or whether every Tauri bundler resource step (`llvm-rc`, icons, WebView2 bootstrapper download) succeeds for this Nuxt app. This research did not run the cross-compile.
- I found no official Tauri statement that a GNU/`x86_64-pc-windows-gnu` cross-compile from macOS is supported. Tauri says it officially only supports the MSVC Windows target.
- Tauri does not document Parallels/UTM/Windows-on-Mac VM setup; it only says local VMs or CI are preferable to cross-compile.

---

## What Windows installer/bundle formats does Tauri 2 support (NSIS, MSI/WiX, portable .exe), and what is produced by default?

### Takeaway

Tauri 2 Windows distribution is NSIS `*-setup.exe` and WiX `.msi`. Default bundling is `targets: "all"`, which on Windows means the platform’s NSIS and MSI bundles. A raw `.exe` can be produced with `--no-bundle`, but Tauri and `tauri-action` say portable mode is not officially supported.

### Cited Findings

- Windows apps are distributed as Microsoft Installers (`.msi`) using WiX Toolset v3, or as setup executables (`-setup.exe`) using NSIS. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- The Distribute overview lists Windows distribution as Microsoft Store or a Windows installer. — [Tauri 2 Distribute](https://v2.tauri.app/distribute/)
- By default, `tauri build` automatically bundles the application for the configured formats. Build and bundle can be split with `--no-bundle` and a later `tauri bundle`. — [Tauri 2 Distribute](https://v2.tauri.app/distribute/)
- Config `bundle.targets` currently supports `deb`, `rpm`, `appimage`, `pacman`, `nsis`, `msi`, `app`, `dmg`, or `"all"`. Default is `"all"`. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- Bundle type `"nsis"` is the NSIS bundle (`.exe`); `"msi"` is the Microsoft Installer bundle (`.msi`). — [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- Default `bundle.windows.webviewInstallMode` is `{ "silent": true, "type": "downloadBootstrapper" }`. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- NSIS default install mode is current-user only, no Administrator required, installed under `%LOCALAPPDATA%`. `perMachine` installs system-wide and needs Administrator; `both` lets the user choose and still requires Administrator. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Tauri can cache WiX and NSIS tools. On Windows, if NSIS is not found, Tauri searches `PATH` and downloads NSIS. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/) (`useLocalToolsDir` and NSIS architecture notes)
- `tauri-action` can upload the unbundled executable via `uploadPlainBinary`, but says this requires Tauri v2, should be used with `--no-bundle`, and “ONLY ENABLE THIS IF YOU KNOW WHAT YOU’RE DOING since Tauri does NOT officially support a portable mode”, especially outside Windows. — [tauri-apps/tauri-action README](https://github.com/tauri-apps/tauri-action/blob/dev/README.md)
- Microsoft Store distribution currently still uses Tauri’s EXE or MSI installers; Store installers must be offline, handle auto-updates, be code signed, and use the WebView2 offline installer mode. — [Tauri 2 Microsoft Store](https://v2.tauri.app/distribute/microsoft-store/)
- Kanri’s `src-tauri/tauri.conf.json` sets `"bundle"."active": true` and `"targets": "all"`. Windows signing fields are `certificateThumbprint: null`, `digestAlgorithm: "sha256"`, `timestampUrl: ""`. There is no `tauri.windows.conf.json`. — local `src-tauri/tauri.conf.json`

### Inferences

- A default Kanri `tauri build` on Windows, with `"targets": "all"`, should produce both an NSIS setup `.exe` and an `.msi`, because those are the Windows members of `"all"`. Other `"all"` entries are Linux/macOS formats and are not produced on a Windows host.
- The unbundled `kanri.exe` is a build output of `--no-bundle`, not an officially supported portable distribution format. End users would also need WebView2 already installed, because the WebView2 bootstrapper is an installer feature.
- Because Kanri currently leaves signing unset, default Windows outputs would be unsigned NSIS and MSI packages that rely on the default `downloadBootstrapper` WebView2 mode.

### Gaps

- The current Tauri CLI HTML reference lists `--bundles` possible values as only `deb, rpm, pacman, appimage`. That list omits `nsis` and `msi`, even though the Windows Installer guide, Distribute guide, and config schema document those Windows formats. I am treating the CLI `--bundles` help text as incomplete or stale relative to the rest of the v2 docs, and I did not run `pnpm tauri build --help` locally to confirm the installed CLI 2.11.4 help output.
- Official docs do not describe a supported “portable zip of kanri.exe” workflow.

---

## What does `tauri build` / `pnpm tauri build` require before the Rust/Tauri step (`pnpm generate` or frontend build)?

### Takeaway

`tauri build` embeds whatever is already in `frontendDist` and only runs `beforeBuildCommand` first. Tauri’s Nuxt guide expects `beforeBuildCommand` to be `pnpm generate`. This Kanri checkout instead points `frontendDist` at `../.output/public` and sets `beforeBuildCommand` to `pnpm build:agent-helper`, so `pnpm generate` must be run before `pnpm tauri build`.

### Cited Findings

- `tauri build` builds in release mode and generates bundles. It uses `build.frontendDist`, runs `build.beforeBuildCommand` (usually the frontend build into `frontendDist`), and runs `build.beforeBundleCommand` before bundling. — [Tauri 2 CLI reference](https://v2.tauri.app/reference/cli/)
- `beforeBuildCommand` is a shell hook run before `tauri build` kicks in. `frontendDist` is the path to application assets; a relative path is embedded in the binary, and Tauri looks for `index.html`. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- Tauri’s configuration guide says frontend production assets are usually produced by a package.json build script hooked through `beforeBuildCommand`. — [Tauri 2 Configuration Files](https://v2.tauri.app/develop/configuration-files/)
- Tauri’s Nuxt guide (accurate as of Nuxt 4.2) requires SSG with `ssr: false`, default `frontendDist` `../dist`, and compile with `nuxi build`. The pnpm example sets `"beforeBuildCommand": "pnpm generate"`. — [Tauri 2 Nuxt guide](https://v2.tauri.app/start/frontend/nuxt/) (last updated Dec 16, 2025)
- Official GitHub pipeline docs say: install frontend dependencies and, if not configured as `beforeBuildCommand`, run the web app’s build script, then run `tauri-action` / `tauri build`. — [Tauri 2 GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/)
- Kanri `tauri.conf.json` sets `"beforeDevCommand": "pnpm dev"`, `"beforeBuildCommand": "pnpm build:agent-helper"`, `"frontendDist": "../.output/public"`, `"devUrl": "http://localhost:3000"`. — local `src-tauri/tauri.conf.json`
- Kanri `package.json` defines `"generate": "nuxt generate"` and `"build:agent-helper": "pnpm --filter kanri-agent-helper build"`. — local `package.json`
- Kanri `nuxt.config.ts` sets `ssr: false`. — local `nuxt.config.ts`
- Kanri `CLAUDE.md` and `README.md` both instruct: run `pnpm generate` first, then `pnpm tauri build`. `CLAUDE.md` states Tauri does not run the frontend generate step. — local `CLAUDE.md`, `README.md`
- Kanri’s release workflow runs `pnpm install --frozen-lockfile`, then `pnpm generate`, then `tauri-apps/tauri-action@v0`. PR Tauri tests also run `pnpm generate` before `tauri-action`. — local `.github/workflows/release.yml`, `.github/workflows/test_tauri.yml`
- `pnpm tauri build` also builds the agent helper because that is the current `beforeBuildCommand`. The helper is an esbuild Node bundle (`agent-helper/dist/kanri-agent.js`), not a Tauri sidecar (`externalBin` is empty). — local `package.json`, `agent-helper/package.json`, `src-tauri/tauri.conf.json`
- Kanri’s agent relay is Unix-only and is not built on Windows (`[target."cfg(unix)".dependencies]`). — local `src-tauri/Cargo.toml`

### Inferences

- For any Windows path (native Windows, VM, GitHub `windows-latest`, or macOS NSIS cross-compile), the frontend step is the same and is host-agnostic: `pnpm install` and `pnpm generate` must populate `.output/public` before the Tauri/Rust compile.
- Relying on Kanri’s current `beforeBuildCommand` alone would build the agent helper and then try to embed `.output/public`. If generate was never run, the Windows build would package missing or stale frontend assets.
- Official Tauri Nuxt docs still show `frontendDist: "../dist"`. Kanri’s Nuxt 4 generate output is `.output/public`; that local path, not Tauri’s default Nuxt example path, is what the Windows build must satisfy.
- Cross-compiling from macOS still needs the same generate step on the Mac; only the Rust/NSIS stage changes.

### Gaps

- I did not inspect a generated `.output/public` tree or confirm that `nuxt generate` currently succeeds in this checkout.
- I did not verify whether a missing `.output/public` makes current Tauri CLI 2.11.4 fail immediately or produce a broken binary.

---

## What GitHub Actions / official Tauri action recipes exist for Windows artifacts, including `tauri-apps/tauri-action`?

### Takeaway

The official Tauri 2 recipe is a matrix that includes `windows-latest` with empty `args`, then `tauri-apps/tauri-action`. Current docs use `tauri-action@v1`; the latest action release on 2026-12-25 is `action-v1.0.1`. Kanri’s release workflow already builds Windows this way, but still pins `tauri-action@v0`.

### Cited Findings

- Tauri’s GitHub distribution guide shows how to use `tauri-action` to build and upload the app. The example workflow builds Windows x64, Linux x64, Linux Arm64, macOS x64, and macOS Arm64. Windows uses `platform: 'windows-latest'` and `args: ''`. — [Tauri 2 GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/) (last updated Nov 28, 2026)
- That official example checks out the repo, installs Linux deps only on Ubuntu, sets up Node LTS, installs Rust stable, caches Rust artifacts, installs frontend dependencies, and if `beforeBuildCommand` is not configured, comments that the frontend may need to be built in that install step. It then runs `tauri-apps/tauri-action@v1`. — [Tauri 2 GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/)
- The official example is triggered by pushes to `release`, matching Kanri. The action can create a git tag and GitHub release from the app version. — [Tauri 2 GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/)
- `tauri-action` “builds your Tauri application as a native binary for macOS, Linux and Windows and optionally upload[s] it to a GitHub Release.” If `tagName`, `releaseName`, and `releaseId` are omitted, it can build without uploading release assets. `args` can pass extra `tauri build` flags such as `--target`. — [tauri-action README](https://github.com/tauri-apps/tauri-action)
- Latest `tauri-action` GitHub release at research time: `action-v1.0.1`, published 2026-12-17. — [tauri-action releases/latest](https://github.com/tauri-apps/tauri-action/releases/tag/action-v1.0.1)
- GitHub-hosted runner docs list `windows-latest`, `windows-2025`, `windows-2025-vs2026`, and `windows-2022` as x64 Windows labels, and `windows-11-arm` / `windows-11-vs2026-arm` as arm64 Windows labels. — [GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- `actions/runner-images` currently maps `windows-latest`, `windows-2025`, or `windows-2025-vs2026` to the Windows Server 2025 VS 2026 image. The image readme reports Node 22.24.0, Rust 1.100.1, Visual Studio Enterprise 2026, WiX Toolset 3.14.1.8722, and Windows SDK 10.0.26100.0. pnpm and NSIS are not listed as preinstalled. An older Windows2025 readme still shows Visual Studio Enterprise 2022; `windows-latest` now points at the VS 2026 image. — [runner-images README](https://github.com/actions/runner-images); [Windows2025-VS2026-Readme.md](https://github.com/actions/runner-images/blob/main/images/windows/Windows2025-VS2026-Readme.md)
- Kanri `.github/workflows/release.yml` triggers on push to `release`, includes `windows-latest` with `args: ""`, uses Node `lts/*`, `dtolnay/rust-toolchain@stable`, `pnpm install --frozen-lockfile`, `pnpm generate`, then `tauri-apps/tauri-action@v0` to create a draft GitHub release. Windows needs no extra apt packages in that workflow. — local `.github/workflows/release.yml`
- Kanri `.github/workflows/test_tauri.yml` currently builds only on `ubuntu-22.04`; it does not compile Windows on PRs. — local `.github/workflows/test_tauri.yml`
- Tauri’s signing guide includes a GitHub Actions recipe that imports a Windows `.pfx` from secrets on `windows-latest` before the build. Kanri’s release workflow has no such signing step. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/); local `release.yml`
- GitHub warns that Actions usage has billing/limits; public-repo standard runners are free, private-repo runners consume included minutes. — [Tauri 2 GitHub pipelines](https://v2.tauri.app/distribute/pipelines/github/); [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)

### Inferences

- From this Mac, the lowest-friction official way to get a Windows Kanri artifact is to run the existing release workflow on a Windows runner, or a similar `windows-latest` job that installs pnpm, runs `pnpm generate`, and invokes Tauri. That path matches Tauri’s “prefer CI over cross-compile” guidance.
- Because the VS 2026 runner image already includes Visual Studio, Windows SDK, Rust, Node, and WiX, a Windows CI job mainly needs checkout, Node/pnpm, frontend generate, and Tauri. NSIS is not listed on the image; Tauri’s bundler can download NSIS on Windows if needed.
- Kanri’s current workflow does not show a `pnpm/action-setup` step, while the Windows image readme does not list pnpm. A successful Kanri Windows CI run therefore depends on pnpm being otherwise available (for example via Corepack or a prior local convention). I did not inspect a live Actions log.
- `windows-latest` is x64. An ARM64 Windows Kanri build would need `windows-11-arm` or a Windows ARM64 machine, not the default Tauri example matrix.
- Kanri’s workflow still uses `tauri-action@v0` while current Tauri docs use `@v1`. Both are action major lines; this research did not compare their Windows artifact behavior.

### Gaps

- I did not open a recent Kanri GitHub Release to list the actual Windows asset filenames currently published.
- I did not confirm whether Kanri’s GitHub-hosted `windows-latest` jobs currently succeed, or whether pnpm is available on those runners without an extra setup step.
- Official Tauri GitHub docs do not include a Windows ARM64 job in the main example matrix.

---

## What architecture targets matter (`x86_64-pc-windows-msvc` vs `aarch64-pc-windows-msvc`), and what are the current official recommendations?

### Takeaway

The default and primary Windows target is the host architecture’s MSVC triple, which for typical 64-bit Windows CI is `x86_64-pc-windows-msvc`. ARM64 Windows uses `aarch64-pc-windows-msvc` and extra MSVC ARM64 build tools on a Windows host. Tauri officially supports MSVC, not GNU. 32-bit `i686-pc-windows-msvc` remains documented but is a secondary target.

### Cited Findings

- Tauri CLI compiles using the machine’s architecture by default; on a 64-bit machine it produces 64-bit applications. `--target i686-pc-windows-msvc` is the documented 32-bit path after `rustup target add i686-pc-windows-msvc`. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- For ARM64 on Windows, Tauri says to install the Visual Studio “C++ ARM64 build tools” (docs still give the VS2022 example name “MSVC v143 - VS 2022 C++ ARM64 build tools (Latest)”), then `rustup target add aarch64-pc-windows-msvc`, then `tauri build --target aarch64-pc-windows-msvc`. The NSIS installer itself remains x86 and runs on ARM via emulation; the app binary is native ARM64. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Tauri Windows prerequisites say the MSVC default host triple should be `x86_64-pc-windows-msvc`, `i686-pc-windows-msvc`, or `aarch64-pc-windows-msvc` depending on the machine. — [Tauri 2 Prerequisites](https://v2.tauri.app/start/prerequisites/)
- Tauri’s macOS/Linux cross-compile example assumes 64-bit Windows and uses `x86_64-pc-windows-msvc`. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- rustc: `x86_64-pc-windows-msvc` is 64-bit MSVC, Windows 10+ / Server 2016+, Tier 1 with host tools. `aarch64-pc-windows-msvc` is ARM64 Windows MSVC, Tier 1 with host tools. `i686-pc-windows-msvc` is 32-bit MSVC, Tier 1 without host tools. — [rustc platform support](https://doc.rust-lang.org/rustc/platform-support.html); [rustc `*-pc-windows-msvc`](https://doc.rust-lang.org/rustc/platform-support/windows-msvc.html)
- rustc also lists GNU Windows targets such as `x86_64-pc-windows-gnu`, but Tauri’s Windows cross-compile docs say Tauri officially only supports the MSVC Windows target. — [rustc platform support](https://doc.rust-lang.org/rustc/platform-support.html); [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- rustup recommends the MSVC ABI for most Windows purposes. — [The rustup book: Windows](https://rust-lang.github.io/rustup/installation/windows.html)
- GitHub `windows-latest` is x64. Separate labels exist for Windows 11 arm64. — [GitHub-hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners)
- Kanri’s release matrix builds Windows with `args: ""` on `windows-latest`, so it uses the runner’s default x64 architecture. Extra Apple targets in that workflow are macOS-only. — local `.github/workflows/release.yml`
- Kanri README says Windows, macOS, and Linux builds support “only more recent versions of the respective operating systems.” — local `README.md`

### Inferences

- For “a build that can run on Windows computers” from this Mac, the target that matters first is `x86_64-pc-windows-msvc`. That is what `windows-latest` produces with empty `args`, and what Tauri’s macOS cross-compile recipe documents.
- `aarch64-pc-windows-msvc` matters only if Windows-on-ARM users must run a native ARM64 Kanri. Official Tauri docs describe that build on a Windows host with ARM64 MSVC tools. x64 Kanri can still run on many ARM Windows machines via emulation, but that is not the same as a native ARM64 build; Tauri’s ARM note is specifically that the NSIS installer is x86-emulated while the app can be native ARM64.
- 32-bit Windows is documented by Tauri and rustc, but rustc lists i686 MSVC as Tier 1 without host tools, and Kanri’s README already limits support to recent OS versions. It is not the current recommended default.
- GNU Windows targets are available from rustup, but they are outside Tauri’s official Windows support statement.

### Gaps

- Tauri’s ARM64 instructions still cite VS2022 component names; I did not find an updated VS2026 ARM64 component string in the current Windows Installer page.
- I found no Kanri-specific statement about Windows ARM64 support beyond the generic “Windows” availability claim.
- Official docs do not say whether an x64 Kanri NSIS installer is the intended artifact for Windows ARM users.

---

## Are there official notes about building unsigned Windows binaries, SmartScreen, and WebView2 bootstrapper/offline installer options?

### Takeaway

Unsigned Windows builds are possible and runnable if the user bypasses warnings, but official Tauri and Microsoft docs say downloaded unsigned apps trigger SmartScreen, unsigned reputation does not carry across versions, and Windows 11 Smart App Control can block unknown unsigned apps. Tauri installers default to downloading the WebView2 bootstrapper; offline and fixed-runtime modes exist and greatly increase installer size.

### Cited Findings

- Tauri: code signing is required on Windows to list in the Microsoft Store and to prevent a SmartScreen warning that the app is not trusted, when downloaded from the browser. Signing is not required to execute the app if the user ignores SmartScreen or did not download via the browser. Exception: Windows 11 with Smart App Control on blocks unknown unsigned apps even if they were not downloaded from the browser; users cannot allow a single app, only turn Smart App Control off entirely. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/) (last updated Oct 27, 2026)
- Tauri: since 2024, EV certificates no longer get immediate SmartScreen reputation. EV and OV now build reputation the same way; a newly signed release can still warn. Signing every release with the same certificate lets reputation carry across releases. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Tauri’s OV certificate tutorial applies only to OV certificates acquired before June 1, 2023. Newer OV/EV certificates should follow the issuer’s docs or Tauri’s custom `signCommand`. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Tauri documents Azure Key Vault + relic, Azure Artifact Signing via `artifact-signing-cli`, and a generic `signCommand`. Default signing uses the certificate thumbprint in `tauri.conf.json` and `signtool` on Windows. — [Tauri 2 Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Microsoft SmartScreen evaluates publisher reputation and file-hash reputation. Unsigned files must rebuild reputation for every new version. A valid OV/EV certificate can still warn until reputation accumulates; unsigned files show “Windows protected your PC” and require “Run anyway” unless enterprise policy blocks continuation. Self-signed certificates behave like no signature. Store apps are re-signed by Microsoft and are not subject to SmartScreen download warnings. — [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- Microsoft: on Windows 11, Smart App Control may supersede SmartScreen Application Reputation and will block execution of unsigned files unless the file has positive reputation; those checks apply to all executables, not only internet downloads. — [SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- Smart App Control allows apps only if Microsoft’s intelligence service predicts they are safe, or if they are signed by a CA in the Trusted Root Program. Unknown unsigned code is blocked by default in enforcement mode. — [Smart App Control overview](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview)
- Tauri WebView2 installer modes:
  - `downloadBootstrapper` (default): needs internet, +0 MB, runs the bootstrapper if the runtime is missing. Not recommended for Windows 7 MSI distribution.
  - `embedBootstrapper`: needs internet, ~1.8 MB, better Windows 7 MSI support.
  - `offlineInstaller`: no internet, ~127 MB.
  - `fixedVersion` / config type `fixedRuntime`: no internet, ~180 MB, embeds a fixed WebView2 version.
  - `skip`: no internet, +0 MB, not recommended; the app will not work if WebView2 is missing.
  — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Config default is `webviewInstallMode: { silent: true, type: "downloadBootstrapper" }`. For updater bundles, Tauri uses `DownloadBootstrapper`. `minimumWebview2Version` can force an update if the installed runtime is older. — [Tauri 2 config reference](https://v2.tauri.app/reference/config/)
- Tauri notes that on Windows 10 April 2018+ and Windows 11, WebView2 is distributed as part of the OS. — [Tauri 2 Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Microsoft: Evergreen bootstrapper is about 2 MB and downloads the matching runtime; the Standalone Installer is the offline Evergreen installer. Fixed Version binaries are over 250 MB. — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- Microsoft Store submissions must use Tauri’s offline WebView2 installer mode. — [Tauri 2 Microsoft Store](https://v2.tauri.app/distribute/microsoft-store/)
- Kanri currently sets `certificateThumbprint` to `null` and does not set `webviewInstallMode`, so it inherits Tauri’s unsigned default signing state and default `downloadBootstrapper`. — local `src-tauri/tauri.conf.json`; defaults from [config reference](https://v2.tauri.app/reference/config/)

### Inferences

- A first Windows Kanri build from this Mac, whether via CI or NSIS cross-compile, can be unsigned. Users on ordinary Windows 10/11 can often run it after a SmartScreen prompt, but browser-downloaded unsigned installers will be treated as unrecognized, and Windows 11 devices with Smart App Control in enforcement may refuse to run them.
- Leaving the default WebView2 mode is appropriate for typical online Windows 10/11 users and keeps the installer small. Offline PCs need `offlineInstaller` or a fixed runtime. Microsoft’s Fixed Version size (“over 250 MB”) is larger than Tauri’s “~180 MB” installer-size note; both sources agree the fixed runtime is a large embed.
- Kanri’s empty `timestampUrl` and null thumbprint mean a later signing setup still needs a real certificate, digest, and timestamp configuration; the current `"sha256"` digest alone does not sign anything.

### Gaps

- I did not download a current Kanri Windows release asset to confirm whether published 0.8.2 Windows installers are signed.
- Tauri and Microsoft disagree on the exact Fixed Version size impact (~180 MB vs over 250 MB). I did not measure a Kanri installer.
- I found no Kanri-specific SmartScreen or WebView2 documentation beyond Tauri defaults in `tauri.conf.json`.
