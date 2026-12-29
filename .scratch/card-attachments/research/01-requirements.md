<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Card and comment attachments: requirements

Kanri card #60, extended to comments and agents. Research only, done against commit `fc7840f`.

**How to read this.** "Verified" means read in this repo's code, in the source of the Tauri crate version pinned in `Cargo.lock`, or on a cited page. "Inference" means reasoned but not run. Nothing was run in the app, so all platform behaviour still needs a real build to confirm.

## 1. Recommendation

- Copy every attached file into the app data folder. Keep only metadata on the card or comment, in `.kanri.dat`. Also support web links, which hold no file.
- Do not offer "reference the original path" in version 1.
- Never delete a file at the moment its attachment is removed. Undo needs it. Clean up later, by scanning for files nothing refers to.
- Agents pass a local path, never file contents. The helper program checks and copies the file into a staging folder; the webview only accepts files from there.
- Keep Tauri's native drag-drop on and use its events. It does not conflict with Kanri's card dragging.
- JSON export stays. Add a zip export that carries the files.

## 2. What must change

### Data and store

| Place | Today | Change |
|---|---|---|
| `types/kanban-types.d.ts:75-83`, `:114-135` | `CardComment` and `Card` have no attachment field | Add `Attachment`, and optional `attachments` on both |
| `types/json-schemas.ts:49-56`, `:104-` | Zod strips unknown keys, so the field would be lost on import | Add a schema that drops an unreadable attachment by itself, as comments do (`:128-131`) |
| `types/json-schemas.ts:217-` | Trello schema has no attachments | Add optional ones |
| `stores/boards.ts:511-537` | Comment actions share one path for user and agent | Add attach, rename and remove actions beside them; let `addComment` take attachments |
| `stores/boards.ts:119-131`, `:661-691` | Each change rewrites all boards after 100 ms | No change, provided only metadata is stored |
| `composables/useBoard.ts:220-234` | Comment wrappers | Add matching wrappers |
| `utils/comments.ts:27-30` | A comment must contain text | Decide on file-only comments (question 4) |

### UI

| Place | Change |
|---|---|
| `components/modal/EditCard.vue:39-58` | New section in the main column. Clicks emit up to the page, as every other field does |
| `components/card-editor/Comments.vue:82-97` | Attach button, pending files, and list per comment. The submit button only shows once there is text (`:94`), so file-only comments need that changed |
| `components/kanban/Card.vue:93-102`, `:256-261` | Paperclip count, and `hasDetails` must include it |
| `pages/kanban/[id].vue:43-70`, `:590-600` | Wire events; reuse the undo toast |
| `components/Modal.vue:88-101` | Only the topmost dialog handles Escape, so a preview built on `Modal` closes alone |
| `utils/commentMarkdown.ts:29` | Links and images are disabled because following a link would navigate Kanri's own window. Show attachments outside the Markdown |
| `components/kanban/KanbanDescriptionEditor.vue:109-128` | Paste must not break text paste in the description |
| `i18n/locales/en.json` | New strings; the other locales fall back |

### Agent side

| Place | Change |
|---|---|
| `agent/catalogue.ts:113-118`, `:139-151`, `:299-311` | New tool, descriptions, server instructions |
| `agent/tools/index.ts:43-60` | Register it; a missing implementation is a compile error |
| `agent/cards.ts:62-69`, `:75-107`, `:110` | Serialise attachments; count in summaries; file names in search text |
| `agent/protocol.ts:39-44` | Results allow only text content. Widen it if images are ever returned |
| `agent-helper/src/server.ts:52-58` | Today it forwards every call unchanged. Staging a file is new behaviour |
| `src-tauri/src/agent_relay.rs` | No change if paths or IDs are sent: arguments and results pass through as opaque JSON (`:97-106`, `:449-456`) |

### Tauri

| Place | Change |
|---|---|
| `src-tauri/capabilities/main.json` | Permit `copy_file`, `write_file`, `stat`, `rename`, `remove`, `read_dir`, `mkdir` on `$APPDATA/attachments/**` only |
| `src-tauri/tauri.conf.json` asset scope | Add `$APPDATA/attachments/**` (see 3.3) |
| `src-tauri/tauri.conf.json` CSP | Needed for video, audio and PDF previews (see 3.3) |
| opener permission | `opener:allow-open-path` with a scope, for "Open in default app". Reveal in folder is already in `opener:default` |

