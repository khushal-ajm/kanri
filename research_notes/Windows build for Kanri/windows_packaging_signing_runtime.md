# Windows packaging, signing, distribution, and runtime for a Kanri desktop build

Research date: 2026-12-25. Scope: shipping a usable Windows build of this Kanri checkout (`/Users/khushal/code-playground/kanri`) from a macOS host. No application source was modified. Claims below are taken from first-party docs and repo files.

## What do Windows users need installed (especially WebView2) to run a Tauri 2 Kanri app, and how can the installer embed or bootstrap that runtime?

### Takeaway
A production Kanri window on Windows is rendered by the Microsoft Edge WebView2 Runtime, not by the Edge browser. Windows 11 includes the Evergreen Runtime; most Windows 10 machines already have it, but some do not, so a usable installer must detect and install it. This checkout leaves Tauri’s default WebView2 mode in place (`downloadBootstrapper`), which keeps the installer small and requires internet on first install if the runtime is missing.

### Cited Findings
- Tauri uses Microsoft Edge WebView2 to render content on Windows. WebView2 is already installed on Windows 10 from version 1803 onward and later Windows versions. — [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/)
- A production WebView2 app can only use the WebView2 Runtime as the backing web platform, not Microsoft Edge Stable. Edge is not guaranteed to be present on every device. — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- The Evergreen WebView2 Runtime is included as part of Windows 11. The vast majority of Windows 10 devices already have it; a small number do not, so apps should still handle the missing-runtime case. — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- Presence can be detected from registry `pv` values under `HKEY_LOCAL_MACHINE\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` and `HKEY_CURRENT_USER\Software\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}` on 64-bit Windows, or via `GetAvailableCoreWebView2BrowserVersionString`. — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- Microsoft’s online Evergreen deploy path uses a ~2 MB bootstrapper (`MicrosoftEdgeWebview2Setup.exe /silent /install`). Offline deploy uses the architecture-specific Standalone Installer (`MicrosoftEdgeWebView2RuntimeInstaller{X64/X86/ARM64}.exe /silent /install`). — [Distribute your app and the WebView2 Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
- Tauri Windows installers by default download and run the WebView2 bootstrapper if the runtime is not installed. Alternatives: `embedBootstrapper` (~1.8 MB, still needs internet), `offlineInstaller` (~127 MB, no internet), `fixedVersion`/`fixedRuntime` (~180 MB, pins a runtime), or `skip` (app will not work without a preinstalled runtime). — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- On Windows 10 (April 2018 / 1803 or later) and Windows 11, Tauri’s installer docs state the WebView2 runtime is distributed as part of the operating system. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Tauri’s default `WebviewInstallMode` is `DownloadBootstrapper { silent: true }`. — [tauri-utils config.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/config.rs)
- This checkout’s `src-tauri/tauri.conf.json` sets only `certificateThumbprint`, `digestAlgorithm`, and `timestampUrl` under `bundle.windows`. It does not set `webviewInstallMode`, so the Tauri default applies. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Tauri’s MSI template searches the same WebView2 registry keys and, in download-bootstrapper mode, downloads `https://go.microsoft.com/fwlink/p/?LinkId=2124703` and runs the bootstrapper when the runtime is missing. — [tauri-bundler MSI template](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/msi/main.wxs)
- Tauri’s NSIS template includes `webview2.nsh` and the configured install mode. — [tauri-bundler NSIS template](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi)
- Tauri can instruct the installer to verify a minimum WebView2 version via `bundle.windows.minimumWebview2Version`. This checkout does not set that key. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Kanri’s CSP allows local asset URLs (`asset:` and `http://asset.localhost`) and IPC (`ipc:` / `http://ipc.localhost`). Those schemes are served by the Tauri/WebView2 host, so the runtime is required for the UI, not only for “a browser engine.” — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Kanri’s README says the app is available for Windows, macOS, and Linux, “only supporting more recent versions of the respective operating systems.” — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Tauri’s default Windows MSVC build statically links the Visual C++ runtime (`build.windows.staticVCRuntime` defaults to `true`). Bundling VC runtime DLLs (`bundle.windows.bundleVCRuntime`) defaults to `false`. This checkout does not override either key. — [tauri-utils config.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/config.rs); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Upstream 0.8.2 Windows installer sizes are small (`kanri_0.8.2_x64-setup.exe` 3,135,452 bytes; `kanri_0.8.2_x64_en-US.msi` 4,505,600 bytes), which is consistent with not embedding the ~127 MB offline WebView2 installer or a ~180 MB fixed runtime. — [GitHub release app-v0.8.2](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)

### Inferences
- A Windows 10 1803+ or Windows 11 user who already has WebView2 can typically launch Kanri after installing with the default Tauri installer. A machine missing WebView2 needs internet during install unless the build is switched to `offlineInstaller` or `fixedRuntime`.
- Because Kanri is described as offline-first, the default `downloadBootstrapper` mode is a distribution mismatch for air-gapped PCs: the app itself needs no network, but first install may.
- Shipping a portable `kanri.exe` without an installer also requires WebView2 already present, because only the MSI/NSIS packages bootstrap the runtime.
- Users should not be told to install Microsoft Edge as a substitute for the WebView2 Runtime.

### Gaps
- This research did not inspect an actual Windows machine to confirm whether a given target PC already has WebView2.
- Tauri’s Windows 7 notes exist, but Kanri’s README only claims “more recent” OS versions; no Kanri source states a minimum Windows build.
- Whether a particular corporate image has disabled WebView2 updates was not checked.

## What signing and SmartScreen realities apply to an unsigned vs signed NSIS/MSI build? What certificates are typically required, and what happens if the build is unsigned?

### Takeaway
Signing is not required for a user to run a Windows Kanri binary, but unsigned downloads commonly trigger SmartScreen, and Windows 11 Smart App Control can block unknown unsigned apps even when they were not downloaded in a browser. A Trusted Root Program code-signing certificate (OV, Azure Artifact Signing, or EV) identifies the publisher; since 2024, EV no longer grants instant SmartScreen bypass. This checkout is configured unsigned.

### Cited Findings
- Tauri: code signing is required to list in the Microsoft Store and to prevent a SmartScreen warning that the application is not trusted. It is not required to execute the application if the user ignores the SmartScreen warning or does not download via the browser. — [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Exception: Windows 11 with Smart App Control on blocks unknown unsigned apps even if they were not downloaded from the browser; users cannot allow a single app, only turn Smart App Control off entirely. — [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Smart App Control in enforcement mode allows apps only if Microsoft app intelligence predicts they are safe, or if they are signed with a certificate from a CA in the Trusted Root Program. Unknown unsigned code is blocked by default. — [Smart App Control overview](https://learn.microsoft.com/en-us/windows/apps/develop/smart-app-control/overview)
- Microsoft Defender SmartScreen checks downloaded apps/installers against known-unsafe and well-known-file lists; a dangerous-type file that is not well-known gets a caution alert. — [Microsoft Defender SmartScreen](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
- Unsigned first download: SmartScreen warning “Windows protected your PC”; the user must choose “Run anyway.” Enterprise policy can prevent continuation entirely. Self-signed certificates behave like no signature for this purpose. — [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- Signed with a valid OV/EV certificate: users may still see an “unrecognized app” warning until reputation accumulates; the verified publisher name is displayed. — [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- Reputation uses publisher certificate reputation and file-hash reputation. Unsigned files start at zero reputation for every new version/hash. Signing every release with the same publisher identity lets certificate reputation carry across releases. — [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation); [Current status of Windows app distribution features](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/distribution-feature-status)
- Microsoft: there is no exact reputation threshold; it can take several weeks and hundreds of clean installs. There is no consumer mechanism to manually submit a file for SmartScreen reputation review. — [SmartScreen reputation for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- EV certificates no longer grant instant SmartScreen bypass. Microsoft updated Trusted Root Program requirements in 2024 and removed EV-specific OIDs. No certificate type (OV or EV) grants an immediate bypass. — [Current status of Windows app distribution features](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/distribution-feature-status); [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Microsoft Store MSIX distribution is re-signed by Microsoft and is not subject to SmartScreen download warnings. MSI/EXE submitted to the Store still must be Authenticode-signed by the publisher with a Trusted Root Program certificate; self-signed is not accepted. — [Code signing options for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)
- Typical non-Store options documented by Microsoft (page last updated 2026-11-10): Azure Artifact Signing ~$9.99/month (organizations: USA, Canada, EU, UK; individuals: USA and Canada only); OV certificates typically $150–300/year, worldwide; EV $400+/year, no longer recommended solely for SmartScreen; self-signed for dev/testing or managed enterprise trust; no signature is “not recommended for public distribution.” — [Code signing options for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options)
- As of June 2023, CA/Browser Forum rules require OV private keys to live on an HSM or hardware token. SSL certificates do not work for code signing. — [Code signing options for Windows app developers](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options); [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Tauri’s OV tutorial that stores a `.pfx` in the Windows cert store applies only to OV certificates acquired before 1 June 2023. Later OV/EV certificates should follow the issuer’s documentation, often via a custom `signCommand`. — [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- Tauri signs Windows binaries with `signtool.exe` by default. Config keys: `bundle.windows.certificateThumbprint`, `digestAlgorithm`, `timestampUrl`. GitHub Actions signing typically imports a base64 `.pfx` via secrets such as `WINDOWS_CERTIFICATE` and `WINDOWS_CERTIFICATE_PASSWORD`. Cross-compiled Windows installers from Linux/macOS must use a custom sign command because the default implementation only works on Windows. — [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/); [tauri-utils config.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/config.rs)
- Azure Artifact Signing / Azure Key Vault signing in Tauri is done through `bundle.windows.signCommand`, plus CI secrets such as `AZURE_CLIENT_ID`, `AZURE_CLIENT_SECRET`, and `AZURE_TENANT_ID`. — [Tauri Windows Code Signing](https://v2.tauri.app/distribute/sign/windows/)
- This checkout sets `"certificateThumbprint": null`, `"digestAlgorithm": "sha256"`, `"timestampUrl": ""`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Kanri’s FAQ states users may see an “unsafe” error because Kanri was not signed with a digital signing certificate, primarily because certificates cost money and the project does not generate revenue. It points users at VirusTotal and claims 0.8.2 had 0 detections. — [Kanri FAQ](https://www.kanriapp.com/getting-started/faq)
- The README documents unsigned-app handling only for Apple Silicon macOS (`xattr -cr`), not a Windows SmartScreen path. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- An unsigned NSIS `*-setup.exe` or MSI built from this checkout should be expected to show SmartScreen on consumer Windows when downloaded from a browser. On Windows 11 PCs with Smart App Control in enforcement mode, the same unsigned build may be blocked outright.
- Buying an EV certificate solely to silence first-download SmartScreen is no longer justified by Microsoft or Tauri documentation.
- A signed build would still likely warn until publisher/file reputation accumulates; signing is identity plus later reputation, not an instant “trusted” switch.
- Azure Artifact Signing is Microsoft’s cheaper CI-friendly option, but an individual developer outside the USA/Canada cannot use it and would need an OV certificate instead.
- Authenticode signing and Tauri updater signatures are different systems. This checkout has neither.

### Gaps
- Whether current upstream 0.8.2 Windows assets carry an Authenticode signature was not verified by inspecting the PE/MSI signatures; the FAQ and `certificateThumbprint: null` indicate they are unsigned.
- SmartScreen UI strings and exact click-paths can vary by Windows build and policy; this note records documented behavior, not a live Windows screenshot.
- SignPath Foundation eligibility for this specific project was not checked.

## Does this Kanri checkout include an updater, Windows installer config, or signing env vars? Check `src-tauri/tauri.conf.json`, capabilities, and workflows.

### Takeaway
This checkout has Windows bundling enabled (`targets: "all"`) and a `windows-latest` release job, but it has no Tauri updater plugin, no updater signing keys, no Authenticode certificate, and no Windows signing secrets in workflows. Windows installer behavior is therefore Tauri defaults: MSI plus NSIS, download-bootstrapper WebView2, unsigned.

### Cited Findings
- `bundle.active` is `true` and `bundle.targets` is `"all"`. On desktop, Tauri’s “all” set includes MSI and NSIS among other platform bundles. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [tauri-utils BundleType::all](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/config.rs)
- Product identity: `productName` `kanri`, `mainBinaryName` `kanri`, `identifier` `tech.trobonox.kanri`, version `0.8.2`. Icons include `icons/icon.ico`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Windows signing block is present but empty of credentials: `certificateThumbprint: null`, `digestAlgorithm: "sha256"`, `timestampUrl: ""`. macOS `signingIdentity` is also `null`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- `plugins` in `tauri.conf.json` is `{}`. There is no updater plugin configuration. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- `package.json` dependencies include Tauri plugins for autostart, dialog, fs, log, opener, os, and store. There is no `@tauri-apps/plugin-updater`. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- `src-tauri/Cargo.toml` depends on store, log, dialog, os, fs, opener, persisted-scope, autostart, single-instance, and window-state. There is no `tauri-plugin-updater`. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- Capabilities grant store, dialog, fs, log, autostart, window-state, and opener permissions. There is no updater permission. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json)
- `beforeBuildCommand` is `pnpm build:agent-helper`. `externalBin` is `[]`, so the helper is built but not declared as a Tauri sidecar. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Release workflow `.github/workflows/release.yml` runs on push to `release`, builds on `windows-latest` with empty `args`, then uses `tauri-apps/tauri-action@v0` with only `GITHUB_TOKEN`. There is no certificate import step and no `WINDOWS_CERTIFICATE` / `TAURI_SIGNING_*` env. The workflow first runs `pnpm generate`. Draft releases are created. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- PR Tauri tests run only on `ubuntu-22.04`, not Windows. Frontend PR tests also run only on Ubuntu. — [.github/workflows/test_tauri.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_tauri.yml); [.github/workflows/test_frontend.yml](/Users/khushal/code-playground/kanri/.github/workflows/test_frontend.yml)
- A repo-wide search of workflow/config files found no `WINDOWS_CERTIFICATE`, `TAURI_SIGNING_PRIVATE_KEY`, or updater plugin references in the shipping config. — grep of this checkout
- Tauri updater docs: Windows updater artifacts are the NSIS `*-setup.exe` and/or MSI plus `.sig` files; updater signing uses `TAURI_SIGNING_PRIVATE_KEY` / `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`, which is independent of Authenticode. On Windows the running app exits before the installer applies the update. — [Tauri Updater plugin](https://v2.tauri.app/plugin/updater/)
- CLAUDE.md: `pnpm generate` builds the frontend; `pnpm tauri build` builds the agent helper but does not run `pnpm generate`. Release CI therefore generates first, then builds. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)

### Inferences
- A Windows build from this tree will produce unsigned MSI and NSIS installers using Tauri defaults unless config is changed.
- Users update by downloading a new installer. There is no in-app updater, so Authenticode reputation, if later added, would apply to each newly downloaded installer/file hash, while unsigned updates restart hash reputation every release.
- CI can compile Windows artifacts without the requester owning a Windows compile machine, because the existing release workflow already uses `windows-latest`. That job currently produces unsigned installers.
- `timestampUrl: ""` is unused while `certificateThumbprint` is null; a real signing setup would need a timestamp URL from the certificate issuer.

### Gaps
- GitHub repository secrets were not listed; only workflow YAML was inspected. It is still true that the checked-in workflow does not reference Windows signing secrets.
- Whether a maintainer signs artifacts outside this repo after CI was not checked.

## Are there Windows-specific runtime gaps in Kanri, especially the agent relay which CLAUDE.md describes as Unix-only (`agent.sock`)? What would and would not work on Windows?

### Takeaway
Core Kanban UI, local store, dialogs, autostart, single-instance, and window-state are built to run on Windows. Agent access is explicitly not: the relay is compiled only on Unix, Settings hides the Agents section on Windows, and the helper’s default socket path has no Windows branch. A Windows build of this tree should be treated as a normal Kanri desktop app without MCP/agent control.

### Cited Findings
- CLAUDE.md: the relay (`src-tauri/src/agent_relay.rs`) is Unix only; it owns `agent.sock` (`agent-dev.sock` in debug) in the app data folder. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- `lib.rs` compiles `agent_relay` only under `#[cfg(unix)]`, starts it only under `#[cfg(unix)]`, and comments: “Agent access needs Unix sockets, so it does not start on Windows.” Release Windows builds also set `windows_subsystem = "windows"`. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/src/main.rs](/Users/khushal/code-playground/kanri/src-tauri/src/main.rs)
- `agent_relay.rs` imports `std::os::unix::fs::PermissionsExt`, `tokio::net::{UnixListener, UnixStream}`, binds with `std::os::unix::net::UnixListener`, and sets `0o600` permissions. — [src-tauri/src/agent_relay.rs](/Users/khushal/code-playground/kanri/src-tauri/src/agent_relay.rs)
- `Cargo.toml`: “The agent access relay listens on a Unix socket, so it is not built on Windows.” Tokio net/io is a `cfg(unix)` dependency only. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- ADR-0001: “Windows is unsupported until the socket is replaced or joined by a named pipe with restricted permissions.” — [docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md](/Users/khushal/code-playground/kanri/docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md)
- Frontend: `supportsAgentAccess()` returns `platform() !== "windows"`. The agent client plugin returns immediately when unsupported. Settings renders the Agents group only if `agentAccessSupported`. — [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts); [plugins/agentAccess.client.ts](/Users/khushal/code-playground/kanri/plugins/agentAccess.client.ts); [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue)
- E2E: on a stubbed Windows platform, Settings has no Agents heading and no Agent access switch. — [test/e2e/agent-settings.spec.ts](/Users/khushal/code-playground/kanri/test/e2e/agent-settings.spec.ts)
- Helper socket resolution: `KANRI_SOCKET` if set; otherwise macOS `~/Library/Application Support/tech.trobonox.kanri/agent.sock`, else `XDG_DATA_HOME` or `~/.local/share/.../agent.sock`. There is no Windows `%APPDATA%` branch. — [agent-helper/src/socket-path.ts](/Users/khushal/code-playground/kanri/agent-helper/src/socket-path.ts)
- The helper talks with Node `net.createConnection(socketPath)` and treats `ENOENT` / `ECONNREFUSED` / `ENOTSOCK` as “not listening.” — [agent-helper/src/kanri-socket.ts](/Users/khushal/code-playground/kanri/agent-helper/src/kanri-socket.ts)
- `nuxt.config.ts` exposes `agentHelperPath` as the build machine’s `agent-helper/dist/kanri-agent.js` path and notes the helper is not bundled. On a Windows install that path would still be the compile host path, which is irrelevant while agent UI is hidden, but it shows the helper is not a Windows runtime component of the installer. — [nuxt.config.ts](/Users/khushal/code-playground/kanri/nuxt.config.ts)
- Desktop plugins registered for non-mobile targets include autostart, single-instance, and window-state. Single-instance focuses the existing main window. Autostart uses `MacosLauncher::LaunchAgent` only as the macOS launcher argument; the plugin itself is a desktop dependency. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- Tauri documents autostart, single-instance, dialog, store, window-state, and persisted-scope as Windows-supported. — [Autostart](https://v2.tauri.app/plugin/autostart/); [Single Instance](https://v2.tauri.app/plugin/single-instance/); [Dialog](https://v2.tauri.app/plugin/dialog/); [Store](https://v2.tauri.app/plugin/store/); [window-state README](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/README.md); [persisted-scope README](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/persisted-scope/README.md)
- Shortcuts use Ctrl on Windows (`isMac()` is false). Help and sidebar labels switch to Ctrl. — [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts); [components/modal/Help.vue](/Users/khushal/code-playground/kanri/components/modal/Help.vue); [components/Sidebar.vue](/Users/khushal/code-playground/kanri/components/Sidebar.vue)
- Linux-only WebKitGTK env workarounds in `lib.rs` do not run on Windows. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)

### What would work on Windows (from source + plugin docs)
- Launching the installed app, creating/editing boards, cards, tags, themes, local JSON import/export, settings, autostart toggle, and persistence in `.kanri.dat`, provided WebView2 is present and the process can write the app data folder.
- Native open/save/message dialogs and the single-instance focus behavior.

### What would not work on Windows
- Agent/MCP access: no relay, no socket, Settings section hidden.
- Pointing an agent at `kanri-agent-helper` on Windows: even if Node ran the helper, this checkout’s default socket path is not the Windows Kanri data folder, and nothing is listening.
- Unix file-mode protection (`0o600`) and `agent.sock` files: those APIs are not compiled in.

### Inferences
- A Windows deliverable from this checkout is a Kanban app, not an agent-capable Kanri. Verification should not expect MCP tools to work.
- Building the helper during `tauri build` on Windows is a packaging leftover: `beforeBuildCommand` still runs `pnpm build:agent-helper`, but the helper is not an `externalBin` and agent UI is disabled.
- Public upstream 0.8.2 (published 2025-09-24) predates this tree’s agent-access work; a Windows build of *this* checkout is not identical to the currently published Windows installers.

### Gaps
- This research did not compile the crate for `x86_64-pc-windows-msvc`, so “the Windows target compiles” is inferred from `cfg(unix)` gating rather than from a successful Windows build log.
- Autostart’s Windows registry/startup-folder mechanism was not inspected beyond plugin registration and the Settings toggle.
- Background-image loading on Windows (`convertFileSrc` + asset scope `["/**/*"]`) was not executed; see the path/permission question.

## What file naming, path, and permission differences matter for Kanri's Tauri store (`.kanri.dat`), app data folder, and dialogs/plugins on Windows?

### Takeaway
On Windows, Kanri’s board data lives in Roaming AppData at `%APPDATA%\tech.trobonox.kanri\.kanri.dat`. That is a different root from the default per-user NSIS install directory (`%LOCALAPPDATA%\kanri`) and from WebView2/log data (`%LOCALAPPDATA%\tech.trobonox.kanri\...`). Dialogs return Windows paths; import/export then reads and writes those paths through the fs plugin, with persisted scopes. The leading-dot filename is valid on Windows; Unix “dotfile means hidden” rules do not apply the same way.

### Cited Findings
- Kanri opens one Tauri `LazyStore` at `.kanri.dat`. — [stores/tauriStore.js](/Users/khushal/code-playground/kanri/stores/tauriStore.js)
- Store plugin `resolve_store_path` resolves relative store paths against `BaseDirectory::AppData`. — [tauri-plugin-store store.rs](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/store/src/store.rs)
- Tauri `app_data_dir` is `data_dir() / bundle identifier`. On Windows, `data_dir` is `{FOLDERID_RoamingAppData}`. `local_data_dir` is `{FOLDERID_LocalAppData}`. On Windows and Linux, `app_local_data_dir` is also the default webview data directory. Logs on Windows are `{local_data_dir}/${bundle_identifier}/logs`. — [Tauri path desktop.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/path/desktop.rs); [Tauri logging plugin](https://v2.tauri.app/plugin/logging/)
- Kanri FAQ documents the Windows data file as `%appdata%\tech.trobonox.kanri\.kanri.dat` and says the location cannot currently be changed. — [Kanri FAQ](https://www.kanriapp.com/getting-started/faq)
- Identifier is `tech.trobonox.kanri`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Window-state plugin default file is `.window-state.json` under `app_config_dir`. On Windows, `config_dir` is also Roaming AppData, so that file sits beside `.kanri.dat` in `%APPDATA%\tech.trobonox.kanri\`. — [window-state lib.rs](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/window-state/src/lib.rs); [Tauri path desktop.rs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/path/desktop.rs)
- Default NSIS install mode is `currentUser`, which does not require Administrator and installs under a per-user directory. Tauri’s NSIS template sets current-user `$INSTDIR` to `$LOCALAPPDATA\${PRODUCTNAME}` and per-machine to Program Files. `productName` is `kanri`. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/); [tauri-utils NSISInstallerMode](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-utils/src/config.rs); [NSIS installer.nsi](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi)
- MSI template installs under Program Files (`PlatformProgramFilesFolder` / `INSTALLDIR` named from product name). — [MSI main.wxs](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/msi/main.wxs)
- NSIS uninstall can optionally delete `$APPDATA\${BUNDLEID}` and `$LOCALAPPDATA\${BUNDLEID}` when the user opts to delete app data. — [NSIS installer.nsi](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi)
- Dialog plugin returns filesystem paths on Linux, Windows, and macOS. `dialog:default` grants message, save, and open. Kanri import/export uses `open`/`save`, then `readTextFile`/`writeTextFile`. — [Tauri Dialog plugin](https://v2.tauri.app/plugin/dialog/); [dialog default.toml](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/dialog/permissions/default.toml); [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue)
- Capabilities include `dialog:default`, `dialog:allow-open`, `fs:default`, and unscoped `fs:allow-read` / `allow-write` / `allow-read-text-file` / `allow-write-text-file`. Tauri fs docs: a permission without an allow scope does not grant arbitrary paths; dialog-selected files also need scope. `tauri-plugin-persisted-scope` is initialized to save and restore fs/asset scopes. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json); [Tauri file-system plugin](https://v2.tauri.app/plugin/file-system/); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- `fs:default` grants recursive read of app-specific dirs and denies WebView data at `$APPLOCALDATA/EBWebView` on Windows. — [fs default.toml](https://github.com/tauri-apps/plugins-workspace/blob/v2/plugins/fs/permissions/default.toml)
- Asset protocol is enabled with scope `["/**/*"]`. Background images call `exists` then `convertFileSrc`. Tauri asset docs warn that overly Unix-shaped globs can fail to match resolved absolute paths, and that `requireLiteralLeadingDot` defaults differ by OS. Tauri’s fs scope sets `require_literal_leading_dot` default `false` on Windows and `true` on Unix. On Windows, path separators in patterns are rewritten to `\`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [composables/useBackgroundImage.ts](/Users/khushal/code-playground/kanri/composables/useBackgroundImage.ts); [Asset protocol scope](https://v2.tauri.app/security/asset-protocol/); [Tauri fs scope](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri/src/scope/fs.rs)
- Default export paths in Kanri use `./...json`, which is relative to the process working directory; the native save dialog still chooses the actual destination. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue)
- CLAUDE.md: writing `boards` straight to the Tauri store leaves Pinia stale; import ends in `router.go(0)`. That constraint is OS-independent but matters when verifying persistence after import on Windows. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)

### Inferences
- Expected Windows locations for a default per-user NSIS install:
  - Program files: `%LOCALAPPDATA%\kanri\kanri.exe`
  - Board/settings store: `%APPDATA%\tech.trobonox.kanri\.kanri.dat`
  - Window geometry: `%APPDATA%\tech.trobonox.kanri\.window-state.json`
  - Logs: `%LOCALAPPDATA%\tech.trobonox.kanri\logs`
  - WebView2 user data: under `%LOCALAPPDATA%\tech.trobonox.kanri\` (Tauri denies the webview `EBWebView` folder to the fs plugin)
- MSI install is typically per-machine under Program Files and usually needs elevation; NSIS default does not.
- Uninstalling without the “delete app data” option should leave `.kanri.dat` in Roaming AppData; a later reinstall of the same identifier should see the old boards. That is the persistence check after reinstall.
- `%APPDATA%` roaming matters on domain accounts: boards may follow a roaming profile, while WebView cache in Local AppData would not.
- Windows path separators and drive letters mean any hardcoded Unix path in docs or helper defaults will not locate Kanri data.

### Gaps
- This research did not list a real `%APPDATA%\tech.trobonox.kanri` directory on Windows.
- Whether asset-protocol pattern `/**/*` matches `C:\...` background-image paths on Windows was not executed. Tauri docs flag glob/absolute-path mismatches as a class of bug; this should be a verification step.
- Whether unscoped fs allow permissions plus dialog + persisted-scope succeed for import/export on Windows was not executed.
- MAX_PATH / long-path policy for deep background-image paths was not researched.

## What artifacts should be handed to Windows computers: setup.exe, .msi, portable exe, zip? What does upstream Kanri currently publish for Windows, if anything?

### Takeaway
Hand Windows users an installer, not a bare compile output. Upstream currently publishes two x64 Windows artifacts for 0.8.2: an NSIS `kanri_0.8.2_x64-setup.exe` and an MSI `kanri_0.8.2_x64_en-US.msi`. The official download page’s Windows button points at the MSI. There is no published portable zip or ARM64 Windows build.

### Cited Findings
- Tauri distributes Windows apps as WiX `.msi` or NSIS `-setup.exe`. MSI can only be created on Windows. NSIS can be cross-compiled from Linux/macOS with caveats and is “not tested as much”; Tauri says to use it only as a last resort if VMs or CI are unavailable. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Default `tauri build` on a 64-bit machine produces 64-bit apps. 32-bit and ARM64 require extra targets/toolchains. The NSIS installer itself remains x86 and runs on ARM via emulation; the app binary can be native ARM64. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- This checkout’s release matrix builds Windows on `windows-latest` with empty args, i.e. the runner’s native x64 target. It does not add `aarch64-pc-windows-msvc` or `i686-pc-windows-msvc`. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- GitHub-hosted `windows-latest` is an x64 Windows runner. As of this research, the runner-images table maps `windows-latest` to Windows Server 2025 x64 (`windows-2025` / `windows-2025-vs2026`). Separate ARM labels exist (`windows-11-arm`) and are not used by Kanri’s workflow. — [GitHub-hosted runners reference](https://docs.github.com/en/actions/reference/runners/github-hosted-runners); [actions/runner-images README](https://github.com/actions/runner-images/blob/main/README.md)
- Latest public GitHub release: `Kanri v0.8.2`, tag `app-v0.8.2`, published 2025-09-24, not a draft. Windows assets:
  - `kanri_0.8.2_x64-setup.exe` (3,135,452 bytes) — [download](https://github.com/kanriapp/kanri/releases/download/app-v0.8.2/kanri_0.8.2_x64-setup.exe)
  - `kanri_0.8.2_x64_en-US.msi` (4,505,600 bytes) — [download](https://github.com/kanriapp/kanri/releases/download/app-v0.8.2/kanri_0.8.2_x64_en-US.msi)
  No Windows zip, no portable exe, no ARM64/x86 Windows asset. `trobonox/kanri` latest-release API redirected to the same `kanriapp/kanri` release. — [GitHub API latest release](https://api.github.com/repos/kanriapp/kanri/releases/latest); [release page](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)
- Official download page “Download for Windows” links to the MSI, not the NSIS setup.exe. README recommends [kanriapp.com/download](https://kanriapp.com/download) and also points at GitHub releases. — [kanriapp.com/download](https://kanriapp.com/download); [README.md](/Users/khushal/code-playground/kanri/README.md)
- README: same downloads are on GitHub releases; Homebrew is macOS-only. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- MSI language suffix `_en-US` matches Tauri’s default WiX language `en-US`. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/); [release assets](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)
- `tauri build` also produces the raw `kanri.exe` under `src-tauri/target/.../release/`, but Tauri’s distribution docs present MSI/NSIS as the Windows distribution formats. Upstream does not publish that raw exe. — [Tauri Distribute overview](https://v2.tauri.app/distribute/); [release assets](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.2)
- CLAUDE.md: pushing to `release` triggers the release build. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)

### Inferences
- For ordinary Windows PCs, hand over `*-setup.exe` and/or `*_x64_en-US.msi` from a Windows (or `windows-latest`) build of this tree. Prefer the same pair upstream already ships.
- Prefer MSI if matching the official download page; prefer NSIS setup.exe if a per-user install without Administrator is required. Both still need WebView2 handling.
- Do not hand over a macOS `kanri.app` / `.dmg`, a Linux AppImage, or only `src-tauri/target/release/kanri` from the Darwin host.
- A zip of the raw exe is a poor default: no Start-menu shortcut, no WebView2 bootstrap, no uninstall entry, and SmartScreen still applies to the exe.
- This checkout’s version string is still `0.8.2`, but the tree contains agent-access code absent from the public 0.8.2 Windows downloads. A new Windows build of this tree should be labeled/distinguished from the September 2025 public installers if both will exist.
- Cross-compiling NSIS from the requester’s Mac is possible per Tauri, but it cannot produce MSI, is less tested, and still cannot be launched on macOS. CI `windows-latest` matches how upstream already builds Windows.

### Gaps
- Whether the official site also offers the NSIS exe behind a secondary link was not fully scraped beyond the primary Windows button href.
- Authenticode status of the published 0.8.2 MSI/EXE was not verified with `signtool` (no Windows host in this research).
- No Windows ARM64 Kanri artifact is published; whether current Kanri runs under x64 emulation on Windows ARM was not tested.

## What practical verification steps exist after a Windows build (install, launch, create a board, persist data) without requiring the requester to already have a Windows compile environment?

### Takeaway
The requester can stay on macOS for compilation by using a Windows CI runner or VM image that already has the Tauri Windows prerequisites, then copy the MSI/NSIS artifacts to a real Windows 10/11 PC for runtime checks. Runtime verification cannot be completed on macOS alone: WebView2, SmartScreen, NSIS/MSI install, and `%APPDATA%` persistence are Windows behaviors.

### Cited Findings
- Tauri: build Windows installers with `tauri build` on a Windows computer. MSI requires Windows because WiX runs only on Windows. Cross-compiling NSIS from macOS needs Homebrew NSIS, LLVM/`llvm-rc`, the `x86_64-pc-windows-msvc` target, and `cargo-xwin`, and is a last resort. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
- Windows development prerequisites: Microsoft C++ Build Tools (“Desktop development with C++”), WebView2, Rust MSVC toolchain, and VBSCRIPT optional feature if building MSI. — [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/)
- This repo’s Windows release path is: checkout, Node LTS, Rust stable, `pnpm install --frozen-lockfile`, `pnpm generate`, `tauri-action` on `windows-latest`. — [.github/workflows/release.yml](/Users/khushal/code-playground/kanri/.github/workflows/release.yml)
- Local documented production commands: `pnpm install`, `pnpm generate`, `pnpm tauri build`. `pnpm tauri dev` is the supported way to exercise real Tauri plugin behavior; browser `pnpm dev` cannot. — [README.md](/Users/khushal/code-playground/kanri/README.md); [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- CONTRIBUTING asks for manual testing of core CRUD on boards because the suite is not comprehensive. — [CONTRIBUTING.md](/Users/khushal/code-playground/kanri/CONTRIBUTING.md)
- Persistence location for the post-install check is `%appdata%\tech.trobonox.kanri\.kanri.dat`. — [Kanri FAQ](https://www.kanriapp.com/getting-started/faq)
- Unsigned builds can show SmartScreen; the FAQ already documents that class of Windows error. — [Kanri FAQ](https://www.kanriapp.com/getting-started/faq)
- Agent access must be absent on Windows Settings. — [test/e2e/agent-settings.spec.ts](/Users/khushal/code-playground/kanri/test/e2e/agent-settings.spec.ts); [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts)

### Practical verification sequence
These steps assume artifacts were produced on Windows CI/`windows-latest` or a Windows VM, then copied to a Windows test PC. They do not require the macOS requester to compile locally.

1. **Build off-Mac.** Use a Windows machine, VM, or GitHub Actions `windows-latest` with Node, pnpm, Rust MSVC, and C++ Build Tools. Run `pnpm install`, `pnpm generate`, `pnpm tauri build`. Confirm outputs exist:
   - `src-tauri/target/release/bundle/nsis/kanri_0.8.2_x64-setup.exe` (exact name follows product/version)
   - `src-tauri/target/release/bundle/msi/kanri_0.8.2_x64_en-US.msi`
   MSI build failure `failed to run light.exe` is the documented VBSCRIPT symptom. — [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/); [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
2. **Copy installers to Windows 10 1803+ or Windows 11 x64.** Do not try to launch them on macOS.
3. **Record SmartScreen / Smart App Control outcome** for the downloaded installer. Expect a warning for this unsigned checkout; note whether the tester can continue. Do not treat a warning as a compile failure. — [SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation); [Kanri FAQ](https://www.kanriapp.com/getting-started/faq)
4. **Install.** For NSIS default, expect a per-user install under `%LOCALAPPDATA%\kanri` without a mandatory Administrator prompt. For MSI, expect Program Files and likely elevation. If WebView2 is missing, the default installer needs internet to download the bootstrapper. — [Tauri Windows Installer](https://v2.tauri.app/distribute/windows-installer/)
5. **Confirm WebView2 if launch fails with a blank/missing-runtime error.** Check the Microsoft registry `pv` keys or install the Evergreen Runtime. — [WebView2 distribution](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution)
6. **Launch Kanri.** Confirm a native window titled Kanri appears (`windows_subsystem = "windows"` means no console). — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
7. **Create a board and a card.** Use Ctrl shortcuts, not ⌘. — [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts)
8. **Quit and relaunch.** Confirm the board and card remain. Confirm `%APPDATA%\tech.trobonox.kanri\.kanri.dat` exists and changed. — [Kanri FAQ](https://www.kanriapp.com/getting-started/faq); [stores/tauriStore.js](/Users/khushal/code-playground/kanri/stores/tauriStore.js)
9. **Import/export.** Export full JSON through the save dialog to a normal folder such as Documents; import it back. If this fails with a forbidden-path error, the fs/dialog scope path is the suspect. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [Tauri file-system plugin](https://v2.tauri.app/plugin/file-system/)
10. **Background image (optional but Windows-specific).** Set a board background from a `C:\...` image path and confirm it renders. — [composables/useBackgroundImage.ts](/Users/khushal/code-playground/kanri/composables/useBackgroundImage.ts)
11. **Settings.** Confirm Autostart is present and the Agents / Agent access section is absent. — [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue)
12. **Second launch.** Confirm single-instance focuses the existing window rather than opening a second process with a divergent store. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
13. **Uninstall/reinstall (optional).** Uninstall without deleting app data, reinstall, confirm boards remain. Then uninstall with app-data deletion if that checkbox is offered, and confirm `%APPDATA%\tech.trobonox.kanri` is removed for NSIS. — [NSIS installer.nsi](https://github.com/tauri-apps/tauri/blob/dev/crates/tauri-bundler/src/bundle/windows/nsis/installer.nsi)

### What the macOS requester can do without a Windows compile environment
- Trigger or wait for a `windows-latest` CI build, or use a hosted Windows VM that someone else provisioned.
- Download upstream 0.8.2 Windows installers only as a *runtime baseline* for “does Kanri run on this PC,” not as proof that *this* checkout builds.
- Prepare the verification checklist and a Windows test PC/VM. Runtime proof still needs Windows.

### What does not count as verification
- `pnpm generate` or Vitest/Playwright on macOS: those stub Tauri or never start WebView2.
- Cross-compiling an NSIS exe on the Mac and leaving it unrun.
- Wine/compatibility layers: not documented by Tauri or Kanri as a supported runtime.

### Inferences
- The minimum honest handoff is: Windows-built MSI and/or NSIS installer, plus a note that the build is unsigned, WebView2 is required, and agent access will not appear.
- CI compile success is necessary but not sufficient; install/launch/persist must be done on Windows.

### Gaps
- No Windows build or runtime test was executed for this research assignment.
- Whether the requester has access to any Windows PC, VM, or GitHub Actions minutes was not stated.
- Exact artifact filenames for a local `tauri build` of this tree were not observed; they are inferred from Tauri naming and the published 0.8.2 assets.
