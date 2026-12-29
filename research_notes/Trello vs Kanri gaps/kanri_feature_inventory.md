# Kanri feature inventory

Audit of `/Users/khushal/code-playground/kanri` as of 2026-12-22. App version in `package.json` and `version_info.json` is **0.8.2**. Source of truth is the repository files. Kanri MCP was available in the session but was not used as evidence.

Citations are repository paths, with line numbers where they pin a claim.

---

## What is the board/column/card data model?

### Takeaway
Kanri stores boards, columns, and cards in TypeScript interfaces and Zod schemas. Cards have name, description, colour, due date, subtasks, tags, comments, type, priority, a global card number, and `blockedBy`/`parent` links. There is no schema field for assignees, attachments, custom fields, archive state, start dates, estimates, or activity history.

### Cited Findings
- `Board` fields: `background?`, `columns`, `id`, `lastEdited?`, `createdAt?`, `title`, `globalTags?`. — [Source](types/kanban-types.d.ts) lines 22–30
- `BackgroundSettings` fields: `blur`, `brightness`, `src`. — [Source](types/kanban-types.d.ts) lines 32–36
- `Column` fields: `cards`, `id`, `title`. No WIP limit, colour, or archive flag. — [Source](types/kanban-types.d.ts) lines 38–42
- `Task` (subtask) fields: `finished`, `id?`, `name`. — [Source](types/kanban-types.d.ts) lines 44–48
- `Tag` fields: `id?`, `text`, `style?`, `color?`. — [Source](types/kanban-types.d.ts) lines 50–55
- `CardComment` fields: `id`, `author` (`"user" | "agent"`), `agentName?`, `text`, `createdAt`, `editedAt?`. — [Source](types/kanban-types.d.ts) lines 57–66
- `CardType` is `"story" | "task" | "bug"`. `CardPriority` is `"urgent" | "high" | "medium" | "low"`. — [Source](types/kanban-types.d.ts) lines 68–70; [Source](utils/cardValues.ts) lines 32–34
- `Card` fields: `color?`, `description?`, `dueDate?`, `id?`, `isDueDateCounterRelative?`, `isDueDateCompleted?`, `name`, `number?`, `priority?`, `tasks?`, `type?`, `tags?`, `comments?`, `blockedBy?`, `parent?`. — [Source](types/kanban-types.d.ts) lines 72–92
- Card numbers are unique across all boards, never reused, and omitted on dividers. — [Source](types/kanban-types.d.ts) lines 80–81; [Source](docs/adr/0002-card-numbers-are-one-global-sequence.md) lines 7–9
- `blockedBy` holds card numbers of blockers; a number may belong to a deleted card. `parent` is a card number. — [Source](types/kanban-types.d.ts) lines 87–91
- `Theme` colour keys: `accent`, `accentDarker`, `bgPrimary`, `elevation1`–`elevation3`, `text`, `textButtons`, `textD1`–`textD4`. Theme identifiers: `catppuccin`, `custom`, `dark`, `light`, `auto`. — [Source](types/kanban-types.d.ts) lines 94–114
- Zod `kanriCardSchema` matches the card interface, with extra import rules: invalid `number` is dropped; unknown `type`/`priority` are dropped; unreadable comments are dropped; `blockedBy` is de-duplicated and sliced to `maxBlockedBy`; `parent` is a positive integer. — [Source](types/json-schemas.ts) lines 57–93
- Zod `kanriBoardSchema` and `kanriColumnSchema` match the TypeScript board/column shapes. Dates on import are strings. — [Source](types/json-schemas.ts) lines 95–118
- Comment import schema requires Markdown text up to `maxCommentLength` (10,000) with non-whitespace content. — [Source](types/json-schemas.ts) lines 48–55; [Source](utils/comments.ts) lines 27–30
- `maxBlockedBy` is 50. Parent links are one level deep. Loops in `blockedBy` are rejected. Dividers cannot be linked. — [Source](utils/cardLinks.ts) lines 35, 44–54, 107–114
- A divider is a card named `---`. — [Source](utils/cardValues.ts) lines 26–30; [Source](GLOSSARY.md) lines 26–29
- Pin records (not on `Board`): `id`, `title`, optional `pinIcon`, optional `pinIconText`. — [Source](types/json-schemas.ts) lines 144–154; [Source](stores/boards.ts) line 31
- Full-export schema `kanriJsonSchema` includes boards, pins, theme, zoom, sorting, several settings, `lastCardNumber`, and `agentAccessEnabled`. It does not include `locale`, `disableSpellcheck`, or `autostartEnabled`. — [Source](types/json-schemas.ts) lines 126–156
- Persistence is one Tauri `LazyStore` file named `.kanri.dat`. — [Source](stores/tauriStore.js) lines 27–28; [Source](CLAUDE.md) lines 45–47
- Cards have no `createdAt`. Boards do. — [Source](types/kanban-types.d.ts) lines 22–30, 72–92
- Descriptions are stored as HTML from the TipTap editor, not as Markdown. Agents see Markdown converted from that HTML. — [Source](agent/markdown.ts) lines 22–28; [Source](components/kanban/KanbanDescriptionEditor.vue) lines 106–107
- Preset card colours are saved as Tailwind class names (`bg-pink-600`, etc.); custom colours are `#rrggbb`. — [Source](utils/tint.ts) lines 25–35; [Source](components/card-editor/ColorPicker.vue) lines 66–76