### Tests

- Vitest: schema round trip and bad entries (`types/json-schemas.spec.ts`), store actions and duplicates (`stores/boards.spec.ts`), agent tools (`agent/tools/*.spec.ts`), helper path checks (`agent-helper/src/server.spec.ts`), cleanup rules.
- e2e stub (`test/e2e/fixtures.ts:133-170`): it knows only `read_text_file` and `write_text_file`, and returns `null` for other commands. It needs copy, write, stat, rename, remove, read-dir and mkdir, plus delivery of `tauri://drag-*` events. `convertFileSrc` returns the raw path (`:132`), so images will not load without a stub.
- `test/e2e/data.spec.ts:117-136`: extend `dataWithEveryField`, which guards against fields lost on import.
- Native drop, the asset protocol and scopes cannot be tested in Playwright. They need a manual check on each OS.

Also update `GLOSSARY.md` (Attachment) and record an ADR for the storage choice.

## 3. Storage

### 3.1 The nearest precedent: board backgrounds

Verified:
- The dialog returns a path and Kanri stores that original path (`CustomBackground.vue:100-113`, `useBackgroundImage.ts:93-97`). Nothing is copied.
- It is shown with `convertFileSrc` (`:135`, `:152`).
- If the file is missing on opening the board, the background is **removed from the board** (`:123-131`).
- Access survives restarts because the persisted-scope plugin is registered (`src-tauri/src/lib.rs:44`) and saves paths allowed by dialogs and drops.

Do not copy the missing-file behaviour: silently deleting an attachment record would lose information.

### 3.2 Copy or reference

| | Copied file | Reference to original |
|---|---|---|
| Original moved or deleted | Still works | Breaks |
| Pasted image | Works | Impossible: there is no original |
| Agent temp files, screenshots | Works | Breaks when the temp file goes |
| Another computer | Works with a zip export | Breaks |
| Disk use | Doubles | None |
| Sees later edits to the original | No | Yes |

Copying is the only option that covers paste and agents. References suit very large files; leave them for later.

### 3.3 Permissions and display

Verified in the pinned sources:
- **Kanri cannot copy files today.** `fs:allow-read` and `fs:allow-write` permit only the low-level `read` and `write` commands. `copy_file`, `write_file`, `stat`, `rename` and `remove` are not permitted (`gen/schemas/acl-manifests.json`).
- `fs:default` allows reading commands for app folders, but lists its scope under `commands`, not as a scope. An explicit `$APPDATA/attachments/**` scope is therefore needed (inference on the effect).
- A path picked in a dialog or dropped on the window is added to the allowed scope automatically. So the user's own files can be copied without a wide scope. An agent's path is **not** added.
- `$APPDATA` files need their own asset scope on Linux. On Unix, `*` and `**` do not match a folder beginning with a dot unless the pattern spells it out (`tauri/src/scope/fs.rs`). App data there is normally `~/.local/share/...`, so the current `/**/*` would refuse it with a 403.
- The asset protocol supports range requests, so video can seek. It returns 404 for a missing file.
- CSP: `img-src` covers images on every platform. There is no `media-src`, `frame-src` or `object-src`, so those use `default-src 'self' customprotocol: asset:`. Windows serves assets from `http://asset.localhost`, which that omits: video, audio and PDF would be blocked there. `connect-src` omits assets too, so read text previews through the fs plugin rather than `fetch`.

Inference:
- Prefer asset URLs over blob URLs, which load whole files into memory. Use a blob URL only for a pasted image before it is saved.
- PDF display inside each OS webview is uneven, especially on Linux. Treat it as unproven.
- The existing `/**/*` scope already lets the webview load almost any non-hidden file. Narrowing it would be worthwhile, but backgrounds rely on it.

**Previews must not run content.** Never show an attached HTML file in a frame, and show SVG only through `<img>`. The page has Tauri access.

### 3.4 Shape and location

```ts
interface Attachment {
  id: string;            // this attachment
  kind: "file" | "link";
  name: string;          // shown, renameable
  fileId?: string;       // the stored copy; copies of a card can share it
  fileName?: string;     // cleaned name on disk
  size?: number;
  mimeType?: string;
  url?: string;          // links only: http or https
  addedBy: "user" | "agent";
  agentName?: string;
  createdAt: Date | string;
}
```

