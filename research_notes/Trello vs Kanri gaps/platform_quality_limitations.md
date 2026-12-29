# Platform quality, data, accessibility, i18n, performance, privacy, and known limitations: Trello vs Kanri

Research date: 22 December 2026. Kanri sources are this checkout (`package.json` / `src-tauri/tauri.conf.json` version **0.8.2**) plus public GitHub (`kanriapp/kanri`) and `kanriapp.com`. Trello sources are Atlassian Support, Trello developer docs, and related official pages fetched the same day. Where a page required JavaScript and could not be read, that is recorded as a gap.

This checkout has local work beyond the public 0.8.2 release (toast undo for deletes, comments, card links, agent access). Findings distinguish **this tree** from **upstream GitHub issues** when they differ.

---

## How does Trello handle accounts, cloud sync, backup, version history, and data export vs Kanri's local `.kanri.dat` store?

### Takeaway
Trello is an Atlassian-account cloud product: boards live on Trello servers, sync across devices while online, and export is a manual JSON/CSV download with plan limits. Kanri stores everything in one local `.kanri.dat` file, has no account and no built-in sync, and treats backup as a user-driven JSON export. Missing cloud backup is an intentional offline-first tradeoff; missing automatic local snapshots, a user-chosen data path, and version history are product gaps.