### Inferences
- Zod strips unknown keys on import, so any extra Trello-like field that is not in `kanriCardSchema` is lost after conversion. `CLAUDE.md` states this for new fields. — [Source](CLAUDE.md) lines 56–57
- Subtasks are a single flat list per card. Named multiple checklists are not modelled; Trello import flattens every checklist into `tasks`. — [Source](pages/import.vue) lines 652–669

### Gaps
- Whether old saved descriptions that are plain text (not HTML) still render correctly was not verified in a running app.
- `style` on tags is still in the schema; the current tag editor writes `color` and `style` together when a colour is set. — [Source](stores/boards.ts) lines 307–316

---

## What can a user do on a board: create/edit/move/copy/archive/delete cards and columns, drag-and-drop, multi-select, filters, search, sort?

### Takeaway
A user can create, rename, reorder, duplicate, and delete boards, columns, and cards; drag cards and columns; filter cards on the open board; and search boards and card names globally. Archive, multi-select, and in-column card sort are not implemented.

### Cited Findings

**Boards**
- Create a board with a name, editable default columns (`Backlog`, `Todo`, `Work in progress`, `Done`), or example cards. Empty names are rejected. Max name length 500. — [Source](components/NewBoardForm.vue) lines 22–39, 42–75, 101–130; [Source](utils/boardDefaults.ts) lines 26–29; [Source](utils/exampleData.ts) lines 24–48
- First-run home shows the new-board form and an import link. — [Source](pages/index.vue) lines 23; [Source](components/home/FirstRun.vue) lines 22–34
- Home lists boards as tiles with preview, pin mark, column/card counts, and last-edited date. — [Source](components/home/BoardTile.vue) lines 22–36; [Source](components/home/BoardPreview.vue) lines 22–29
- Home search matches board titles (case-insensitive substring). Sort by name, date created, or last edited, with reverse order. — [Source](pages/index.vue) lines 42–88, 156–171; [Source](utils/boardList.ts) lines 27–32; [Source](utils/sorting.ts) lines 27–74
- Board actions from home tile menu: rename, pin/unpin, duplicate, export, delete. — [Source](components/home/BoardTile.vue) lines 50–68
- Board actions from the board header menu: rename, edit tags, change background, zoom, pin/unpin, duplicate, export, delete. — [Source](pages/kanban/[id].vue) lines 143–168
- Board title can be edited inline on the board page (max 500). — [Source](pages/kanban/[id].vue) lines 109–130
- Duplicate board copies columns/cards, appends ` (duplicate)`, and assigns new card numbers. — [Source](stores/boards.ts) lines 159–173
- Delete board asks for confirmation. Deleting a board also removes its pin. — [Source](pages/index.vue) lines 30–36, 188–195; [Source](stores/boards.ts) lines 155–158
- Pins appear in the sidebar; recent unpinned boards (up to 5, by `lastEdited`) also appear. Pin icons can be a Phosphor icon or a letter/emoji. — [Source](stores/boards.ts) lines 76–84; [Source](components/Sidebar.vue) lines 77–104; [Source](components/PinnedItem.vue) lines 21–50; [Source](i18n/locales/en.json) lines 174–182

**Columns**
- Add a column (default title `"New Column"`). Rename by clicking the title. Delete a column (confirm if it has cards). Delete all cards in a column. — [Source](stores/boards.ts) lines 360–365, 393–400; [Source](components/kanban/Column.vue) lines 24–84, 262–293; [Source](pages/kanban/[id].vue) lines 215–224, 638–658
- Columns can be drag-reordered horizontally. Cards can be drag-reordered within and across columns on the same board. — [Source](pages/kanban/[id].vue) lines 179–188, 509–514; [Source](components/kanban/Column.vue) lines 87–115, 230–251
- Horizontal drag-scroll of the board. — [Source](pages/kanban/[id].vue) lines 173–176
- Optional “add card to the top” button. Optional card count per column (dividers excluded). — [Source](components/kanban/Column.vue) lines 45–54, 208; [Source](stores/settings.ts) lines 39–40
- Add-card form stays open so several cards can be typed in a row. New cards get empty description, colour, tasks, tags, and due date. — [Source](components/kanban/Column.vue) lines 318–340
- Column delete and “delete all cards” can be undone from a toast until the message goes away. Restore puts cards back, or into the first column if theirs is gone. — [Source](pages/kanban/[id].vue) lines 573–620, 654–658; [Source](stores/boards.ts) lines 367–385, 468–480
- There is no `copyColumn` / `duplicateColumn` action in the store or UI. Grep of `*.{vue,ts,js}` found no such identifiers. — [Source](stores/boards.ts)

