<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Research: high-priority cards on the Kanri Upgrades board

Date: 2026-12-22. Cards: #43 (search), #44 (column reorder), #54 (card numbers). Read of this repo plus a Playwright repro of #44 against `nuxt dev` with the e2e Tauri stub. No production code was changed.

Citations are `file:line` in this repo. **[Inferred]** marks conclusions the sources do not state outright. **[Reproduced]** marks behaviour observed in the throwaway Playwright run on 2026-12-22.

## Summary

- **#43 is a real board-filter bug, narrower than the title.** Default card filter matches tags with case-sensitive `includes` (`components/kanban/Column.vue:458`). Query `required` misses tag `Required Discussion`. Prefixed `tag:` search, name fuzzy match, global quick switcher, and agent text search already ignore case. Global search never looks at tags.
- **#44 is a real regression.** Column drag starts (a ghost appears) but the drop does not change order. **[Reproduced]** After the 16 Dec redesign, the columns `Container` sits under `pointer-events-none`. The drag library drops at the **ghost centre**. The ghost is stretched to the full board height, so its centre lands in empty space below the columns and hits `#kanban-cols-container`, not the columns container. Store API `reorderColumns` already exists and is already called from `onDrop`.
- **#54 is intended design, not a bug.** Card numbers come from one global counter (`stores/boards.ts:51-52`, `:241-244`). ADR-0002 chose that so a number stays the same when a card moves to another board. Per-board sequences would contradict the ADR and break agent lookup, links, and comments, which address cards by number alone.

TDD for #43 and #44 can start at the seams below once those seams are agreed. #54 needs a product decision before any test or code.

---

## Out of scope for this repo

High-priority cards #38 and #45 sit on the DispatchMVP board. They describe Otto/CMS work in other repositories. They were left untouched.

---

## #43 — Fuzzy and case-insensitive search

**Card:** searching `required` should find cards tagged `Required Discussion`.

### What each search path does

| Surface | Matcher | Case | Tags? |
|---|---|---|---|
| Board filter, default | Name: subsequence fuzzy ≥ 0.6. Tags: substring | Name: ignore. **Tags: sensitive** | Yes |
| Board filter, `tag:` | Tag substring | Ignore | Yes |
| Board filter, `name:` / `description:` | Substring | Ignore | No |
| Global quick switcher | `findMatch` on names | Ignore, plus accents | **No** |
| Agent `kanri_search_cards` `text` | Substring of name, description, subtask names | Ignore | Only via exact `tag` filter |

Board filter lives in `components/kanban/Column.vue:411-460`. Default branch:

```451:459:components/kanban/Column.vue
  // default search (name or tags)
  return props.cardsList.filter((card) => {
    const cardName = card.name;
    const cardTags = card.tags || [];

    return (
      fuzzyMatch(searchQuery, cardName) ||
      cardTags.some((tag) => tag.text.includes(searchQuery))
    );
  });
```

`fuzzyMatch` lowercases both sides (`:380-382`). Prefixed tag search lowercases both sides (`:430-436`). Default tag search does not (`:458`).

Workaround that already works: type `tag:required`.

Global search builds results from `card.name` only (`components/QuickSwitcherSearch.vue:126-139`). `utils/quickSearch.ts:51-67` is already case- and accent-insensitive.

The three matchers are separate. There is no shared filter util.

### Why the reported query fails

Query `required`, tag `Required Discussion`, name that does not fuzzy-match `required`:

1. No `name:` / `tag:` / `description:` prefix.
2. `fuzzyMatch` looks at the name only.
3. `"Required Discussion".includes("required")` is false.

Query `Required` succeeds on the same tag.

### Existing tests

Vitest includes `{utils,stores,composables,types,agent,agent-helper/src}/**/*.spec.ts` (`vitest.config.ts:31`). `components/` is excluded, so `Column.vue` has no unit spec.

- `utils/quickSearch.spec.ts` covers case and accents for global search.
- `test/e2e/board.spec.ts:166-198` filters by card name. Sample boards have empty tags (`test/e2e/fixtures.ts:38-41`).

### Proposed TDD seams (confirm before writing tests)

**Seam A — extract board matcher (best first seam for the reported bug).**  
A util such as `cardMatchesFilter(card, query)` used by `Column.vue`. First failing test: default query `required` matches a card tagged `Required Discussion`.  
Catches: the reported case, prefixes, empty query.  
Misses: SearchBar UX, column rendering.

