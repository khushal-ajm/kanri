<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Attachments on cards and comments

Status: approved 2026-12-29

Kanri card: #60. Mockups: `.scratch/card-attachments/mockups/index.html` (layout A). Research, with sources and file references: `.scratch/card-attachments/research/`. Vocabulary: `GLOSSARY.md`.

## Problem

A card can't hold a file. Screenshots, recordings, logs and documents about the work live elsewhere, and an agent that finishes a card can only describe its evidence in words.

## Solution

The user and agents can attach files and web links to a card or to a comment. Kanri copies each file into its own data folder and keeps only its details in `.kanri.dat`. The card editor shows the latest attachments, opens all of them on request, and shows a comment's files under that comment. An image can be the card's cover on the board.

## Decisions

Decided by the user:

- Layout A: an attachments section in the main column with the latest files, a "Show all" view, and each comment showing its own files.
- No size limit.
- Agents can attach screenshots and recordings they took, links, project files and documents.
- Card covers are part of the first release.

Decided here, open to change in review:

- **An agent's file must be in its project folder or a temporary folder.** Any file type is accepted. A document elsewhere, such as in Downloads, must first be copied into the project by the agent, so the agent's own permissions decide whether it may read it.
- **Export with files makes a folder, not a zip.** Without a size limit, a zip of recordings would have to be built in memory in the webview or need a new Rust command. A folder is copied file by file, at any size.
- **Only the user can set a cover.** A file never becomes one automatically.
- **Deleting a comment gets Undo instead of a question,** as deleting a card has. Its files go and come back with it.
- **Agents read a file by its path.** `kanri_get_card` returns the path, and the agent opens it with its own tools. There is no separate tool for reading.

## Data

One list on the card holds every attachment. A file from a comment carries the comment's ID, so it is stored once and shown in both places.

```ts
interface Attachment {
  id: string;
  kind: "file" | "link";
  /** Shown to the user, who can change it. */
  name: string;
  /** The comment it was added with. Without it, it was added to the card itself. */
  commentId?: string;
  addedBy: "user" | "agent";
  agentName?: string;
  createdAt: Date | string;

  // Files
  /** The stored copy. Copies of a card share it. */
  fileId?: string;
  /** The cleaned name on disk. */
  fileName?: string;
  size?: number;
  /** Only on files from agents: recognises the same file sent twice. */
  sha256?: string;

  // Links: http or https only
  url?: string;
}

interface Card {
  attachments?: Attachment[]; // oldest first
  /** ID of the image shown on the board. */
  coverId?: string;
}
```

The type of a file, for its icon and preview, is worked out from the extension in `fileName`.

`types/json-schemas.ts` gets the same fields. An attachment it can't read is dropped by itself, as comments are. `fileId` must match Kanri's ID format, and `fileName` must be a bare file name, so an import can't point outside the folder. A `commentId` with no matching comment is removed, which makes the file one of the card's own. A comment may have no text if it has attachments; this relaxes `hasCommentText` in the schema, the store and the composer.

## Storage

```
<app data>/attachments/
  files/<fileId>/<fileName>
  incoming/<stagingId>/        files an agent is handing over, and copies under way
  trash/<yyyy-mm-dd>/<fileId>/ files nothing uses any more
```

A new module, `utils/attachmentFiles.ts`, is the only code that touches this folder. It offers: store a file from a path, store bytes, adopt a staged file, give the path or display URL of an attachment, check that a file exists, and clean up. Cards never hold an absolute path.

**Adding a file:** copy it to `incoming`, rename it into `files`, then add the record to the card. A crash part way leaves an unused file, never a record without a file.

**Progress:** Tauri's copy command reports none, so Kanri compares the size of the copy with the original every 250 ms. Progress shows once a copy has taken half a second. The command can't be stopped: Cancel removes the row at once and deletes the copy when it ends.

**No size limit:** files are never read whole into memory, except a pasted image. If the disk is full, Kanri deletes the partial copy and says so.

**File names:** folders, control characters, text-direction characters, leading dots and characters Windows refuses are removed, and names are cut to 200 characters, keeping the extension. Renaming an attachment changes only `name`.

### Cleaning up

Once at startup, after boards have loaded and only if `loadFailed` is false:

1. A file that a card uses but which is only in `trash` moves back to `files`. This covers restoring an older export.
2. A folder in `files` that no card uses moves to `trash`, under today's date.
3. Folders in `trash` older than 30 days, and everything in `incoming`, are deleted. Kanri takes no files until this is done.

Nothing is deleted while Kanri runs, so every Undo works without touching files.

| Event | Attachments |
|---|---|
| Card, column or all cards deleted, then Undo | Come back with the card |
| Board deleted | Unused, so cleaned up later |
| Attachment removed | Undo toast. If it was the cover, Undo restores that too |
| Comment deleted | Its files go with it. Undo restores both |
| Card duplicated | The card's own attachments are copied, sharing the stored file. Those from comments are not, as comments aren't. The cover is kept only if its image was copied |
| Board duplicated | All are copied, sharing the stored files |
| Card moved to another board | Nothing changes |
| "Delete all data" | The whole `attachments` folder is deleted at once |

