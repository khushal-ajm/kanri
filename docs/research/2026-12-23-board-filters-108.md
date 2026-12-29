<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Research: board filters for card #108

Date: 2026-12-23. Card: [#108](https://github.com/kanriapp/kanri) on the Kanri Upgrades board, “Board Filters: Filter by priority, type (bug, task etc..), tags and other relevant filters”. Description: “Need more filters in the board screen. The Filter Cards input is also not reachable via a shortcut, is that possible?” Read of this repo, Kanri card #108, Trello’s official filter docs, and upstream GitHub issues. No production code was changed.

Citations are `file:line` in this repo, or URLs. **[Inferred]** marks conclusions the sources do not state outright.

## Summary

- **The fields already exist.** Cards can have type (`story` / `task` / `bug`), priority (`urgent` / `high` / `medium` / `low`), tags, due date, due-date-done, colour, subtasks, comments, `blockedBy`, and `parent`. The board filter UI only matches name, tags, and description text. — [types/kanban-types.d.ts](../../types/kanban-types.d.ts) lines 68–92; [utils/cardFilter.ts](../../utils/cardFilter.ts) lines 53–95
- **Agent search already filters by type, priority, tag, and due range.** The human board UI does not. — [agent/tools/search-cards.ts](../../agent/tools/search-cards.ts) lines 79–94
- **A shortcut to Filter cards is possible.** Board shortcuts today all require Ctrl/⌘ and do not include `f`. The Filter cards input has no focus shortcut. — [pages/kanban/[id].vue](../../pages/kanban/[id].vue) lines 364–374, 406–425; [components/kanban/SearchBar.vue](../../components/kanban/SearchBar.vue) lines 24–33
- **Recommended shape:** keep the text box, add a Filter button and popover with checkbox groups, AND across groups and OR within a group, and bind Ctrl/⌘+F to focus the text box (and open the structured filters). Prefix-only filters (`priority:high`) are cheaper but harder to discover and weaker for multi-select.

## What #108 asks

From `kanri_get_card` on 2026-12-23: card #108, type Task, priority Urgent, column Todo, board Kanri Upgrades. No parent, blockers, tags, subtasks, or comments.

The card names three filters (priority, type, tags) plus “other relevant filters”, and asks whether Filter cards can be reached by shortcut.

## What the board filter does today

The header holds `KanbanSearchBar` bound to `searchQuery`, a page-local `ref("")` that is not persisted. Each column receives that string and keeps cards for which `cardMatchesFilter` is true. — [pages/kanban/[id].vue](../../pages/kanban/[id].vue) lines 134, 201, 270; [components/kanban/Column.vue](../../components/kanban/Column.vue) lines 381–383

| Query | Match |
| --- | --- |
| blank / whitespace | every card |
| `name:…` | case-insensitive substring of the card name |
| `tag:…` | case-insensitive substring of any tag text |
| `description:…` | case-insensitive substring of the stored description |
| anything else | fuzzy name match (subsequence ≥ 0.6) **or** case-insensitive tag substring |

Default search does not look at descriptions, type, priority, due date, subtasks, comments, or links. — [utils/cardFilter.ts](../../utils/cardFilter.ts) lines 53–95; [utils/cardFilter.spec.ts](../../utils/cardFilter.spec.ts) lines 27–46

Focusing the empty input shows Name, Tag, and Description prefix suggestions. Only one prefix can be active. Backspace on an empty value clears the prefix. — [components/kanban/SearchBar.vue](../../components/kanban/SearchBar.vue) lines 44–58, 77–98

The v0.8.1 release added `name:`, `tag:`, and `description:` prefixes. — [Kanri v0.8.1](https://github.com/kanriapp/kanri/releases/tag/app-v0.8.1)

Column card counts ignore the filter: they count non-divider cards in the full list. Drag-and-drop while filtered maps visible indices back onto the full list; that path is covered by e2e. — [components/kanban/Column.vue](../../components/kanban/Column.vue) lines 209, 231–251; [test/e2e/board.spec.ts](../../test/e2e/board.spec.ts) lines 166–181

**[Inferred]** Dividers are named `---`, so a typical text query hides them. Structured filters should hide dividers while any structured filter is on, or they become stray lines between remaining cards.

## Keyboard shortcuts today

On the board page, mapped keys are ArrowLeft, ArrowRight, `b`, `d`, `n`, `t`, `h`, `l`, `+`, `-`. The listener returns unless Ctrl or ⌘ is held. Help lists Ctrl/⌘+K, B, N, T, D, Alt+arrows, +/−, and F1. — [pages/kanban/[id].vue](../../pages/kanban/[id].vue) lines 364–374, 406–493; [components/modal/Help.vue](../../components/modal/Help.vue) lines 72–81

Quick switcher uses Ctrl/⌘+K. F1 opens help from the sidebar. Reload (F5, Ctrl/⌘+R) is blocked on the board. — [test/e2e/quick-switcher.spec.ts](../../test/e2e/quick-switcher.spec.ts) line 26; [components/Sidebar.vue](../../components/Sidebar.vue) line 172; [pages/kanban/[id].vue](../../pages/kanban/[id].vue) lines 413–415

Trello opens the board filter with bare `f`, clears with `x`, and focuses global search with `/`. Those bare keys would type into Kanri inputs unless the handler ignored focused fields. Kanri’s existing board shortcuts already require Ctrl/⌘, so Ctrl/⌘+F fits that pattern. In the Tauri webview, Ctrl/⌘+F is not the browser Find command unless the shell maps it. **[Inferred]** preventDefault on Ctrl/⌘+F is still required so a future webview Find does not steal it.

Yes: Filter cards can be focused by shortcut. Ctrl/⌘+F is unused on the board today.

## Fields that can be filtered without schema work

| Field | Values | On the card face | Agent search |
| --- | --- | --- | --- |
| Type | story, task, bug, or unset | icon | `cardType` exact |
| Priority | urgent, high, medium, low, or unset | icon | `priority` exact |
| Tags | board `globalTags` | coloured chips | `tag` by id or name |
| Due date | date, overdue, completed | date / overdue styling | `dueFrom` / `dueTo` |
| Subtasks | finished / total | n/m | text search of names |
| Comments | count | count | no |
| Blocked by | card numbers | lock + count | no |
| Parent | card number | tree icon | no |
| Colour | preset or `#rrggbb` | card background | no |
| Description | HTML | icon if non-empty | text search |

Sources: [types/kanban-types.d.ts](../../types/kanban-types.d.ts) lines 72–92; [components/kanban/Card.vue](../../components/kanban/Card.vue) lines 50–120, 225–248; [utils/cardFields.ts](../../utils/cardFields.ts) lines 56–67; [agent/catalogue.ts](../../agent/catalogue.ts); [agent/tools/search-cards.ts](../../agent/tools/search-cards.ts) lines 79–94

Kanri has no members, activity feed, or custom fields, so Trello’s member, activity, and custom-field filters do not apply. — [research_notes/Trello vs Kanri gaps/views_automation_integrations.md](../../research_notes/Trello%20vs%20Kanri%20gaps/views_automation_integrations.md) lines 101–102

Unset type and priority need their own “None” options. The card editor already labels those `None`. — [i18n/locales/en.json](../../i18n/locales/en.json) lines 343–355

Overdue means `dueDate <= now` and the due date is not marked done. — [utils/dueDate.ts](../../utils/dueDate.ts) lines 59–60; [components/kanban/Card.vue](../../components/kanban/Card.vue) lines 247–248

## How Trello does board filters

Trello board filters stay on the board (unlike global search). Categories: keyword, members, card status, due date, labels, and activity. Within a category, **any match** is OR; **exact match** is AND. Across categories, a card must match every category that has a selection. Filters persist until cleared, including after leaving the board. Shortcuts: `f` open, `x` clear. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/); [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/)

Kanri’s current control is a text filter, closer to Trello keyword search than to Trello’s structured filter menu.

## Upstream requests that overlap

- [#728](https://github.com/kanriapp/kanri/issues/728) asked to filter by tags; closed after prefix search shipped. Multi-tag AND was mentioned and not built.
- [#880](https://github.com/kanriapp/kanri/issues/880) asks for clickable tags that fill the search box.
- [#885](https://github.com/kanriapp/kanri/issues/885) says default fuzzy search is confusing; default should search name, tags, and description as substrings.
- [#947](https://github.com/kanriapp/kanri/issues/947) asks for an invert/exclude toggle.

#108 can ship without solving #885 or #947. Structured filters should not depend on the fuzzy default.

## Approaches

### A. More prefixes only (`type:`, `priority:`, `due:`)

Extend `SearchBar` suggestions and `cardMatchesFilter`. Smallest code change. Weak for “urgent or high”, multi-tag, and mouse users. One prefix at a time is already how the search bar works. — [components/kanban/SearchBar.vue](../../components/kanban/SearchBar.vue) lines 77–86

### B. Filter popover plus the existing text box (recommended)

A Filter button beside Filter cards opens a popover: Type, Priority, Tags, Due, and optionally Blocked / Subtasks. Selections become chips under the header. Text query still applies. Matching lives in `utils/cardFilter.ts` as a structured predicate, not as a longer query string.

This matches how people pick priority and type (those values are enums, not free text) and how Trello’s filter menu works. Prefix search can stay for power users.

### C. Popover and extra prefixes

Same as B, plus `type:bug` etc. More complete, more syntax to document. Better as a follow-up once the popover exists.

## Recommended design

**Scope for #108**

Must: type, priority, tags (multi-select), keep current text filter, Ctrl/⌘+F focuses Filter cards, Help lists the shortcut.

Should: None for type and priority; Untagged; due buckets (overdue, today, this week, no due date, completed); hide dividers while filtered; show `visible/total` on column counts while filtered.

Later: blocked, child cards, incomplete subtasks, colour, invert (#947), clickable tags (#880), persist filter per board, extra prefixes.

**Match rules**

- Across groups: AND (a card must satisfy every group that has a selection), same as Trello.
- Inside a group: OR (Bug or Task; Urgent or High), Trello “any match”. Exact-match AND for tags can wait; #728 asked for tag sets, but OR is the usual first step.
- Text query ANDs with structured filters.
- Tag match by board tag id, falling back to name, as agent search does. — [agent/cards.ts](../../agent/cards.ts) lines 45–46; [agent/tools/search-cards.ts](../../agent/tools/search-cards.ts) lines 61–86
- Do not call `kanri_search_cards` from the board UI. That tool searches across boards, paginates, skips dividers, and uses substring text over name, description, and subtasks, not the board’s fuzzy matcher.

**State**

Keep filter state on the board page next to `searchQuery`. Do not persist in v1: the text filter already resets when leaving the board. Persistence would be a later setting, not a new card field.

**UI placement**

Header today: title, Filter cards (`w-56`), board options. Add a Filter button between the text box and the options menu. Active filters appear as removable chips in a row under the header so the columns stay visible. Use existing `Dropdown` / `menu-panel` patterns and theme classes (`bg-elevation-1`, `text-dim-2`, `bg-accent`). — [pages/kanban/[id].vue](../../pages/kanban/[id].vue) lines 108–136; [CLAUDE.md](../../CLAUDE.md) UI conventions

**Shortcut**

Ctrl/⌘+F: preventDefault, focus Filter cards, optionally open the filter popover. Esc while the input is focused and filters are empty can blur; clearing can stay on the existing clear button. Add the shortcut to Help.

**Files**

- `utils/cardFilter.ts` and `utils/cardFilter.spec.ts`: structured matcher
- `components/kanban/SearchBar.vue`: expose focus; keep prefixes
- new filter popover component
- `pages/kanban/[id].vue`: state, shortcut, chips
- `components/kanban/Column.vue`: apply structured filter; drag mapping already uses `filteredCards`
- `i18n/locales/en.json`, `components/modal/Help.vue`
- `test/e2e/board.spec.ts`: type/priority/tag filter, shortcut focus, drag while structured filter is on

**Out of scope**

New card fields, saved filters, cross-board filter (quick switcher / agent search), changing default fuzzy search (#43 is already case-insensitive in current `cardFilter.ts`).

## Open product choices

1. Include due-date filters in #108, or only type, priority, and tags?
2. Multiple tags: OR (any selected tag) or AND (all selected tags)?
3. Persist filters when leaving the board, as Trello does?

## Gaps

- Live Trello due-date bucket labels were not fully listed on the fetched filter article.
- Whether the Tauri webview currently opens a Find bar on Ctrl/⌘+F was not checked in a running `tauri dev` session.
- Filter persistence after leaving the board was inferred from `searchQuery` being a page `ref`, not from a running-app check.