**Seam B — Playwright board filter.**  
Saved board with that tag; type `required` in Filter cards; card stays visible.  
Catches: the user path.  
Misses: fuzzy threshold edge cases. Default fixtures have no tags.

**Seam C — `quickSearch` / `findMatch`.** Already a seam. Extending global search to tags is a separate product choice: the card title says “global search”, the description only describes the board filter.

**Seam D — agent `searchCards`.** Out of scope unless the catalogue contract should change (`agent/catalogue.ts:157`).

### Smallest fix vs fuller search

Smallest fix for the reported case: make the default tag check case-insensitive, same as `tag:`:

`tag.text.toLowerCase().includes(searchQuery.toLowerCase())`

That does not make global search find tags, and does not fuzzy-match tags.

Fuller work, if the title is taken literally: fuzzy tags, tag hits in the quick switcher, one shared matcher. Confirm scope first.

Risks: `toLowerCase` vs locale; fuzzy tags matching unrelated tags; default search ORs name and tags, so looser tags increase hits.

### Files

Smallest: `components/kanban/Column.vue`, plus a new `utils/*.spec.ts` if the matcher is extracted. SPDX header on any new file.

---

## #44 — Reorder columns by dragging

**Card:** columns can be dragged but cannot be reordered.

### What already exists

Column order is the `columns` array (`types/kanban-types.d.ts:23-24`, `:38-42`). There is no separate order field.

The board page mounts a horizontal `vue3-smooth-dnd` container and on drop calls `applyDrag` then `board.reorderColumns` (`pages/kanban/[id].vue:179-187`, `:509-513`). The store writes the new array and bumps `lastEdited` (`stores/boards.ts:387-391`). Autosave follows (`CLAUDE.md:49`).

This is not a missing store method. Card drag uses a nested container with `group-name="cards"` (`components/kanban/Column.vue:87-102`).

### Reproduction [Reproduced]

Throwaway Playwright spec, Chromium, e2e stub, sample board `launch` (Backlog, In Progress):

1. Grab the Backlog header, drag onto In Progress.
2. A `.smooth-dnd-ghost` appears. Column order stays `["Backlog","In Progress"]`.
3. Same result grabbing header-left or header-centre.

Hit test during the drag:

- Target column header and card **are** hittable (`pointer-events: auto` on `.kanban-column`).
- The ghost is 256×712. The live columns are ~245px and ~166px tall.
- Ghost centre `(770, 424)` hits `#kanban-cols-container`, not a column and not `.columns.smooth-dnd-container`.
- `.columns.smooth-dnd-container` computed `pointer-events` is `none`.
- Wrapper class is `pointer-events-none h-full w-max min-w-full px-6 pb-5 pt-1` (`pages/kanban/[id].vue:178`).

smooth-dnd accepts a drop only when `document.elementFromPoint` at the ghost centre walks up to a relevant container (`node_modules/.pnpm/smooth-dnd@0.12.1/node_modules/smooth-dnd/dist/index.js`, drop helper around the second `elementFromPoint`). Ghosts use `pointer-events: none`. A miss means `onDrop` never receives a new order, and the column snaps back.

### Why the ghost centre misses

Two facts combine:

1. **Redesign removed the hit-test surface for empty space.** Commit `97d41e5c` (2026-12-16) replaced

   `pointer-events-none` outer + `pointer-events-auto z-50` inner wrapper around the columns `Container`

   with a single `pointer-events-none` wrapper. Columns restore `pointer-events-auto` (`pages/kanban/[id].vue:193`). Empty space below a short column does not.

2. **The ghost is the full-height wrapper, not the visible column.** CSS forces column wrappers to `height: 100%` (`pages/kanban/[id].vue:774-778`) while `.kanban-column` is only as tall as its content (`align-items: flex-start`, `:769`). Drop uses the tall ghost’s centre, which sits in that empty space.

Before the redesign, empty space inside the columns container still belonged to a `pointer-events-auto` ancestor, so `elementFromPoint` could find the container. **[Inferred]** from the commit diff; the old build was not run.

The redesign spec already warned that the drag library depends on DOM structure and that dragging should be retested (`docs/superpowers/specs/2026-12-16-ui-redesign-design.md:274`). E2e covers card drag (`test/e2e/board.spec.ts:147-181`) and not column drag.

### Proposed TDD seams (confirm before writing tests)

**Seam A — Playwright column drag (first seam; this is the bug).**  
Drag Backlog onto In Progress; assert visible region order and saved `columns.map(c => c.title)`. Also: card drag still moves the card; empty scroller still pans.  
Catches: the snap-back.  
Misses: store-only bugs.

