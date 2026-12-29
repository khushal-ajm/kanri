# Board and card UX: Trello versus Kanri

Research date: 22 December 2026. Kanri evidence is from the local source tree. Trello evidence is from official Atlassian Support pages and `trello.com/guide`, fetched the same day.

Severity is for a typical solo Kanban user doing daily board work. Collaboration-only Trello features are marked lower for Kanri’s offline, single-user model.

---

## How does Trello handle adding cards/lists, inline edit, card open/close, and drag-and-drop (including multi-card, list reorder, copy)? How does Kanri handle the same?

### Takeaway
Both products use the same core loop: add a named card at the bottom of a column, click a card to open a detail view, drag cards and columns. Trello is faster at in-place board work (add in the middle of a list, hover quick-edit, multi-select, copy with destination and field choices). Kanri is competent at single-card drag, inline rename, and sequential add, but adding a column, copying, and bulk moves take more steps.

### Cited Findings

**Adding cards**
- Trello: select **Add a card** at the bottom of a list, type a name, press Enter. Cards can also be added at the top via the list actions menu, or in the middle by double-clicking between two cards. Hovering a card and pressing `n` opens the composer below that card. Pasting newline-separated text creates one card per line. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/); [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Trello can create a card from a template via **Create from template** at the bottom of a list. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/)
- Trello can detect a due date from natural-language phrases in a new card title (English only, web). — [Set a due date from the card title](https://support.atlassian.com/trello/docs/set-a-due-date-from-the-card-title/)
- Kanri: each column has an **Add card** button. The composer stays open so several names can be typed in a row; Enter adds; Escape cancels. Cards go to the bottom by default. Add-to-top is available from the column menu, and optionally as a `+` beside the column name when the setting is on. — [Source](components/kanban/Column.vue); [Source](i18n/locales/en.json); [Source](stores/settings.ts); [Source](test/e2e/board.spec.ts)
- Kanri has no documented UI to insert a card in the middle of a column, no paste-to-many-cards path, and no due-date parsing from the title. New cards are created with empty description, no colour, empty tasks/tags, and no due date. — [Source](components/kanban/Column.vue)
- Kanri `Ctrl/⌘+N` starts add-card on the selected column, or the last column if none is selected. — [Source](pages/kanban/[id].vue); [Source](i18n/locales/en.json)

**Adding and renaming lists/columns**
- Trello: **Add another list** on the right of the board; double-click between two lists to insert one there; rename by selecting the list name and pressing Enter. Double-clicking free board space also opens the add-list popover. — [Create a board](https://support.atlassian.com/trello/docs/creating-a-new-board/); [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Kanri: **Add column** (button or `Ctrl/⌘+B`) immediately appends a column titled `"New Column"`. The user then clicks the title or uses the column menu / `Ctrl/⌘+T` to rename. There is no insert-between-columns composer. — [Source](pages/kanban/[id].vue); [Source](stores/boards.ts); [Source](components/kanban/Column.vue)
- Kanri new boards start with Backlog, Todo, Work in progress, Done, or optional example cards. — [Source](utils/boardDefaults.ts); [Source](components/NewBoardForm.vue)

**Inline edit**
- Trello: `t` edits a card title from the board (hover) or the open card. Hover pencil / right-click opens a quick-edit menu for labels, members, and other fields without fully working in the card back. — [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/); [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/); [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Kanri: hover or focus a card to reveal **Rename** and **More**. Rename is an inline textarea; Enter or blur saves; Escape cancels. Clicking the card body opens the editor instead. Column titles are edited by clicking the heading. Board title is edited by clicking the heading. — [Source](components/kanban/Card.vue); [Source](components/kanban/Column.vue); [Source](pages/kanban/[id].vue); [Source](test/e2e/board.spec.ts)

**Card open/close**
- Trello: click a card, or hover and press Enter, to open the card back. The newer card back uses an Add menu under the title and an Actions menu at the top right. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [New card back](https://support.atlassian.com/trello/docs/new-card-back/)
- Kanri: click a card, or focus it and press Enter, to open a modal editor. Escape, the close button, or clicking the overlay closes it. Fields save on blur before close. Dividers (`---` cards) do not open. Deep links use `?card=<id>`. — [Source](components/kanban/Card.vue); [Source](components/modal/EditCard.vue); [Source](components/Modal.vue); [Source](pages/kanban/[id].vue); [Source](test/e2e/board.spec.ts)

**Drag-and-drop**
- Trello: drag a card within or between lists; drag lists to reorder. Cards and lists can also be moved via menus, including to another board. — [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Learn Trello board basics](https://trello.com/guide/trello-101)
- Kanri: cards drag within and between columns (`vue3-smooth-dnd`, group `cards`). Columns drag horizontally. Drag is disabled while renaming, adding, or editing a card. Filtered boards still drop the correct card. E2E covers card drag and column drag. — [Source](components/kanban/Column.vue); [Source](pages/kanban/[id].vue); [Source](utils/drag-n-drop.js); [Source](test/e2e/board.spec.ts)
- Trello multi-select: Shift-click a range in one list (up to 20 cards between), or Cmd/Ctrl-click up to 20 cards; then drag, or Quick edit → Move/Copy. — [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/)
- Kanri has no multi-select. One card is dragged or moved at a time. — [Source](components/kanban/Card.vue); [Source](components/kanban/Column.vue)

**Copy**
- Trello copy card: choose name, which fields to keep, and destination (Inbox or a board/list). Lists can be copied with cards, checklists, attachments, and comments. Boards can be copied from the board menu; a board copy includes cards and descriptions, not comments, activity, members, or archived cards. — [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/)
- Kanri duplicate card: copies the card in the same column, appends `" (copy)"`, assigns a new number, and drops comments. Duplicate is on the card menu and in the editor. There is no copy-to-another-column/board dialog and no copy-column action. Duplicate board copies the whole board, renames it `" (duplicate)"`, and navigates home. — [Source](stores/boards.ts); [Source](components/kanban/Card.vue); [Source](pages/kanban/[id].vue); [Source](test/e2e/card-editor.spec.ts)

**Move without drag**
- Kanri card context menu **Move to** can send a card to a column on any board. The editor **Column** select moves the open card to another column on the same board (appended). — [Source](components/kanban/MoveTo.vue); [Source](components/modal/EditCard.vue); [Source](stores/boards.ts)

### Inferences
- For a typical user, Kanri’s add-card loop is close to Trello’s bottom-of-list composer. The larger daily gaps are insert-in-the-middle, paste many cards, and creating a column that is already named.
- Kanri’s hover rename and context menu cover the most common inline edits, but labels, dates, and colour still require opening the modal. That is slower than Trello’s hover `l` / `d` / pencil menu.
- Lack of multi-select and copy-with-destination matters once a board is used as a real workflow, not a toy list. Severity: **High** for copy/move destination and add-column naming; **Medium** for multi-select and insert-in-middle.

### Gaps
- Trello’s full shortcut sheet at `https://trello.com/shortcuts` did not render without JavaScript, so the complete official list beyond the Support article’s “commonly used” set was not captured.
- Official Trello docs fetched here do not describe keyboard-only card dragging; only mouse drag and menu Move.

---

## What does a Trello card contain that a Kanri card does not (members, labels, due dates with reminders, start dates, checklists with assignees/due dates, attachments, comments with mentions/reactions, custom fields, covers, stickers, location, voting)?

### Takeaway
A Trello card is a collaboration object: members, dated checklists, files, rich comments, covers, and optional custom fields. A Kanri card is a local work item: name, HTML description, subtasks, tags, due date, colour, type, priority, comments, and card-to-card links. Most Trello extras that Kanri lacks are real daily gaps for a solo user too: attachments, start dates, richer checklists, and covers.

### Cited Findings

**Kanri card model (what exists)**
- A Kanri card can have: `name`, `description`, `color`, `dueDate`, `isDueDateCounterRelative`, `isDueDateCompleted`, `number`, `priority`, `type` (story/task/bug), `tasks` (name + finished), `tags`, `comments`, `blockedBy`, `parent`. Columns are lists of cards. Boards have `globalTags`. — [Source](types/kanban-types.d.ts)
- Card face shows tags, number, type, priority, description icon, subtask progress, comment count, blocked-by count, parent number, and due date (overdue styling). — [Source](components/kanban/Card.vue)
- Editor: name, description, subtasks, comments on the left; column, type, priority, due date, tags, blocked-by/parent/children, colour on the right. Duplicate and Delete at the bottom. — [Source](components/modal/EditCard.vue)

**Members**
- Trello: board members can be added to a card from the card back, quick edit, drag from the header, `Space` (self) or `a`. Members watch the card and get notifications. — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Kanri has no member field. Comments are authored as `"user"` or `"agent"`. — [Source](types/kanban-types.d.ts)
- Severity for a typical Kanri user: **Low** (offline, single user). Agents are named on comments, which is a different model.

**Labels / tags**
- Trello labels: colour plus optional name; 30 colours plus colourless; multiple per card; shown on front and back. Add via card, hover pencil, `l`, or number keys 0–9. `;` toggles label names on the board. Colour-blind mode adds symbols. Labels can have descriptions. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/)
- Kanri tags: named, coloured chips always showing the name. Created from the card picker; board-wide rename/colour/delete in **Edit tags**. No hover/keyboard label apply from the board. No colour-blind patterns. — [Source](components/card-editor/TagPicker.vue); [Source](components/modal/CardTags.vue); [Source](components/kanban/TagDisplay.vue); [Source](pages/kanban/[id].vue)
- Trello import maps labels to Kanri tags. — [Source](pages/import.vue)
- Severity: **Medium** (Kanri tags work, but applying them from the board is slower).

**Due dates, start dates, reminders**
- Trello cards can have due date, due time, and start date. Dates show on front and back. Hover + `d` opens the picker. Badges: grey (>24h), yellow (due soon), red (just due), light pink (overdue >24h), green (complete). Reminders are set with the due date. Recurring due dates exist. Cards can be marked complete even without a due date, from the card front. — [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/); [Mark a card as complete](https://support.atlassian.com/trello/docs/mark-a-card-as-complete/)
- Kanri: one due date+time per card, optional countdown display, mark complete, overdue badge. No start date, no reminder, no recurring due date, no complete-without-due-date on the card front. Complete is a checkbox in the editor after a due date exists. — [Source](components/card-editor/DueDate.vue); [Source](components/kanban/Card.vue); [Source](types/kanban-types.d.ts); [Source](test/e2e/dialogs.spec.ts)
- Severity: **High** for missing start dates and board-front complete; **Medium** for reminders on a desktop app; **Low** for recurrence.

**Checklists / subtasks**
- Trello: multiple named checklists per card; paste many items; hide checked items; progress on front and back; convert an item to a card; copy items from another checklist. Premium advanced checklists add assignee and due date per item. AI can generate items. — [Add, delete, and manage checklists](https://support.atlassian.com/trello/docs/adding-checklists-to-cards/); [Set due dates for checklist items](https://support.atlassian.com/trello/docs/how-to-use-advanced-checklists-to-set-due-dates/)
- Kanri: one flat **Subtasks** list. Check, rename, delete, drag-reorder, add in a row, progress bar. No multiple checklists, assignees, item due dates, hide-checked, paste-many, or convert-to-card. — [Source](components/card-editor/Tasks.vue); [Source](types/kanban-types.d.ts); [Source](test/e2e/card-editor.spec.ts)
- Trello import flattens all checklists into Kanri `tasks`. — [Source](pages/import.vue)
- Severity: **Medium** for a typical user; **High** if they rely on Trello advanced checklists.

**Attachments**
- Trello: files from the computer, links, Trello/Jira/Confluence items; drag-drop onto a card; paste images; preview/download; 10 MB free / 250 MB paid per file. First uploaded image becomes the cover. — [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/)
- Kanri card type and editor have no attachments. Comment Markdown disables links and images. — [Source](types/kanban-types.d.ts); [Source](utils/commentMarkdown.ts)
- Trello import does not copy attachments. — [Source](types/json-schemas.ts); [Source](pages/import.vue)
- Severity: **High**.

**Comments**
- Trello: comments and activity feed; @mentions including `@card` and `@board`; emoji reactions; attach files in a comment; share a comment link; see who is typing. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Kanri: Markdown comments from the user or an agent, edit own comments, delete with confirm, oldest first. No mentions, reactions, attachments, or activity history. Comment links/images are stripped. — [Source](components/card-editor/Comments.vue); [Source](utils/commentMarkdown.ts); [Source](pages/kanban/[id].vue); [Source](test/e2e/comments.spec.ts)
- Severity: **Low** for mentions/reactions on a solo app; **Medium** because comments cannot hold files or clickable links.

**Custom fields**
- Trello Custom Fields (Standard+): checkbox, date, dropdown, number, text; optional show on card front; max 50 per board. Filter can match custom-field values. — [Add a Custom Field to a card](https://support.atlassian.com/trello/docs/using-custom-fields/)
- Kanri has fixed extra fields: type (Story/Task/Bug) and priority (Urgent/High/Medium/Low). These are not user-defined. — [Source](utils/cardFields.ts); [Source](components/modal/EditCard.vue)
- Severity: **Medium**.

**Covers**
- Trello covers: colour or image (upload, Unsplash, or attachment); half cover keeps badges visible; full cover hides details. First image upload auto-sets a cover. — [Add a card cover](https://support.atlassian.com/trello/docs/what-is-a-card-cover/)
- Kanri card colour tints the whole card background (presets plus custom hex). No image cover, no half/full cover modes. — [Source](components/card-editor/ColorPicker.vue); [Source](utils/tint.ts); [Source](components/kanban/Card.vue)
- Severity: **Medium** for visual scanning; colour already helps.

**Stickers, location, voting**
- Trello stickers: drag from the board menu onto a card; paid workspaces can upload custom stickers. — [Add custom stickers to cards](https://support.atlassian.com/trello/docs/adding-and-removing-stickers-from-cards/)
- Trello location + Map view (Premium): add a location on the card back; Map view plots cards. — [Map view](https://support.atlassian.com/trello/docs/map-view/)
- Trello Voting is a Power-Up: Vote on the card back or `v` while hovering. — [Use the Voting Power-Up](https://support.atlassian.com/trello/docs/using-the-voting-power-up/)
- Kanri has none of these. — [Source](types/kanban-types.d.ts)
- Severity: **Low** for a typical Kanri user.

**Kanri fields Trello does not present the same way**
- Permanent card numbers (`#N`), type, priority, blocked-by, and parent/child links (one level). Trello’s official dependency article says Trello has no built-in task-dependency management and recommends checklists plus links. — [Source](types/kanban-types.d.ts); [Source](components/card-editor/Links.vue); [Create and manage task dependencies](https://support.atlassian.com/trello/docs/creating-and-managing-task-dependencies/)
- Trello separator cards are also titled `---`, matching Kanri dividers. Trello also has template, board, mirror, and link card types. — [Card types](https://support.atlassian.com/trello/docs/card-types/); [Source](utils/cardValues.ts)

### Inferences
- The highest-severity missing card contents for daily Kanri use are attachments, start dates, and checklist depth. Members, voting, stickers, and location matter mainly if Kanri is compared as a Trello replacement for teams.
- Kanri’s type, priority, numbers, and blocked-by links are genuine extras versus stock Trello, and they show on the card face.

### Gaps
- Trello due-date-from-title docs contradict themselves: the how-it-works list says the date phrase is removed from the title; the FAQ says it remains. Both sentences are on the same official page.
- Whether Trello currently shows start dates on the card front in all views was not confirmed beyond “appear on the front and back of the card.”

---

## How do filters, search-on-board, card aging, and collapsed lists work in Trello vs Kanri?

### Takeaway
Trello separates board filter (`f`) from global search (`/`), with structured facets and persistence. Kanri has a single on-board filter box (name/tag/description) plus a `Ctrl/⌘+K` switcher. Card aging and collapsed lists exist in Trello and are absent in Kanri.

### Cited Findings

**Board filter**
- Trello filter stays on until cleared, including after leaving the board. Facets: keyword, members, card status (complete / not), due date, labels, activity. Any-match vs exact-match. Keyword searches card name or custom fields. `f` opens filter, `q` filters to your cards, `x` clears. `*` in the keyword field shows total cards. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)
- Trello filter docs say matching cards are highlighted; they remain on their lists. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)
- Kanri **Filter cards** hides non-matching cards. Default query fuzzy-matches card name (≈60% character overlap) or matches tag text with case-sensitive `includes`. Prefixes: `name:`, `tag:`, `description:`. Description search runs on stored HTML, not plain text. Filter is in-memory only and is not saved. No due-date, type, priority, complete, or comment filters. No keyboard shortcut to focus the filter. — [Source](components/kanban/SearchBar.vue); [Source](components/kanban/Column.vue); [Source](pages/kanban/[id].vue); [Source](test/e2e/board.spec.ts)
- Kanri default tag match is case-sensitive (`tag.text.includes(searchQuery)`), while name uses lowercased fuzzy match. — [Source](components/kanban/Column.vue)

**Search across boards**
- Trello global search finds cards and boards, with operators (`label:`, `due:`, `has:attachments`, `board:`, `comment:`, etc.), advanced search, and Premium saved searches. `/` focuses search. — [Search for cards and boards](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)
- Kanri quick switcher (`Ctrl/⌘+K`) searches board titles, card names, and actions. Cards of the open board are listed first. Choosing a card opens `/kanban/<board>?card=<id>`. It does not search descriptions, comments, or tags. Home page search matches board titles only. — [Source](components/QuickSwitcher.vue); [Source](components/QuickSwitcherSearch.vue); [Source](utils/quickSearch.ts); [Source](pages/index.vue)

**Card aging**
- Trello Card Aging Power-Up fades (Regular) or “pirates” inactive cards, shows last-updated on the card back, and supports Evergreen cards. — [Use the Card Aging Power-Up](https://support.atlassian.com/trello/docs/using-the-card-aging-power-up/)
- Kanri cards have no last-edited timestamp and no aging display. Boards have `lastEdited`; cards do not. — [Source](types/kanban-types.d.ts)
- Severity: **Low** to **Medium**. Useful on stale boards; not required for basic Kanban.

**Collapsed lists**
- Trello: collapse a list to name + card count; `\` toggles while hovering; collapse/expand all is Standard+. — [Collapse or expand a list](https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/)
- Kanri columns always show cards (scroll inside the column). No collapse. Zoom changes column width and type size globally. — [Source](components/kanban/Column.vue); [Source](components/kanban/ZoomMenuRow.vue)
- Severity: **Medium** on wide boards.

**Related board chrome**
- Trello lists can be coloured (Standard+). Cards in a list can be sorted by name, due date, created, etc.; sort cannot be undone except by moving cards back. — [Change the color of a list](https://support.atlassian.com/trello/docs/change-the-color-of-a-list/); [Sort cards in a list](https://support.atlassian.com/trello/docs/sorting-lists/)
- Kanri has no column colour and no sort-column action. Optional card counts on column headers. — [Source](components/kanban/Column.vue); [Source](stores/settings.ts)

### Inferences
- Kanri’s filter is enough for small boards and weak for “show overdue bugs tagged X.” Hiding cards also changes the drag surface, which Kanri already special-cases.
- Description filter matching raw HTML is a concrete defect: a query can miss visible words split by tags, or match markup. Severity: **Medium**.
- Missing collapsed columns is a density problem on boards with many columns. Severity: **Medium**.

### Gaps
- Trello’s current filter UI (hide vs dim) was taken from official wording (“highlight”). A live board was not inspected.
- Card aging is a Power-Up; this note records the UX only, not the Power-Up catalogue.

---

## What keyboard shortcuts and power-user flows does Trello offer vs Kanri?

### Takeaway
Trello is built for hover-plus-single-key work on the board. Kanri’s board shortcuts mostly require Ctrl/⌘ and cover column/card creation, zoom, and a command palette. Kanri lacks Trello’s card-level keys (`t`, `l`, `d`, `c`, `n`, arrows, `z`, `r`).

### Cited Findings

**Trello (official commonly used list)**
- `Shift+?` lists shortcuts. `b` searches boards. `f` opens filter; `x` clears. `t` edits title. `j`/`k` or arrows move between cards. `n` adds a card below the hovered card. `c` archives the hovered card. `Shift`+scroll pans horizontally. `r` repeats the last action. `z` undoes; `Shift+z` redoes. Undo cannot reverse deletion. Shortcuts can be disabled in account settings. — [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/)
- Other documented keys: `l` labels; `0–9` label colours; `;` label names; `d` dates; `s` watch; `Space` join card; `a` members; `e` quick edit; `\` collapse list; `]` board menu; `/` global search; `q` filter to my cards; `v` vote when Voting is on. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/); [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/); [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/); [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Collapse or expand a list](https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/); [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/); [Use the Voting Power-Up](https://support.atlassian.com/trello/docs/using-the-voting-power-up/)
- Repeat (`r`) supports join/leave, members, move, labels, archive, rename, description, due date. — [Repeat an action in Trello](https://support.atlassian.com/trello/docs/repeating-an-action-in-trello/)
- Power-user flows: paste many cards/checklist items; drag the board background to pan; drag files onto cards; bulk archive/move all cards in a list. — [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/); [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/)

**Kanri**
- Documented shortcuts: `Ctrl/⌘+K` quick switcher; `Ctrl/⌘+B` add column; `Ctrl/⌘+N` add card; `Ctrl/⌘+T` rename column; `Ctrl/⌘+D` delete last column; `Ctrl/⌘+Alt+←/→` (or h/l) change selected column while adding/renaming; `Ctrl/⌘++/−` zoom; `F1` help. — [Source](i18n/locales/en.json); [Source](components/modal/Help.vue); [Source](pages/kanban/[id].vue); [Source](components/Sidebar.vue)
- Card open: focus + Enter. Rename: hover button or context menu, not a letter key. Escape closes add-card and modals. — [Source](components/kanban/Card.vue); [Source](components/kanban/Column.vue); [Source](components/Modal.vue)
- Board shortcuts are ignored while a modal is open. Reload (`F5` / Ctrl+R) is blocked on the board page. — [Source](pages/kanban/[id].vue)
- Horizontal pan: drag the board (`v-dragscroll:nochilddrag`). No Shift-scroll documented. — [Source](pages/kanban/[id].vue)
- No `z` undo shortcut. Undo is a toast button after delete. — [Source](pages/kanban/[id].vue); [Source](components/ToastHost.vue)
- Quick switcher is a real power-user flow Kanri has and Trello’s `b` only partly matches: boards, cards, and actions in one palette. — [Source](components/QuickSwitcherSearch.vue); [Source](composables/useCommands.ts)

### Inferences
- A Trello user switching to Kanri will miss single-key card actions most. Kanri’s shortcuts are column-centric and modal-hostile by design (disabled while the editor is open).
- `Ctrl/⌘+D` deleting the last column is a sharp edge compared with Trello’s `c` archive-on-hover. Severity: **High** for shortcut gap; **Medium** for the destructive column shortcut.
- Kanri’s command palette is a strength and should be counted as such, not as a gap.

### Gaps
- The full Trello shortcut catalogue at `trello.com/shortcuts` could not be extracted (JavaScript app shell only).
- Kanri does not document arrow-key card-to-card navigation; none was found in board key handling.

---

## What card description/markdown/editor differences exist?

### Takeaway
Trello’s description editor is a Markdown-capable rich editor with headings, links, images, slash-insert, and a Markdown view. Kanri’s description is a TipTap WYSIWYG that stores HTML, with a small toolbar and no links or images in the UI. Kanri comments are Markdown; descriptions are not.

### Cited Findings

**Trello**
- Format with toolbar, keyboard shortcuts, and most Markdown. Toolbar: six heading sizes, bold/italic/strikethrough/code, lists, insert link/image, AI writing assistant, attach-and-insert, View Markdown. `/` opens quick insert. Markdown converts as you type. Checklist items support bold, italic, strike, inline code, links. Links can display as URL, inline title, card preview, or embed. — [Format text in Trello](https://support.atlassian.com/trello/docs/how-to-format-your-text-in-trello/)
- Trello import stores the Trello `desc` string on the Kanri card. — [Source](pages/import.vue); [Source](types/json-schemas.ts)

**Kanri description**
- Editor: TipTap StarterKit + Typography + TextAlign. Toolbar: bold, italic, strike, bullets, numbers, inline code, code block, four alignments. Placeholder “Add more detail...”. Saves HTML on blur. Empty editor saves `""`. Agent edits refresh the open editor unless the user is mid-edit. — [Source](components/kanban/KanbanDescriptionEditor.vue); [Source](utils/descriptionEditor.ts)
- StarterKit can represent headings, blockquotes, and horizontal rules, and CSS exists for them, but the toolbar does not offer those tools. Images have CSS but no Image extension in `descriptionExtensions()`. — [Source](utils/descriptionEditor.ts); [Source](components/kanban/KanbanDescriptionEditor.vue)
- Descriptions are stored as HTML. Agents see Markdown converted from that HTML; alignment is dropped. Agent Markdown max 50,000 characters. — [Source](agent/markdown.ts); [Source](agent/catalogue.ts)
- Card face only shows a “has description” icon, not a preview. — [Source](components/kanban/Card.vue)
- E2E: toolbar bold + bullets writes HTML such as `<ul><li><p><strong>Ask finance</strong></p></li></ul>`. — [Source](test/e2e/card-editor.spec.ts)

**Kanri comments vs descriptions**
- Comments are Markdown in a textarea (`Write a comment in Markdown...`), rendered with markdown-it. Raw HTML is text. Links, images, and autolinks are disabled so a click cannot navigate the app window. Ctrl/⌘+Enter submits. Max 10,000 characters. — [Source](components/card-editor/Comments.vue); [Source](utils/commentMarkdown.ts); [Source](utils/comments.ts)

**Subtask text**
- Kanri subtask names are plain text. Trello checklist items accept limited Markdown. — [Source](components/card-editor/Tasks.vue); [Format text in Trello](https://support.atlassian.com/trello/docs/how-to-format-your-text-in-trello/)

### Inferences
- The split brain (HTML descriptions, Markdown comments) is a Kanri-specific friction. Users cannot paste a Markdown description and get headings/links the way Trello does.
- Missing links in descriptions is **High** for anyone who keeps specs or URLs on cards. Missing headings in the toolbar is **Medium**. Alignment tools are extra versus Trello’s documented toolbar, but they are a weaker substitute for links and headings.

### Gaps
- Whether Kanri’s TipTap instance accepts Markdown typed as `**bold**` via StarterKit input rules was not verified in a running app; the e2e path uses the toolbar.
- Trello import of Markdown descriptions into Kanri’s HTML editor was not traced beyond storing `card.desc` as `description`.

---

## Are there UX friction points unique to Kanri (modals, navigation, missing inline actions, missing hover actions)?

### Takeaway
Kanri’s board is usable, and it does have hover actions. The unique friction is that almost every card field except the title lives behind a large modal, column creation is unnamed, the filter is easy to miss, and several board actions hide in overflow menus.

### Cited Findings

**Modals**
- Opening a card covers the board with a 1200×min(900px, 100%) dialog. Board shortcuts stop. Dragging stops. Escape or overlay click closes. On narrow windows the editor becomes one scrolling column. — [Source](components/modal/EditCard.vue); [Source](pages/kanban/[id].vue); [Source](components/Modal.vue)
- Editing board tags from the card picker closes the card editor, then opens the tag modal. — [Source](components/modal/EditCard.vue)
- Deleting a comment opens a second confirmation dialog. Card/column delete uses a toast with Undo instead, except comments. — [Source](pages/kanban/[id].vue)
- Trello’s card back is also an overlay, but labels, dates, members, and complete can be changed from the board without that overlay. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/); [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/); [Mark a card as complete](https://support.atlassian.com/trello/docs/mark-a-card-as-complete/)

**Hover / inline actions**
- Kanri hover shows Rename and More only. Tags, due date, colour, and complete are not editable from the card face. Complete requires opening the card and checking **Mark as complete**. — [Source](components/kanban/Card.vue); [Source](components/card-editor/DueDate.vue)
- Trello hover reveals a pencil, a complete circle, and (when complete) an archive icon. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/); [Mark a card as complete](https://support.atlassian.com/trello/docs/mark-a-card-as-complete/); [Archive or delete a card](https://support.atlassian.com/trello/docs/archiving-and-deleting-cards/)

**Navigation**
- Kanri is a desktop shell with a sidebar (Home, pinned, recent, Import, Help, Settings). Boards open as `/kanban/<id>`. Duplicate board sends the user Home. Linked cards navigate with `?card=`. — [Source](components/Sidebar.vue); [Source](pages/kanban/[id].vue)
- Empty columns have no empty-state copy; only **Add card**. An empty board shows a `+` and, if there are no columns, the text **Add column**. Home first-run is a dedicated create-board screen. Filter with no matches simply hides cards; columns stay. — [Source](components/kanban/Column.vue); [Source](pages/kanban/[id].vue); [Source](components/home/FirstRun.vue)

**Other Kanri-specific friction**
- Add column creates `"New Column"` with no immediate rename focus. — [Source](stores/boards.ts); [Source](pages/kanban/[id].vue)
- Add-to-top `+` is off by default. — [Source](stores/settings.ts)
- Card links are entered by typing a number (`12` or `#12`), not by searching card names. — [Source](components/card-editor/Links.vue)
- Description and name save on blur; a user can think nothing saved until they click away. Close blurs first. — [Source](components/kanban/KanbanDescriptionEditor.vue); [Source](components/card-editor/Name.vue); [Source](components/Modal.vue)
- Due date label in the picker omits the time even though the picker is dateTime. Card face formats date only (`Dec 18`) or a countdown. — [Source](components/card-editor/DueDate.vue); [Source](utils/dueDate.ts)
- Default board filter tag matching is case-sensitive. — [Source](components/kanban/Column.vue)
- Zoom is global, not per board. — [Source](stores/settings.ts)
- `Ctrl/⌘+D` deletes the last column, with confirm if it has cards. — [Source](pages/kanban/[id].vue)

**Kanri strengths that reduce friction**
- Sequential card add and sequential subtask add. Inline rename. Context menu Move to any board. Undo toast for deleted cards/columns. Zoom. Card counts. Autosave. — [Source](components/kanban/Column.vue); [Source](components/card-editor/Tasks.vue); [Source](components/kanban/MoveTo.vue); [Source](pages/kanban/[id].vue)

### Inferences
- The modal itself is not unique; Trello also opens a card back. The unique cost is that Kanri’s hover layer is too thin, so the modal is required for routine field edits.
- Number-only card linking is powerful for agents and awkward for people. Severity: **Medium**.
- Unnamed new columns and save-on-blur are small but frequent. Severity: **Medium**.

### Gaps
- Live visual density (padding, card height, how many cards fit) was not measured in a running Kanri or Trello window; only CSS and docs were used.
- Whether Kanri’s overlay click-to-close causes accidental closes was not tested.

---

## What Trello board UX details (list limits/WIP, card templates, copy board, archive vs delete, undo) are missing in Kanri?

### Takeaway
Kanri can duplicate a board and undo some deletes, but it has no archive, no card or column templates, no copy-column, no WIP limits, and a narrower undo model. Trello’s archive-then-delete is safer for daily cleanup; Kanri’s delete-plus-toast is faster but time-limited.

### Cited Findings

**WIP / list limits**
- Trello guide: no limit on the number of lists; lists can be arranged freely. Add-a-card docs: up to 5,000 cards per board; performance may suffer above 1,000. Custom Fields: max 50 per board. — [Learn Trello board basics](https://trello.com/guide/trello-101); [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Add a Custom Field to a card](https://support.atlassian.com/trello/docs/using-custom-fields/)
- No official Trello Support page describing per-list WIP limits was found. Collapse, list colour, and card counts are the documented list-capacity aids. Filter `*` can show cards per list. — [Collapse or expand a list](https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/); [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Kanri: optional card count per column. No WIP cap, no warning when a column is overloaded. Agent `get-board` tests mention 300 cards plus dividers as still allowed, which is an API bound, not a board UX limit. — [Source](components/kanban/Column.vue); [Source](agent/tools/get-board.spec.ts)
- Severity: **Low** for WIP (neither product’s stock board UX documents hard WIP); **Medium** for missing collapse/count-as-capacity tools.

**Card templates**
- Trello template cards show a badge; **Create from template** sits at the bottom of lists. Templates omit dates; editing a template does not update cards already created. Boards can be turned into templates. — [Create a template card](https://support.atlassian.com/trello/docs/creating-template-cards/); [Turn your board into a template](https://support.atlassian.com/trello/docs/creating-template-boards/)
- Kanri has no card templates. Closest tools: duplicate card, duplicate board, example cards on new boards. — [Source](stores/boards.ts); [Source](components/NewBoardForm.vue)
- Severity: **Medium**.

**Copy board / copy list**
- Trello copies boards, lists, cards, and checklists, with the field/destination choices noted above. — [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/)
- Kanri duplicates a whole board or a single card in place. No copy column. Duplicate board leaves the current board and goes Home. — [Source](pages/kanban/[id].vue); [Source](stores/boards.ts)
- Severity: **Medium**.

**Archive vs delete**
- Trello: archive card or list first; archived items stay indefinitely and can be restored from the board menu. Delete is allowed only after archive, is permanent, and needs confirmation. Completing a card can reveal a hover archive icon. Bulk **Archive all cards in this list**. Closed boards can be reopened. — [Archive or delete a card](https://support.atlassian.com/trello/docs/archiving-and-deleting-cards/); [Archive or delete a list](https://support.atlassian.com/trello/docs/archiving-lists-deleting-lists/); [Mark a card as complete](https://support.atlassian.com/trello/docs/mark-a-card-as-complete/); [Create and customize a board](https://support.atlassian.com/trello/docs/create-and-customize-a-board/)
- Kanri: delete card immediately (no confirm), toast **Deleted “…”** with Undo for 8 seconds (paused while hovered). Delete column confirms if it has cards, then Undo. Delete all cards in a column confirms, then Undo. Delete board confirms and cannot be undone. No archive, no closed boards, no archived-items browser. Comment delete confirms and has no undo. — [Source](pages/kanban/[id].vue); [Source](components/ToastHost.vue); [Source](i18n/locales/en.json); [Source](test/e2e/board.spec.ts)
- Severity: **High**. Archive is the Trello safety net; Kanri’s undo expires.

**Undo**
- Trello `z` / `Shift+z` undoes a listed set of card actions (join/leave, members, move, labels, archive, rename, description, due date). Deletion cannot be undone. — [Undo an action in Trello](https://support.atlassian.com/trello/docs/undoing-an-action-in-trello/); [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/)
- Kanri undo is only the delete toast for cards, all cards in a column, and columns. Restore fails if the board changed. No undo for moves, renames, or field edits. No redo. — [Source](pages/kanban/[id].vue); [Source](stores/boards.ts); [Source](i18n/locales/en.json)
- Severity: **High** for missing archive; **Medium** for missing undo of moves.

**Other board UX**
- Trello list menu: copy list, move list (including to another board), sort cards, archive list, add card at top, move/archive all cards. — [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/); [Sort cards in a list](https://support.atlassian.com/trello/docs/sorting-lists/); [Add a card](https://support.atlassian.com/trello/docs/adding-cards/)
- Kanri column menu: rename, add card to top, delete all cards, delete column. No copy, move-to-board, sort, or archive. — [Source](components/kanban/Column.vue)
- Kanri board menu: rename, edit tags, background, zoom, pin, duplicate, export, delete. No board description, activity feed, or close-without-delete. — [Source](pages/kanban/[id].vue)

### Inferences
- The most important missing board UX is archive. Accidental delete is recoverable only while the toast lives.
- Templates and copy-list are the next reuse gaps after duplicate-card.
- WIP limits are often requested in Kanban tools, but official Trello docs reviewed here do not describe a built-in list limit; treating WIP as a Trello board feature would overclaim.

### Gaps
- No official Trello page for WIP/list limits was found after probing likely URLs (404) and reading create-board / Trello 101.
- Trello board-copy behaviour for labels and checklists is only partly specified on the copy page (cards and descriptions yes; comments/activity/members/archived no).

---

## Gap register (Trello vs Kanri)

Each row: Trello behaviour; Kanri behaviour; evidence; severity.

1. **Add column naming** — Trello: add-list composer, name then confirm. Kanri: instant `"New Column"`. Evidence: [Create a board](https://support.atlassian.com/trello/docs/creating-a-new-board/); [Source](stores/boards.ts). **High**.
2. **Insert card in middle / `n`** — Trello: double-click between cards or `n`. Kanri: bottom, or top via menu/setting. Evidence: [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Source](components/kanban/Column.vue). **Medium**.
3. **Paste many cards** — Trello: newline paste creates many cards. Kanri: no such path found. Evidence: [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/); Kanri paste search in board components. **Medium**.
4. **Multi-select move/copy** — Trello: up to 20 cards. Kanri: none. Evidence: [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Source](components/kanban/Column.vue). **Medium**.
5. **Copy card with destination and fields** — Trello: yes. Kanri: duplicate in same column, drop comments. Evidence: [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/); [Source](stores/boards.ts). **High**.
6. **Copy / move list** — Trello: yes, including other boards. Kanri: drag reorder only. Evidence: same Trello copy/move pages; [Source](components/kanban/Column.vue). **Medium**.
7. **Hover quick-edit labels/dates/complete** — Trello: pencil, `l`, `d`, complete circle. Kanri: rename + more only. Evidence: Trello label/date/complete pages; [Source](components/kanban/Card.vue). **High**.
8. **Attachments** — Trello: files, links, drag-drop, paste images. Kanri: none. Evidence: [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/); [Source](types/kanban-types.d.ts). **High**.
9. **Start date** — Trello: yes. Kanri: due date only. Evidence: [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/); [Source](types/kanban-types.d.ts). **High**.
10. **Due reminders / recurrence** — Trello: yes. Kanri: countdown display, no reminder. Evidence: dates page; [Source](components/card-editor/DueDate.vue). **Medium**.
11. **Multiple checklists, hide checked, convert to card, item dates/assignees** — Trello: yes (advanced = Premium). Kanri: one subtask list. Evidence: checklist pages; [Source](components/card-editor/Tasks.vue). **Medium**.
12. **Comments: mentions, reactions, attachments, links** — Trello: yes. Kanri: Markdown notes, links disabled. Evidence: [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/); [Source](utils/commentMarkdown.ts). **Medium** (links); **Low** (mentions on solo app).
13. **Covers** — Trello: image/colour, half/full. Kanri: whole-card colour. Evidence: [Add a card cover](https://support.atlassian.com/trello/docs/what-is-a-card-cover/); [Source](components/card-editor/ColorPicker.vue). **Medium**.
14. **Custom fields** — Trello Standard+: five types. Kanri: fixed type + priority. Evidence: [Add a Custom Field to a card](https://support.atlassian.com/trello/docs/using-custom-fields/); [Source](utils/cardFields.ts). **Medium**.
15. **Members, stickers, location, voting** — Trello: yes (some paid/Power-Up). Kanri: no. Evidence: corresponding Trello pages; [Source](types/kanban-types.d.ts). **Low** for typical Kanri use.
16. **Board filter facets and shortcuts** — Trello: `f`, labels, due, members, complete, persist. Kanri: text/name/tag/description, hide cards, no shortcut. Evidence: filter pages; [Source](components/kanban/SearchBar.vue). **High**.
17. **Search descriptions globally** — Trello search can include descriptions and operators. Kanri switcher searches card names only. Evidence: [Search for cards and boards](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/); [Source](components/QuickSwitcherSearch.vue). **Medium**.
18. **Collapsed lists** — Trello: yes. Kanri: no. Evidence: [Collapse or expand a list](https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/); [Source](components/kanban/Column.vue). **Medium**.
19. **Card aging** — Trello Power-Up. Kanri: no card last-updated. Evidence: aging page; [Source](types/kanban-types.d.ts). **Low**.
20. **Single-key board shortcuts** — Trello: many. Kanri: Ctrl/⌘ chords, no card-level letters. Evidence: shortcuts page; [Source](components/modal/Help.vue). **High**.
21. **Description editor** — Trello: Markdown, headings, links, images. Kanri: HTML WYSIWYG, small toolbar, no links. Evidence: [Format text in Trello](https://support.atlassian.com/trello/docs/how-to-format-your-text-in-trello/); [Source](components/kanban/KanbanDescriptionEditor.vue). **High**.
22. **Archive vs delete** — Trello: archive, restore later, delete only after archive. Kanri: delete + 8s undo. Evidence: archive pages; [Source](pages/kanban/[id].vue); [Source](components/ToastHost.vue). **High**.
23. **Undo/redo of edits and moves** — Trello: `z` for listed card actions. Kanri: delete toast only. Evidence: [Undo an action in Trello](https://support.atlassian.com/trello/docs/undoing-an-action-in-trello/); [Source](pages/kanban/[id].vue). **Medium**.
24. **Card templates** — Trello: yes. Kanri: duplicate only. Evidence: [Create a template card](https://support.atlassian.com/trello/docs/creating-template-cards/); [Source](stores/boards.ts). **Medium**.
25. **Sort cards in a list** — Trello: yes. Kanri: manual order only. Evidence: [Sort cards in a list](https://support.atlassian.com/trello/docs/sorting-lists/); [Source](stores/boards.ts). **Low**.
26. **WIP / list limits** — No official Trello WIP UI found. Kanri: optional counts only. Evidence: Trello 101; [Source](components/kanban/Column.vue). **Low**.

Kanri advantages to keep in the synthesis: offline use, card numbers, type/priority, blocked-by and parent links, cross-board Move to, zoom, sequential add, delete undo toast, `Ctrl/⌘+K` switcher, agent comments on the card.
