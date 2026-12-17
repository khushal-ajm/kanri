<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Kanri UI redesign

**Status:** draft for review, 2026-12-16
**Mockups:** https://claude.ai/artifact/4rM3S1wQYvnGvMtTrchDP9 (private to the owner)

The mockups define the look. This document defines behaviour, data and scope. Where they disagree, this document wins; known differences are listed under [Differences from the mockups](#differences-from-the-mockups).

## Goal

Make Kanri modern, calm and quick to use without changing what it stores. Success means:

1. Any board is reachable in one click or by typing part of its name, from anywhere in the app.
2. Cards are the most prominent thing on a board. Secondary controls appear when needed.
3. Deleting a card never interrupts, and can be undone.
4. Text is readable in every built-in theme, whatever colour a card or tag has.
5. Existing boards, pins, themes and exports open unchanged, with no migration.

### Out of scope

- The storage backend, the Rust shell and the board data format
- Replacing the drag library (`vue3-smooth-dnd`)
- Custom window title bar
- Phone layouts. The smallest supported window is 800 × 600
- Multi-step undo, `Ctrl+Z`, and undo after restarting
- Translating new strings into languages other than English (they fall back to English)
- Rewriting the import converters or the generated licence pages

### Where this ships

This is for the owner's fork. Upstream rejects mostly AI-generated code and currently accepts only small, isolated fixes, so it must not be proposed there as it stands.

## Decisions

The first three were open questions when the mockups were approved. They are recorded as drawn; change them here if needed.

| Decision | Choice | Reason |
|---|---|---|
| Card colours | Soft tint of the chosen colour | Keeps text readable and the board calm. Stored values do not change |
| Sidebar on first launch | Open | Boards are easier to find. The choice is remembered |
| Typeface | Inter, bundled | Same look on every platform and works offline |
| Approach | Rework layouts, keep stores and drag library | Fixes usability without risking saved data |
| Card deletion | Immediate, with Undo | Replaces both the dialog and the hidden double-click delete |
| Board deletion | Still asks first | It removes the most data and has no undo |

## 1. Visual foundation

### Theme tokens

The saved `Theme` type (12 colours) and `kanriThemeSchema` stay as they are, so exported themes remain valid. A new pure function, `resolveTokens(themeName, colors)` in `utils/themeTokens.ts`, turns a theme into the variables the UI uses. `layouts/default.vue` applies them.

| Token | Light | Dark | Catppuccin | Custom theme |
|---|---|---|---|---|
| `--bg-primary` | `#f7f7f9` | `#131318` | `#1e1e2e` | `bgPrimary` |
| `--surface-sidebar` | `#f0f0f4` | `#18181f` | `#181825` | `elevation1` 50% + `bgPrimary` |
| `--surface-column` | `#ebebf0` | `#1d1d25` | `#252537` | `elevation1` |
| `--surface-card` | `#ffffff` | `#292933` | `#313244` | `elevation2` |
| `--border` | `#dcdce4` | `#363643` | `#45475a` | `elevation3` |
| `--surface-hover` | `#e4e4eb` | `#2a2a35` | `#363850` | `elevation2` |
| `--text` | `#1b1b23` | `#f1f1f6` | `#f4f4f5` | `text` |
| `--text-mid` | `#474755` | `#c5c5d1` | `#d4d4d8` | `textD2` |
| `--text-dim` | `#60606f` | `#a0a0b0` | `#acacbc` | `textD3` |
| `--accent` | `#4f46e5` | `#6158ec` | `#f28fad` | `accent` |
| `--accent-soft` | `#e3e2fb` | `#2d2b58` | `#452f42` | `accent` 18% + `bgPrimary` |
| `--accent-ink` | `#4036c4` | `#bbb6ff` | `#f7b3c7` | `accent`, adjusted |
| `--on-accent` | `#ffffff` | `#ffffff` | `#1a1826` | `textButtons` |
| `--danger` | `#a81f1b` | `#ffaaa3` | `#ffaaa3` | light or dark value, by background |

"Adjusted" means moved towards `--text` until it reaches 4.5:1. The same adjustment applies to a custom theme's `--text-mid` and `--text-dim`. In the built-in themes, every text token already reaches 4.5:1 on the background, sidebar, column and card colours.

**Resolve by name, not by saved colours.** The app saves a copy of the active palette in `colors`. Existing users would otherwise keep the old palette until they re-selected their theme. For `light`, `dark`, `catppuccin` and `auto`, tokens come from code; saved `colors` are used only for `custom`. The built-in palettes in `utils/themes.ts` are updated to match, and `colors` is still written.

Existing helper classes such as `bg-elevation-1` and `text-dim-2` keep working, remapped to these tokens, so screens not yet redesigned stay usable between phases. They are removed when nothing uses them.

### Card and tag colours

Cards store `card.color` as a class such as `bg-red-600` or a hex value. Tags store `tag.color`. Neither changes. New pure functions in `utils/tint.ts` calculate what to draw:

- **Card:** mix the colour into `--surface-card` at 16% (light themes) or 28% (dark themes). Lower the amount until `--text` and `--text-mid` both reach 4.5:1.
- **Tag:** mix the colour into `--surface-card` at 18% (light) or 30% (dark). The text starts as a 50/50 mix of the tag colour and `--text`, moves towards `--text` until it reaches 4.5:1, and falls back to black or white.
- A theme is "light" when its `bgPrimary` is closer to white than to black in contrast terms.
- Tag rendering ignores the saved `tag.style`, but the field is still written for older versions.

A grid of 216 sampled colours reached at least 4.5:1 for cards and tags in all three built-in themes. A custom theme with mid-grey cards cannot guarantee this for card text, so card text falls back to black or white there.

Card text must use these variables instead of a theme copy taken on mount. That also fixes the near-white card text seen after reloading a board in the light theme.

### Type, shape and motion

- **Inter** comes from `@fontsource-variable/inter` (OFL). Chinese, Japanese and Thai fall back to system fonts. Base size is 14px; nothing is below 12px.
- **Radii:** 8px controls, 10px cards, 14px columns and tiles, 16–18px dialogs.
- **Focus:** a 2px `--accent` outline on every interactive element for keyboard focus.
- **Motion:** 120ms for hover and menus, 180ms for dialogs, toasts and the sidebar. Pages fade only, replacing today's slide and scale.
- All motion stops when the Animations setting is off **or** the system asks for reduced motion.

## 2. App shell

### Sidebar

`components/Sidebar.vue` is rebuilt, top to bottom: logo and collapse button, **New board**, **Search** (`⌘K`, or `Ctrl K` off macOS), **Home**, **Pinned**, **Recent**, then **Import and export**, **Help and shortcuts**, **Settings**.

- **Pinned** lists `boardsStore.pins` in saved order. Custom pin icons, characters and emoji still show, and the right-click icon picker stays.
- **Recent** lists up to five unpinned boards by `lastEdited`, newest first. No new data is stored.
- Empty sections are hidden. Pinned and Recent scroll together if they do not fit.
- Long names are cut with an ellipsis and have a tooltip.
- The current page is highlighted and marked with `aria-current`.
- Open width is 232px, collapsed width 64px. Collapsed shows icons with tooltips: pinned boards stay, Recent is hidden.
- The choice is saved as a new setting, `sidebarCollapsed` (default `false`).
- Below 900px the sidebar is always collapsed, without changing the saved choice.
- The Back button goes; every destination is now visible.

`sidebarCollapsed` must be added to: state, `loadSettings` and a setter in `stores/settings.ts`; `exportJSON` and `importFromKanriFull` in `pages/import.vue`; and `kanriJsonSchema` as optional. Older exports have no such key, so the import only writes it when present.

### Creating a board

**New board** is now available everywhere, but only the Home page listens for the `createBoard` event today. Creation therefore moves into a store action, `boardsStore.createBoard(title, columns)`, which returns the new ID. The event is removed.

`components/NewBoardForm.vue` holds the form and is used by both the dialog and the first-run screen. Creating a board opens it. Default columns are Todo, Doing and Done every time (today the second one changes to "Work in progress" after the first use). Example cards stay optional.

### Dialogs

`Modal.vue` gets an `open` prop, and callers change from `v-show` to `:open`. Dialogs stay mounted, because several receive their data through events before opening. While open, a dialog:

- traps focus, and returns it to where it was on close
- has `role="dialog"`, `aria-modal` and a label
- closes on Escape or an outside click, unless editing has disabled the outside click

Only the topmost open dialog reacts to Escape or Enter. Today every mounted dialog does, even when hidden.

### Undo toast

`composables/useToast.ts` and `components/ToastHost.vue`, mounted in the layout, show one message at a time with an optional action. Toasts last 8 seconds, pause on hover or focus, and use `role="status"`. A new toast replaces the current one.

## 3. Board

### Header

One 64px row holds the board name (click to rename), **Filter cards** and a **Board options** menu. The menu contains: Rename, Edit tags, Change background, Zoom, Pin or unpin, Duplicate, Export, Delete. Filtering keeps its `name:`, `tag:` and `description:` options.

With a custom background, the name keeps its automatic light or dark colour. Columns and header controls stay opaque.

### Columns

- The board fills the window height. Columns grow with their cards, then scroll inside; the header and **Add card** stay visible.
- Widths at each zoom level do not change (192, 256, 384 and 560px).
- Card counts ignore `---` separators. The "Display number of cards" setting now defaults to on for anyone who has never changed it.
- "Show add to top button" currently does nothing. When on, it will show a **+** in the column header that adds a card at the top.
- New cards are typed in a card-shaped box. Enter adds the card and keeps the box open for the next one; Escape or Cancel closes it.

### Cards

- A card shows its name, tags, then description icon, task ring and due date. Empty rows take no space.
- Only overdue, unfinished dates use solid red. Finished dates and completed task lists show a quiet check.
- Dates read like "Dec 18", with the year only when it is not the current one. Countdown text uses `Intl.RelativeTimeFormat`, replacing hard-coded English.
- **Opening is immediate.** Today a click waits 250ms in case it becomes a double-click. Double-click rename and double-click delete are removed.
- On hover or keyboard focus, **Rename** and **More** buttons appear over the card's corner without moving its text. More opens the same menu as right-click: Rename, Move to, Duplicate, Delete.
- Cards can be focused with Tab; Enter opens them.
- A card named `---` stays a divider line, and can still be dragged or deleted from its right-click menu.

### Deleting and undo

| Action | Asks first | Undo |
|---|---|---|
| Delete card | No | Yes |
| Delete all cards in a column | Yes | Yes |
| Delete column with cards | Yes | Yes |
| Delete empty column | No | Yes |
| Delete board | Yes | No |

Store delete actions return what they removed and where it was. New actions `restoreCards` and `restoreColumn` put it back at the same position, or the nearest valid one if the board has changed. If a card's column is gone, it goes to the first column. If the board is gone, or has no columns for a card to return to, Undo says it could not restore. Undo is kept in memory only.

The current autosave is unchanged: a deletion is written after 100ms, and an undo is simply another change.

## 4. Card editor

`EditCard.vue` is nearly 1,000 lines, so it is split as it is rebuilt: a shell plus `CardTasks.vue`, `CardDueDate.vue`, `CardTagPicker.vue` and `CardColorPicker.vue`. It still emits events to the board page and does not write to the store.

- **Left:** name, description, tasks with progress. **Right:** column, due date, tags, card colour, Duplicate, Delete.
- 900px wide. It stacks into one column below 860px and scrolls inside if it is taller than the window.
- **Column** moves the card within this board through `boardsStore.moveCard`, and the editor stays open on it. Moving to another board stays in the card menu.
- **Due date** opens the existing date and time picker. "Mark as complete" and "Show as countdown" sit below it, and only appear when a date is set.
- **Tags** replaces the third-party input with removable chips and a searchable list. Matching rules stay the same: an exact name reuses the tag, a single prefix match reuses that tag, anything else creates a new one. **Edit board tags** stays available in the list.
- **Description** keeps every current formatting option. They move from a pop-up that appears on selected text to a fixed toolbar, so they can be found; on narrow windows the toolbar wraps.
- Delete closes the editor and shows the Undo toast.
- Changes save as they are made, as today. There is no Save button.

## 5. Home and first run

**Home** is titled "Boards", with search and a sort menu. Boards sit in an even grid, followed by a **New board** tile.

- A preview draws up to five columns and five cards per column as simple blocks, with real card colours and any background image. It replaces both current preview styles and their 25-board switch.
- Below it: name on one line, pin marker, column and card counts, and last-edited date.
- The tile menu keeps Rename, Duplicate, Export and Delete, and gains Pin or unpin.
- Sort options and the saved sort setting do not change.

**First run** replaces Home when there are no boards. It shows the new-board form beside an illustration, and a link to Import. It must not flash while boards are still loading. The Discord link remains in Help.

## 6. Quick switcher

`⌘K` or `Ctrl K` opens a search over boards, cards and actions, including while typing in a field. It does not open over another dialog.

- With no text: pinned and recent boards, then actions.
- With text: names where a word starts with it come first, then names that contain it. Case and accents are ignored. Each group shows up to five results.
- Arrow keys move, Enter opens, Escape closes.
- **Actions everywhere:** New board, Home, Settings, Import and export, Help, Collapse or expand sidebar. **On a board:** Add column, Rename, Edit tags, Change background, Pin or unpin, Export.
- A card on another board opens that board with `?card=<id>`. The page opens the card, then clears the parameter. An unknown card ID is ignored.

`composables/useCommands.ts` lets a page register actions while it is mounted. Searching is a pure function in `utils/quickSearch.ts`.

## 7. Remaining screens

These have no mockup. They use the same parts and need a screenshot review before they are considered done.

- **Settings:** a centred column up to 720px wide, in groups: Appearance, Boards, General, Data. Theme choices show a small colour preview. "Delete all data" is styled as dangerous. The "If the colors do not update" reload link goes once live theme switching is verified.
- **Import and export:** same width and parts. The full-import warning sits beside its buttons. Import logic does not change.
- **Help, changelog, tags, background, rename, confirm:** restyled. Help lists the new shortcut and shows `⌘` on macOS.
- The licence pages inherit the new colours only.

Shared parts live in `components/ui/`: `UiButton`, `UiIconButton`, `UiSwitch`, `UiInput`, `UiMenuItem`. They replace the markup repeated across these screens.

## Existing bugs fixed along the way

Each is in code this work already changes.

| Bug | Effect |
|---|---|
| Card text colour is read once, before the theme loads | Unreadable cards after reloading a board in light theme |
| `Column` and `Modal` call `emitter.off(event)` with no handler, which removes everyone's listener | Deleting one column stops column shortcuts for the rest |
| `disableSpellcheck` is saved but never loaded | The setting resets on restart |
| The custom theme editor writes `textDim1`–`3`; the app reads `textD1`–`3` | Secondary text ignores the custom text colour |
| The custom theme editor edits the built-in dark palette object directly | Can alter the dark theme until restart |
| `moveCard` does not check that the card was found | Would move the column's last card instead |
| `moveCard` compares only column IDs, and duplicated boards share them | Moving a card to the same column of a duplicate does nothing |

**Left alone:** dropping a card while a filter is active places it by its position in the filtered list. No cards are lost.

## Testing

**Unit tests.** The existing setup cannot run. Phase 1 adds Vitest and a `test` script. `pages/index.spec.ts` and `test/setup.ts` are removed: they need Nuxt's own test environment, and the browser tests cover the same ground. Covered: theme tokens and tints (including the contrast guarantee), date labels, quick search, board creation, move, delete and restore.

**Browser tests.** The Tauri stub used to take the review screenshots moves into `test/e2e/`, with Playwright scripts for: create a board; add, open, edit, move, drag and delete a card; undo; filter; quick switcher; collapse the sidebar; reload and confirm everything persisted. They run in Chromium and WebKit, since Tauri uses WebKit on macOS and Linux.

**Screenshots** of every screen in light, dark and Catppuccin, at 1400 × 800 and 800 × 600, compared with the mockups.

**Data safety.** A saved file and a full export from 0.8.2 must load with no change to boards or pins other than normal edits.

**Native check.** Browser tests cannot cover file dialogs, background images from disk, autostart or the real window. These need `pnpm tauri dev`, which needs Rust; it is not installed on the development machine yet. The work is not finished until this check is done.

Each phase also passes `pnpm exec eslint` on changed files and `pnpm generate`.

## Delivery

Each phase leaves the app working and can be reviewed alone.

1. **Foundation:** test setup, tokens, font, motion, dialog
2. **Shell:** sidebar, board creation, `sidebarCollapsed`
3. **Board:** header, columns, cards, card tints, toast and undo
4. **Card editor**
5. **Home and first run**
6. **Quick switcher**
7. **Remaining screens**, unused code and package removal, native check

New dependencies: `@fontsource-variable/inter`, plus test-only packages. Removed: `@vojtechlanka/vue-tags-input`. Third-party licence pages are then regenerated with `pnpm embed-licenses`, which also needs Rust and `cargo-about`.

## Risks

| Risk | Response |
|---|---|
| The drag library depends on exact DOM structure and class names | Keep its containers and handle classes; test dragging at the end of every phase that touches the board |
| Existing users notice softer card colours | Stored colours are untouched, so this can be reversed in one function |
| WebKit draws some effects differently | Run browser tests in WebKit, then check natively |
| Large boards feel slow | Test with 10 columns of 100 cards; compute tints once per colour and theme |

## Differences from the mockups

- The editor's description toolbar shows three buttons; the real one keeps all current formatting.
- Pinned boards show their custom icons rather than one shared icon.
- The editor's date row includes a time when the picker is open.
- **Add tag** opens a searchable list, which was not drawn.
- The collapsed sidebar shows every pinned board, not only the current one.
