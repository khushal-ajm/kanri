# Kanri Upgrades high-priority fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix column reorder (#44) and case-insensitive board tag filter (#43). Leave per-board card numbers (#54) unimplemented.

**Architecture:** #44 is a drop hit-test regression: keep `onDrop` → `applyDrag` → `reorderColumns`, and make the columns container hittable at the ghost centre. #43 extracts the board filter into `utils/cardFilter.ts` so Vitest can lock case-insensitive default tag matching, then `Column.vue` calls that function. Global search stays name-only.

**Tech Stack:** Nuxt 4, Vue 3.5, Pinia, Vitest, Playwright 1.49.1, vue3-smooth-dnd.

**Spec:** `docs/research/2026-12-22-kanri-upgrades-high-priority.md`

## Global Constraints

- This is a personal fork. Never open a pull request to upstream.
- Work on branch `fix/high-priority-upgrades`, not on `main`.
- Do not commit unless the user asks. Plan steps that say Commit are skipped.
- Do not change card-number assignment, ADR-0002, or #54.
- #43 scope is the board filter only: default tag match ignores case. Do not add tag search to the quick switcher. Do not fuzzy-match tags.
- Saved boards must keep loading unchanged. Never write `boards` to the Tauri store outside `stores/boards.ts`.
- Every new source file copies the SPDX header from a neighbour, keeping trobonox's attribution.
- `pnpm lint` edits files. Use `pnpm exec eslint <path>` to check without editing.
- Playwright: `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test <file> --project=chromium`
- Unit tests: `pnpm exec vitest run <path>`
- TDD: write the failing test, run it, watch it fail for the expected reason, then write the minimal production change.

## File map

| File | Job |
| --- | --- |
| `test/e2e/board.spec.ts` | Column-drag reorder test; tagged board-filter test |
| `pages/kanban/[id].vue` | Columns container hit-testing / ghost height |
| `utils/cardFilter.ts` | Board card filter matcher |
| `utils/cardFilter.spec.ts` | Matcher behaviour, including the reported tag case |
| `components/kanban/Column.vue` | Call `cardMatchesFilter`; delete the inline matcher |

---

### Task 1: Column drag reorders columns (#44)

**Files:**
- Modify: `test/e2e/board.spec.ts`
- Modify: `pages/kanban/[id].vue:178-187` and `:764-778`

**Interfaces:**
- Consumes: existing `onDrop`, `applyDrag`, `board.reorderColumns`
- Produces: dragging a column header onto another column changes saved column order

**Break this test catches:** column drag starts (ghost appears) but saved `columns` order stays unchanged.

- [ ] **Step 1: Write the failing test**

Add to `test/e2e/board.spec.ts`, after the existing card-drag tests:

```typescript
const columnTitles = async (page: Page, boardId = "launch") => {
  const board = ((await savedData(page)).boards as Board[]).find((b) => b.id === boardId)!;
  return board.columns.map((c) => c.title);
};

test("a column can be dragged to a new place", async ({ page }) => {
  const start = (await column(page, "Backlog").boundingBox())!;
  const end = (await column(page, "In Progress").boundingBox())!;
  await page.mouse.move(start.x + 10, start.y + 16);
  await page.mouse.down();
  await page.waitForTimeout(250);
  await page.mouse.move(start.x + 22, start.y + 26, { steps: 5 });
  await page.mouse.move(end.x + end.width / 2, end.y + 16, { steps: 20 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect.poll(async () => columnTitles(page)).toEqual(["In Progress", "Backlog"]);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/board.spec.ts --project=chromium -g "a column can be dragged"`

Expected: FAIL. Received order `["Backlog", "In Progress"]`.

- [ ] **Step 3: Write minimal implementation**

Keep the existing drop handler. Make the drop library able to see the columns container at the ghost centre.

Preferred first change, matching the pre-redesign hit surface: give the columns `Container` `pointer-events-auto` (class `columns pointer-events-auto`), so empty space under short columns still belongs to the container.

If the test still fails, also stop stretching the drag ghost to the full board: change the wrapper rule from `height: 100%` to `height: auto` / `max-height: 100%`, while leaving `.kanban-column { max-height: 100%; }` so long columns still scroll.

Do not add a second reorder API. Do not change card drag handles.

- [ ] **Step 4: Run tests to verify they pass**

Run the new test, then:

`PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/board.spec.ts --project=chromium`

Expected: PASS, including existing card-drag tests `"a card can be dragged to another column without opening it"` and `"dragging with a filter on moves the right card"`.