**Cards**
- Click a card to open the editor. Inline rename from the card. Context menu: rename, move to (any board/column), duplicate, delete. Dividers cannot be opened or renamed from the card chrome. — [Source](components/kanban/Card.vue) lines 28–46, 130–164, 263–265
- Duplicate card copies the card in the same column, suffixes ` (copy)`, assigns a new number, and drops comments. — [Source](stores/boards.ts) lines 427–443
- Card delete is undoable via toast. Comment delete asks first and has no undo. — [Source](pages/kanban/[id].vue) lines 588–636
- Move-to menu lists every board and its columns; the current column is disabled. This is the UI path for moving a card to another board. — [Source](components/kanban/MoveTo.vue) lines 36–67, 101–104; [Source](stores/boards.ts) lines 547–568
- Card editor column select moves the card to another column on the **same** board. — [Source](components/modal/EditCard.vue) lines 62–68; [Source](pages/kanban/[id].vue) lines 550–556
- Creating a card named `---` makes a divider. — [Source](utils/cardValues.ts) lines 26–30; [Source](components/kanban/Card.vue) lines 47–48
- Card face shows tags, number, type, priority, description icon, subtask progress, comment count, blocked-by count, parent number, and due date (overdue styling if past and not completed). — [Source](components/kanban/Card.vue) lines 50–128, 225–261

**Filter / search / sort**
- Board header “Filter cards” supports prefixes `name:`, `tag:`, `description:`. Default query fuzzy-matches card names (subsequence ≥ 0.6) **or** tag substring. Default tag match uses case-sensitive `includes`. — [Source](components/kanban/SearchBar.vue) lines 21–58, 77–90; [Source](components/kanban/Column.vue) lines 379–460
- Prefixed `name:`, `tag:`, and `description:` matches are case-insensitive substrings. Description filter runs on the stored HTML string. — [Source](components/kanban/Column.vue) lines 418–448
- Drag while filtered maps visible indices back to the full card list. — [Source](components/kanban/Column.vue) lines 234–250
- Quick switcher (`Ctrl/⌘ K`) searches board titles, card **names**, and actions. Card search is name-only via `quickSearch`. Opening a card uses `?card=<id>`. — [Source](components/QuickSwitcher.vue) lines 72–83; [Source](components/QuickSwitcherSearch.vue) lines 125–154; [Source](utils/quickSearch.ts) lines 51–78; [Source](pages/kanban/[id].vue) lines 531–542
- There is no in-column “sort cards by due date/priority/name” control. Cards stay in manual order. — [Source](stores/boards.ts) lines 539–545 (reorder only)
- No multi-select: card UI has no selection set, shift-click, or bulk actions. Card click opens one editor. — [Source](components/kanban/Card.vue) lines 28–30, 263–265
- No archive: no archive field, archived column, or archive action in types, store, or board UI. — [Source](types/kanban-types.d.ts); [Source](stores/boards.ts)

### Inferences
- Research note dated 2026-12-22 records the case-sensitive default tag filter as bug #43 and a column-reorder drop regression as bug #44. `utils/cardFilter.ts` is planned in that note and is **not** in the repo (glob found 0 files). Current `Column.vue` still has the inline matcher. — [Source](docs/research/2026-12-22-kanri-upgrades-high-priority.md) lines 13–16, 43–50; [Source](components/kanban/Column.vue) lines 411–460
- Cross-board drag-and-drop is not offered; drag groups are per-board columns (`group-name="cards"`). Cross-board moves go through Move to. — [Source](components/kanban/Column.vue) lines 87–96; [Source](components/kanban/MoveTo.vue)

### Gaps
- Column-reorder bug #44 was not re-tested in this audit; the research note says it was reproduced on 2026-12-22. — [Source](docs/research/2026-12-22-kanri-upgrades-high-priority.md) lines 14–15
- Whether drag-and-drop of a divider works the same as a card was not separately verified beyond the divider being a named card in the column list.

---

## What card-detail UX exists (description markdown, comments, subtasks, tags, dates, attachments, activity)?

### Takeaway
The card editor is a two-pane modal: name, rich-text description, subtasks, and Markdown comments on the left; column, type, priority, due date, tags, blocked-by/parent links, and colour on the right. Attachments and an activity/history feed are not present.