**Seam B — store `reorderColumns`.**  
`stores/boards.spec.ts`: id order, cards stay with columns, `lastEdited` changes.  
Catches: persistence of order once drop works.  
Misses: hit-testing.

**Seam C — `applyDrag`.** New `utils` spec for left/right/cancel.  
Catches: permutation helper bugs. Current repro never reaches a successful drop.

**Seam D — reload after reorder.** Wait for autosave, reload, order stays.

### Smallest fix

Keep `onDrop` → `applyDrag` → `reorderColumns`. Restore a hit-testable columns container, for example `pointer-events-auto` on the `Container` (or a wrapper around it), analogous to the pre-redesign inner wrapper. Optionally stop stretching the ghost to full board height if that is still needed for layout.

Do not add a second reorder API. Do not expose `reorderColumns` to agents (`.scratch/agent-access/spec.md` keeps column reorder user-only).

Risks: pan vs column drag (`v-dragscroll:nochilddrag`); card drag must still win when the grab starts on a card; zoom changes column width (`components/kanban/Column.vue:199-206`).

### Files

`pages/kanban/[id].vue` (pointer-events / wrapper / maybe wrapper height), `test/e2e/board.spec.ts`, optionally `stores/boards.spec.ts`.

---

## #54 — Different boards sharing card numbers

**Card:** Board 1’s first card got `#1`; Board 2’s first card got `#2`. Request: each board should start at `#1`.

### Current behaviour matches the report

One persisted counter, never decremented:

```51:52:stores/boards.ts
    /** The highest card number ever handed out. Never goes down, so numbers are never reused. */
    lastCardNumber: 0,
```

```241:244:stores/boards.ts
    _numberCard(card: Card) {
      if (card.number || isDivider(card)) return;
      card.number = ++this.lastCardNumber;
    },
```

`createCard` always numbers through that path (`stores/boards.ts:411-419`). Agent create uses the same store action. Tests encode the global sequence: `stores/boards.spec.ts:382-385`, `agent/tools/create-card.spec.ts:132-138` (“numbers cards in the order they are created, across boards”).

Lookup is global: `cardByNumber` scans every board (`stores/boards.ts:59-67`).

### ADR-0002

`docs/adr/0002-card-numbers-are-one-global-sequence.md:7-14`:

> Every card gets a short, permanent card number such as `#142`, drawn from one sequence shared by all boards and never reused. A per-board prefix like `KAN-142`, as in Jira, was rejected: Kanri lets a card move to another board, and the number must not change when it does.

Glossary: card number is “unique across all boards and never reused” (`GLOSSARY.md:31-33`). Domain docs say to flag ADR conflicts (`docs/agents/domain.md:52-56`).

### What per-board `#1` would break

Agent tools take `cardNumber` with no board id (`kanri_get_card`, writes, comments, `blockedBy` / `parent`). Two boards with `#1` would make `cardByNumber` return the first match. Cross-board UI moves keep the number (`stores/boards.spec.ts:400-403`). Imports assign fresh global numbers so they cannot collide (`utils/cardLinks.ts:119-152`).

A per-board scheme needs a composite key `{ boardId, localNumber }` or a prefix. ADR-0002 rejected prefixes because a move must not change the number. Source has no second display-only number field.

### Recommendation

Treat #54 as a product decision that **contradicts ADR-0002**. The repro is current design. Implementing per-board sequences is a breaking identity change, not a small isolated fix (`CONTRIBUTING.md`, `CLAUDE.md:12`).

If the wish is only that each board *looks* like it starts at 1, that is new display design. Current UI always shows the stored global number (`components/kanban/Card.vue:55`).

TDD seams if the ADR were reopened: assignment, `cardByNumber` uniqueness, cross-board move, links, every agent `cardNumber` input, import collision, backfill, display. Do not write those tests unless the ADR is reopened.

---

## Suggested order after seams are agreed

1. **#44** — confirmed regression; TDD starts with a Playwright column-drag test that fails today.
2. **#43** — confirmed one-line class of bug; TDD starts with the extracted matcher or a tagged e2e fixture. Confirm whether “global search” includes tags.
3. **#54** — wait for a decision on ADR-0002. No code until then.

Implementation stays TDD (failing test first) and, once a plan exists, sub-agent-driven per task. Contribution policy: raise AI-authorship with the user before any commit or upstream PR.