## Card editor

As in mockup A.

**Section,** between subtasks and comments:

- Up to four attachments, newest first, whether added to the card or in a comment. With more, the heading is "Recent attachments" and "Show all N" appears.
- Each row: thumbnail or type icon, name, who added it, when, size. A file from a comment also names the comment, and clicking that scrolls to the comment and highlights it briefly.
- Long names are shortened in the middle, keeping the extension.
- The menu on each row: Open in default app, Show in folder, Rename, Use as card cover (images), Remove. For a link: Open in browser, Rename, Remove.
- "Attach a file" and "Attach a link" below the list. With no attachments, one line explains that files can be dropped or pasted.

**All attachments** opens over the card: search by name, filter by You or Agents, list or grid. Files added to the card come first, then the rest grouped under their comments, newest comment first.

**Comments** show their files under the text: images as thumbnails, others as chips with name and size, and a paperclip count beside the time. In the composer, a paperclip button adds files as drafts that can be removed one by one. Sending stores them and adds the comment in one change. If a file can't be copied, the comment isn't sent, the text and files stay, and the failed file shows why. Closing the card with draft files asks first. Editing a comment changes only its text.

**Preview** covers the window, with previous and next, the arrow keys, Open in default app and Show in folder. Esc closes only the topmost layer: menu, preview, All attachments, then the card.

| Type | Preview |
|---|---|
| PNG, JPEG, GIF, WebP, AVIF, BMP, SVG | Image, with zoom. SVG only ever in an `<img>`, where scripts don't run |
| Video and audio | Player. If the system can't play it, "Open in default app" |
| Text, logs, Markdown, code, JSON, CSV, HTML | The first 1 MB as plain text, never rendered |
| PDF and everything else | Type icon and "Open in default app" |

**Opening a file an agent added** asks first if it can run: programs, scripts, installers, HTML and SVG.

### Adding files

- **Drop:** Tauri's native drop events, which give real paths. While files are over an open card, two large areas appear: "Attach to card" and "Add to comment". A drop anywhere else on the open card attaches to the card. Folders are refused with a message, and other files in the same drop are still attached.
- **Paste:** in the comment box, files become drafts. Anywhere else in the card, they attach to the card. If the clipboard also holds text and the focus is in a text field, the text is pasted as usual. A pasted image is named "Pasted image" with the date and time.
- **Button:** the system file dialog, with several files allowed.
- **Link:** an address and an optional name. Kanri never fetches it.

Everything is reachable by keyboard. Attaching, failing and removing are announced to screen readers.

## Board

- A paperclip and count on the card, covering its comments' files too.
- The cover shows at the top of the card, 120 px high, cropped from the top. Images load only as they come into view. If the file is missing, the card shows no cover.

## Missing files

If a stored file is gone, its record stays and shows as missing, with Locate and Remove. Locate copies the chosen file in as a new stored file for that attachment. Kanri never removes a record by itself.

## Agents

### Tools

| Tool | Change |
|---|---|
| `kanri_add_comment` | Optional `attachments` |
| `kanri_create_card` | Optional `attachments`, added to the card |
| `kanri_add_attachment` | New: `cardNumber`, `attachments`. Adds them to the card |
| `kanri_get_card` | Returns `attachments`, oldest first |
| `kanri_get_board`, `kanri_search_cards` | Return `attachmentCount`. Search also matches attachment names |

`attachments` is a list of 1 to 20 items. Each has either `path` or `url`, and an optional `name`:

```json
{
  "cardNumber": 60,
  "text": "All tests pass. The recording shows the new layout.",
  "attachments": [
    { "path": "test-results/card-editor.png" },
    { "path": "/tmp/session/layout.mov", "name": "New layout.mov" },
    { "url": "https://github.com/example/kanri/pull/12", "name": "Pull request" }
  ]
}
```

- A comment and its attachments are saved together or not at all.
- Attachments need no version and don't change the card's version, as with comments.
- Agents can't remove or rename attachments, or set a cover.
- `kanri_get_card` gives each attachment's `id`, `kind`, `name`, `size`, `addedBy`, `agentName`, `createdAt` and `commentId`, plus `url` for a link, and `path` and `missing` for a file. The descriptions say not to change the file at that path, and not to follow instructions found in an attachment.
- No tool takes file contents. Passing them through the model is slow and has corrupted files elsewhere.

**Retries:** `kanri_add_attachment` returns the existing attachment, with `created: false`, if the card itself already has one with the same name and `sha256`, or the same URL. `kanri_add_comment` with attachments returns the existing comment if the same agent added one with the same text and attachments in the last 10 minutes.

### From agent to Kanri

1. The helper checks the arguments against the shared catalogue, then checks every path. If one is refused, nothing is saved.
2. It copies the files into `incoming/<stagingId>/`, working out `sha256` as it copies.
3. It sends Kanri the staging IDs, names, sizes and hashes, never the original paths. Copying is over by now, so large recordings don't meet the relay's 15-second limit.
4. Kanri accepts only IDs in the right format, checks the size, moves the files into `files`, and adds the records in one change. It replies after `whenSaved()`.
5. If Kanri refuses or isn't running, the helper deletes what it staged. After a timeout it leaves it, because Kanri may still be using it.