### Cited Findings
- Editor layout: card number, name, description, subtasks, comments; sidebar fields and duplicate/delete. — [Source](components/modal/EditCard.vue) lines 39–127
- Name editing is a dedicated control. — [Source](components/modal/EditCard.vue) line 43; [Source](components/card-editor/Name.vue)
- Description editor is TipTap StarterKit + Typography + TextAlign. Toolbar: bold, italic, strikethrough, bullet list, numbered list, inline code, code block, align left/center/right/justify. Saves HTML on blur. No heading buttons in the toolbar. StarterKit still allows headings via keyboard/Markdown input. — [Source](utils/descriptionEditor.ts) lines 30–33; [Source](components/kanban/KanbanDescriptionEditor.vue) lines 91–127
- Agent-facing description Markdown covers paragraphs, headings, bold, italic, strikethrough, inline code, code blocks, lists, blockquotes, horizontal rules, line breaks. Links and images become text with the address in brackets. Alignment is dropped when converting to Markdown. — [Source](agent/catalogue.ts) lines 209–214; [Source](agent/markdown.ts) lines 22–28
- Subtasks: add, rename, tick/untick, delete, drag-reorder, progress bar. User UI can delete subtasks. — [Source](components/card-editor/Tasks.vue) lines 22–115
- Comments: oldest first; author “You” or agent display name; timestamps; “(edited)”; user can edit own comments; user can delete any comment; agents cannot edit/delete via MCP. Rendered with markdown-it; raw HTML, links, and images disabled. Max 10,000 characters. Submit/save with Ctrl/⌘+Enter. — [Source](components/card-editor/Comments.vue) lines 22–96; [Source](utils/commentMarkdown.ts) lines 27–32; [Source](utils/comments.ts) lines 27–52; [Source](GLOSSARY.md) lines 66–68
- Due date: date-time picker (`v-calendar`, 24h), remove, “Mark as complete”, “Show as countdown”. Overdue cards highlight on the board. Relative countdown uses minutes/hours/days. — [Source](components/card-editor/DueDate.vue) lines 22–75; [Source](utils/dueDate.ts) lines 29–60; [Source](components/kanban/Card.vue) lines 124–128, 246–253
- Setting `defaultRelativeDueDatesEnabled` makes new due dates default to countdown display. — [Source](stores/settings.ts) lines 41, 78, 158–160; [Source](components/modal/EditCard.vue) lines 90–94
- Tags: pick or create board tags from the card; remove from card; open board tag editor. Tag names can match by exact name or unique prefix. — [Source](components/card-editor/TagPicker.vue) lines 24–40; [Source](utils/cardTags.ts) lines 29–39; [Source](components/modal/CardTags.vue) lines 3–18
- Board tag editor: rename, recolour (any colour), delete (also removes from cards). — [Source](components/modal/CardTags.vue); [Source](stores/boards.ts) lines 277–332
- Card type and priority selects, including “None”. — [Source](components/modal/EditCard.vue) lines 69–86; [Source](i18n/locales/en.json) lines 340–356
- Links: add blockers by card number, set parent by number, list children, open a linked card, show deleted targets. — [Source](components/card-editor/Links.vue) lines 21–40; [Source](i18n/locales/en.json) lines 357–375; [Source](stores/boards.ts) lines 69–74
- Colour: none, eight presets, custom hex. — [Source](components/card-editor/ColorPicker.vue) lines 22–55, 66–76; [Source](i18n/locales/en.json) lines 293–304
- No attachment UI or schema field. No activity/history list on the card. Comments are the only chronological notes. — [Source](types/kanban-types.d.ts) lines 72–92; [Source](components/modal/EditCard.vue)

### Inferences
- Description UX is rich text stored as HTML, while comments are Markdown. The README phrase “rich-text descriptions” matches the editor; it does not mean Markdown source editing for descriptions. — [Source](README.md) line 56; [Source](components/kanban/KanbanDescriptionEditor.vue)

### Gaps
- Heading insertion via Markdown shortcuts in TipTap was not exercised in the running app.
- Whether clicking a comment URL is possible: renderer disables links, so they should appear as text. — [Source](utils/commentMarkdown.ts) lines 27–29

---

## What board-level features exist (backgrounds, zoom, pin, templates, import/export, print)?

### Takeaway
Boards support custom background images with blur and brightness, global zoom, pin-to-sidebar, duplicate, and JSON export. There are no board templates beyond default/example columns, and no print view.

### Cited Findings
- Custom background: choose a local image, blur 0–20, brightness 0–100%, remove background. Missing image files are cleared on load. Title colour is chosen for contrast against the image. — [Source](components/modal/CustomBackground.vue) lines 22–49; [Source](composables/useBackgroundImage.ts) lines 31–32, 100–180
- Zoom levels `-1, 0, 1, 2` map to column widths `w-48` / `w-64` / `w-96` / `w-[560px]` and font sizes 12.5 / 14 / 18 / 22 px. UI shows `columnZoomLevel * 50 + 100` percent. Zoom is global, not per board. — [Source](components/kanban/Column.vue) lines 199–206; [Source](components/kanban/ZoomAdjustment.vue) lines 20; [Source](stores/settings.ts) line 38
- Pin/unpin from board menu and home tile. — [Source](pages/kanban/[id].vue) lines 155–158; [Source](stores/boards.ts) lines 247–258
- Export one board as JSON from the board menu, home tile, or import page. — [Source](utils/exportBoard.ts) lines 27–33; [Source](pages/import.vue) lines 63–82, 197–226
- New-board “templates”: default four columns, user-edited columns, or example Todo/Doing/Done cards. No saved user templates. — [Source](components/NewBoardForm.vue) lines 72–75, 101–104; [Source](utils/exampleData.ts)
- No `window.print` or print stylesheet in app source (grep of `*.{vue,ts,js,json}`). — grep result
- Sidebar collapse, including automatic collapse below 900px width. — [Source](components/Sidebar.vue) lines 147–148; [Source](stores/settings.ts) line 35
- Changelog modal appears when `lastInstalledVersion` differs from the current version. — [Source](stores/layout.ts) lines 55–73; [Source](pages/index.vue) lines 114, 149–152
- Load failure screen if boards cannot be read; retry reloads the window. — [Source](layouts/default.vue) lines 35–44, 88–91
- Single-instance: a second launch focuses the existing window. Window size/position persist, except visibility. — [Source](src-tauri/src/lib.rs) lines 38–59
- Reload shortcuts F5 and Ctrl/⌘+R are blocked on the board page. — [Source](pages/kanban/[id].vue) lines 411–414

### Inferences
- README’s planned “save individual boards to different file paths” is not implemented; all boards live in `.kanri.dat`. — [Source](README.md) lines 51–53; [Source](stores/tauriStore.js) line 27

### Gaps
- Print was searched only in source; OS-level print of the webview was not tested.

---

## What settings, themes, layout options, i18n locales, and keyboard shortcuts exist?

### Takeaway
Settings cover theme, zoom, board display options, language, spellcheck, autostart, animations, agent access, import/export, and delete-all-data. Eleven locales ship. Documented shortcuts cover search, column/card creation, zoom, and help.

