<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Board filter

Status: approved 2026-12-30

Mockup: `.scratch/board-filter/mockups/d-combined.html` (option D). Comparison and research sources: `index.html` beside it. Vocabulary: `GLOSSARY.md`.

## Problem

The "Filter cards" field takes one condition at a time: a name, a tag or a description. It cannot filter by card type, priority or due date, has no shortcut, and does not say how many cards match.

Its matching is also wrong. `fuzzyMatch` in `components/kanban/Column.vue` rejects a card when a searched word matches two words of its name, so `login` misses "Login page: login button is dead". It accepts a word when 60% of its letters appear in order, so `login` finds "Rewrite long intro". Tags match case-sensitively unless `tag:` is used.

## Decisions

Decided by the user:

- Option D: one field that suggests filters while typing, a menu with every option, and a row of editable chips.
- Cards that don't match are hidden. There is no setting to dim them.
- A filter stays on until Kanri restarts. After a restart it is off, and the field offers "Use the last filter again".
- Saved filters come after the first version.
- Cmd+F on macOS and Ctrl+F elsewhere. No single-key shortcuts, so the mockup's `F`, `/` and `Shift+F` are left out.

Decided here, open to change in review:

- **The typed prefixes `name:` and `description:` go away.** Plain text searches both. `tag:` stays and now makes a chip.
- **Comments are not searched.** Agents' card search leaves them out too.
- **A card edited so that it no longer matches leaves the board view at once.** Its editor stays open.
- **"Delete all cards" still deletes hidden cards,** but its question says how many are hidden.

## Matching

A filter is text plus a list of conditions. A card must match the text and every condition.

```ts
interface FilterCondition {
  field: "type" | "priority" | "tag" | "due" | "has";
  not: boolean;
  /** Card types, priorities, tag IDs, or the values below. "none" means the field is empty. */
  values: string[];
  /** For tag and has, where a card can have several. */
  match: "any" | "all";
}

interface BoardFilter {
  text: string;
  conditions: FilterCondition[];
}
```

There is at most one condition for each field and `not`. Choosing a value to include removes it from the excluded ones, and the reverse.

| Field | Values |
|---|---|
| Type | Story, Task, Bug, none |
| Priority | Urgent, High, Medium, Low, none |
| Tag | The board's tags, none |
| Due date | Overdue, Today, Next 7 days, none |
| Has | Blocker, unfinished subtasks, attachments, comments |

- A condition matches a card with any of its values, or with all of them when `match` is `all`. With `not`, it matches a card with none of them.
- **Text:** every word must appear, ignoring case and accents, somewhere in the card's name, number (`#142`), description, subtask names, attachment names or tags. Quotes keep words together.
- **Overdue** uses `isOverdue`, as the card does. **Today** is the current calendar day. **Next 7 days** runs from now to the end of the seventh day. These three can overlap: a time later today is both Today and Next 7 days, and a time earlier today is both Overdue and Today. A completed due date matches none of the three. **Has attachments** means the card has any attachment, including files added with a comment.
- **Tags** are compared by ID through `isBoardTag`, so renaming a tag keeps the filter. Deleting a tag removes it from the filter.
- **Has blocker** means the card has `blockedBy` links. Kanri does not judge whether they are finished.
- Dividers are hidden while a filter is on, and never counted.

## Interface

**Field.** Shows the Cmd/Ctrl+F hint when idle, and "5 of 22" while a filter is on. Text filters live. Its X clears the text only.

**Suggestions.** The empty field lists the filter fields with their prefix (`type:`). While typing, up to six values that match the last words are listed with the number of cards each would leave. Enter adds a suggestion only when it was chosen with the arrow keys or its name was typed in full. Otherwise Enter closes the list and keeps the text. `-` before a word or prefix excludes. `no:priority` finds cards without one. `type:bug,task` followed by a space becomes a chip. An unknown prefix is treated as text. Prefixes stay English in every language.

**Menu.** The funnel button in the field opens all fields with checkboxes and counts, and shows how many conditions are on. Each option can also be excluded. Tags have a search field. Any/All appears once a tag or Has condition has two values. The count beside an option is the number of cards with it, given the text and the other fields.

**Chips.** A row below the header, only while there are conditions: "Type is Bug or Task", "Tag is not Docs", "Has no blocker". Clicking a chip opens its values and the is/is not switch. The checkboxes edit that chip, so ticking a value under "is not" excludes it too. Its X removes it. The row ends with "Clear all", which shows a toast with Undo.