Files live at `$APPDATA/attachments/<fileId>/<fileName>`. Keeping the real name means other apps and agents see a sensible one. Store no absolute path, so data stays portable. On import, accept `fileId` and `fileName` only if they match a strict pattern: a crafted `../` must not escape the folder.

Development and installed builds share the app data folder: only the socket name differs (`agent_relay.rs:54-59`). Cleanup must allow for both running.

### 3.5 Size

The saved boards on this machine hold 118 cards in about 360 KB, all rewritten on each change. One 1 MB image as base64 would add about 1.33 MB to every save. The store plugin writes with a plain `fs::write`, not an atomic replace.

Suggested limit: 100 MB a file, with a warning above 25 MB. For comparison, Trello allows [10 MB free and 250 MB paid](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/).

## 4. Lifecycle

| Event | Today | Attachments |
|---|---|---|
| Delete card, all cards, or column | Undo toast; removed objects are held in memory (`boards.ts:461-495`, `:380-398`) | Keep files. Undo then works unchanged |
| Undo window | 8 s, paused on hover, replaced by the next toast (`ToastHost.vue:44-46`) | Nothing survives a restart, so startup is a safe time to clean up |
| Delete comment | Asks first, no undo (`[id].vue:636-650`) | Say that its files go too |
| Delete board | Asks first, no undo (`boards.ts:160-163`) | Same |
| Remove one attachment | New | Undo toast, no confirmation |
| Duplicate card | JSON copy without comments (`boards.ts:449-455`) | Copy card attachments; new `id`, same `fileId` |
| Duplicate board | JSON copy, comments kept (`:168-181`) | Same, for comments too |
| Move card between boards | Same object moves (`:641-644`) | Nothing to do: files are not stored per board |
| Delete all data | Resets the store (`stores/settings.ts:109-113`) | Must delete the folder too, or private files remain |

**Write order.** Copy to a temporary name, rename, then add the metadata. A crash in between leaves an unused file, never a card pointing at nothing. The reverse order would risk a broken record.

**Cleanup.** At startup, list `fileId` folders and remove those no card or comment uses, but only if:
- boards loaded correctly. After a failed load the list is empty (`boards.ts:59-60`, `:100-103`), and cleaning would delete everything;
- the file has been unused for some time. Restoring an older JSON backup brings back references, so move unused files to a trash folder for 30 days rather than deleting them.

**Missing file.** Keep the record, show it as missing, and offer Locate file and Remove.

## 5. Export and import

Verified today:
- Full export writes a hand-written key list with all boards (`pages/import.vue:131-195`). There are two single-board exports: `import.vue:197-227` and `utils/exportBoard.ts:27-34`.
- Neither would carry files. Metadata would be exported automatically, since boards are written whole.
- Full import **replaces** all boards (`:295`). Board import adds, with a new ID for a duplicate (`:426-492`). Each ends in a reload.
- Trello import builds each card by hand (`:683-690`). GitHub and Kanban Electron imports have no attachments.

| Option | For | Against |
|---|---|---|
| JSON with metadata only | No work | Files missing on another computer |
| Base64 inside the JSON | One file | A third larger, all in memory |
| **Zip: `data.json` and `attachments/`** | One file, complete, easy to inspect | Needs a zip library; none is installed |
| Folder | No library | Easy to separate |

Recommended: keep JSON, and add "with attachments (.zip)". Import must check entry names, total unpacked size and the JSON schema, and give each file a new `fileId`. Plain JSON export should say how many files it leaves out.

### Trello