### Cited Findings

**Settings UI** (`pages/settings.vue`)
- Appearance: theme picker; custom theme editor and JSON import/export when theme is custom; animations toggle. — lines 35–59
- Boards: zoom; add cards at the top; show card counts; default relative due dates. — lines 61–85
- General: language; disable spellcheck; open at login. — lines 88–108
- Agents (macOS/Linux only): enable agent access, connection status, Claude Code and Cursor setup snippets. — lines 110–118; [Source](utils/platform.ts) lines 27–28
- Data: open import/export; delete all data. — lines 120–135

**Settings store keys**
- `locale` (default `"en"`), `animationsEnabled` (true), `autostartEnabled` (from OS, not the store), `disableSpellcheck` (false), `sidebarCollapsed` (false), `columnZoomLevel` (0), `addToTopOfColumnButtonEnabled` (false), `displayColumnCardCountEnabled` (true), `defaultRelativeDueDatesEnabled` (false), `agentAccessEnabled` (false), `boardSortingOption` (`createdAt`), `reverseSorting` (false). — [Source](stores/settings.ts) lines 26–62, 66–106

**Themes**
- Built-in: light, dark, Catppuccin; plus auto (system light/dark) and custom. — [Source](components/ThemePicker.vue) lines 68–78; [Source](utils/themes.ts) lines 24–67
- Custom editor edits accent, text, button text, primary background, three elevations; derived `accentDarker` and dim text colours. — [Source](components/CustomThemeEditor.vue) lines 26–47
- Custom theme import/export is a JSON object matching `kanriThemeSchema`. — [Source](pages/settings.vue) lines 163–222; [Source](types/json-schemas.ts) lines 27–39

**i18n**
- Locales: `en`, `de`, `es`, `pt_br`, `zh_cn`, `ru`, `uk`, `fr`, `tr`, `th`, `ja`. Fallback `en`. Browser language detection off. — [Source](nuxt.config.ts) lines 42–61; [Source](i18n/i18n.config.ts) lines 5–8
- Locale files exist for each of those codes. — [Source](i18n/locales/)

**Keyboard shortcuts** (help modal)
- Ctrl/⌘+K: search boards, cards and actions
- Ctrl/⌘+B: add a column
- Ctrl/⌘+N: add a card to the selected column, or the last one
- Ctrl/⌘+T: rename the selected column, or the last one
- Ctrl/⌘+D: delete the last column
- Ctrl/⌘+Alt+←/→ (also `h`/`l` in the handler): move to another column while renaming or adding cards
- Ctrl/⌘ + `+` / `−`: zoom in or out
- F1: open help
— [Source](components/modal/Help.vue) lines 66–81; [Source](i18n/locales/en.json) lines 379–397; [Source](pages/kanban/[id].vue) lines 363–492
- Board shortcuts do nothing while a dialog is open. — [Source](pages/kanban/[id].vue) lines 416–417
- Quick switcher: ↑/↓ move, Enter open, Esc close. — [Source](components/QuickSwitcherSearch.vue) lines 78–81
- Comment compose/edit: Ctrl/⌘+Enter. — [Source](components/card-editor/Comments.vue) lines 64–65, 91–92
- Escape cancels add-card, rename, title edit, board title edit. — [Source](components/kanban/Column.vue) lines 356–358; [Source](pages/kanban/[id].vue) line 120

**Other UX**
- Toasts with Undo. — [Source](components/ToastHost.vue); [Source](i18n/locales/en.json) lines 229–231
- Help links: FAQ, GitHub issues, Discord; licenses pages. — [Source](components/modal/Help.vue) lines 60–64
- Spellcheck can be turned off for card/column/comment fields. — [Source](stores/settings.ts) lines 34, 132–135

### Inferences
- `locale` and `disableSpellcheck` persist in the Tauri store via settings setters, but full JSON export/import does not round-trip them. — [Source](stores/settings.ts) lines 115–135; [Source](pages/import.vue) lines 166–184
- Autostart is an OS setting, not stored in `.kanri.dat`. — [Source](stores/settings.ts) lines 125–130

### Gaps
- Completeness of non-English locale files versus `en.json` was not compared key-by-key.
- README still lists internationalization as a future 1.0 item, while the app already ships 11 locales. — [Source](README.md) lines 65–66; [Source](nuxt.config.ts) lines 42–55

---

## What import/export formats are supported (Trello JSON, Kanri JSON, CSV)?

### Takeaway
Import: Kanri board JSON, Trello board JSON, GitHub Projects TSV, full Kanri backup JSON, and KanbanElectron JSON. Export: one Kanri board JSON, full Kanri backup JSON, and custom theme JSON. There is no CSV import or export.