- [ ] **Step 5: Commit** — skip unless the user asks.

---

### Task 2: Board filter matches tags without regard to case (#43)

> Replaced by Task 1 of `2026-12-30-board-filter.md`. Do not do this one.

**Files:**
- Create: `utils/cardFilter.ts`
- Create: `utils/cardFilter.spec.ts`
- Modify: `components/kanban/Column.vue:378-461`

**Interfaces:**
- Produces: `cardMatchesFilter(card: { name: string; tags?: { text: string }[] | null; description?: string }, query: string): boolean`
- Consumes: `Column.vue` `filteredCards` passes each card and `props.cardSearchQuery`

**Break this test catches:** default query `required` hides a card tagged `Required Discussion`.

- [ ] **Step 1: Write the failing test**

Create `utils/cardFilter.spec.ts` with the neighbour SPDX header from `utils/quickSearch.spec.ts`.

```typescript
import { describe, expect, it } from "vitest";
import { cardMatchesFilter } from "./cardFilter";

const tagged = { name: "Plan the offsite", tags: [{ text: "Required Discussion" }] };

describe("cardMatchesFilter", () => {
  it("matches a tag when the query uses different case", () => {
    expect(cardMatchesFilter(tagged, "required")).toBe(true);
  });

  it("matches a prefixed tag query without regard to case", () => {
    expect(cardMatchesFilter(tagged, "tag:required")).toBe(true);
  });

  it("matches a card name without regard to case", () => {
    expect(cardMatchesFilter({ name: "Required Discussion", tags: [] }, "required")).toBe(true);
  });

  it("hides a card that matches neither name nor tag", () => {
    expect(cardMatchesFilter({ name: "Ship it", tags: [{ text: "Later" }] }, "required")).toBe(false);
  });

  it("shows every card when the query is blank", () => {
    expect(cardMatchesFilter(tagged, "   ")).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts`

Expected: FAIL, cannot find module `./cardFilter` or `cardMatchesFilter` is not a function.

- [ ] **Step 3: Write minimal implementation**

Create `utils/cardFilter.ts` with the neighbour SPDX header from `utils/quickSearch.ts`.

Move the current `fuzzyMatch` and prefix logic out of `Column.vue` unchanged, except the default tag branch becomes:

```typescript
cardTags.some((tag) => tag.text.toLowerCase().includes(searchQuery.toLowerCase()))
```

`cardMatchesFilter` returns true for a blank query. Prefixed `name:`, `tag:`, and `description:` keep their current case-insensitive substring behaviour.

In `Column.vue`, import `cardMatchesFilter` and replace the body of `filteredCards` with:

```typescript
const filteredCards = computed(() => {
  if (props.cardSearchQuery == null) return props.cardsList;
  return props.cardsList.filter((card) => cardMatchesFilter(card, props.cardSearchQuery!));
});
```

Delete `fuzzyMatch` from `Column.vue`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts`

Expected: PASS.

Then add this Playwright test in `test/e2e/board.spec.ts`:

```typescript
test.describe("with a tagged card", () => {
  test.use({
    saved: {
      boards: [{
        id: "launch",
        title: "Product Launch",
        globalTags: [{ id: "req", text: "Required Discussion", color: "#2563eb" }],
        columns: [{
          id: "todo",
          title: "Backlog",
          cards: [{ id: "c1", name: "Plan the offsite", tags: [{ id: "req", text: "Required Discussion" }] }],
        }],
      }],
      pins: [],
    },
  });

  test("filtering cards finds a tag when the query uses different case", async ({ page }) => {
    await page.goto("/kanban/launch");
    await expect(page.getByRole("group", { name: "Plan the offsite" })).toBeVisible();
    await page.getByRole("textbox", { name: "Filter cards" }).fill("required");
    await expect(page.getByRole("group", { name: "Plan the offsite" })).toBeVisible();
  });
});
```

Run: `PLAYWRIGHT_BROWSERS_PATH="$HOME/Library/Caches/ms-playwright" E2E_PORT=3966 pnpm exec playwright test test/e2e/board.spec.ts --project=chromium -g "filtering cards finds a tag"`

Expected: PASS. Also run `-g "filtering, zoom"` to keep the existing name filter working.

- [ ] **Step 5: Commit** — skip unless the user asks.

---

## Out of scope

- #54 / per-board card numbers
- Quick switcher tag search
- Fuzzy tag matching
- Agent `kanri_search_cards` tag substring matching