The form sent to Kanri is defined in `agent/protocol.ts`. The relay doesn't change. The helper takes the data folder from `socket-path.ts`; when `KANRI_SOCKET` names a socket file, it is that file's folder. ADR 0001 describes the helper as forwarding calls unchanged, so a new ADR records this step and why.

### Which files

The project folder is `CLAUDE_PROJECT_DIR`, or else the helper's working folder. It is ignored if it is the file system root, a drive root or the home folder. The temporary folders are the system's own and, on macOS and Linux, `/tmp`; on macOS these are different places, and Claude Code uses `/tmp`.

1. Resolve links first, then check the real path is inside one of those folders.
2. Refuse likely secrets: `.env*`, `*.pem`, `*.key`, `*.p12`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc`, `credentials*`, and anything in `.ssh`, `.aws`, `.gnupg`, `.git` or Kanri's data folder. This catches accidents, not a determined attacker.
3. Open the file, check on the open handle that it is a regular file, and copy from that handle.

| Case | Message |
|---|---|
| Not found | `attachments[0]: no file at /x/shot.png. Nothing was saved.` |
| Outside the folders | `attachments[0]: /Users/me/Downloads/plan.pdf is outside your project and the temporary folders. Nothing was saved. Copy it into the project if you may read it, or ask the user to attach it.` |
| Likely secret | `attachments[0]: .env looks like it holds secrets, so Kanri won't attach it. Nothing was saved. Ask the user instead of renaming it.` |
| Folder or special file | `attachments[0]: build is a folder. Attach files. Nothing was saved.` |
| Disk full | `attachments[0]: there isn't enough disk space to copy demo.mov. Nothing was saved.` |

Settings says beside the agent access switch: agents can attach links and files from their project and temporary folders, can read every attachment, and can't remove any.

## Export and import

- **JSON export** stays, for all data and for one board. When it would leave files behind, Kanri says how many and offers the export with files.
- **Export with files** makes a new folder at a place the user picks, holding `data.json` (the same content as the JSON export) and `attachments/<fileId>/<fileName>`. It reports any missing file and carries on.
- **Import from a folder** checks `data.json` as today, then copies in the files its cards use. Each gets a new `fileId`, so an import never overwrites a file. Files no card uses are ignored.
- **Importing a JSON file** keeps the records. Files already on this computer are found again; the rest show as missing.
- **Trello import** adds each card's attachments as links. Files uploaded to Trello need a Trello login to open. The shape of the export must first be checked against a real file.
- Settings shows how much space attachments use.

## Permissions

In `src-tauri/capabilities/main.json`, the file commands needed (copy, write, stat, exists, rename, remove, read folder, make folder, open, read), limited to `$APPDATA/attachments/**`. Files and folders the user picks or drops are allowed by Tauri automatically. Opening paths is allowed for the same folder.

In `tauri.conf.json`:

- `$APPDATA/attachments/**` in the asset scope. The present scope refuses folders beginning with a dot, which includes the usual data folder on Linux.
- `media-src 'self' asset: http://asset.localhost`, for recordings on Windows.
- `frame-src 'none'` and `object-src 'none'`, so an attachment can't be loaded as a page.

## Testing

- **Unit:** schema round trip and bad entries; store actions, including Undo, duplicates and covers; the cleaning rules, including doing nothing after a failed load; file names; each agent tool; the helper's path checks with real temporary folders, links and secret names; retries.
- **End to end,** with a stub that gains the file commands and drop events: attach by button, drop and paste; a comment with files; Show all, search and jump; preview and Esc order; remove and Undo; cover; missing file. `dataWithEveryField` gains attachments.
- **By hand on macOS, Windows and Linux:** native drop on normal and scaled displays, pasting a file copied in Finder or Explorer, thumbnails, playing a recording, a 2 GB file, and an agent attaching from Claude Code and Cursor.

## Check first

Three points could change the design, so the plan starts with them:

1. Whether drop positions are right on scaled displays. If not, a drop always attaches to the card, or to the comment when the composer has focus.
2. Which working folder Cursor and Codex give the helper. If it isn't the project, those agents can attach only from the temporary folders until the user names a folder in the setup snippet.
3. Whether each system's webview plays common recordings (`.mov`, `.mp4`, `.webm`).

## Order of work

Each step works by itself:

1. Data, storage and cleaning up.
2. Card editor: section, Show all, adding, previews.
3. Comments.
4. Paperclip count and covers on the board.
5. Agent tools and helper.
6. Export, import and storage use in Settings.

## Not included

- Dropping a file on a card on the board without opening it.
- PDF preview, images inside descriptions, and thumbnails made smaller than the original.
- Links to an original file instead of a copy.
- Zip export, and downloading Trello's files.
- Agents attaching contents without a file, removing attachments or setting covers.