### Cited Findings
- Import page “Add boards”: From Kanri, From Trello®, From GitHub Projects. Multiple files allowed. — [Source](pages/import.vue) lines 25–40; [Source](i18n/locales/en.json) lines 117–121
- Import page “Replace everything”: From Kanri, From KanbanElectron. Full Kanri import replaces boards, pins, theme, and listed settings. — [Source](pages/import.vue) lines 41–55, 238–331
- Export: one board JSON; everything JSON. — [Source](pages/import.vue) lines 58–92, 131–195
- Kanri single-board import validates `kanriBoardSchema`. Duplicate board IDs prompt to import as a duplicate. Imported cards are renumbered; links between imported cards follow; links to other cards are dropped. — [Source](pages/import.vue) lines 413–497; [Source](utils/cardLinks.ts) lines 119–128
- Full Kanri import keeps links to cards outside the import (they read as deleted) and never imports `agentAccessEnabled`. After import the app reloads (`router.go(0)`). — [Source](pages/import.vue) lines 292–330; [Source](CLAUDE.md) lines 53–54
- Trello schema reads lists, cards, labels, checklists. Closed **lists** are skipped. Card `closed` is parsed by the schema but never checked in `trelloParse`, so archived Trello cards are still imported if their list is open. — [Source](types/json-schemas.ts) lines 165–217; [Source](pages/import.vue) lines 634–642, 645–692
- Trello mapping: list → column; card name, description, due date, labels → tags, checklists flattened to subtasks. Labels with empty names are skipped for `globalTags`. New Kanri board id is generated. Card Trello ids are kept. — [Source](pages/import.vue) lines 645–713
- Trello fields in the schema do **not** include members, attachments, comments, covers, start dates, or custom fields. — [Source](types/json-schemas.ts) lines 165–217
- GitHub Projects import expects TSV header `Title	URL	Assignees	Status	Labels`. Status becomes columns; labels become tags; URL becomes the description. The Assignees column is discarded (`const [title, url, , status, labels]`). — [Source](pages/import.vue) lines 731–816
- KanbanElectron full import maps `lists` to `columns` and restores theme/zoom. — [Source](pages/import.vue) lines 333–411; [Source](types/json-schemas.ts) lines 120–124, 158–163
- File dialogs accept `.json` for Kanri/Trello/KanbanElectron and `.tsv` for GitHub. — [Source](pages/import.vue) lines 199–204, 549–554, 733–737
- No CSV path: grep for `csv` in app source only hit a unit-test card name. — grep result
- Theme JSON import/export is separate from board import. — [Source](pages/settings.vue) lines 40–50, 163–222

### Inferences
- README “Basic data import from Trello, granular or full export” matches the import page, but omits GitHub TSV and KanbanElectron. — [Source](README.md) line 60
- An older research note (`docs/research/2026-12-18-jira-zoho-sprints-gap-analysis.md` line 78) says Kanri has “only its own export/import”. That statement is outdated relative to current `pages/import.vue`.

### Gaps
- Sample Trello exports were not imported in this audit; mapping is from source only.
- Whether Trello label colour names always convert via `cssColorStringToHex` was not traced beyond the call site. — [Source](pages/import.vue) lines 677–678

---

## What agent/MCP capabilities exist, and are they user-facing?

### Takeaway
Agent access is a user-facing opt-in setting on macOS and Linux. Agents talk MCP through a stdio helper; Kanri itself is not an HTTP MCP server. Fifteen tools can read and change boards; none delete.

### Cited Findings
- User-facing: Settings group “Agents”, switch “Agent access”, status off/waiting/connected, copyable Claude Code command and Cursor `mcp.json` snippet. Hidden on Windows. Off by default. — [Source](pages/settings.vue) lines 110–118; [Source](components/AgentAccessSetup.vue) lines 24–66; [Source](stores/settings.ts) lines 43–44; [Source](i18n/locales/en.json) lines 94–109
- Architecture: helper (`agent-helper/`) is a stdio MCP server; Unix socket `agent.sock` (`agent-dev.sock` in debug); webview handler runs tools. — [Source](CLAUDE.md) lines 76–84; [Source](docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md) lines 7–13; [Source](src-tauri/src/agent_relay.rs) lines 6–18; [Source](src-tauri/src/lib.rs) lines 62–64
- Windows unsupported until a named pipe exists. — [Source](docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md) line 12; [Source](utils/platform.ts) lines 27–28
- Catalogue comment: “No tool deletes anything.” — [Source](agent/catalogue.ts) lines 28, 36–38
- Server instructions: Kanri has no built-in workflow; agents should comment rather than rewrite descriptions. — [Source](agent/catalogue.ts) lines 112–118
- Tools and implementations (15): `kanri_list_boards`, `kanri_get_board`, `kanri_get_card`, `kanri_search_cards`, `kanri_create_board`, `kanri_create_card`, `kanri_set_description`, `kanri_add_subtask`, `kanri_update_subtask`, `kanri_tag_card`, `kanri_create_tag`, `kanri_untag_card`, `kanri_add_comment`, `kanri_update_card`, `kanri_move_card`. — [Source](agent/catalogue.ts) lines 120–345; [Source](agent/tools/index.ts) lines 42–58
- `kanri_get_board` refuses boards with more than 300 cards. — [Source](agent/catalogue.ts) lines 129–136
- `kanri_search_cards` filters: text (name, description, subtask names), board, column, tag, card type, priority, due range; page size up to 50. — [Source](agent/catalogue.ts) lines 150–168
- Writes that change a card need a `version` hash of card content (not position). Moves keep the version. — [Source](agent/catalogue.ts) lines 75–76, 333–336; [Source](agent/cards.ts) lines 127–133
- Agents cannot delete cards, columns, boards, tags, comments, or subtasks. Subtasks can be renamed or ticked. Comments can be added only. — [Source](agent/catalogue.ts) lines 236–241, 297–303
- `kanri_move_card` is same-board only. — [Source](agent/catalogue.ts) lines 331–336
- Agent writes go through the boards store and wait for save. — [Source](CLAUDE.md) lines 83–84
- Name limits for agents: 1–500 characters; descriptions 50,000 Markdown characters; tags 50 characters. — [Source](agent/catalogue.ts) lines 59–62, 102–103
- Helper package: `kanri-agent-helper` 0.1.0, MCP SDK `@modelcontextprotocol/server`. — [Source](agent-helper/package.json) lines 1–14
- Settings copy warns that `pnpm tauri build` builds the helper; dev needs `pnpm build:agent-helper`. Helper path is the source-tree `agent-helper/dist/kanri-agent.js`. — [Source](i18n/locales/en.json) lines 104–108; [Source](nuxt.config.ts) lines 24–28