### Cited Findings
- Kanri README: “No internet connection or account needed.” “there will never be any cloud sync built in.” Future plan: save individual boards to different file paths so tools such as Syncthing are easier. Core features include “Offline data storage in one simple `.json` file” and “granular or full export for backups.” The project is “provided ‘AS IS’. Please make regular backups/exports to prevent any data loss.” — [Source](README.md) lines 9, 51–60, 73–74
- All Kanri data lives in one Tauri `LazyStore` file, `.kanri.dat`. — [Source](stores/tauriStore.js) line 27; [Source](CLAUDE.md) lines 46–47
- Official FAQ data locations: Windows `%appdata%\tech.trobonox.kanri\.kanri.dat`; Linux `/home/USER/.local/share/tech.trobonox.kanri/.kanri.dat`; macOS `${HOME}/Library/Application Support/tech.trobonox.kanri/`. The store location cannot currently be changed. — [Source](https://www.kanriapp.com/getting-started/faq)
- FAQ: collaboration/cloud sync is “planned, but only in an indirect way” via custom board locations (Nextcloud, NAS). “In the near future, it is not planned for Kanri to receive it’s own sync service.” — [Source](https://www.kanriapp.com/getting-started/faq)
- Boards autosave 100 ms after mutation via a deep subscribe; settings/theme/layout save on each setter. Import writes `boards` straight to the Tauri store, then `router.go(0)`. Old saved data has no migrations; new fields must be optional or backfilled. — [Source](CLAUDE.md) lines 48–57; [Source](stores/boards.ts) lines 580–600
- Full export writes boards, pins, theme, zoom, and several settings to a dated JSON file. Keys exported include `activeTheme`, `boards`, `pins`, `colors`, `agentAccessEnabled`, `lastCardNumber`, but **not** `locale` or `disableSpellcheck`. `agentAccessEnabled` is exported but never imported. — [Source](pages/import.vue) lines 131–194, 322–323; [Source](types/json-schemas.ts) lines 126–144
- Partial export/import: one board JSON; full import replaces everything. Import from Trello JSON, GitHub Projects, and KanbanElectron is supported. Trello import maps lists, cards, descriptions, checklists-as-subtasks, labels, due dates; closed lists are skipped. — [Source](pages/import.vue) lines 27–54, 238–330, 634–692
- Kanri Trello-import docs: imports board, columns, cards, description, sub-tasks, due date, tags. Does **not** import card activities, attachments, or other extra properties. — [Source](https://www.kanriapp.com/guides/import-from-trello/)
- Trello desktop apps “require an active internet connection and do not support offline syncing.” — [Source](https://support.atlassian.com/trello/docs/trello-desktop-apps/)
- If Trello loses the server connection, “any edits that you make to your Trello cards will not be synced or saved.” Users should reload after reconnecting. — [Source](https://support.atlassian.com/trello/docs/losing-connection-to-trello-servers/)
- Trello export: any board member can export a board as raw JSON. Premium Workspaces can export CSV. “It is not currently possible to import JSON or CSV formats to re-create a Trello board.” Board JSON includes the 1000 most recent actions (including comments). Premium Workspace admins can export all boards; optional “Include raw attachments” puts files in a ZIP; otherwise exports link to Trello-hosted attachments. Inbox cards cannot be exported until moved to a board. Third-party Power-ups exist for backup. — [Source](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- Trello has no generic import tool; options are paste, REST API, or third-party Power-ups. — [Source](https://support.atlassian.com/trello/docs/importing-data-into-trello/)
- Trello tracks description and title changes in the background; recovery of an overwritten description is via the card actions API (`GET /1/cards/[id]/actions?filter=updateCard:desc`), not a first-class UI history. — [Source](https://support.atlassian.com/trello/docs/recovering-the-description-or-card-title-that-was-changed/)
- Support article “Security, backup, and data” now only says the page moved to `https://www.trello.com/security`. — [Source](https://support.atlassian.com/trello/docs/security-backup-and-data/)
- Open Kanri issues request automatic backup, custom storage folders, and cloud-folder sync: #713 “Rudimentary backup”; #685 sync with Google Drive/Nextcloud; #301 / #761 custom data directory; #544 store boards in an external file. Tracking issue #924 is the data storage rewrite. — [Source](https://github.com/kanriapp/kanri/issues/713); [Source](https://github.com/kanriapp/kanri/issues/685); [Source](https://github.com/kanriapp/kanri/issues/924)

### Inferences
- **Intentional tradeoff:** no Kanri account, no vendor cloud, no automatic multi-device sync. Users own the file and must copy/export it themselves.
- **True gaps vs Trello’s operational model:** Trello keeps a server-side copy and (via the API) an action history. Kanri has no automatic snapshot of `.kanri.dat`, no in-app restore from a previous save, and no card/board version history. A disk failure, bad import, or “Delete all data” is recoverable only if the user already exported.
- README’s “one simple `.json` file” is slightly misleading: the live store is `.kanri.dat` (JSON via tauri-plugin-store, per the FAQ).
- Full export is incomplete relative to persisted settings (`locale`, `disableSpellcheck` are loaded/saved in `stores/settings.ts` but absent from `exportJSON`).
- Background image paths are absolute local paths; importing a board on another machine loses the background (documented troubleshooting). That is a data-portability gap, not a cloud-sync issue. — [Source](https://www.kanriapp.com/reference/troubleshooting/)

### Gaps
- `https://www.trello.com/security` did not render without JavaScript, so Trello’s own backup/retention/SLA wording on that page was not captured.
- No official Trello statement was found that Atlassian keeps user-restorable board snapshots beyond archive/close and the actions API.
- Whether Kanri’s `.kanri.dat` is written atomically (crash mid-save) is not documented in the files inspected.

---

## Does Kanri have undo, trash, board history, or recovery? Does Trello?

### Takeaway
This Kanri tree has short-lived toast undo for deleting cards and columns, but no trash, no board-delete undo, no comment undo, and no history. Trello has archive/close as a recoverable holding area, a limited Z-key undo that cannot reverse deletion, and API-level recovery of old descriptions. Kanri’s missing archive/trash is a real recovery gap; Trello’s undo is also incomplete.

### Cited Findings
- This tree: deleting a card, all cards in a column, or a column offers Undo on a toast until the message goes away. Restore uses `restoreCards` / `restoreColumn`. Comments have no undo, so delete asks first. Board delete confirms with “This cannot be undone.” — [Source](pages/kanban/[id].vue) lines 572–658, 702–714; [Source](i18n/locales/en.json) lines 19, 51; [Source](stores/boards.ts) lines 155–157, 367–380, 472
- Toast host shows one message at a time; a new toast replaces the current one, so an earlier undo can disappear. — [Source](composables/useToast.ts) lines 33–37; [Source](components/ToastHost.vue)
- Home-page board delete also has no undo path after confirm. — [Source](pages/index.vue) lines 30–36
- Settings “Delete all data” calls `store.reset()`. — [Source](stores/settings.ts) lines 109–113; [Source](pages/settings.vue) lines 155–161
- If boards fail to load, the UI is blocked: “Nothing has been changed or deleted.” Retry reloads the window. Saves are refused while `loadFailed` is set. — [Source](layouts/default.vue) lines 35–44, 62–63, 89–90; [Source](stores/boards.ts) lines 54–55, 87–98
- Save failure is logged (`console.error`) with a comment “Consider user notification or rollback strategy”; autosave failure is also only logged. — [Source](stores/boards.ts) lines 121–124, 596
- Upstream issue #938 (open): “Feature request: Enable undo.” User cannot undo text delete; autosave means closing the app does not revert. — [Source](https://github.com/kanriapp/kanri/issues/938)
- Trello undo: Z undoes, Shift+Z redoes, own actions only. Undoable card actions listed: join/leave, add/remove member, move, add/remove label, archive/unarchive, rename, update description, set due date. “Deleting something in Trello is a permanent action. Undo cannot reverse deletion of a card, list, label, custom field, etc.” — [Source](https://support.atlassian.com/trello/docs/undoing-an-action-in-trello/)
- Trello archive: archived cards stay archived indefinitely and can be restored from Archived items. Delete is only available after archive and is permanent. Archived items are not loaded when the board opens, which “will improve performance on large boards.” — [Source](https://support.atlassian.com/trello/docs/archiving-and-deleting-cards/)
- Trello close board: closed boards are hidden, not deleted, and can be reopened. Permanent delete is only after close and “deleted boards cannot be recovered.” — [Source](https://support.atlassian.com/trello/docs/closing-a-board/); [Source](https://support.atlassian.com/trello/docs/deleting-a-board/); [Source](https://support.atlassian.com/trello/docs/reopening-a-closed-board/)
- Card schema has no archive flag. — [Source](types/kanban-types.d.ts)

### Inferences
- This checkout’s delete-toast undo is a local improvement; public issue #938 shows upstream users still experience missing undo, especially for text.
- Kanri has **no trash/archive**. After the toast expires, a deleted card is gone unless the user has an export. Trello’s archive is the main recovery path.
- Neither product offers a user-facing version history comparable to a document editor. Trello’s action log is stronger than Kanri’s (Kanri stores no field-level history).
- Board deletion in both products is permanent after confirmation (Trello requires close first).

### Gaps
- Whether native text-field undo (OS/WebView) works inside Kanri card descriptions was not tested in a running app.
- Trello’s full shortcut list (`?` overlay / `trello.com/shortcuts`) was not fully extracted; only the Support “commonly used” list and undo article were read.

---

## What accessibility support does Trello document (WCAG, screen readers, keyboard) vs what Kanri implements?

### Takeaway
Trello documents a large keyboard-shortcut set, card-to-card keyboard navigation, and an Accessibility setting to disable shortcuts. A public WCAG/VPAT/screen-reader conformance statement for Trello was not found in this pass. Kanri implements some ARIA labels, focus rings, and a small shortcut set, but has no accessibility statement, no skip link, no documented screen-reader support, and drag-and-drop that is mouse-oriented. Kanri’s a11y is a product gap, not an offline-first tradeoff.

### Cited Findings
- Trello Support lists commonly used shortcuts: `b` board switcher, `f` filter, `x` clear filters, `t` edit title, `j`/`k` or arrows to move between cards, `n` create card, `c` archive, Shift+scroll, `r` repeat, `z` / Shift+Z undo/redo. — [Source](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/)
- Trello: “Sometimes it’s useful to disable keyboard shortcuts for accessibility reasons.” Path: Account → Settings → Accessibility → Disable keyboard shortcuts. — [Source](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/)
- Press `?` in Trello to view shortcuts. — [Source](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Navigation shortcuts: `g` then `i`/`p`/`b`; board switcher `b`. — [Source](https://support.atlassian.com/trello/docs/navigation-in-trello/)
- Kanri in-app help shortcuts: Ctrl/⌘K search; B add column; N add card; T rename column; D delete last column; Ctrl/⌘+Alt+←/→; zoom; F1 help. Cards are `tabindex="0"` and open on Enter. Several controls have `aria-label`. Cards use `role="group"`. Load error uses `role="alert"`. Toasts use `role="status"`. — [Source](components/modal/Help.vue) lines 72–80; [Source](components/kanban/Card.vue) lines 21–30; [Source](layouts/default.vue) lines 35–38; [Source](components/ToastHost.vue) line 22
- Kanri docs shortcuts page is slightly stale vs in-app help (docs omit Ctrl+K; still describe some double-click delete bypasses). — [Source](https://www.kanriapp.com/guides/shortcuts/)
- Drag-and-drop uses `vue3-smooth-dnd`. Open issue #18: smooth-dnd is unmaintained. — [Source](package.json); [Source](https://github.com/kanriapp/kanri/issues/18)
- Closed issue #926: nested `<button>` in Tooltip/Dropdown hurt keyboard and screen-reader use. — [Source](https://github.com/kanriapp/kanri/issues/926)
- No skip-to-content link found in Kanri Vue/CSS. No `dir=` / RTL handling found. Open issue #757 requests RTL. — [Source](https://github.com/kanriapp/kanri/issues/757)
- Animations can be disabled in Settings. — [Source](stores/settings.ts); [Source](pages/settings.vue) lines 53–58
- Card/tag colours are mixed to keep contrast against the theme (`READABLE` contrast checks). — [Source](utils/tint.ts) lines 56–71

### Inferences
- Trello treats keyboard use as a first-class, documented path (including an accessibility toggle). Kanri documents shortcuts for power users, not as an accessibility program.
- Kanri’s mouse-first drag library and lack of documented keyboard card-move (beyond some Ctrl shortcuts) is a likely screen-reader/keyboard gap. This was not verified with a screen reader in this research.
- Contrast work on tinted cards is a local quality improvement, not a WCAG claim.

### Gaps
- No official Trello WCAG 2.x level, VPAT, or screen-reader support matrix was retrieved. Candidate Atlassian accessibility URLs returned 404 or unreadable marketing shells.
- Kanri was not audited with VoiceOver/NVDA in this research.
- Whether Kanri column/card drag has a keyboard alternative beyond menus was not fully traced.

---

## How many languages does each support? Check Kanri i18n/locales.

### Takeaway
Trello documents 21 UI languages. Kanri ships 11 locale files, but only English is complete in this tree: other locales are missing roughly half of current keys and fall back to English. README still lists internationalization as a 1.0 goal. Incomplete translations and missing RTL are product gaps.

### Cited Findings
- Trello “is currently available in over 20 languages: English, Portuguese, French, Spanish, German, Finnish, Norwegian, Swedish, Russian, Polish, Hungarian, Ukrainian, Czech, Dutch, Italian, Turkish, Thai, Japanese, Traditional Chinese, Simplified Chinese and Vietnamese.” Mobile apps follow the device language. — [Source](https://support.atlassian.com/trello/docs/changing-your-language-in-trello/)
- Trello help docs are English-first; support tickets may be translated. — [Source](https://support.atlassian.com/trello/docs/does-trello-offer-support-in-other-languages/)
- Kanri `nuxt.config.ts` locales: `en`, `de`, `es`, `pt_br`, `zh_cn`, `ru`, `uk`, `fr`, `tr`, `th`, `ja` (11). `detectBrowserLanguage: false`. — [Source](nuxt.config.ts) lines 42–60
- Locale files on disk match that list. — [Source](i18n/locales/)
- Key counts vs English (348 keys): most locales have ~198 keys and **186 missing** keys; `ja` 207 keys / 178 missing; `th` 201 / 184 missing. Missing keys include comments, undo toasts, card links, first-run strings. Extra keys in old locales (~36) are leftover from earlier UI. — counted from `i18n/locales/*.json` on 22 Dec 2026
- CLAUDE.md: “Other locales fall back to English.” — [Source](CLAUDE.md) line 59
- README roadmap: “Work towards 1.0 release with features from the backlog like internationalization.” — [Source](README.md) line 65
- Language is a Settings control; default `en`. — [Source](stores/settings.ts) lines 31, 68, 115–118; [Source](pages/settings.vue) lines 89–95
- Issue #904: changing app language does not change spellcheck language. — [Source](https://github.com/kanriapp/kanri/issues/904)
- Issue #757: no RTL. Issue #719: date format. — [Source](https://github.com/kanriapp/kanri/issues/757); [Source](https://github.com/kanriapp/kanri/issues/719)
- Full export does not include `locale`. — [Source](pages/import.vue) `exportJSON`

### Inferences
- Kanri’s language *count* (11) is smaller than Trello’s (21) and omits several Trello languages (e.g. Italian, Dutch, Polish, Traditional Chinese, Vietnamese, Nordic languages).
- The larger i18n gap is **coverage**, not just count: non-English UIs will mix translated chrome with English for newer features.
- Spellcheck following the OS rather than the app language is an operational i18n bug/limitation.

### Gaps
- Completeness of each Trello language (whether every screen is translated) is not stated on the language article.
- Whether public 0.8.2 locale files match this checkout was not compared file-by-file against GitHub.

---

## What are Trello's scale characteristics (cards per board, attachments size) vs any Kanri limits or performance notes?

### Takeaway
Trello publishes hard object limits (example board: 5,000 open cards, 2,000,000 total cards, 10 MB / 250 MB attachments) and recommends fewer than 1,000 open cards for performance. Kanri documents no card/board caps; the site claims “unlimited” boards, columns, and cards. Known Kanri performance issues are operational (slow load / high RAM, background-image paths, unmaintained drag library), not published scale limits.

### Cited Findings
- Trello developer Limits page (updated 1 Oct 2026): limits “may vary by boards and accounts”; example board limits include `cards.openPerBoard` warnAt 4500 / disableAt 5000; `cards.totalPerBoard` warnAt 1,800,000 / disableAt 2,000,000; `lists.openPerBoard` disableAt 475; `lists.totalPerBoard` disableAt 2850; `checklists.perBoard` disableAt 15200; `labels.perBoard` disableAt 950; `totalMembersPerBoard` disableAt 1520. Card-level example: attachments perCard disableAt 950; checklists perCard 475; stickers 67. — [Source](https://developer.atlassian.com/cloud/trello/guides/rest-api/limits/)
- Trello slow-board guidance: boards with many open cards load slower; “fewer than 1,000 open cards” (under 500 if many attachments or checklists). Archive unused lists/cards or split boards. — [Source](https://support.atlassian.com/trello/docs/troubleshooting-a-slow-board/)
- Attachments: 10 MB per file upload on free; 250 MB for paid members; “no account data storage limit.” Uploads stored in Amazon S3. — [Source](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/)
- Free Workspaces limited to 10 collaborators; over the limit, boards become view-only. — [Source](https://support.atlassian.com/trello/docs/workspace-user-limit/)
- Kanri marketing: “unlimited customizable boards, columns and cards.” — [Source](https://kanriapp.com)
- Card type has no attachments field. README lists “card images” as future work. — [Source](types/kanban-types.d.ts); [Source](README.md) line 64
- Agent API limits (not UI): card names 1–500 characters; descriptions 50,000 Markdown characters. Card rename UI `maxlength="1000"`. — [Source](components/kanban/Card.vue) line 39
- Troubleshooting: slow start / high RAM; workaround delete oversized `.persisted-scope`. Claimed mitigated from 0.6. — [Source](https://www.kanriapp.com/reference/troubleshooting/)
- UI redesign spec: “Large boards feel slow” — test with 10 columns of 100 cards. — [Source](docs/superpowers/specs/2026-12-16-ui-redesign-design.md) line 277
- Background images are file paths, not copied into the store. — [Source](types/kanban-types.d.ts) lines 32–36; [Source](https://www.kanriapp.com/reference/troubleshooting/)
- Linux startup workarounds for WebKit (`WEBKIT_DISABLE_DMABUF_RENDERER`, compositing). — [Source](src-tauri/src/lib.rs) lines 22–30

### Inferences
- Trello’s architecture (server, archive, published limits) is built for large boards; Kanri loads all boards from one local JSON blob, so scale risk is local RAM/CPU with no documented ceiling.
- Lack of attachments keeps Kanri’s store smaller, but also means Trello-scale file workflows are out of scope today.
- “Unlimited” is a marketing claim, not a tested scale guarantee.

### Gaps
- No Kanri benchmark (cards, boards, file size of `.kanri.dat`) was found in README or docs.
- Trello limits page says example numbers are not the documented limits; live limits can vary. The 5,000 / 2,000,000 figures are the documented *example* response.
- Whether Kanri virtualizes long columns was not confirmed in this pass.

---

## What onboarding, help docs, in-app tips, and changelog UX exist?

### Takeaway
Trello has a large Support site, getting-started guide, templates, `?` shortcut overlay, and in-product help. Kanri has a short first-run screen, F1 help modal, a small docs site, Discord/GitHub, and a changelog modal whose four bullets are the 0.8.2 notes. Kanri’s help surface is thin; support is volunteer-scale. That is partly a small-project constraint, and still a gap versus Trello.

### Cited Findings
- Kanri first run (zero boards): “Create your first board” / “Everything stays on this computer.” Optional import from Kanri, Trello, or GitHub. New-board form can include example cards. — [Source](components/home/FirstRun.vue); [Source](i18n/locales/en.json) lines 39–42, 402
- In-app Help (sidebar + F1): shortcut list, links to Docs (`https://www.kanriapp.com/getting-started/faq`), GitHub issues, Discord, version, licenses. — [Source](components/modal/Help.vue); [Source](components/Sidebar.vue) lines 32–35, 118, 172
- Changelog modal on Home when `lastInstalledVersion` differs from `version_info.json`. Copy is four i18n strings (0.8.2-era fixes/features) plus Discord invite. — [Source](pages/index.vue) lines 114, 149–152; [Source](components/modal/Changelog.vue); [Source](stores/layout.ts) lines 55–73; [Source](i18n/locales/en.json) lines 254–262; [Source](version_info.json)
- Public docs sitemap: What is Kanri, FAQ, import from Trello/GitHub, shortcuts, troubleshooting. — [Source](https://www.kanriapp.com/sitemap-0.xml)
- Support page: one maintainer + community; Discord first; email `support@kanriapp.com`; “limited resources for providing direct support.” — [Source](https://www.kanriapp.com/support/)
- Trello getting started: “three simple lists: Today, This Week, and Later”; template gallery. — [Source](https://support.atlassian.com/trello/docs/getting-started-with-trello-video-demo/)
- Trello Support documentation tree covers cards, boards, export, print, desktop, account, Enterprise, etc. Global header includes “Information - Get Trello tips and links to help documentation.” — [Source](https://support.atlassian.com/trello/docs/getting-started/); [Source](https://support.atlassian.com/trello/docs/navigation-in-trello/)
- Trello status page is linked from Support. — [Source](https://support.atlassian.com/trello/)
- CONTRIBUTING: primarily one maintainer; irregular releases; until storage rewrite, only small bug/security PRs. Also still says “Kanri does not have a comprehensive test suite yet,” while this checkout has Vitest and Playwright (stale upstream doc vs this tree). — [Source](CONTRIBUTING.md) lines 9–16, 47; [Source](CLAUDE.md) lines 32–38

### Inferences
- Kanri onboarding is “create a board,” which matches the offline/no-account model.
- Changelog UX exists but is a short static list, not a full release-notes history inside the app.
- Docs shortcuts lag the app; users relying on the website get an incomplete shortcut list.
- No in-app coach marks or tip carousel were found.

### Gaps
- Whether Trello still shows a first-login product tour in December 2026 was not verified in a logged-in session.
- Kanri GitHub release notes for 0.8.2 exist; in-app changelog is a subset.

---

## What security/privacy features does Trello have (2FA, SSO, encryption) vs Kanri (local-only, no account)?

### Takeaway
Trello’s security model is account-based: 2FA via Atlassian Account, SSO/MFA enforcement via Atlassian Guard, private boards, GDPR processes, and hosted attachments. Kanri’s model is local files, no login, no telemetry flag in Nuxt, and unsigned desktop builds. Local-only privacy is an intentional tradeoff; missing code signing, encryption-at-rest of `.kanri.dat`, and any access control on the machine are operational gaps. Trello encryption details on `trello.com/security` could not be read without JavaScript.

### Cited Findings
- Trello 2FA is configured on the Atlassian Account. — [Source](https://support.atlassian.com/trello/docs/enabling-two-factor-authentication-for-your-trello-account/)
- SSO for Trello uses Atlassian Guard Standard (SAML); Guard can enforce SSO and MFA. Enterprise features include managed accounts and data restrictions. — [Source](https://support.atlassian.com/trello/docs/configure-sso-for-trello-with-atlassian-guard/)
- Boards/Workspaces can be private; defaults “favor privacy.” Member profile name/username/bio are public. — [Source](https://support.atlassian.com/trello/docs/privacy/)
- GDPR article: customer data stored in AWS data centres in the US; transfers outside the EU; DPA available. — [Source](https://support.atlassian.com/trello/docs/trello-and-gdpr-our-commitment-to-data-privacy/)
- Attachments uploaded from a computer are stored in Amazon S3; since 1 Dec 2023, viewing requires authorization (except public boards). — [Source](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/)
- Kanri: no account; data local. Nuxt `telemetry: false`. CSP restricts connect/img/font sources. — [Source](README.md); [Source](nuxt.config.ts) line 31; [Source](src-tauri/tauri.conf.json) lines 60–72
- No encryption, password, or 2FA implementation found in Kanri app stores/settings. `.kanri.dat` is a plugin-store file. — grep of app source; [Source](stores/tauriStore.js)
- macOS `signingIdentity: null`; Windows `certificateThumbprint: null`. README: Apple Silicon users must `xattr -cr` because the app is unsigned. FAQ: unsigned because certificates cost money; VirusTotal claim of 0 detections for 0.8.2. — [Source](src-tauri/tauri.conf.json) lines 22–34; [Source](README.md) lines 42–46; [Source](https://www.kanriapp.com/getting-started/faq)
- SECURITY.md: only latest version supported; report to `hello@trobo.dev`. — [Source](SECURITY.md)
- Agent access: off by default; Unix socket only; not on Windows. No token. — [Source](stores/settings.ts) lines 43–44; [Source](src-tauri/src/lib.rs) lines 52, 62–64; [Source](utils/platform.ts) line 28
- Capabilities allow opener URLs only for kanriapp.com, github.com/kanriapp, and Discord. — [Source](src-tauri/capabilities/main.json)
- Open issue #977: third-party supply-chain audit report. — [Source](https://github.com/kanriapp/kanri/issues/977)

### Inferences
- **Intentional:** no Kanri cloud means no Trello-style account takeover, 2FA, or SSO. Privacy depends on OS disk access and whoever can read the user profile.
- **Gaps:** unsigned binaries (Gatekeeper/SmartScreen friction); plaintext local store; no crash/telemetry pipeline (also a privacy plus); agent socket is a local attack surface when enabled.
- Trello users accept vendor-hosted data, US storage, and account security controls. That is the opposite tradeoff.

### Gaps
- Encryption-in-transit / at-rest claims for Trello were not confirmed from `trello.com/security` (JS app) or Atlassian Trust pages (marketing shell; “AES” hit was a CSS false positive).
- Whether `.kanri.dat` inherits OS disk encryption (FileVault/BitLocker) is environmental, not an app feature.
- No Kanri privacy policy page was in the docs sitemap.

---

## Are there known Kanri bugs, TODOs, FIXMEs, or README limitations?

### Takeaway
Documented limitations include AS-IS software, required manual backups, unsigned macOS builds, fixed data path, no cloud sync, incomplete Trello import, and a storage rewrite / contribution freeze. Open GitHub bugs include blank/black windows, Chinese IME freeze with disappearing boards, export/import issues, and custom-theme crashes. In-repo TODOs are few; several comments still flag save-failure UX and missing migrations.

### Cited Findings
- README: active development, AS IS, backup regularly; unsigned macOS; Windows/macOS/Linux “recent versions” only; no built-in cloud sync; data path change not done. — [Source](README.md)
- FAQ + troubleshooting: cannot change data location; window may fail to show (`window-state.json`); backgrounds disappear if the file moves; slow/high RAM / `.persisted-scope`. — [Source](https://www.kanriapp.com/getting-started/faq); [Source](https://www.kanriapp.com/reference/troubleshooting/)
- CLAUDE.md: no migrations; Zod strips unknown keys; import must reload; dates return as strings. — [Source](CLAUDE.md) lines 52–57
- TODOs in product code: `stores/boards.ts` “see what order this creates”; `stores/layout.ts` drag-and-drop disable; save failure “Consider user notification or rollback strategy.” — [Source](stores/boards.ts) lines 123, 257; [Source](stores/layout.ts) line 32
- GitHub: 122 open issues (API/HTML, 22 Dec 2026). Notable open items: #965 blank screen on macOS 0.8.2; #909 Windows 11 Chinese IME freeze and boards disappear; #899 window vanishes but process stays; #823 black window Debian/Cinnamon; #753 custom colour picker crash; #942 tag colour not updating; #921 cannot duplicate card; #900 global tag deletion not persistent; #986 background sliders; #598 Windows export not importable on Linux 0.7.1; #522 no WebView; #54 update strategy; #924 storage rewrite. — [Source](https://github.com/kanriapp/kanri/issues); [Source](https://api.github.com/repos/kanriapp/kanri/issues?state=open)
- Latest public release: Kanri v0.8.2, published 2025-09-24. — [Source](https://api.github.com/repos/kanriapp/kanri/releases/latest)
- Local research (this repo, 22 Dec 2026): board tag filter is case-sensitive; column drag-and-drop broken after redesign because of `pointer-events-none`. — [Source](docs/research/2026-12-22-kanri-upgrades-high-priority.md)
- Agent access Unix-only. — [Source](CLAUDE.md) lines 68–73

### Inferences
- Reliability risk is concentrated in desktop packaging (WebView, window state, Linux compositors, unsigned macOS) rather than a server outage.
- Data-loss reports (boards disappear, failed imports) interact badly with the lack of automatic backup.
- This checkout’s tests and undo do not automatically apply to the public 0.8.2 binary users download.

### Gaps
- Closed vs still-reproducible status of older bugs (0.7.x export, 0.8.0 crash) was not retested.
- Issue #965/#909 were not reproduced in this environment.

---

## What about printing, dark mode, custom themes, window management, OS integration?

### Takeaway
Kanri is stronger than Trello on local theming (light, dark, auto, Catppuccin, custom JSON themes, board backgrounds) and typical desktop window restore. Trello documents print, native desktop notifications, global shortcuts, and store-distributed desktop apps. Kanri has no print path. Single-instance and autostart exist; multi-window does not.

### Cited Findings
- Kanri themes: `light`, `dark`, `catppuccin`, `custom`, `auto`; custom theme import/export JSON; board background image with blur/brightness. Default theme `dark`. Auto follows `prefers-color-scheme`. — [Source](stores/theme.ts); [Source](utils/themes.ts); [Source](pages/settings.vue) lines 35–51; [Source](layouts/default.vue) lines 59, 95–97; [Source](types/kanban-types.d.ts) lines 109–114
- Trello profile menu: “Theme (change between light and dark mode).” — [Source](https://support.atlassian.com/trello/docs/navigation-in-trello/)
- Trello print: web only; board print is card fronts only; card print can include back details; not on mobile. — [Source](https://support.atlassian.com/trello/docs/printing-in-trello/)
- No Kanri print UI or print CSS found (grep `print` in app source).
- Tauri window: one window, 1400×800, resizable, centred. Window-state plugin restores size/position but not visibility. Single-instance plugin focuses the existing window. Autostart plugin. — [Source](src-tauri/tauri.conf.json) lines 49–58; [Source](src-tauri/src/lib.rs) lines 38–60; [Source](stores/settings.ts) autostart
- Trello desktop: macOS 12+ / Windows 10–11 64-bit; native notifications; global shortcuts to open Trello and add a card; menu bar / dock badge on macOS. Requires internet. — [Source](https://support.atlassian.com/trello/docs/trello-desktop-apps/); [Source](https://support.atlassian.com/trello/docs/what-browsers-and-mobile-platforms-does-trello-support/)
- Trello also runs in current Chrome, Safari, Firefox, Edge; iOS 26.5+; Android 10+. — [Source](https://support.atlassian.com/trello/docs/what-browsers-and-mobile-platforms-does-trello-support/)
- Kanri: Windows, macOS, Linux desktop only; no mobile app in README. Homebrew cask available. — [Source](README.md) lines 31–40
- Spellcheck can be disabled; follows OS language (#904). — [Source](pages/settings.vue); [Source](https://github.com/kanriapp/kanri/issues/904)
- Logging plugin is registered; no in-app log viewer found. — [Source](src-tauri/src/lib.rs) line 37

### Inferences
- Theming is a Kanri strength that explains a tradeoff only indirectly: local CSS themes need no account.
- Print, mobile, browser access, and OS notifications are Trello platform advantages. Kanri’s OS integration is autostart, window state, file dialogs, and single instance.
- Custom background images as external paths weaken portability across machines.

### Gaps
- Whether Trello custom themes exist beyond light/dark was not confirmed.
- Kanri system tray / menu-bar extra: none found in Tauri config.

---

## Does Kanri lack auto-update, crash reporting, or multi-window?

### Takeaway
Yes. This tree has no Tauri updater, no crash reporter, and a single main window. Updates are manual downloads. Trello web/desktop updates with the service; desktop apps come from the Mac App Store and Microsoft Store. Lack of phone-home crash reporting fits offline privacy; lack of an update prompt is an open product issue (#54).

### Cited Findings
- No `updater` / `tauri-plugin-updater` in `package.json`, `Cargo.toml`, `tauri.conf.json`, or capabilities. — grep of those files
- Issue #54 (open): “Update strategy” — “does not break offline-first” ; suggests a modal with a download link on startup. — [Source](https://github.com/kanriapp/kanri/issues/54)
- No Sentry or crash-reporting dependency in `package.json`. Logs go to console / tauri-plugin-log. — [Source](package.json); [Source](src-tauri/src/lib.rs)
- Single window in `tauri.conf.json`; capabilities scoped to `"main"`. No `WebviewWindow` creation in app source. Second launch focuses the existing instance. — [Source](src-tauri/tauri.conf.json); [Source](src-tauri/capabilities/main.json); [Source](src-tauri/src/lib.rs) lines 52–60
- Trello desktop apps installed from Mac App Store and Windows Store. — [Source](https://support.atlassian.com/trello/docs/trello-desktop-apps/)
- SECURITY.md: only the latest Kanri version is supported. — [Source](SECURITY.md)
- README download: official page, GitHub releases, Homebrew. — [Source](README.md) lines 34–40

### Inferences
- **Intentional / privacy-aligned:** no crash telemetry, no silent network updater.
- **True operational gaps:** users can stay on old unsupported builds; no in-app “update available”; no crash dump for the maintainer; cannot open two boards in two windows.
- Store distribution would give Trello desktop users OS-managed updates; Kanri’s unsigned GitHub/Homebrew path does not.

### Gaps
- Whether Homebrew cask auto-updates Kanri was not verified.
- Trello desktop auto-update behaviour beyond store distribution was not documented on the pages read.

---

## Cross-cutting: intentional offline-first tradeoffs vs true product gaps

### Intentional offline-first tradeoffs (not scored as missing Trello features)
- No account, no vendor cloud, no built-in sync, no collaboration. — README, FAQ
- Data stays in a local file the user can copy. — FAQ, `tauriStore.js`
- No ads/telemetry required for core use (`telemetry: false`).
- Manual export as the backup story is consistent with “your data stays yours,” even though the UX is weak.
- No 2FA/SSO because there is no login.
- Agent access is local and opt-in (Unix).

### True product / operational gaps (Kanri lacks these regardless of offline design)
- Automatic local backups / snapshots; recovery UI if `.kanri.dat` is corrupt.
- Archive/trash; durable undo; board/card history.
- User-selectable data directory (promised, not shipped).
- Complete i18n, RTL, spellcheck language matching.
- Accessibility program: WCAG claim, screen-reader testing, keyboard drag alternative, skip link.
- Print.
- Auto-update or even an update check.
- Code signing / notarization.
- Multi-window.
- User-visible save-failure alerts.
- Encryption at rest of the local store.
- Mobile / web clients (platform scope, but a real Trello advantage).
- Published scale/performance limits and large-board mitigations (Trello has archive + documented limits).
- Help depth and commercial support.

### Kanri strengths that explain a tradeoff (brief)
- Works fully offline; Trello desktop and web do not save edits while disconnected.
- No account wall; first run is creating a board.
- Local JSON export/import can round-trip a Kanri board; Trello cannot re-import its own JSON/CSV to recreate a board.
- Rich local themes.
- Data never has to leave the machine unless the user exports or enables agent access.