**Cards.** Clicking a tag, type or priority filters by it, and clicking again removes it. Tag buttons are named "Filter by tag: Docs", because a tag can have the same name as a card type. The click must not open the card, and a press that becomes a drag must not filter. Matching text is highlighted in the name. When a word is found only in the description, subtasks or attachments, the card shows that line.

**Columns.** Never hidden or reordered. The count reads "3 of 14" while a filter is on, if column counts are enabled. An empty one says "No matching cards".

**No matches.** A message below the columns offers to remove one part, with the number of cards that brings back, and "Clear all". It waits while filters are being suggested.

**Saved filters.** "Save filter" in the chip row asks for a name. Saving under a name that exists replaces that filter. The empty field lists saved filters and "Use the last filter again". The funnel menu also lists saved filters and can remove one, with Undo. Tags deleted since are left out.

**Escape.** Closes the list or menu, then clears the text, then leaves the field. It never removes chips. An open dialog, or the new-card form, handles its own Escape first.

## Changing cards while filtered

- **New card:** takes the filter's type and priority when exactly one is included, and its tags when one is included or `match` is `all`. The form says so before the card is added. Shortcuts and "Add to top" behave the same way.
- **New card that still doesn't match:** stays visible with "Not in this filter. Shown because you just added it." until the filter changes.
- **Dragging:** keeps today's rule. The card lands next to the visible card it was dropped beside.
- **Delete all cards:** "Delete all 14 cards in 'Backlog'? 11 of them are hidden by the filter."
- **Agents** are unaffected: they always see every card.

## Code

| Unit | Purpose |
|---|---|
| `utils/cardFilter.ts` | The types above, matching, option counts and what a new card inherits. Pure functions, no UI |
| `utils/filterQuery.ts` | Turns typed text into suggestions and conditions. Pure functions |
| `composables/useBoardFilter.ts` | The filter of each board, in memory, kept until Kanri closes, as `useJourneyFilters` does |
| `components/kanban/filter/` | Field, suggestions, menu, chips and the no-match message. Replaces `SearchBar.vue` |

- The board page filters once and gives each column its visible cards. `Column.vue` loses its matching code and still receives the full list for dragging and counts.
- The text of each card is computed once per change to the card, not on every key press. Descriptions are HTML and must be reduced to text first.
- `searchableText` and `isBoardTag` move from `agent/` to `utils/`, so agents and the board share them. The one change for agents: paragraphs of a description count as separate lines, so a phrase that runs from one into the next no longer matches.
- Chip wording comes from `i18n/locales/en.json`, with value lists joined by `Intl.ListFormat`, not by string concatenation.

## Accessibility

- The field is a combobox with a listbox. The menu and chip editors are dialogs with native checkboxes, and focus returns to the button that opened them.
- The number of matches is announced through `aria-live="polite"`, after typing pauses. It has no `role="status"`, which existing tests expect only on the toast.
- Removing a chip moves focus to the next chip, then the previous one, then the field.
- The filter buttons on cards have names such as "Filter by Bug" and "Filter by tag: Docs".

## Order of work

1. **Matching fix.** Correct text matching, counts, the no-match message, Cmd/Ctrl+F, its line in Help, and the "Delete all cards" wording. Useful alone.
2. **Conditions.** Suggestions, menu, chips, filtering from cards, new-card behaviour, and the filter surviving a change of page.
3. **Saved filters.** Named filters saved on the board as an optional field (`types/kanban-types.d.ts` and `types/json-schemas.ts`), so they export and import with it. The last filter of each board is saved separately and not exported. The empty field then lists saved filters and "Use the last filter again". The funnel menu lists them too, and can remove one.

Step 1 replaces Task 2 of `docs/superpowers/plans/2026-12-22-kanri-upgrades-high-priority.md`, which planned to keep the loose matching.

## Testing

- **Unit:** matching for every field, `not`, any and all, "none", dates around midnight, tags without IDs, dividers, the two `login` examples, counts, inheritance and typed queries.
- **End to end, chromium and webkit:** `login bug` and Enter; editing and removing chips; Escape order; Undo; adding a card that matches and one that doesn't; clicking a tag without opening the card; and the existing drag test. Also renaming, editing and deleting the right card while filtered, which has broken upstream before (issues 712, 795 and 858).
- **By hand in the real app:** Cmd/Ctrl+F does not open the webview's own search. The end-to-end tests cannot show this.

## Not included

Nested and/or groups, filtering by column, filtering across boards, dimming, sorting, and exporting filtered cards.