### Inferences
- Agent access is user-facing as a permission and setup UI. Day-to-day MCP tools are for coding agents, not for clicking in Kanri.
- Tracker workflow (done column, triage tags) lives in markdown templates, not in Kanri. — [Source](GLOSSARY.md) lines 70–72; [Source](docs/agents/issue-tracker-kanri.md) lines 9–13

### Gaps
- Live MCP tool calls against a running Kanri were not made in this audit.

---

## What is explicitly missing from the schema or UI that a Kanban user would expect?

### Takeaway
The schema and UI omit several common Kanban/Trello-style capabilities: members/assignees, attachments, archive, custom fields, multiple named checklists, start dates, reminders/notifications, card covers, activity history, board/card templates, print, CSV, multi-select, WIP limits, calendar/table views, and collaboration/sync.

### Cited Findings
Absence is from the card/board/column interfaces, settings, pages, and components listed above, plus targeted greps.

- **Assignees / members:** no field on `Card`. GitHub import drops the Assignees column. Research docs discuss adding `assignee` as future work. — [Source](types/kanban-types.d.ts) lines 72–92; [Source](pages/import.vue) line 775; [Source](docs/research/2026-12-18-jira-zoho-sprints-gap-analysis.md) lines 43, 64
- **Attachments / card images:** no schema field; description Markdown turns images into text. README lists “card images” as a future roadmap item. — [Source](agent/catalogue.ts) lines 211–212; [Source](README.md) line 65
- **Archive:** no archived flag; delete is the removal path. Trello closed lists are skipped on import; closed cards are not. — [Source](pages/import.vue) lines 636–642
- **Custom fields:** none. Type and priority are fixed enums. — [Source](utils/cardValues.ts) lines 32–34
- **Multiple named checklists:** one `tasks` array. — [Source](types/kanban-types.d.ts) line 83
- **Start date / date range:** only `dueDate`. — [Source](types/kanban-types.d.ts) line 75
- **Reminders / OS notifications:** README lists reminders as future. Grep for notification APIs in app source found only a save-failure comment. Due dates display on the card; they do not notify. — [Source](README.md) line 65; [Source](stores/boards.ts) line 123
- **Card cover images:** card colour only. — [Source](components/card-editor/ColorPicker.vue)
- **Activity / changelog per card:** comments only; no stored field-change history. — [Source](types/kanban-types.d.ts) lines 86; [Source](docs/research/2026-12-18-jira-zoho-sprints-gap-analysis.md) lines 27, 74
- **Comments on Trello import:** Trello schema has no comments/actions. — [Source](types/json-schemas.ts) lines 165–217
- **Watchers, voting, stickers, location:** not in schema.
- **WIP limits / column roles:** columns are title + cards only. Glossary: workflow rules live outside Kanri. — [Source](types/kanban-types.d.ts) lines 38–42; [Source](GLOSSARY.md) lines 70–72
- **Multi-select / bulk edit / bulk move.**
- **Copy card to another board:** duplicate stays in the same column; Move to relocates. — [Source](stores/boards.ts) lines 427–443
- **Copy/duplicate column.**
- **Sort cards** inside a column.
- **Saved filters / filter by due date, type, priority, overdue** in the board UI. Agent search has type/priority/due filters. — [Source](agent/catalogue.ts) lines 156–167
- **Calendar, table, timeline, dashboard views:** only the board and home tile list.
- **Print.**
- **CSV / Excel export.**
- **Board templates** saved by the user.
- **Cloud sync, accounts, sharing, permissions:** README states there will never be cloud sync built in. Offline desktop app. — [Source](README.md) lines 51–53
- **Per-board card-number prefixes:** rejected in ADR-0002. — [Source](docs/adr/0002-card-numbers-are-one-global-sequence.md) lines 7–9
- **Automation / Butler-style rules.**
- **Email.**
- **Mobile apps:** README lists Windows, macOS, Linux desktop. — [Source](README.md) lines 31–32
- Agent tools cannot move cards across boards, delete, or edit comments. — [Source](agent/catalogue.ts)

### Inferences
- Several “missing” items are intentional product scope (offline, no workflow engine, agents never delete), not unfinished stubs. — [Source](README.md) lines 51–53; [Source](GLOSSARY.md) lines 7–8, 70–72

### Gaps
- “A Kanban user would expect” is a comparison frame; this section lists absences verified in Kanri, not a Trello feature list.

---

## Are there README, changelog, docs, or known-limitation notes about missing features?