- A board's JSON export [links to attachments hosted on Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/). Raw files come only in a Premium Workspace export, as a zip, made by an admin.
- The documented [attachment object](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/) has `id`, `name`, `url`, `bytes`, `mimeType`, `isUpload`, `date` and `previews`. That it appears identically in an export is likely but not confirmed; test with a real file.
- Downloading an upload [needs an API key and token in a header](https://community.developer.atlassian.com/t/update-authenticated-access-to-s3/43681). Kanri is offline and has no HTTP plugin.

So import Trello attachments as **links**. Uploaded ones will need a Trello login in the browser. Comments are not imported at all today, so their attachments cannot be either.

## 6. Agents

### The path a request takes

1. The helper opens a socket and sends one line of JSON (`kanri-socket.ts:47-74`), waiting 20 s (`:28`).
2. The relay reads lines with **no size limit** (`agent_relay.rs:416-431`).
3. It passes the request to the webview as an event and waits **15 s** (`:52`, `:455-460`).
4. The handler validates and runs it (`agent/handler.ts:70-91`), then waits for the save (`agent/writes.ts:47`).

A timeout message says the change may still have been applied. An attachment tool adds something each call, so a retry could attach twice.

### Contents or path

| | Contents (base64) | Local path |
|---|---|---|
| Cost to the agent | The model must write out the whole file as tokens | One short string |
| Size | A third larger, parsed three times | Not affected |
| 15 s limit | At risk | Fine if the copy happens before the request |
| Agents without file access | Works | Does not |

Use a path. A small text option (for example 50,000 characters, matching descriptions) could come later for agents without file access.

### Who reads the file

Kanri's webview may not read an arbitrary agent path, and that is worth keeping. Recommended flow (inference, needs a prototype):

1. The helper resolves and checks the path, then copies the file to `$APPDATA/attachments/incoming/<uuid>`.
2. It sends the staged ID, name and size, not the original path.
3. The handler accepts only an ID of the right form, checks the size, renames the file into place and adds the metadata.

The helper runs with the agent client's own permissions, so Kanri never gains wider file access. Costs: the helper gains logic it was designed not to hold (`server.ts:22-24`), and it must find the data folder when `KANRI_SOCKET` is overridden. The alternative is a Rust command, which would be the app's first.

### Security

Coding agents can usually read the user's files already. The real risk is an agent **without** file access, or one following instructions hidden in a web page, using Kanri to copy a secret to a card and then read it back or export it.

Checks:
- absolute path; resolve links first, then check the result;
- regular files only: no folders, devices, sockets or pipes;
- size limit, checked again after copying;
- refuse Kanri's own data folder;
- refuse hidden files and folders and known secrets (`.ssh`, `.aws`, `.env`, `*.pem`, keychains). A block list is incomplete, so this reduces the risk without removing it;
- a clean file name, and a cap on attachments per card;
- show "added by Claude Code" on every agent attachment;
- links: `http` and `https` only. `opener:default` allows any web address, so open them in the browser, never in Kanri's window.

### Version, reading back, deleting

- `cardVersion` hashes a fixed list of fields and leaves out comments and the journey (`agent/cards.ts:127-153`). Leave attachments out too, and require no version to add one, for the same reason as comments (`add-comment.ts:26-27`).
- `kanri_get_card` should return each attachment's ID, name, type, size, author, whether the file is missing, and its **absolute path**. Agents such as Claude Code can then open it with their own tools.
- Later, `kanri_get_attachment` could return an image or text. The [MCP format](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) supports images, but [Claude Code limits output to 25,000 tokens by default](https://code.claude.com/docs/en/mcp), images included.
- Agents cannot delete anything by design (`catalogue.ts:28`). Keep that.

Suggested tools: `kanri_add_attachment` (card number, path or URL, optional name), and an optional `attachments` list on `kanri_add_comment`, so a comment and its files arrive together. Attaching to an existing comment would let agents alter the user's comments; leave it out.

## 7. Drag and drop

Verified:
- `dragDropEnabled` is not set in `tauri.conf.json`, and defaults to **true**. Tauri's config reference says turning it off is "required to use HTML5 drag and drop on the frontend on Windows".
- Cards, columns, subtasks and the journey use `vue3-smooth-dnd`, whose code listens to mouse and touch events, not HTML5 drag events. Kanri's own code has no `dragstart`, `dragover` or `draggable`.
- With the handler on, Tauri tells the webview layer that it handled the drop, so ordinary DOM `drop` events for files should not be relied on.

| | Card dragging | File drop |
|---|---|---|
| macOS | No conflict | Native event |
| Windows | No conflict | Native event; the page gets no HTML5 drop |
| Linux | No conflict | Native event; behaviour under Wayland is unverified |

So leave the setting alone and use `onDragDropEvent`. It gives real paths, which the copy needs, and those paths are allowed automatically.

What this means for the UI:
- Drop events cover the whole window and give a position, not an element. Kanri must work out the target with `elementFromPoint`. Highlighting needs the same.
- The position is typed as physical pixels, but the macOS source takes it from window points. Test on Retina and scaled displays before relying on small targets. Large drop areas are safer.
- Dropped folders arrive as paths and must be refused with a message.
- Dragging an image out of a browser may give no file path. Pasting covers that.
- Dragging a file out of Kanri needs a separate plugin.

**Paste** uses the normal DOM event and raw bytes (`writeFile`). An image has no name, so generate one. Whether pasting a file copied in Finder or Explorer gives a file varies by webview and is untested.

## 8. Requirements

### Must

1. Attach files to a card by button, drop on the open card, and paste.
2. Attach files when writing a comment.
3. Copy files to app data; store only metadata in `.kanri.dat`.
4. List with name, size, type, author and date; image thumbnails.
5. Preview images in the app. Open other files in their default app, and reveal in folder.
6. Rename and remove, with undo for removal.
7. Attach web links.
8. Paperclip count on the card face.
9. Size limit with a clear message; folders refused.
10. Missing files shown, never silently removed.
11. Safe cleanup, and "Delete all data" removes the files.
12. Agents add attachments to a card and with a comment, by path or URL, with the checks in section 6.
13. Agents see attachments, with paths, in `kanri_get_card`.
14. Schema and import keep the metadata; JSON export warns that files are left out.
15. Zip export and import. Without it, a backup silently loses files.
16. Unit and e2e tests, and a manual check on macOS, Windows and Linux.

### Should

1. Drop a file onto a card on the board without opening it.
2. Trello attachments imported as links.
3. Preview text, PDF, audio and video (CSP work; PDF only if it proves reliable).
4. Move between images in the preview.
5. Storage used, shown in Settings.
6. Add files when editing one's own comment.
7. Find cards by file name; attachment count in agent card summaries.

### Later

1. Card covers.
2. References to original files, for very large ones.
3. `kanri_get_attachment`, and text contents from agents.
4. Images inside descriptions and comments.
5. Trello Premium zip import.
6. Sharing one stored copy between identical files.
7. Dragging files out of Kanri; image annotation.

## 9. Questions for the user

| # | Question | Recommendation |
|---|---|---|
| 1 | Copy files, link to originals, or both? | Copy only at first |
| 2 | What size limit? | 100 MB, warning above 25 MB |
| 3 | Which files may agents attach? | Any regular file except hidden and known secret ones, always labelled. Stricter: approved folders only |
| 4 | May a comment hold only files? | Yes. It needs the import rule relaxed (`json-schemas.ts:53`) |
| 5 | Is zip export part of the first release? | Yes |
| 6 | How long to keep files nothing uses? | 30 days in a trash folder |
| 7 | Should comment files also appear in the card's attachment list? | Yes, marked "from a comment", and removable only there |
| 8 | Card covers now? | Later; thumbnails in the editor first |

## 10. Not verified

- Any behaviour in a running app, on any OS.
- PDF, video and HEIC display in each webview.
- Drop position on scaled displays, and drops under Wayland.
- The exact attachment fields in a real Trello board export.
- Whether helper staging works in every MCP client.

## Sources

Official pages: [Tauri configuration](https://v2.tauri.app/reference/config/), [Tauri asset scope source](https://docs.rs/crate/tauri/2.11.5/source/src/scope/fs.rs), [asset protocol source](https://docs.rs/crate/tauri/2.11.5/source/src/protocol/asset.rs), [wry macOS drop source](https://docs.rs/crate/wry/0.55.1/source/src/wkwebview/drag_drop.rs), [wry Windows drop source](https://docs.rs/crate/wry/0.55.1/source/src/webview2/drag_drop.rs), [fs plugin source](https://docs.rs/crate/tauri-plugin-fs/2.5.1/source/src/commands.rs), [persisted-scope source](https://docs.rs/crate/tauri-plugin-persisted-scope/2.3.7/source/src/lib.rs), and the Trello, MCP and Claude Code pages linked above. The crate sources were read from crates.io downloads of the pinned versions; the docs.rs links are for convenience and were not opened.