### Takeaway
README, CONTRIBUTING, glossary, ADRs, and in-repo research notes describe scope, planned work, and some current bugs. The in-app changelog is a short 0.8.2 list. Several README statements lag the code (storage format, i18n, import sources).

### Cited Findings
- README core features: columns, cards, rich-text descriptions, sub-tasks, due dates, tags, custom themes, board backgrounds, offline storage, keyboard shortcuts, Trello import, granular or full export. — [Source](README.md) lines 55–60
- README storage claim: “one simple `.json` file”. Code stores `.kanri.dat`. — [Source](README.md) line 58; [Source](stores/tauriStore.js) line 27
- README: no cloud sync; possible future per-board file paths. — [Source](README.md) lines 51–53
- README roadmap: improve features; small/mid features (reminders, card images); 1.0 backlog including internationalization or a widget panel; then maintenance. Granular tasks on a GitHub project. — [Source](README.md) lines 62–68
- README: still in active development, “AS IS”, backups recommended. — [Source](README.md) line 73
- CONTRIBUTING: temporary maintenance mode pending a storage-backend rewrite; only small isolated bug/security PRs until then. — [Source](CONTRIBUTING.md) lines 9–15
- Help modal states Kanri is not affiliated with Trello. — [Source](i18n/locales/en.json) line 392
- In-app changelog for 0.8.2: search-move bugfix; system light/dark; mark due dates complete; pin-delete bugfix. — [Source](i18n/locales/en.json) lines 254–263; [Source](components/modal/Changelog.vue)
- `GLOSSARY.md` defines board, column, card, divider, card number, type, subtask, tag, agent access, blocked-by, parent, comment, tracker template. — [Source](GLOSSARY.md)
- ADR-0001: agent access via stdio helper and Unix socket; Windows unsupported. — [Source](docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md)
- ADR-0002: global card numbers. — [Source](docs/adr/0002-card-numbers-are-one-global-sequence.md)
- Research 2026-12-18: no assignee, estimate, attachments, reminders, custom fields, activity history, or templates; MCP has 15 tools; no delete. — [Source](docs/research/2026-12-18-jira-zoho-sprints-gap-analysis.md) lines 41–47
- Research 2026-12-22: board tag filter case bug #43; column reorder bug #44; global card numbers #54 are intended. — [Source](docs/research/2026-12-22-kanri-upgrades-high-priority.md) lines 13–18
- Agent-access research 2026-12-17: concurrency notes about the open card editor vs agent edits. Current description editor watches external description changes. — [Source](docs/research/2026-12-17-agent-access.md) line 19; [Source](components/kanban/KanbanDescriptionEditor.vue) lines 130–142
- Planned upgrade work for #43/#44 exists under `docs/superpowers/plans/` and is not implemented (`utils/cardFilter.ts` absent). — [Source](docs/superpowers/plans/2026-12-22-kanri-upgrades-high-priority.md) lines 5–7

### Inferences
- README is a high-level product blurb and is incomplete as a feature inventory (no comments, links, type/priority, card numbers, agent access, GitHub import).
- There is no `CHANGELOG.md` file; changelog content lives in i18n strings and the modal.

### Gaps
- The GitHub roadmap linked from the README was not fetched (local audit).
- Public FAQ at kanriapp.com was not fetched.

---

## Appendix: implemented vs stubbed vs planned

| Item | Status | Evidence |
|---|---|---|
| Core board/column/card Kanban | Implemented | `pages/kanban/[id].vue`, `stores/boards.ts` |
| Comments, links, type, priority, card numbers | Implemented | `types/kanban-types.d.ts`, card editor |
| Agent MCP (15 tools, no delete) | Implemented, Unix only | `agent/catalogue.ts`, `utils/platform.ts` |
| Trello JSON import | Implemented, partial field mapping | `pages/import.vue` `trelloParse` |
| GitHub Projects TSV import | Implemented; assignees dropped | `pages/import.vue` lines 775, 809–814 |
| CSV | Not present | grep |
| Archive, assignees, attachments, custom fields | Not present | schema + UI |
| Reminders, card images | Planned in README | `README.md` line 65 |
| i18n | Implemented (README still lists as future) | `nuxt.config.ts` |
| Per-board files / storage rewrite | Planned | `README.md` lines 53; `CONTRIBUTING.md` lines 9–12 |
| Case-insensitive default tag filter (#43) | Known bug; fix planned, not landed | `Column.vue` line 458; research 2026-12-22 |
| Column reorder (#44) | Reported regression 2026-12-22 | research note; not re-tested here |
| `assignee` / claim tools | Research only | `docs/research/2026-12-18-agent-claim-and-ready-queue.md` |
| Widget panel | README 1.0 backlog | `README.md` line 66 |

## Appendix: routes and shell

- `/` home board list — [Source](pages/index.vue)
- `/kanban/[id]` board — [Source](pages/kanban/[id].vue)
- `/settings` — [Source](pages/settings.vue)
- `/import` — [Source](pages/import.vue)
- `/licenses`, `/licenses/rust`, `/licenses/dev_js` — third-party notices
- Desktop shell: Tauri 2, window 1400×800, product `kanri` 0.8.2 — [Source](src-tauri/tauri.conf.json) lines 43–57
- Plugins: opener, os, fs, dialog, log, window-state, store, persisted-scope, autostart, single-instance — [Source](src-tauri/src/lib.rs) lines 32–60
