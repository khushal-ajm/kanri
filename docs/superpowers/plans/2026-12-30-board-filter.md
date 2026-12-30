<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Board filter Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let the user find cards on a board by several criteria at once, by typing or with the mouse.

**Architecture:** Pure functions in `utils/cardFilter.ts` and `utils/filterQuery.ts` match cards and read typed text. `composables/useBoardFilter.ts` holds each board's filter in memory. The board page provides it to the columns, the cards and the components in `components/kanban/filter/`. Saved filters are an optional field of the board, and each board's last filter has its own key in the Tauri store.

**Tech Stack:** Nuxt 4, Vue 3, Pinia, radix-vue popovers, vue-i18n, Zod, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-board-filter-design.md`. Mockup: `.scratch/board-filter/mockups/d-combined.html`.

**Where the code comes from:** all of it was built and tested in a throwaway copy of the repo, which included the card attachments work as it was on 2026-12-30. That work is now committed on `feat/card-attachments`.

## Global Constraints

- **Start on a new branch from `feat/card-attachments`**, after the attachments commit. Both change `components/kanban/Card.vue`, `pages/kanban/[id].vue` and `i18n/locales/en.json`. If the lines of a diff have moved, apply it by meaning.
- **Saved filters appear in two places.** The empty field lists saved filters and "Use the last filter again", as the mockup and step 3 of the spec do. The funnel menu also lists them and is where one is removed, with Undo.
- **Due-date buckets overlap.** A due time later today matches Today and Next 7 days. A due time earlier today matches Overdue and Today. A completed due date matches none of them.
- **Has attachments** counts every attachment on the card, including files added with a comment.
- **Removing a chip** (or one part from the no-match message) identifies the condition by `field` and `not`, never by object identity. `withoutMissingTags` returns new objects.
- **Suggestions are at most six**, including while a prefix such as `tag:` is being typed.
- **`no:priority` followed by a space becomes a chip**, the same way `type:bug,task ` does. `no:has` stays text.
- **After Task 6, opening a card in an end-to-end test clicks the card's name**, not the centre of the card. Tags, type and priority are filter buttons, and a centre click can land on one. Right-click the name as well. Specs that click a card group: `card-editor.spec.ts`, `comments.spec.ts`, `attachments.spec.ts`, `attachments-board.spec.ts`, `card-links.spec.ts`, `card-numbers.spec.ts`, `settings.spec.ts`, `quick-switcher.spec.ts`, `agent.spec.ts`, `agent-subtasks-tags.spec.ts`, `agent-card-changes.spec.ts`, and `board-filter.spec.ts`.
- This is a personal fork. Never open a pull request to upstream. Commit only if the user asked for commits.
- Cards that don't match are hidden, never dimmed. Cmd+F or Ctrl+F is the only new shortcut.
- Every new source file starts with the GPL SPDX header of a neighbour. The code below leaves it out.
- New text goes in `i18n/locales/en.json` only. Colours come from the theme's CSS variables, except the highlight.
- `pnpm lint` edits files. Check with `pnpm exec eslint <path>`.
- This machine has 8 GB of RAM. Run Playwright with `--workers=1`. For a task's own checks, use `--project=chromium` only. Do not run unit tests and end-to-end tests at the same time. Run the full suite (chromium and webkit) only in Task 10, still with `--workers=1`. Reuse one dev server; do not start a second one on the same port.
- Never bind a changing `class` to the drag library's `Container`: it breaks dragging with "Cannot read properties of undefined (reading 'getOptions')". Put the class on a wrapper.

## File map

| File | | Tasks |
|---|---|---|
| `GLOSSARY.md` | Changed | 10 |
| `agent/cards.ts` | Changed | 1 |
| `agent/markdown.ts` | Changed | 1 |
| `agent/tools/search-cards.ts` | Changed | 1 |
| `agent/tools/tag-card.ts` | Changed | 1 |
| `agent/catalogue.ts` | Changed | 1 |
| `components/kanban/Card.vue` | Changed | 6, 7 |
| `components/kanban/Column.vue` | Changed | 2, 7 |
| `components/kanban/SearchBar.vue` | Deleted | 2 |
| `components/kanban/filter/Chips.vue` | New | 4, 9 |
| `components/kanban/filter/Field.vue` | New | 2, 4, 5, 9 |
| `components/kanban/filter/Highlight.vue` | New | 6 |
| `components/kanban/filter/Menu.vue` | New | 4, 9 |
| `components/kanban/filter/NoMatches.vue` | New | 2, 4 |
| `components/kanban/filter/Popover.vue` | New | 4 |
| `components/kanban/filter/ValueIcon.vue` | New | 4 |
| `components/kanban/filter/Values.vue` | New | 4 |
| `components/modal/Help.vue` | Changed | 2 |
| `composables/useBoardFilter.spec.ts` | New | 9 |
| `composables/useBoardFilter.ts` | New | 2, 3, 4, 5, 7, 9 |
| `composables/useFilterNames.ts` | New | 4 |
| `i18n/locales/en.json` | Changed | 2, 4, 5, 6, 7, 9 |
| `layouts/default.vue` | Changed | 8 |
| `pages/kanban/[id].vue` | Changed | 2, 4, 5 |
| `stores/boards.spec.ts` | Changed | 8 |
| `stores/boards.ts` | Changed | 8 |
| `stores/lastFilters.spec.ts` | New | 8 |
| `stores/lastFilters.ts` | New | 8 |
| `test/e2e/board-filter.spec.ts` | New | 2, 4, 5, 6, 7, 9 |
| `test/e2e/board.spec.ts` | Changed | 2, 5 |
| `test/e2e/card-editor.spec.ts` | Changed | 6 |
| `types/json-schemas.spec.ts` | Changed | 8 |
| `types/json-schemas.ts` | Changed | 8 |
| `types/kanban-types.d.ts` | Changed | 8 |
| `utils/cardFilter.spec.ts` | New | 1, 3, 6 |
| `utils/cardFilter.ts` | New | 1, 2, 3, 6 |
| `utils/cardText.ts` | New | 1 |
| `utils/filterQuery.spec.ts` | New | 5 |
| `utils/filterQuery.ts` | New | 5 |
| `utils/quickSearch.ts` | Changed | 1 |

---

### Task 1: Match text correctly

**Files:**
- Modify: `agent/cards.ts`
- Modify: `agent/markdown.ts`
- Modify: `agent/tools/search-cards.ts`
- Modify: `agent/tools/tag-card.ts`
- Modify: `agent/catalogue.ts`
- Create: `utils/cardFilter.spec.ts`
- Create: `utils/cardFilter.ts`
- Create: `utils/cardText.ts`
- Modify: `utils/quickSearch.ts`

**Interfaces:**
- Consumes: `simplify` in `utils/quickSearch.ts` (exported by this task)
- Produces: `searchTerms(text: string): string[]`, `matchesText(card: Card, terms: string[]): boolean`, `hiddenLines(card: Card): string[]`, `isBoardTag(tag, boardTag)`, `searchableText(card)`

Agents' card search now treats the paragraphs of a description as separate lines, so a phrase that runs from one into the next no longer matches.

- [ ] **Step 1: Add the tests**

`utils/cardFilter.spec.ts` (new):

````ts
import { describe, expect, it } from "vitest";
import type { Card } from "@/types/kanban-types";
import { matchesText, searchTerms } from "./cardFilter";

const finds = (text: string, card: Partial<Card>) => matchesText({ name: "Card", ...card }, searchTerms(text));

describe("matching text", () => {
  it("finds a word that a name has twice", () => {
    expect(finds("login", { name: "Login page: login button is dead" })).toBe(true);
  });

  it("does not accept letters spread over a name", () => {
    expect(finds("login", { name: "Rewrite long intro" })).toBe(false);
  });

  it("needs every word, in any order and any field", () => {
    const card: Partial<Card> = { name: "Fix the redirect", tags: [{ id: "t", text: "Login" }] };
    expect(finds("login redirect", card)).toBe(true);
    expect(finds("login crash", card)).toBe(false);
  });

  it("ignores case and accents", () => {
    expect(finds("CAFE", { name: "Café plan" })).toBe(true);
    expect(finds("required", { tags: [{ text: "Required Discussion" }] })).toBe(true);
  });

  it("searches the number, description, subtasks and attachments", () => {
    expect(finds("#142", { number: 142 })).toBe(true);
    expect(finds("safari", { description: "<p>Only in <strong>Safari</strong></p>" })).toBe(true);
    expect(finds("strong", { description: "<p>Only in <strong>Safari</strong></p>" })).toBe(false);
    expect(finds("reproduce", { tasks: [{ name: "Reproduce it", finished: false }] })).toBe(true);
    expect(finds("trace", {
      attachments: [{ id: "a", kind: "file", name: "trace.log", addedBy: "user", createdAt: "2026-12-30" }],
    })).toBe(true);
  });

  it("keeps quoted words together, even while the quote is still open", () => {
    expect(finds('"big button"', { name: "A big red button" })).toBe(false);
    expect(finds('"big red', { name: "A big red button" })).toBe(true);
  });

  it("does not join the words of two paragraphs", () => {
    expect(finds("onetwo", { description: "<p>one</p><p>two</p>" })).toBe(false);
  });

  it("reads a description again after it changes", () => {
    const card: Card = { name: "Card", description: "<p>before</p>" };
    expect(matchesText(card, ["before"])).toBe(true);
    card.description = "<p>after</p>";
    expect(matchesText(card, ["before"])).toBe(false);
    expect(matchesText(card, ["after"])).toBe(true);
  });

  it("matches every card without text", () => {
    expect(finds("  ", {})).toBe(true);
    expect(finds('""', {})).toBe(true);
  });
});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts agent`

Expected: FAIL, because `utils/cardFilter.ts` does not exist.

- [ ] **Step 3: Write the code**

`agent/cards.ts`:

````diff
@@ -27,5 +27,5 @@ import type { Board, Card, CardComment, Tag } from "@/types/kanban-types";
 import { isDivider } from "@/utils/cardValues";
 import { sortComments } from "@/utils/comments";
-import { htmlToMarkdown, htmlToText } from "./markdown";
+import { htmlToMarkdown } from "./markdown";
 
 /** A date as ISO 8601, or null when there is none or it can't be read. */
@@ -39,11 +39,4 @@ export const isoDate = (value: Date | string | null | undefined): string | null
 export const serializeTag = (tag: Tag) => ({ id: tag.id ?? null, name: tag.text, color: tag.color ?? null });
 
-/**
- * Whether a card's tag is the board's tag. Tags saved without an ID match by
- * name, as the card editor does.
- */
-export const isBoardTag = (cardTag: Tag, boardTag: Tag) =>
-  cardTag.id ? cardTag.id === boardTag.id : cardTag.text === boardTag.text;
-
 /** The board's tags, as agents see them. */
 export const boardTags = (board: Board) => (board.globalTags ?? []).map(serializeTag);
@@ -108,13 +101,4 @@ export const cardDetail = (card: Card, board: Board) => ({
 });
 
-/** The text a search matches against: name, description, subtask names and attachment names. */
-export const searchableText = (card: Card) =>
-  [
-    card.name,
-    htmlToText(card.description ?? ""),
-    ...(card.tasks ?? []).map((task) => task.name),
-    ...(card.attachments ?? []).map(({ name }) => name),
-  ].join("\n");
-
 /** cyrb53: a fast, well-mixed 53-bit string hash. Not cryptographic, and needn't be. */
 const hash53 = (text: string) => {
````

`agent/markdown.ts`:

````diff
@@ -36,7 +36,4 @@ import { descriptionExtensions } from "@/utils/descriptionEditor";
 const parse = (html: string) => new DOMParser().parseFromString(html, "text/html").body;
 
-/** The plain text of a description, for searching. */
-export const htmlToText = (html: string): string => (html ? (parse(html).textContent ?? "") : "");
-
 const blockTags = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "PRE", "BLOCKQUOTE", "HR", "DIV", "LI"]);
 const isBlock = (node: Node) => node instanceof Element && blockTags.has(node.tagName);
````

`agent/tools/search-cards.ts`:

````diff
@@ -22,6 +22,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import type { Board, Card, Column, Tag } from "@/types/kanban-types";
 import { isDivider } from "@/utils/cardValues";
+import { isBoardTag, searchableText } from "@/utils/cardText";
 import { maxSearchPage } from "../catalogue";
-import { cardSummary, isBoardTag, searchableText } from "../cards";
+import { cardSummary } from "../cards";
 import { findBoard, findColumn, findColumnAnywhere } from "../lookup";
 import { AgentError, type ToolImplementation } from "./tool";
````

`agent/tools/tag-card.ts`:

````diff
@@ -23,5 +23,6 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 // deletes a tag on the board.
 
-import { cardDetail, isBoardTag } from "../cards";
+import { isBoardTag } from "@/utils/cardText";
+import { cardDetail } from "../cards";
 import { findBoardTag } from "../lookup";
 import { changeCard } from "../writes";
````

`agent/catalogue.ts`:

````diff
-      text: z.string().min(1).optional().describe("Matches card names, descriptions, subtask names and attachment names, ignoring case."),
+      text: z.string().min(1).optional().describe("Matches card names, descriptions, subtask names and attachment names, ignoring case. Paragraphs of a description count as separate lines."),
````

`utils/cardFilter.ts` (new):

````ts
import type { Card } from "@/types/kanban-types";
import { hiddenLines } from "./cardText";
import { simplify } from "./quickSearch";

/** The words to look for, ready to compare. Quotes keep words together. */
export const searchTerms = (text: string): string[] =>
  (text.match(/"[^"]*"?|[^\s"]+/g) ?? []).map((term) => simplify(term.replaceAll('"', "").trim()).simple).filter((term) => term !== "");

/** What the board shows of a card. */
const shownText = (card: Card) =>
  [card.name, card.number ? `#${card.number}` : "", ...(card.tags ?? []).map((tag) => tag.text)].join("\n");

/** Whether every word is somewhere in the card. */
export const matchesText = (card: Card, terms: string[]): boolean => {
  if (terms.length === 0) return true;
  const text = simplify([shownText(card), ...hiddenLines(card)].join("\n")).simple;
  return terms.every((term) => text.includes(term));
};
````

`utils/cardText.ts` (new):

````ts
import type { Card, Tag } from "@/types/kanban-types";

/**
 * Whether a card's tag is the board's tag. Tags saved without an ID match by
 * name, as the card editor does.
 */
export const isBoardTag = (cardTag: Tag, boardTag: Tag) =>
  cardTag.id ? cardTag.id === boardTag.id : cardTag.text === boardTag.text;

// Reading HTML is slow, so a description is only read again once it changes
const descriptions = new WeakMap<Card, { html: string; text: string }>();

const endOfLine = /<\/(?:p|h[1-6]|li|blockquote|pre)>|<(?:br|hr)\b[^>]*>/gi;

/** The plain text of a card's description, with each paragraph on its own line. */
export const descriptionText = (card: Card): string => {
  const html = card.description ?? "";
  if (!html) return "";
  const known = descriptions.get(card);
  if (known?.html === html) return known.text;
  const text = new DOMParser().parseFromString(html.replace(endOfLine, "$&\n"), "text/html").body.textContent ?? "";
  descriptions.set(card, { html, text });
  return text;
};

/** The lines of a card that the board does not show: description, subtasks and attachment names. */
export const hiddenLines = (card: Card): string[] => [
  ...descriptionText(card).split("\n"),
  ...(card.tasks ?? []).map((task) => task.name),
  ...(card.attachments ?? []).map(({ name }) => name),
];

/** The text an agent's search matches against: name, description, subtask names and attachment names. */
export const searchableText = (card: Card) => [card.name, ...hiddenLines(card)].join("\n");
````

`utils/quickSearch.ts`:

````diff
@@ -30,5 +30,5 @@ const hasOnlyPlainCharacters = (text: string) => /^[ -~\s]*$/.test(text);
 
 /** Lower case without accents. Keeps the position that each character had in the text. */
-const simplify = (text: string): { simple: string; positions?: number[] } => {
+export const simplify = (text: string): { simple: string; positions?: number[] } => {
   // Most names need no more than this, which keeps searching thousands of cards fast
   if (hasOnlyPlainCharacters(text)) return { simple: text.toLowerCase() };
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts agent`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add agent/cards.ts agent/markdown.ts agent/tools/search-cards.ts agent/tools/tag-card.ts agent/catalogue.ts utils/cardFilter.spec.ts utils/cardFilter.ts utils/cardText.ts utils/quickSearch.ts
git commit -m "fix(agent): share card search text and keep description paragraphs apart"
```

---

### Task 2: Field, shortcut, counts and the no-match message

**Files:**
- Modify: `components/kanban/Column.vue`
- Delete: `components/kanban/SearchBar.vue`
- Create: `components/kanban/filter/Field.vue`
- Create: `components/kanban/filter/NoMatches.vue`
- Modify: `components/modal/Help.vue`
- Create: `composables/useBoardFilter.ts`
- Modify: `i18n/locales/en.json`
- Modify: `pages/kanban/[id].vue`
- Create: `test/e2e/board-filter.spec.ts`
- Modify: `test/e2e/board.spec.ts`
- Modify: `utils/cardFilter.ts`

**Interfaces:**
- Consumes: `searchTerms`, `matchesText` (Task 1)
- Produces: `useBoardFilter(board: Ref<Board | null>): BoardFilterControls`, `boardFilterKey` (provided by the board page, injected below it)

This completes step 1 of the spec and is useful alone.

The announcement uses `aria-live` without `role="status"`, because existing tests find the toast as the page's only status.

- [ ] **Step 1: Add the tests**

`test/e2e/board-filter.spec.ts` (new):

````ts
import type { Page } from "@playwright/test";
import { expect, savedData, test } from "./fixtures";

const login = { id: "t-login", text: "Login", color: "#db2777" };
const release = { id: "t-release", text: "Release 2.0", color: "#9333ea" };
const docs = { id: "t-docs", text: "Docs", color: "#ca8a04" };

const dead = "Login page: login button is dead";
const loop = "Fix the redirect loop";
const intro = "Rewrite long intro";
const guide = "Write the migration guide";
const form = "New sign-in form";

test.use({
  saved: {
    boards: [
      {
        id: "launch",
        title: "Kanri 2.0",
        globalTags: [login, release, docs],
        columns: [
          {
            id: "todo",
            title: "Backlog",
            cards: [
              { id: "c1", number: 1, name: dead, type: "bug", priority: "high", tags: [login, release] },
              { id: "c2", number: 2, name: intro, type: "story", priority: "low", tags: [docs] },
              { id: "c3", number: 3, name: loop, type: "bug", priority: "urgent", tags: [login], description: "<p>Seen on slow networks after a login.</p>" },
            ],
          },
          {
            id: "doing",
            title: "In Progress",
            cards: [
              { id: "c4", number: 4, name: guide, type: "task", tags: [docs, release] },
              { id: "c5", number: 5, name: form, type: "story", priority: "high", tags: [login] },
            ],
          },
        ],
      },
      { id: "reading", title: "Reading List", columns: [] },
    ],
    pins: [],
    lastCardNumber: 5,
  },
});

const card = (page: Page, name: string) => page.getByRole("group", { name, exact: true });
const column = (page: Page, name: string) => page.getByRole("region", { name });
const field = (page: Page) => page.getByLabel("Filter cards", { exact: true });
const shownCards = (page: Page) => page.locator(".kanban-card").evaluateAll((all) => all.map((el) => el.getAttribute("aria-label")));

test.beforeEach(async ({ page }) => {
  await page.goto("/kanban/launch");
  await expect(card(page, dead)).toBeVisible();
});

test("the shortcut reaches the field, and text finds the right cards", async ({ page }) => {
  await page.keyboard.press("ControlOrMeta+f");
  await expect(field(page)).toBeFocused();
  await page.keyboard.type("login");
  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);
  await expect(column(page, "Backlog")).toContainText("2 of 3");

  await page.keyboard.press("Escape");
  await expect(card(page, intro)).toBeVisible();
  await expect(field(page)).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(field(page)).not.toBeFocused();
});

test("the shortcut does nothing behind a dialog", async ({ page }) => {
  await card(page, dead).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("ControlOrMeta+f");
  await expect(field(page)).not.toBeFocused();
});

test("no matches offers a way back", async ({ page }) => {
  await field(page).fill("nothing like this");
  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeInViewport({ ratio: 1 });
  await expect(column(page, "Backlog")).toContainText("No matching cards");
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect.poll(() => shownCards(page)).toHaveLength(5);
});

test("the filter stays while another board is open", async ({ page }) => {
  await field(page).fill("intro");
  await page.getByRole("navigation").getByRole("link", { name: "Reading List" }).click();
  await expect(field(page)).toHaveValue("");
  await page.getByRole("navigation").getByRole("link", { name: "Kanri 2.0" }).click();
  await expect(field(page)).toHaveValue("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
});

test("deleting all cards says how many are hidden", async ({ page }) => {
  await field(page).fill("intro");
  await expect.poll(() => shownCards(page)).toEqual([intro]);
  await page.getByRole("button", { name: "Backlog options" }).click();
  await page.getByRole("menuitem", { name: "Delete all cards" }).click();
  await expect(page.getByRole("dialog")).toContainText("Delete all 3 cards in the column 'Backlog'? 2 of them are hidden by the filter.");
});

test("renaming and deleting reach the card that is shown", async ({ page }) => {
  await field(page).fill("redirect");
  await expect.poll(() => shownCards(page)).toEqual([loop]);
  const names = async () => {
    const [board] = (await savedData(page)).boards as { columns: { cards: { name: string }[] }[] }[];
    return board!.columns[0]!.cards.map(({ name }) => name);
  };
  await card(page, loop).hover();
  await card(page, loop).getByRole("button", { name: "Rename card" }).click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("Redirect fixed");
  await page.keyboard.press("Enter");
  await expect.poll(names).toEqual([dead, intro, "Redirect fixed"]);

  await card(page, "Redirect fixed").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(names).toEqual([dead, intro]);
});

test("editing a card so it no longer matches hides it and leaves the editor open", async ({ page }) => {
  await field(page).fill("redirect");
  await expect.poll(() => shownCards(page)).toEqual([loop]);
  await card(page, loop).click();
  const editor = page.getByRole("dialog", { name: "Edit card" });
  await expect(editor).toBeVisible();
  await editor.getByRole("textbox", { name: "Card name" }).fill("Something else");
  await editor.getByRole("textbox", { name: "Card name" }).blur();
  await expect(editor).toBeVisible();
  await expect(card(page, loop)).toHaveCount(0);
  await expect(card(page, "Something else")).toHaveCount(0);
  await expect.poll(async () => {
    const [board] = (await savedData(page)).boards as { columns: { cards: { name: string }[] }[] }[];
    return board!.columns[0]!.cards.map(({ name }) => name);
  }).toEqual([dead, intro, "Something else"]);
});
````

`test/e2e/board.spec.ts`:

````diff
@@ -196,5 +196,5 @@ test("filtering, zoom and renaming work from the header", async ({ page }) => {
   await page.getByRole("textbox", { name: "Filter cards" }).fill("pricing");
   await expect(card(page, sync)).toHaveCount(0);
-  await page.getByRole("button", { name: "Clear filter" }).click();
+  await page.getByRole("button", { name: "Clear text" }).click();
   await expect(card(page, sync)).toBeVisible();
````

- [ ] **Step 2: See them fail**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/board.spec --workers=2`

Expected: FAIL, because the shortcut does nothing, and the button is not called "Clear text".

- [ ] **Step 3: Write the code**

`components/kanban/Column.vue`:

````diff
@@ -98,5 +98,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
     >
       <Draggable
-        v-for="card in filteredCards"
+        v-for="card in visibleCards"
         :key="card.id"
         :class="draggingEnabled ? 'kanbancard-drag' : 'nomoredragging'"
@@ -115,4 +115,7 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </Draggable>
     </Container>
+    <p v-if="filter.isOn.value && visibleCards.length === 0" class="text-dim px-2 pb-2">
+      {{ $t("components.kanban.filter.noneInColumn") }}
+    </p>
 
     <form
@@ -152,4 +155,6 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <script setup lang="ts">
 import type { Card } from "@/types/kanban-types";
+import { boardFilterKey } from "@/composables/useBoardFilter";
+import { isDivider } from "@/utils/cardValues";
 
 import emitter from "@/utils/emitter";
@@ -168,5 +173,4 @@ const props = defineProps<{
   addToTopButtonShown?: boolean;
   cardCountDisplayEnabled?: boolean;
-  cardSearchQuery?: string;
 }>();
 
@@ -191,4 +195,5 @@ const emit = defineEmits<{
 }>();
 
+const { t } = useI18n();
 const settings = useSettingsStore();
 const { openModals } = useModalStack();
@@ -206,5 +211,13 @@ const columnWidth = computed(() => (ZOOM_LEVELS[props.zoomLevel] ?? ZOOM_LEVELS[
 const fontSize = computed(() => (ZOOM_LEVELS[props.zoomLevel] ?? ZOOM_LEVELS[0]!).fontSize);
 
-const cardCount = computed(() => props.cardsList.filter((card) => card.name !== "---").length);
+const filter = inject(boardFilterKey)!;
+const visibleCards = computed(() => filter.visible(props.cardsList));
+
+const countCards = (cards: Card[]) => cards.filter((card) => !isDivider(card)).length;
+const cardCount = computed(() => {
+  const total = countCards(props.cardsList);
+  if (!filter.isOn.value) return String(total);
+  return t("components.kanban.filter.count", { shown: countCards(visibleCards.value), total });
+});
 
 /* Dragging */
@@ -234,5 +247,5 @@ const onDrop = ({ removedIndex, addedIndex, payload }: DropResult) => {
   const cards = [...props.cardsList];
   // The positions count only the cards that match the filter, so find the cards themselves
-  const visible = [...filteredCards.value];
+  const visible = [...visibleCards.value];
   if (removedIndex !== null) {
     const [removed] = visible.splice(removedIndex, 1);
@@ -251,5 +264,5 @@ const onDrop = ({ removedIndex, addedIndex, payload }: DropResult) => {
 };
 
-const getChildPayload = (index: number) => filteredCards.value[index];
+const getChildPayload = (index: number) => visibleCards.value[index];
 
 const getGhostParent = () => document.getElementById("kanban-cols-container");
@@ -376,88 +389,4 @@ onBeforeUnmount(() => {
 });
 
-/* Filtering */
-
-const fuzzyMatch = (input: string, str: string) => {
-  const inputWords = input.toLowerCase().split(/\s+/);
-  const strWords = str.toLowerCase().split(/\s+/);
-
-  let matches = 0;
-
-  inputWords.forEach((inputWord) => {
-    strWords.forEach((strWord) => {
-      let inputIndex = 0;
-      let strIndex = 0;
-      let wordMatches = 0;
-
-      while (inputIndex < inputWord.length && strIndex < strWord.length) {
-        if (inputWord[inputIndex] === strWord[strIndex]) {
-          wordMatches++;
-          inputIndex++;
-        }
-        strIndex++;
-      }
-
-      const matchRatio = wordMatches / inputWord.length;
-      if (matchRatio >= 0.6) {
-        // Adjust the threshold as needed
-        matches++;
-      }
-    });
-  });
-
-  return matches === inputWords.length;
-};
-
-const filteredCards = computed(() => {
-  if (props.cardSearchQuery == null || !/\S/.test(props.cardSearchQuery)) {
-    return props.cardsList;
-  }
-
-  const searchQuery = props.cardSearchQuery.trim();
-
-  // check for name: filter
-  if (searchQuery.startsWith("name:")) {
-    const nameQuery = searchQuery.substring(5).trim().toLowerCase();
-    if (!nameQuery) return props.cardsList;
-
-    return props.cardsList.filter((card) => {
-      const cardName = card.name || "";
-      return cardName.toLowerCase().includes(nameQuery);
-    });
-  }
-
-  // check for tag: filter
-  if (searchQuery.startsWith("tag:")) {
-    const tagQuery = searchQuery.substring(4).trim().toLowerCase();
-    if (!tagQuery) return props.cardsList;
-
-    return props.cardsList.filter((card) => {
-      const cardTags = card.tags || [];
-      return cardTags.some((tag) => tag.text.toLowerCase().includes(tagQuery));
-    });
-  }
-
-  // check for description: filter
-  if (searchQuery.startsWith("description:")) {
-    const descriptionQuery = searchQuery.substring(12).trim().toLowerCase();
-    if (!descriptionQuery) return props.cardsList;
-
-    return props.cardsList.filter((card) => {
-      const cardDescription = card.description || "";
-      return cardDescription.toLowerCase().includes(descriptionQuery);
-    });
-  }
-
-  // default search (name or tags)
-  return props.cardsList.filter((card) => {
-    const cardName = card.name;
-    const cardTags = card.tags || [];
-
-    return (
-      fuzzyMatch(searchQuery, cardName) ||
-      cardTags.some((tag) => tag.text.includes(searchQuery))
-    );
-  });
-});
 </script>
````

`components/kanban/filter/Field.vue` (new):

````vue
<template>
  <div class="field focus-within:border-accent relative flex h-9 w-[350px] max-w-[60vw] items-center gap-2 px-2.5">
    <PhMagnifyingGlass class="text-dim size-4 shrink-0" />
    <input
      ref="input"
      :value="filter.filter.value.text"
      class="filter-input min-w-0 flex-1 bg-transparent"
      type="text"
      autocomplete="off"
      spellcheck="false"
      :aria-label="$t('components.kanban.searchBar.placeholder')"
      :placeholder="$t('components.kanban.searchBar.placeholder')"
      @input="filter.setText(($event.target as HTMLInputElement).value)"
      @keydown.esc.stop.prevent="onEscape"
    >
    <span v-if="filter.isOn.value" class="count" aria-hidden="true">{{ matchCount }}</span>
    <kbd v-else-if="!filter.filter.value.text" aria-hidden="true">{{ shortcut }}</kbd>
    <button
      v-if="filter.filter.value.text"
      type="button"
      class="icon-button -mr-1.5 size-7"
      :aria-label="$t('components.kanban.filter.clearText')"
      :title="$t('components.kanban.filter.clearText')"
      @click="clearText"
    >
      <PhX class="size-4" />
    </button>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import { isMac } from "@/utils/platform";
import { PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";

const { t } = useI18n();
const filter = inject(boardFilterKey)!;
const { openModals } = useModalStack();

const input = ref<HTMLInputElement | null>(null);
const mac = isMac();
const shortcut = mac ? "⌘F" : "Ctrl F";

const matchCount = computed(() =>
  t("components.kanban.filter.count", { shown: filter.shownCount.value, total: filter.total.value })
);
// Read out once typing pauses, not on every key
const announcement = refDebounced(
  computed(() => (filter.isOn.value ? t("components.kanban.filter.announcement", { count: matchCount.value }) : "")),
  600
);

const clearText = () => {
  filter.setText("");
  input.value?.focus();
};

const onEscape = () => {
  if (filter.filter.value.text) filter.setText("");
  else input.value?.blur();
};

useEventListener(document, "keydown", (e: KeyboardEvent) => {
  const modifier = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
  if (!modifier || e.altKey || e.shiftKey || e.key.toLowerCase() !== "f") return;
  // Never the webview's own search, which would cover the board
  e.preventDefault();
  // Not behind a dialog, or behind an open menu, which blocks the rest of the window
  if (openModals.value.length > 0 || document.querySelector("[role=menu]")) return;
  input.value?.focus();
  input.value?.select();
});
</script>

<style scoped>
.filter-input:focus-visible {
  outline: none;
}

.filter-input::placeholder {
  color: var(--text-dim);
}

.count {
  color: var(--text-mid);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
</style>
````

`components/kanban/filter/NoMatches.vue` (new):

````vue
<template>
  <section class="no-matches pointer-events-auto" aria-labelledby="no-matches-title">
    <h2 id="no-matches-title" class="mb-1 text-base font-semibold">{{ $t("components.kanban.filter.noMatches") }}</h2>
    <p class="text-dim-2 mb-3">{{ $t("components.kanban.filter.noMatchesClear", { count: filter.total.value }) }}</p>
    <button type="button" class="outline-button h-8 px-3" @click="filter.clear()">
      {{ $t("components.kanban.filter.clearAll") }}
    </button>
  </section>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";

const filter = inject(boardFilterKey)!;
</script>

<style scoped>
.no-matches {
  position: sticky;
  left: 24px;
  width: 520px;
  max-width: calc(100vw - 48px);
  margin-top: 16px;
  padding: 18px 20px;
  border: 1px solid var(--border);
  border-radius: 14px;
  background-color: var(--surface-card);
}
</style>
````

`components/modal/Help.vue`:

````diff
@@ -72,4 +72,5 @@ const text = (key: string) => t(`modals.help.${key}`).replace(/^(\(.*?\)\s*)?-\s
 const shortcuts = computed(() => [
   { keys: [modifier, "K"], text: text("ctrl+k") },
+  { keys: [modifier, "F"], text: text("ctrl+f") },
   { keys: [modifier, "B"], text: text("ctrl+b") },
   { keys: [modifier, "N"], text: text("ctrl+n") },
````

`composables/useBoardFilter.ts` (new):

````ts
import { useNow } from "@vueuse/core";
import { computed, shallowReactive, type InjectionKey, type Ref } from "vue";
import type { Board, Card } from "@/types/kanban-types";
import { emptyFilter, matchesFilter, searchTerms, type BoardFilter } from "@/utils/cardFilter";
import { isDivider } from "@/utils/cardValues";

/** Each board's filter, by board ID, kept until Kanri closes so leaving the board does not lose it. */
const filters = shallowReactive(new Map<string, BoardFilter>());

/** What the board shows, and the only way to change it. */
export const useBoardFilter = (board: Ref<Board | null>) => {
  // Keeps "overdue" and "today" right while the board stays open
  const now = useNow({ interval: 60_000 });

  const filter = computed(() => filters.get(board.value?.id ?? "") ?? emptyFilter());
  const terms = computed(() => searchTerms(filter.value.text));
  const isOn = computed(() => terms.value.length > 0);

  const cards = computed(() => (board.value?.columns ?? []).flatMap((column) => column.cards).filter((card) => !isDivider(card)));
  const shown = computed(
    () => new Set(cards.value.filter((card) => matchesFilter(card, { terms: terms.value }))),
  );

  const set = (next: BoardFilter) => {
    if (board.value) filters.set(board.value.id, next);
  };

  return {
    now,
    filter,
    terms,
    isOn,
    total: computed(() => cards.value.length),
    shownCount: computed(() => shown.value.size),
    /** The cards of a column to show. Dividers separate nothing while cards are hidden. */
    visible: (column: Card[]) => (isOn.value ? column.filter((card) => shown.value.has(card)) : column),
    setText: (text: string) => set({ ...filter.value, text }),
    clear: () => set(emptyFilter()),
  };
};

export type BoardFilterControls = ReturnType<typeof useBoardFilter>;

/** The board page provides its filter to the columns and cards. */
export const boardFilterKey: InjectionKey<BoardFilterControls> = Symbol("board filter");
````

`i18n/locales/en.json`:

````diff
@@ -350,4 +350,5 @@
         "deleteAllColumnCardsAction": "Delete all cards",
         "deleteAllColumnCardsConfirmation": "Delete all the cards in the column '{columnName}'?",
+        "deleteAllColumnCardsHidden": "Delete all {count} cards in the column '{columnName}'? {hidden} of them is hidden by the filter. | Delete all {count} cards in the column '{columnName}'? {hidden} of them are hidden by the filter.",
         "deleteAllColumnCardsConfirmationTitle": "Delete all cards in this column",
         "rename": "Rename card",
@@ -368,10 +369,14 @@
       },
       "searchBar": {
-        "placeholder": "Filter cards",
-        "clear": "Clear filter",
-        "filterBy": "Filter by",
-        "name": "Name",
-        "tag": "Tag",
-        "description": "Description"
+        "placeholder": "Filter cards"
+      },
+      "filter": {
+        "clearText": "Clear text",
+        "clearAll": "Clear all",
+        "count": "{shown} of {total}",
+        "announcement": "{count} cards match",
+        "noneInColumn": "No matching cards",
+        "noMatches": "No cards match this filter",
+        "noMatchesClear": "Clear the filter to see all {count} cards."
       },
       "zoomAdjustment": {
@@ -636,4 +641,5 @@
       "thirdPartyLicenseNotices": "Third-party license notices",
       "ctrl+k": "Search boards, cards and actions",
+      "ctrl+f": "Filter the cards on a board",
       "f1": "Open this help"
     },
````

`pages/kanban/[id].vue`:

````diff
@@ -150,5 +150,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </div>
 
-      <KanbanSearchBar v-model="searchQuery" />
+      <KanbanFilterField />
 
       <Dropdown align="end">
@@ -197,5 +197,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       class="custom-scrollbar-horizontal relative min-h-0 flex-1 overflow-x-auto overflow-y-hidden"
     >
-      <div class="pointer-events-none h-full w-max min-w-full px-6 pb-5 pt-1">
+      <div class="pointer-events-none h-full w-max min-w-full px-6 pb-5 pt-1" :class="{ 'is-short': noMatches }">
         <Container
           non-drag-area-selector=".no-drag"
@@ -219,5 +219,4 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
               :add-to-top-button-shown="addToTopOfColumnButtonEnabled"
               :card-count-display-enabled="displayColumnCardCountEnabled"
-              :card-search-query="searchQuery"
               @disableDragging="draggingEnabled = false"
               @enableDragging="draggingEnabled = true"
@@ -245,4 +244,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
           </button>
         </Container>
+        <KanbanFilterNoMatches v-if="noMatches" />
       </div>
     </div>
@@ -256,4 +256,5 @@ import type { FailedCopy } from "@/composables/useFileCopies";
 import type { Card } from "@/types/kanban-types";
 import { discardFile, sourceName, type FileSource, type StoredFile } from "@/utils/attachmentFiles";
+import { isDivider } from "@/utils/cardValues";
 import { agentDisplayName } from "@/utils/comments";
 import { applyDrag } from "@/utils/drag-n-drop";
@@ -281,4 +282,5 @@ import { Container, Draggable } from "vue3-smooth-dnd";
 import { useI18n } from "vue-i18n";
 import { useBoard } from "@/composables/useBoard";
+import { boardFilterKey, useBoardFilter } from "@/composables/useBoardFilter";
 import { useBackgroundImage } from "@/composables/useBackgroundImage";
 
@@ -294,6 +296,4 @@ const boardsStore = useBoardsStore();
 const draggingEnabled = ref(true);
 
-const searchQuery = ref("");
-
 const boardTitleEditing = ref(false);
 
@@ -335,4 +335,8 @@ const allColumnCardsRemoveDialog = useConfirmDialog(removeAllColumnCardsModalVis
 const board = useBoard(computed(() => route.params.id as string));
 const { board: boardContent } = board;
+
+const filter = useBoardFilter(boardContent);
+provide(boardFilterKey, filter);
+
 const {
   bgCustom,
@@ -633,8 +637,11 @@ const removeAllColumnCards = async (columnId: string) => {
   if (!column) return;
 
+  const count = column.cards.filter((card) => !isDivider(card)).length;
+  const hidden = count - filter.visible(column.cards).filter((card) => !isDivider(card)).length;
   emitter.emit("openModalWithCustomDescription", {
-    description: t("components.kanban.card.deleteAllColumnCardsConfirmation", {
-      columnName: column.title,
-    }),
+    description:
+      hidden > 0
+        ? t("components.kanban.card.deleteAllColumnCardsHidden", { columnName: column.title, count, hidden }, hidden)
+        : t("components.kanban.card.deleteAllColumnCardsConfirmation", { columnName: column.title }),
   });
 
@@ -893,4 +900,6 @@ const toggleBoardPin = () => {
 };
 
+const noMatches = computed(() => filter.isOn.value && filter.shownCount.value === 0);
+
 const getGhostParent = () => {
   return document.getElementById("kanban-cols-container");
@@ -914,4 +923,10 @@ const getGhostParent = () => {
 }
 
+/* Columns are as tall as the window, which leaves no room below them for the message. The class is not on the drag container, which breaks when its classes change. */
+.is-short .columns.smooth-dnd-container.horizontal,
+.is-short .columns.smooth-dnd-container.horizontal > :deep(.smooth-dnd-draggable-wrapper) {
+  height: auto;
+}
+
 .add-column {
   display: flex;
````

`utils/cardFilter.ts`:

````diff
@@ -24,4 +24,10 @@ import { hiddenLines } from "./cardText";
 import { simplify } from "./quickSearch";
 
+export interface BoardFilter {
+  text: string;
+}
+
+export const emptyFilter = (): BoardFilter => ({ text: "" });
+
 /** The words to look for, ready to compare. Quotes keep words together. */
 export const searchTerms = (text: string): string[] =>
@@ -38,2 +44,9 @@ export const matchesText = (card: Card, terms: string[]): boolean => {
   return terms.every((term) => text.includes(term));
 };
+
+/** What a card is compared with. */
+export interface FilterQuery {
+  terms: string[];
+}
+
+export const matchesFilter = (card: Card, { terms }: FilterQuery): boolean => matchesText(card, terms);
````

Delete `components/kanban/SearchBar.vue`.

- [ ] **Step 4: See them pass**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/board.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/Column.vue components/kanban/SearchBar.vue components/kanban/filter/Field.vue components/kanban/filter/NoMatches.vue components/modal/Help.vue composables/useBoardFilter.ts i18n/locales/en.json 'pages/kanban/[id].vue' test/e2e/board-filter.spec.ts test/e2e/board.spec.ts utils/cardFilter.ts
git commit -m "feat(board): add a filter shortcut, match counts and a no-match message"
```

---

### Task 3: Conditions

**Files:**
- Modify: `composables/useBoardFilter.ts`
- Modify: `utils/cardFilter.spec.ts`
- Modify: `utils/cardFilter.ts`

**Interfaces:**
- Consumes: `matchesText` (Task 1)
- Produces: `FilterField`, `FilterCondition`, `BoardFilter`, `FilterQuery { terms, conditions }`, `FilterContext { tags, now }`, `NONE`, `FILTER_FIELDS`, `matchesFilter(card, query, context)`, `countWithValue`, `isSelected`, `toggleValue(conditions, field, value, not?)`, `flipCondition`, `withoutMissingTags`, `inheritedFields(conditions, tags)`, `fieldValues(field, tags)`, `tagKey(tag)`

- [ ] **Step 1: Add the tests**

`utils/cardFilter.spec.ts`:

````diff
@@ -21,6 +21,17 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 
 import { describe, expect, it } from "vitest";
-import type { Card } from "@/types/kanban-types";
-import { matchesText, searchTerms } from "./cardFilter";
+import type { Card, Tag } from "@/types/kanban-types";
+import {
+  countWithValue,
+  flipCondition,
+  inheritedFields,
+  matchesFilter,
+  matchesText,
+  searchTerms,
+  toggleValue,
+  withoutMissingTags,
+  type FilterCondition,
+  type FilterField,
+} from "./cardFilter";
 
 const finds = (text: string, card: Partial<Card>) => matchesText({ name: "Card", ...card }, searchTerms(text));
@@ -78,2 +89,129 @@ describe("matching text", () => {
   });
 });
+
+const login: Tag = { id: "t1", text: "Login" };
+const docs: Tag = { id: "t2", text: "Docs" };
+const old: Tag = { text: "Old" };
+const tags = [login, docs, old];
+// A Wednesday, half past nine in the morning
+const now = new Date(2026, 11, 30, 9, 30);
+const context = { tags, now };
+
+const where = (field: FilterField, values: string[], extra: Partial<FilterCondition> = {}): FilterCondition => ({
+  field,
+  values,
+  not: false,
+  match: "any",
+  ...extra,
+});
+const matches = (card: Partial<Card>, ...conditions: FilterCondition[]) =>
+  matchesFilter({ name: "Card", ...card }, { terms: [], conditions }, context);
+
+describe("matching conditions", () => {
+  it("needs any value of a field, and every field", () => {
+    const wanted = [where("type", ["bug", "task"]), where("priority", ["high"])];
+    expect(matches({ type: "task", priority: "high" }, ...wanted)).toBe(true);
+    expect(matches({ type: "story", priority: "high" }, ...wanted)).toBe(false);
+    expect(matches({ type: "bug" }, ...wanted)).toBe(false);
+  });
+
+  it("can need all tags", () => {
+    const both = where("tag", ["t1", "t2"], { match: "all" });
+    expect(matches({ tags: [login, docs] }, both)).toBe(true);
+    expect(matches({ tags: [login] }, both)).toBe(false);
+  });
+
+  it("excludes cards with any of the values", () => {
+    const notDocs = where("tag", ["t2"], { not: true });
+    expect(matches({ tags: [login, docs] }, notDocs)).toBe(false);
+    expect(matches({ tags: [] }, notDocs)).toBe(true);
+  });
+
+  it("finds empty fields", () => {
+    expect(matches({}, where("type", ["none"]), where("priority", ["none"]), where("tag", ["none"]), where("due", ["none"]))).toBe(true);
+    expect(matches({ tags: null, dueDate: null }, where("tag", ["none"]), where("due", ["none"]))).toBe(true);
+    expect(matches({ type: "bug" }, where("type", ["none"]))).toBe(false);
+  });
+
+  it("knows a renamed tag by its ID, and an old tag by its name", () => {
+    expect(matches({ tags: [{ id: "t1", text: "Before the rename" }] }, where("tag", ["t1"]))).toBe(true);
+    expect(matches({ tags: [{ text: "Old" }] }, where("tag", ["Old"]))).toBe(true);
+  });
+
+  it("reads due dates by the calendar", () => {
+    const due = (date: Date, value: string, extra: Partial<Card> = {}) =>
+      matches({ dueDate: date.toISOString(), ...extra }, where("due", [value]));
+    const thisMorning = new Date(2026, 11, 30, 8);
+    expect(due(thisMorning, "overdue")).toBe(true);
+    expect(due(thisMorning, "today")).toBe(true);
+    expect(due(thisMorning, "week")).toBe(false);
+    expect(due(new Date(2026, 11, 30, 23, 59), "today")).toBe(true);
+    expect(due(new Date(2026, 11, 31), "today")).toBe(false);
+    expect(due(new Date(2027, 0, 6, 23, 59), "week")).toBe(true);
+    expect(due(new Date(2027, 0, 7), "week")).toBe(false);
+    for (const value of ["overdue", "today", "week", "none"]) expect(due(thisMorning, value, { isDueDateCompleted: true })).toBe(false);
+  });
+
+  it("finds what a card has", () => {
+    expect(matches({ blockedBy: [3] }, where("has", ["blocker"]))).toBe(true);
+    expect(matches({ blockedBy: [] }, where("has", ["blocker"]))).toBe(false);
+    expect(matches({ tasks: [{ name: "a", finished: true }] }, where("has", ["subtasks"]))).toBe(false);
+    expect(matches({ tasks: [{ name: "a", finished: false }] }, where("has", ["subtasks"]))).toBe(true);
+    expect(matches({ attachments: [{ id: "a", kind: "file", name: "trace.log", addedBy: "user", createdAt: "2026-12-30" }] }, where("has", ["attachments"]))).toBe(true);
+    expect(matches({}, where("has", ["attachments"]))).toBe(false);
+    expect(matches({ comments: [{ id: "c", author: "user", text: "note", createdAt: "2026-12-30" }] }, where("has", ["comments"]))).toBe(true);
+    expect(matches({}, where("has", ["comments"]))).toBe(false);
+  });
+
+  it("hides dividers while a filter is on", () => {
+    expect(matchesFilter({ name: "---" }, { terms: ["---"], conditions: [] }, context)).toBe(false);
+  });
+
+  it("counts a value without the field's own condition", () => {
+    const cards: Card[] = [
+      { name: "a", type: "bug", priority: "high" },
+      { name: "b", type: "task", priority: "high" },
+      { name: "c", type: "task", priority: "low" },
+    ];
+    const query = { terms: [], conditions: [where("type", ["bug"]), where("priority", ["high"])] };
+    expect(countWithValue(cards, query, "type", "task", context)).toBe(1);
+    expect(countWithValue(cards, query, "priority", "low", context)).toBe(0);
+  });
+});
+
+describe("changing conditions", () => {
+  it("adds and removes values, and leaves no empty condition", () => {
+    const one = toggleValue([], "type", "bug");
+    const two = toggleValue(one, "type", "task");
+    expect(two).toEqual([where("type", ["bug", "task"])]);
+    expect(one).toEqual([where("type", ["bug"])]);
+    expect(toggleValue(toggleValue(two, "type", "bug"), "type", "task")).toEqual([]);
+  });
+
+  it("never includes and excludes the same value", () => {
+    expect(toggleValue([where("tag", ["t1", "t2"])], "tag", "t1", true)).toEqual([
+      where("tag", ["t2"]),
+      where("tag", ["t1"], { not: true }),
+    ]);
+  });
+
+  it("flips a condition, joining the other one", () => {
+    expect(flipCondition([where("tag", ["t1"]), where("tag", ["t2"], { not: true })], "tag", false)).toEqual([
+      where("tag", ["t2", "t1"], { not: true }),
+    ]);
+  });
+
+  it("forgets tags the board no longer has", () => {
+    const conditions = [where("tag", ["gone", "t1"]), where("tag", ["gone"], { not: true }), where("type", ["bug"])];
+    expect(withoutMissingTags(conditions, tags)).toEqual([where("tag", ["t1"]), where("type", ["bug"])]);
+  });
+});
+
+describe("what a new card inherits", () => {
+  it("takes single values, and several tags only when all are needed", () => {
+    expect(inheritedFields([where("type", ["bug"]), where("priority", ["high"]), where("tag", ["t1"])], tags)).toEqual({
+      type: "bug",
+      priority: "high",
+      tags: [login],
+    });
+    expect(inheritedFields([where("tag", ["t1", "t2"], { match: "all" })], tags)).toEqual({ tags: [login, docs] });
+  });
+
+  it("takes nothing that is unclear or excluded", () => {
+    expect(
+      inheritedFields([where("type", ["bug", "task"]), where("priority", ["none"]), where("tag", ["t1"], { not: true }), where("due", ["today"])], tags),
+    ).toEqual({});
+  });
+});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts`

Expected: FAIL, because the new functions are not exported.

- [ ] **Step 3: Write the code**

`composables/useBoardFilter.ts`:

````diff
@@ -36,9 +36,12 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
   const filter = computed(() => filters.get(board.value?.id ?? "") ?? emptyFilter());
   const terms = computed(() => searchTerms(filter.value.text));
-  const isOn = computed(() => terms.value.length > 0);
+  const query = computed(() => ({ terms: terms.value, conditions: filter.value.conditions }));
+  const isOn = computed(() => terms.value.length > 0 || filter.value.conditions.length > 0);
+
+  const context = computed(() => ({ tags: board.value?.globalTags ?? [], now: now.value }));
 
   const cards = computed(() => (board.value?.columns ?? []).flatMap((column) => column.cards).filter((card) => !isDivider(card)));
   const shown = computed(
-    () => new Set(cards.value.filter((card) => matchesFilter(card, { terms: terms.value }))),
+    () => new Set(cards.value.filter((card) => matchesFilter(card, query.value, context.value))),
   );
````

`utils/cardFilter.ts`:

````diff
@@ -20,13 +20,48 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */
 
-import type { Card } from "@/types/kanban-types";
-import { hiddenLines } from "./cardText";
+import type { Card, Tag } from "@/types/kanban-types";
+import { hiddenLines, isBoardTag } from "./cardText";
+import { CARD_PRIORITY_VALUES, CARD_TYPE_VALUES, isDivider } from "./cardValues";
+import { isOverdue } from "./dueDate";
 import { simplify } from "./quickSearch";
 
+export const FILTER_FIELDS = ["type", "priority", "tag", "due", "has"] as const;
+export type FilterField = (typeof FILTER_FIELDS)[number];
+
+/** The value for cards where the field is empty. */
+export const NONE = "none";
+
+/** There is at most one for each field and `not`. */
+export interface FilterCondition {
+  field: FilterField;
+  /** Matches the cards with none of the values. */
+  not: boolean;
+  /** Card types, priorities, tag keys, or the values of `fieldValues`. */
+  values: string[];
+  /** Whether a card needs any or all of the values. Only a card's tags and what it has can be several. */
+  match: "any" | "all";
+}
+
 export interface BoardFilter {
   text: string;
+  conditions: FilterCondition[];
 }
 
-export const emptyFilter = (): BoardFilter => ({ text: "" });
+export const emptyFilter = (): BoardFilter => ({ text: "", conditions: [] });
+
+/** What a tag is called in a filter. Old tags have no ID. */
+export const tagKey = (tag: Tag) => tag.id ?? tag.text;
+
+/** Whether a card can have several values of the field. */
+export const canHaveSeveral = (field: FilterField) => field === "tag" || field === "has";
+
+/** Everything a field can be filtered by, in the order to show it. */
+export const fieldValues = (field: FilterField, tags: Tag[]): string[] => {
+  if (field === "type") return [...CARD_TYPE_VALUES, NONE];
+  if (field === "priority") return [...CARD_PRIORITY_VALUES, NONE];
+  if (field === "tag") return [...tags.map(tagKey), NONE];
+  if (field === "due") return ["overdue", "today", "week", NONE];
+  return ["blocker", "subtasks", "attachments", "comments"];
+};
 
 /** The words to look for, ready to compare. Quotes keep words together. */
@@ -48,5 +83,104 @@ export const matchesText = (card: Card, terms: string[]): boolean => {
 export interface FilterQuery {
   terms: string[];
+  conditions: FilterCondition[];
 }
 
-export const matchesFilter = (card: Card, { terms }: FilterQuery): boolean => matchesText(card, terms);
+/** What a card's fields are read against. */
+export interface FilterContext {
+  /** The board's tags. */
+  tags: Tag[];
+  now: Date;
+}
+
+const startOfDay = (date: Date, daysLater = 0) =>
+  new Date(date.getFullYear(), date.getMonth(), date.getDate() + daysLater).getTime();
+
+const isDue = (card: Card, value: string, now: Date): boolean => {
+  if (!card.dueDate || card.isDueDateCompleted) return false;
+  const due = new Date(card.dueDate).getTime();
+  if (value === "overdue") return isOverdue(card.dueDate, now);
+  if (value === "today") return due >= startOfDay(now) && due < startOfDay(now, 1);
+  // Up to the end of the seventh day from today
+  return due > now.getTime() && due < startOfDay(now, 8);
+};
+
+const hasPart = (card: Card, value: string): boolean => {
+  if (value === "blocker") return !!card.blockedBy?.length;
+  if (value === "subtasks") return !!card.tasks?.some((task) => !task.finished);
+  if (value === "attachments") return !!card.attachments?.length;
+  return !!card.comments?.length;
+};
+
+export const hasValue = (card: Card, field: FilterField, value: string, { tags, now }: FilterContext): boolean => {
+  if (field === "type") return (card.type ?? NONE) === value;
+  if (field === "priority") return (card.priority ?? NONE) === value;
+  if (field === "due") return value === NONE ? !card.dueDate : isDue(card, value, now);
+  if (field === "has") return hasPart(card, value);
+  if (value === NONE) return !card.tags?.length;
+  const tag = tags.find((boardTag) => tagKey(boardTag) === value);
+  return !!tag && !!card.tags?.some((cardTag) => isBoardTag(cardTag, tag));
+};
+
+const matchesCondition = (card: Card, { field, not, values, match }: FilterCondition, context: FilterContext) => {
+  const has = (value: string) => hasValue(card, field, value, context);
+  if (not) return !values.some(has);
+  return match === "all" ? values.every(has) : values.some(has);
+};
+
+export const matchesFilter = (card: Card, { terms, conditions }: FilterQuery, context: FilterContext): boolean =>
+  !isDivider(card) && conditions.every((condition) => matchesCondition(card, condition, context)) && matchesText(card, terms);
+
+/** How many cards have the value, given the text and the other fields. */
+export const countWithValue = (
+  cards: Card[],
+  { terms, conditions }: FilterQuery,
+  field: FilterField,
+  value: string,
+  context: FilterContext,
+): number => {
+  const query = { terms, conditions: conditions.filter((condition) => condition.field !== field) };
+  return cards.filter((card) => hasValue(card, field, value, context) && matchesFilter(card, query, context)).length;
+};
+
+export const isSelected = (conditions: FilterCondition[], field: FilterField, value: string, not = false) =>
+  conditions.some((c) => c.field === field && c.not === not && c.values.includes(value));
+
+/** Adds or removes a value. A value is never both included and excluded. */
+export const toggleValue = (conditions: FilterCondition[], field: FilterField, value: string, not = false): FilterCondition[] => {
+  const adding = !isSelected(conditions, field, value, not);
+  const next = conditions.map((c) => (c.field === field ? { ...c, values: c.values.filter((v) => v !== value) } : c));
+  const own = next.find((c) => c.field === field && c.not === not);
+  if (adding && own) own.values.push(value);
+  else if (adding) next.push({ field, not, values: [value], match: "any" });
+  return next.filter((c) => c.values.length > 0);
+};
+
+/** Turns "is" into "is not" or back, joining a condition that is there already. */
+export const flipCondition = (conditions: FilterCondition[], field: FilterField, not: boolean): FilterCondition[] => {
+  const own = conditions.find((c) => c.field === field && c.not === not);
+  if (!own) return conditions;
+  const other = conditions.find((c) => c.field === field && c.not !== not);
+  const values = [...new Set([...(other?.values ?? []), ...own.values])];
+  const flipped: FilterCondition = { field, not: !not, values, match: "any" };
+  return conditions.filter((c) => c !== other).map((c) => (c === own ? flipped : c));
+};
+
+/** Leaves out tags that the board no longer has. */
+export const withoutMissingTags = (conditions: FilterCondition[], tags: Tag[]): FilterCondition[] => {
+  const known = new Set(fieldValues("tag", tags));
+  return conditions
+    .map((c) => (c.field === "tag" ? { ...c, values: c.values.filter((value) => known.has(value)) } : c))
+    .filter((c) => c.values.length > 0);
+};
+
+/** What a new card takes from the filter: only the values that leave no doubt. */
+export const inheritedFields = (conditions: FilterCondition[], tags: Tag[]): Pick<Card, "type" | "priority" | "tags"> => {
+  const fields: Pick<Card, "type" | "priority" | "tags"> = {};
+  for (const { field, not, values, match } of conditions) {
+    if (not || values.includes(NONE) || (values.length > 1 && match === "any")) continue;
+    if (field === "type") fields.type = values[0] as Card["type"];
+    if (field === "priority") fields.priority = values[0] as Card["priority"];
+    if (field === "tag") fields.tags = tags.filter((tag) => values.includes(tagKey(tag))).map((tag) => ({ ...tag }));
+  }
+  return fields;
+};
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add composables/useBoardFilter.ts utils/cardFilter.spec.ts utils/cardFilter.ts
git commit -m "feat(board): match cards by type, priority, tag, due date and contents"
```

---

### Task 4: Menu and chips

**Files:**
- Create: `components/kanban/filter/Chips.vue`
- Modify: `components/kanban/filter/Field.vue`
- Create: `components/kanban/filter/Menu.vue`
- Modify: `components/kanban/filter/NoMatches.vue`
- Create: `components/kanban/filter/Popover.vue`
- Create: `components/kanban/filter/ValueIcon.vue`
- Create: `components/kanban/filter/Values.vue`
- Modify: `composables/useBoardFilter.ts`
- Create: `composables/useFilterNames.ts`
- Modify: `i18n/locales/en.json`
- Modify: `pages/kanban/[id].vue`
- Modify: `test/e2e/board-filter.spec.ts`

**Interfaces:**
- Consumes: everything from Task 3, `useBoardFilter` (Task 2)
- Produces: `useFilterNames(tags)` with `fieldName`, `valueName`, `sentence`; `KanbanFilterPopover`, `KanbanFilterValues`, `KanbanFilterValueIcon`; on the board filter: `set`, `toggle`, `flip`, `setMatch`, `remove`, `count(query)`, `countValue`

The checkboxes in a chip edit that chip, so ticking a value in an "is not" chip excludes it too. The mockup makes a separate "is" chip instead, which is wrong.

- [ ] **Step 1: Add the tests**

`test/e2e/board-filter.spec.ts`:

````diff
@@ -141,2 +141,67 @@ test("renaming and deleting reach the card that is shown", async ({ page }) => {
   await expect.poll(names).toEqual([dead, intro]);
 });
+
+const chips = (page: Page) => page.getByRole("group", { name: "Active filters" }).locator(".edit");
+const menuButton = (page: Page) => page.getByRole("button", { name: /^All filters/ });
+
+test("the menu combines filters, with counts, any or all, and excluding", async ({ page }) => {
+  await menuButton(page).click();
+  const menu = page.getByRole("dialog", { name: "All filters" });
+  await expect(menu.getByText("Bug", { exact: true }).locator("..")).toContainText("2");
+  await menu.getByRole("checkbox", { name: /^Bug/ }).check();
+  await expect(chips(page)).toHaveText(["Type is Bug"]);
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);
+
+  await menu.getByRole("checkbox", { name: /^Login/ }).check();
+  await menu.getByRole("checkbox", { name: /^Release 2.0/ }).check();
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);
+  await menu.getByRole("button", { name: "All", exact: true }).click();
+  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Login and Release 2.0"]);
+  await expect.poll(() => shownCards(page)).toEqual([dead]);
+
+  await menu.getByRole("button", { name: "Hide cards with Release 2.0" }).click();
+  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Login", "Tag is not Release 2.0"]);
+  await expect.poll(() => shownCards(page)).toEqual([loop]);
+
+  await page.keyboard.press("Escape");
+  await expect(menu).toHaveCount(0);
+  await expect(menuButton(page)).toBeFocused();
+  await expect(chips(page)).toHaveCount(3);
+});
+
+test("a chip can be changed, flipped and removed", async ({ page }) => {
+  await menuButton(page).click();
+  await page.getByRole("checkbox", { name: /^Bug/ }).check();
+  await page.getByRole("checkbox", { name: /^High/ }).check();
+  await page.keyboard.press("Escape");
+
+  await chips(page).first().click();
+  await page.getByRole("dialog").getByRole("button", { name: "is not" }).click();
+  await expect(chips(page).first()).toHaveText("Type is not Bug");
+  await expect.poll(() => shownCards(page)).toEqual([form]);
+  await page.getByRole("dialog").getByRole("checkbox", { name: /^Task/ }).check();
+  await expect(chips(page)).toHaveText(["Type is not Bug or Task", "Priority is High"]);
+  await page.keyboard.press("Escape");
+
+  await page.getByRole("button", { name: "Remove filter: Type is not Bug or Task" }).click();
+  await expect(page.getByRole("button", { name: "Remove filter: Priority is High" })).toBeFocused();
+  await page.keyboard.press("Enter");
+  await expect(chips(page)).toHaveCount(0);
+  await expect(field(page)).toBeFocused();
+});
+
+test("clearing everything can be undone, and a dead end offers the part to remove", async ({ page }) => {
+  await menuButton(page).click();
+  await page.getByRole("checkbox", { name: /^Bug/ }).check();
+  await page.keyboard.press("Escape");
+  await field(page).fill("intro");
+  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeVisible();
+  await expect(page.getByRole("button", { name: "“intro” 2 cards" })).toBeVisible();
+
+  await page.getByRole("group", { name: "Active filters" }).getByRole("button", { name: "Clear all" }).click();
+  await expect.poll(() => shownCards(page)).toHaveLength(5);
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect(field(page)).toHaveValue("intro");
+  await page.getByRole("button", { name: "Type is Bug 1 card" }).click();
+  await expect.poll(() => shownCards(page)).toEqual([intro]);
+});
````

- [ ] **Step 2: See them fail**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: FAIL, because there is no menu button.

- [ ] **Step 3: Write the code**

`components/kanban/filter/Chips.vue` (new):

````vue
<template>
  <div v-if="conditions.length > 0" class="relative z-10 flex shrink-0 flex-wrap items-center gap-1.5 px-6 pb-2.5" role="group" :aria-label="$t('components.kanban.filter.active')">
    <span v-for="(condition, index) in conditions" :key="keyOf(condition)" class="filter-chip">
      <KanbanFilterPopover
        :label="names.sentence(condition)"
        :open="openChip === keyOf(condition)"
        @update:open="(open: boolean) => (openChip = open ? keyOf(condition) : null)"
      >
        <template #trigger>
          <button type="button" class="edit" :title="$t('components.kanban.filter.change')">
            <i18n-t :keypath="names.describe(condition).message" tag="span" scope="global" class="truncate">
              <template #field>{{ names.describe(condition).field }}</template>
              <template #values><strong>{{ names.describe(condition).values }}</strong></template>
            </i18n-t>
          </button>
        </template>
        <div class="w-[270px]">
          <div class="segments mb-1.5 ml-2">
            <button
              v-for="not in [false, true]"
              :key="String(not)"
              type="button"
              :aria-pressed="condition.not === not"
              @click="condition.not !== not && flip(condition)"
            >
              {{ $t(`components.kanban.filter.operator.${condition.field === "has" ? (not ? "hasNo" : "has") : not ? "isNot" : "is"}`) }}
            </button>
          </div>
          <KanbanFilterValues :field="condition.field" :condition="condition" />
        </div>
      </KanbanFilterPopover>
      <button
        type="button"
        class="remove"
        :aria-label="$t('components.kanban.filter.remove', { condition: names.sentence(condition) })"
        @click="remove(index)"
      >
        <PhX class="size-[13px]" />
      </button>
    </span>
    <button type="button" class="quiet-button ml-auto h-[30px] px-2.5 text-[13px] font-medium" @click="clearAll">
      {{ $t("components.kanban.filter.clearAll") }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import type { FilterCondition } from "@/utils/cardFilter";
import { PhX } from "@phosphor-icons/vue";

const emit = defineEmits<{ focusField: [] }>();

const { t } = useI18n();
const { show: showMessage } = useToast();
const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);
const conditions = computed(() => filter.filter.value.conditions);

const keyOf = ({ field, not }: Pick<FilterCondition, "field" | "not">) => `${field}-${not}`;
const openChip = ref<string | null>(null);

// The flipped condition is another chip, which stays open in its place
const flip = ({ field, not }: FilterCondition) => {
  filter.flip(field, not);
  openChip.value = keyOf({ field, not: !not });
};

// The button that was pressed is gone, so the keyboard moves on to the nearest one
const remove = async (index: number) => {
  filter.remove(conditions.value[index]!);
  await nextTick();
  const buttons = document.querySelectorAll<HTMLElement>(".filter-chip .remove");
  const next = buttons[index] ?? buttons[index - 1];
  if (next) next.focus();
  else emit("focusField");
};

const clearAll = () => {
  const { set, filter: current } = filter;
  const before = current.value;
  filter.clear();
  emit("focusField");
  showMessage(t("components.kanban.filter.cleared"), { label: t("components.toast.undo"), run: () => set(before) });
};
</script>

<style scoped>
.filter-chip {
  display: inline-flex;
  max-width: 420px;
  height: 30px;
  border-radius: 8px;
  background-color: var(--accent-soft);
  color: var(--accent-ink);
  font-size: 13px;
}

.edit {
  min-width: 0;
  padding: 0 6px 0 10px;
  border-radius: 8px 0 0 8px;
}

.remove {
  display: grid;
  flex-shrink: 0;
  width: 27px;
  border-radius: 0 8px 8px 0;
  place-items: center;
}

.edit:hover,
.remove:hover {
  background-color: color-mix(in srgb, var(--accent-ink) 14%, transparent);
}

.edit > span {
  display: block;
}

strong {
  font-weight: 650;
}
</style>
````

`components/kanban/filter/Field.vue`:

````diff
@@ -46,4 +46,6 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       <PhX class="size-4" />
     </button>
+    <span class="divider" />
+    <KanbanFilterMenu />
     <span class="sr-only" aria-live="polite">{{ announcement }}</span>
   </div>
@@ -82,4 +84,6 @@ const onEscape = () => {
 };
 
+defineExpose({ focus: () => input.value?.focus() });
+
 useEventListener(document, "keydown", (e: KeyboardEvent) => {
   const modifier = mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
@@ -103,4 +107,10 @@ useEventListener(document, "keydown", (e: KeyboardEvent) => {
 }
 
+.divider {
+  width: 1px;
+  height: 18px;
+  background-color: var(--border);
+}
+
 .count {
   color: var(--text-mid);
````

`components/kanban/filter/Menu.vue` (new):

````vue
<template>
  <KanbanFilterPopover align="end" :label="$t('components.kanban.filter.all')">
    <template #trigger>
      <button
        type="button"
        class="funnel"
        :class="{ 'is-on': count > 0 }"
        :aria-label="count > 0 ? $t('components.kanban.filter.allCount', count) : $t('components.kanban.filter.all')"
        :title="$t('components.kanban.filter.all')"
      >
        <PhFunnel class="size-4" /><span v-if="count > 0" aria-hidden="true">{{ count }}</span>
      </button>
    </template>
    <div class="grid w-[690px] max-w-[calc(100vw-40px)] grid-cols-3 gap-x-2.5">
      <div class="flex min-w-0 flex-col gap-1.5"><KanbanFilterValues field="type" /><KanbanFilterValues field="priority" /></div>
      <div class="flex min-w-0 flex-col gap-1.5"><KanbanFilterValues field="due" /><KanbanFilterValues field="has" /></div>
      <KanbanFilterValues field="tag" />
    </div>
    <p class="text-dim mt-1.5 border-t px-2.5 pb-1 pt-2 text-xs">{{ $t("components.kanban.filter.rules") }}</p>
  </KanbanFilterPopover>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import { PhFunnel } from "@phosphor-icons/vue";

const filter = inject(boardFilterKey)!;
const count = computed(() => filter.filter.value.conditions.length);
</script>

<style scoped>
.funnel {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  margin-right: -5px;
  padding: 0 6px;
  border-radius: 6px;
  color: var(--text-mid);
  font-size: 13px;
  font-weight: 550;
}

.funnel:hover {
  background-color: var(--menu-hover);
}

.funnel.is-on {
  background-color: var(--accent-soft);
  color: var(--accent-ink);
}

p {
  border-color: var(--border);
}
</style>
````

`components/kanban/filter/NoMatches.vue`:

````diff
@@ -22,8 +22,17 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
   <section class="no-matches pointer-events-auto" aria-labelledby="no-matches-title">
     <h2 id="no-matches-title" class="mb-1 text-base font-semibold">{{ $t("components.kanban.filter.noMatches") }}</h2>
-    <p class="text-dim-2 mb-3">{{ $t("components.kanban.filter.noMatchesClear", { count: filter.total.value }) }}</p>
-    <button type="button" class="outline-button h-8 px-3" @click="filter.clear()">
-      {{ $t("components.kanban.filter.clearAll") }}
-    </button>
+    <p class="text-dim-2 mb-3">
+      {{ ways.length > 0 ? $t("components.kanban.filter.noMatchesRemove") : $t("components.kanban.filter.noMatchesClear", { count: filter.total.value }) }}
+    </p>
+    <div class="flex flex-wrap items-center gap-2">
+      <button v-for="way in ways" :key="way.label" type="button" class="outline-button h-8 max-w-full px-3 text-[13px]" @click="way.run">
+        <PhX class="size-[13px] shrink-0" />
+        <span class="truncate">{{ way.label }}</span>
+        <span class="text-dim shrink-0 font-normal">{{ $t("components.kanban.filter.cards", way.count) }}</span>
+      </button>
+      <button type="button" class="quiet-button h-8 px-3 font-medium" @click="filter.clear()">
+        {{ $t("components.kanban.filter.clearAll") }}
+      </button>
+    </div>
   </section>
 </template>
@@ -31,6 +40,24 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <script setup lang="ts">
 import { boardFilterKey } from "@/composables/useBoardFilter";
+import { PhX } from "@phosphor-icons/vue";
 
 const filter = inject(boardFilterKey)!;
+const names = useFilterNames(filter.tags);
+
+/** The single parts to remove that bring cards back, the best first. */
+const ways = computed(() => {
+  const { terms, conditions } = filter.query.value;
+  // With one part, removing it is the same as clearing everything
+  if (conditions.length + (terms.length > 0 ? 1 : 0) < 2) return [];
+  const all = conditions.map((condition) => ({
+    label: names.sentence(condition),
+    count: filter.count({ terms, conditions: conditions.filter((c) => c.field !== condition.field || c.not !== condition.not) }),
+    run: () => filter.remove(condition),
+  }));
+  if (terms.length > 0) {
+    all.push({ label: `“${filter.filter.value.text.trim()}”`, count: filter.count({ terms: [], conditions }), run: () => filter.setText("") });
+  }
+  return all.filter((way) => way.count > 0).sort((a, b) => b.count - a.count);
+});
 </script>
````

`components/kanban/filter/Popover.vue` (new):

````vue
<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <slot name="trigger" />
    </PopoverTrigger>
    <PopoverPortal to=".default-layout">
      <PopoverContent :align="align" :side-offset="7" :collision-padding="10" class="menu-panel filter-popover" :aria-label="label">
        <slot />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from "radix-vue";

withDefaults(defineProps<{ label: string; align?: "start" | "end" }>(), { align: "start" });

const open = defineModel<boolean>("open", { default: false });
</script>

<style>
.filter-popover {
  max-height: var(--radix-popover-content-available-height);
  overflow-y: auto;
}

.filter-popover .segments {
  display: inline-flex;
  padding: 2px;
  border-radius: 7px;
  background-color: var(--menu-hover);
  font-size: 12px;
}

.filter-popover .segments button {
  padding: 1px 8px;
  border-radius: 5px;
  color: var(--text-mid);
}

.filter-popover .segments button[aria-pressed="true"] {
  background-color: var(--accent);
  color: var(--on-accent);
  font-weight: 600;
}
</style>
````

`components/kanban/filter/ValueIcon.vue` (new):

````vue
<template>
  <span v-if="field === 'tag'" class="size-2.5 shrink-0 rounded-[3px]" :style="{ backgroundColor: tagColor }" aria-hidden="true" />
  <component :is="look.icon" v-else-if="look" :weight="look.color ? 'bold' : 'regular'" class="size-4 shrink-0" :style="{ color: look.color }" aria-hidden="true" />
</template>

<script setup lang="ts">
import type { Component } from "vue";
import type { Tag } from "@/types/kanban-types";
import { CARD_PRIORITIES, CARD_TYPES } from "@/utils/cardFields";
import { NONE, tagKey, type FilterField } from "@/utils/cardFilter";
import { ensureReadable } from "@/utils/contrast";
import { savedColorToHex } from "@/utils/tint";
import { PhChatCircle, PhClock, PhListChecks, PhLockSimple, PhPaperclip } from "@phosphor-icons/vue";

const props = defineProps<{ field: FilterField; value: string; tags: Tag[] }>();

const tokens = useThemeTokens();

const PARTS: Record<string, Component> = {
  blocker: PhLockSimple,
  subtasks: PhListChecks,
  attachments: PhPaperclip,
  comments: PhChatCircle,
};

const tagColor = computed(() => {
  if (props.value === NONE) return "transparent";
  return savedColorToHex(props.tags.find((tag) => tagKey(tag) === props.value)?.color) ?? tokens.value.textDim;
});

const look = computed((): { icon: Component; color?: string } | undefined => {
  if (props.field === "due") return { icon: PhClock };
  if (props.field === "has") return { icon: PARTS[props.value]! };
  const known = [...CARD_TYPES, ...CARD_PRIORITIES].find(({ value }) => value === props.value);
  return known && { icon: known.icon, color: ensureReadable(known.color, tokens.value.text, [tokens.value.card], 3) };
});
</script>
````

`components/kanban/filter/Values.vue` (new):

````vue
<template>
  <fieldset class="min-w-0">
    <div class="flex min-h-7 items-center justify-between gap-2 pl-2.5">
      <legend class="text-dim float-left text-xs font-semibold">{{ names.fieldName(field) }}</legend>
      <span v-if="included && !condition?.not && (included.values.length > 1 || included.match === 'all') && canHaveSeveral(field)" class="segments">
        <button
          v-for="match in (['any', 'all'] as const)"
          :key="match"
          type="button"
          :aria-pressed="included.match === match"
          :title="$t(`components.kanban.filter.match.${match}Hint`)"
          @click="filter.setMatch(field, match)"
        >
          {{ $t(`components.kanban.filter.match.${match}`) }}
        </button>
      </span>
    </div>
    <input
      v-if="field === 'tag' && filter.tags.value.length > 8"
      v-model="search"
      type="text"
      class="field mb-1 h-8 w-full px-2.5"
      :aria-label="$t('components.kanban.filter.findTag')"
      :placeholder="$t('components.kanban.filter.findTag')"
    >
    <div class="custom-scrollbar max-h-80 overflow-y-auto">
      <div v-for="value in values" :key="value" class="value" :class="{ 'is-excluded': !condition && isSelected(conditions, field, value, true) }">
        <label>
          <input
            type="checkbox"
            class="checkbox"
            :checked="isSelected(conditions, field, value, condition?.not)"
            @change="filter.toggle(field, value, condition?.not)"
          >
          <KanbanFilterValueIcon v-if="value !== NONE || field === 'due'" :field="field" :value="value" :tags="filter.tags.value" />
          <span class="name min-w-0 flex-1 truncate">{{ names.valueName(field, value) }}</span>
          <span class="text-dim text-[13px] tabular-nums">{{ filter.countValue(field, value) }}</span>
        </label>
        <button
          v-if="!condition"
          type="button"
          class="exclude"
          :aria-pressed="isSelected(conditions, field, value, true)"
          :aria-label="$t('components.kanban.filter.exclude', { value: names.valueName(field, value) })"
          :title="$t('components.kanban.filter.exclude', { value: names.valueName(field, value) })"
          @click="filter.toggle(field, value, true)"
        >
          <PhProhibit class="size-[15px]" />
        </button>
      </div>
    </div>
  </fieldset>
</template>

<script setup lang="ts">
import { boardFilterKey } from "@/composables/useBoardFilter";
import { canHaveSeveral, fieldValues, isSelected, NONE, type FilterCondition, type FilterField } from "@/utils/cardFilter";
import { findMatch } from "@/utils/quickSearch";
import { PhProhibit } from "@phosphor-icons/vue";

const props = defineProps<{
  field: FilterField;
  /** The chip being changed. Without it, values can be both included and excluded here. */
  condition?: FilterCondition;
}>();

const filter = inject(boardFilterKey)!;
const names = useFilterNames(filter.tags);

const search = ref("");
const conditions = computed(() => filter.filter.value.conditions);
const included = computed(() => conditions.value.find((c) => c.field === props.field && !c.not));
const values = computed(() =>
  fieldValues(props.field, filter.tags.value).filter(
    (value) => !search.value.trim() || findMatch(names.valueName(props.field, value), search.value)
  )
);
</script>

<style scoped>
.value {
  display: flex;
  align-items: center;
  border-radius: 7px;
}

.value:hover,
.value:focus-within {
  background-color: var(--menu-hover);
}

.value label {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 9px;
  min-width: 0;
  min-height: 32px;
  padding: 3px 0 3px 10px;
  cursor: pointer;
}

.is-excluded .name {
  color: var(--danger);
  text-decoration: line-through;
}

.exclude {
  display: grid;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  margin: 0 3px;
  border-radius: 6px;
  color: var(--text-dim);
  opacity: 0;
  place-items: center;
}

.value:hover .exclude,
.value:focus-within .exclude,
.exclude[aria-pressed="true"] {
  opacity: 1;
}

.exclude[aria-pressed="true"] {
  color: var(--danger);
}

.exclude:hover {
  background-color: var(--border);
}
</style>
````

`composables/useBoardFilter.ts`:

````diff
@@ -22,6 +22,19 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import { useNow } from "@vueuse/core";
 import { computed, shallowReactive, type InjectionKey, type Ref } from "vue";
-import type { Board, Card } from "@/types/kanban-types";
-import { emptyFilter, matchesFilter, searchTerms, type BoardFilter } from "@/utils/cardFilter";
+import type { Board, Card, Tag } from "@/types/kanban-types";
+import {
+  countWithValue,
+  emptyFilter,
+  flipCondition,
+  matchesFilter,
+  searchTerms,
+  toggleValue,
+  withoutMissingTags,
+  type BoardFilter,
+  type FilterCondition,
+  type FilterField,
+  type FilterQuery,
+} from "@/utils/cardFilter";
+import { isBoardTag } from "@/utils/cardText";
 import { isDivider } from "@/utils/cardValues";
 
@@ -34,30 +47,52 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
   const now = useNow({ interval: 60_000 });
 
-  const filter = computed(() => filters.get(board.value?.id ?? "") ?? emptyFilter());
-  const terms = computed(() => searchTerms(filter.value.text));
-  const query = computed(() => ({ terms: terms.value, conditions: filter.value.conditions }));
-  const isOn = computed(() => terms.value.length > 0 || filter.value.conditions.length > 0);
+  const cards = computed(() => (board.value?.columns ?? []).flatMap((column) => column.cards).filter((card) => !isDivider(card)));
+  // Old boards can have tags on cards that are missing from the board's own list
+  const tags = computed(() => {
+    const all: Tag[] = [...(board.value?.globalTags ?? [])];
+    for (const card of cards.value) {
+      for (const tag of card.tags ?? []) if (!all.some((known) => isBoardTag(tag, known))) all.push(tag);
+    }
+    return all;
+  });
+  const context = computed(() => ({ tags: tags.value, now: now.value }));
 
-  const context = computed(() => ({ tags: board.value?.globalTags ?? [], now: now.value }));
+  const filter = computed<BoardFilter>(() => {
+    const { text, conditions } = filters.get(board.value?.id ?? "") ?? emptyFilter();
+    return { text, conditions: withoutMissingTags(conditions, tags.value) };
+  });
+  const query = computed<FilterQuery>(() => ({ terms: searchTerms(filter.value.text), conditions: filter.value.conditions }));
+  const isOn = computed(() => query.value.terms.length > 0 || query.value.conditions.length > 0);
 
-  const cards = computed(() => (board.value?.columns ?? []).flatMap((column) => column.cards).filter((card) => !isDivider(card)));
-  const shown = computed(
-    () => new Set(cards.value.filter((card) => matchesFilter(card, query.value, context.value))),
-  );
+  const matching = (wanted: FilterQuery) => cards.value.filter((card) => matchesFilter(card, wanted, context.value));
+  const shown = computed(() => new Set(matching(query.value)));
 
   const set = (next: BoardFilter) => {
     if (board.value) filters.set(board.value.id, next);
   };
+  const setConditions = (conditions: FilterCondition[]) => set({ ...filter.value, conditions });
 
   return {
-    now,
     filter,
-    terms,
+    query,
     isOn,
+    tags,
     total: computed(() => cards.value.length),
     shownCount: computed(() => shown.value.size),
     /** The cards of a column to show. Dividers separate nothing while cards are hidden. */
     visible: (column: Card[]) => (isOn.value ? column.filter((card) => shown.value.has(card)) : column),
+    /** How many cards another filter would show. */
+    count: (wanted: FilterQuery) => matching(wanted).length,
+    countValue: (field: FilterField, value: string) => countWithValue(cards.value, query.value, field, value, context.value),
+
+    set,
     setText: (text: string) => set({ ...filter.value, text }),
+    setConditions,
+    toggle: (field: FilterField, value: string, not = false) =>
+      setConditions(toggleValue(filter.value.conditions, field, value, not)),
+    flip: (field: FilterField, not: boolean) => setConditions(flipCondition(filter.value.conditions, field, not)),
+    setMatch: (field: FilterField, match: FilterCondition["match"]) =>
+      setConditions(filter.value.conditions.map((c) => (c.field === field && !c.not ? { ...c, match } : c))),
+    remove: (condition: FilterCondition) =>
+      setConditions(filter.value.conditions.filter((c) => c.field !== condition.field || c.not !== condition.not)),
     clear: () => set(emptyFilter()),
   };
````

`composables/useFilterNames.ts` (new):

````ts
import type { Ref } from "vue";
import type { Tag } from "@/types/kanban-types";
import { NONE, tagKey, type FilterCondition, type FilterField } from "@/utils/cardFilter";

/** What a filter's fields and values are called, in the user's language. */
export const useFilterNames = (tags: Ref<Tag[]>) => {
  const { t, locale } = useI18n();

  const fieldName = (field: FilterField) => t(`components.kanban.filter.fields.${field}`);

  const known = (field: FilterField, value: string): string => {
    if (field === "type") return t(`modals.editCard.types.${value}`);
    if (field === "priority") return t(`modals.editCard.priorities.${value}`);
    return tags.value.find((tag) => tagKey(tag) === value)?.text ?? value;
  };

  /** A value on its own, as in a menu: "No type", "Next 7 days". */
  const valueName = (field: FilterField, value: string): string => {
    if (field === "due" || field === "has") return t(`components.kanban.filter.values.${field}.${value}`);
    return value === NONE ? t(`components.kanban.filter.values.${field}.none`) : known(field, value);
  };

  /** A value inside a sentence: "none", "in the next 7 days". */
  const valueInSentence = (field: FilterField, value: string): string => {
    if (value === NONE) return t("components.kanban.filter.none");
    if (field === "due" || field === "has") return t(`components.kanban.filter.inSentence.${field}.${value}`);
    return known(field, value);
  };

  /** The sentence for a condition, as `message` with its `field` and `values`. */
  const describe = ({ field, not, values, match }: FilterCondition) => {
    const list = new Intl.ListFormat(locale.value.replace("_", "-"), { type: !not && match === "all" ? "conjunction" : "disjunction" });
    const kind = field === "has" ? (not ? "hasNo" : "has") : not ? "isNot" : "is";
    return {
      message: `components.kanban.filter.sentence.${kind}`,
      field: fieldName(field),
      values: list.format(values.map((value) => valueInSentence(field, value))),
    };
  };

  const sentence = (condition: FilterCondition) => {
    const { message, field, values } = describe(condition);
    return t(message, { field, values });
  };

  return { fieldName, valueName, describe, sentence };
};
````

`i18n/locales/en.json`:

````diff
@@ -378,5 +378,42 @@
         "noneInColumn": "No matching cards",
         "noMatches": "No cards match this filter",
-        "noMatchesClear": "Clear the filter to see all {count} cards."
+        "noMatchesClear": "Clear the filter to see all {count} cards.",
+        "noMatchesRemove": "Remove one part to see cards again:",
+        "cards": "{n} card | {n} cards",
+        "all": "All filters",
+        "allCount": "All filters, {n} on | All filters, {n} on",
+        "active": "Active filters",
+        "change": "Change this filter",
+        "remove": "Remove filter: {condition}",
+        "exclude": "Hide cards with {value}",
+        "cleared": "Filter cleared",
+        "findTag": "Find a tag",
+        "rules": "Several choices in one group match any of them. Different groups all have to match.",
+        "none": "none",
+        "fields": { "type": "Type", "priority": "Priority", "tag": "Tag", "due": "Due date", "has": "Has" },
+        "values": {
+          "type": { "none": "No type" },
+          "priority": { "none": "No priority" },
+          "tag": { "none": "No tags" },
+          "due": { "overdue": "Overdue", "today": "Today", "week": "Next 7 days", "none": "No due date" },
+          "has": { "blocker": "Blocker", "subtasks": "Unfinished subtasks", "attachments": "Attachments", "comments": "Comments" }
+        },
+        "inSentence": {
+          "due": { "overdue": "overdue", "today": "today", "week": "in the next 7 days" },
+          "has": { "blocker": "blocker", "subtasks": "unfinished subtasks", "attachments": "attachments", "comments": "comments" }
+        },
+        "sentence": {
+          "is": "{field} is {values}",
+          "isNot": "{field} is not {values}",
+          "has": "Has {values}",
+          "hasNo": "Has no {values}"
+        },
+        "operator": { "is": "is", "isNot": "is not", "has": "Has", "hasNo": "Has no" },
+        "match": {
+          "any": "Any",
+          "all": "All",
+          "anyHint": "Cards with at least one of these",
+          "allHint": "Only cards with every one of these"
+        }
       },
       "zoomAdjustment": {
````

`pages/kanban/[id].vue`:

````diff
@@ -150,5 +150,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </div>
 
-      <KanbanFilterField />
+      <KanbanFilterField ref="filterField" />
 
       <Dropdown align="end">
@@ -191,4 +191,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </Dropdown>
     </header>
+    <KanbanFilterChips @focus-field="filterField?.focus()" />
 
     <div
@@ -338,4 +339,5 @@ const { board: boardContent } = board;
 const filter = useBoardFilter(boardContent);
 provide(boardFilterKey, filter);
+const filterField = ref<{ focus: () => void } | null>(null);
 
 const {
````

- [ ] **Step 4: See them pass**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/filter/Chips.vue components/kanban/filter/Field.vue components/kanban/filter/Menu.vue components/kanban/filter/NoMatches.vue components/kanban/filter/Popover.vue components/kanban/filter/ValueIcon.vue components/kanban/filter/Values.vue composables/useBoardFilter.ts composables/useFilterNames.ts i18n/locales/en.json 'pages/kanban/[id].vue' test/e2e/board-filter.spec.ts
git commit -m "feat(board): add a filter menu and editable chips"
```

---

### Task 5: Suggestions and typed filters

**Files:**
- Modify: `components/kanban/filter/Field.vue`
- Modify: `composables/useBoardFilter.ts`
- Modify: `i18n/locales/en.json`
- Modify: `pages/kanban/[id].vue`
- Modify: `test/e2e/board-filter.spec.ts`
- Modify: `test/e2e/board.spec.ts`
- Create: `utils/filterQuery.spec.ts`
- Create: `utils/filterQuery.ts`

**Interfaces:**
- Consumes: `toggleValue`, `fieldValues` (Task 3), `useFilterNames` (Task 4)
- Produces: `textToSearch(text)`, `isTypingValue(text)`, `absorbTypedFilters(filter, vocabulary)`, `suggestFilters(text, conditions, vocabulary): { items, exact }`, `acceptSuggestion(filter, suggestion)`; `isSuggesting` on the board filter

The field's role changes from `textbox` to `combobox`, so `board.spec.ts` changes with it.

- [ ] **Step 1: Add the tests**

`test/e2e/board-filter.spec.ts`:

````diff
@@ -84,4 +84,7 @@ test("the shortcut reaches the field, and text finds the right cards", async ({
   await expect(column(page, "Backlog")).toContainText("2 of 3");
 
+  await page.keyboard.press("Escape");
+  await expect(page.getByRole("listbox")).toHaveCount(0);
+  await expect(field(page)).toHaveValue("login");
   await page.keyboard.press("Escape");
   await expect(card(page, intro)).toBeVisible();
@@ -206,2 +209,44 @@ test("clearing everything can be undone, and a dead end offers the part to remov
   await expect.poll(() => shownCards(page)).toEqual([intro]);
 });
+
+test("typing names a filter, and Enter adds it", async ({ page }) => {
+  await page.keyboard.press("ControlOrMeta+f");
+  await page.keyboard.type("login bug");
+  await expect(page.getByRole("option", { name: /^Type is Bug/ })).toHaveAttribute("aria-selected", "true");
+  await expect(page.getByRole("option", { name: /^Type is Bug/ })).toContainText("2");
+  await page.keyboard.press("Enter");
+  await expect(chips(page)).toHaveText(["Type is Bug"]);
+  await expect(field(page)).toHaveValue("login ");
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);
+
+  await page.keyboard.type("release");
+  await page.keyboard.press("ArrowDown");
+  await page.keyboard.press("Enter");
+  await expect(chips(page)).toHaveText(["Type is Bug", "Tag is Release 2.0"]);
+  await expect.poll(() => shownCards(page)).toEqual([dead]);
+});
+
+test("Enter keeps a word that only starts like a filter", async ({ page }) => {
+  await field(page).click();
+  await page.keyboard.type("log");
+  await expect(page.getByRole("option", { name: /^Tag is Login/ })).toBeVisible();
+  await page.keyboard.press("Enter");
+  await expect(page.getByRole("listbox")).toHaveCount(0);
+  await expect(chips(page)).toHaveCount(0);
+  await expect(field(page)).toHaveValue("log");
+});
+
+test("filters can be typed out, excluded and picked from the list", async ({ page }) => {
+  await field(page).click();
+  await page.keyboard.type("type:bug,story -tag:docs ");
+  await expect(chips(page)).toHaveText(["Type is Bug or Story", "Tag is not Docs"]);
+  await expect(field(page)).toHaveValue("");
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);
+
+  await page.getByRole("option", { name: /^Priority/ }).click();
+  await expect(field(page)).toHaveValue("priority:");
+  // A prefix alone hides nothing
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop, form]);
+  await page.getByRole("option", { name: /^Priority is Urgent/ }).click();
+  await expect.poll(() => shownCards(page)).toEqual([loop]);
+});
````

`test/e2e/board.spec.ts`:

````diff
@@ -165,5 +165,5 @@ test("a card can be dragged to another column without opening it", async ({ page
 
 test("dragging with a filter on moves the right card", async ({ page }) => {
-  await page.getByRole("textbox", { name: "Filter cards" }).fill("sync");
+  await page.getByRole("combobox", { name: "Filter cards" }).fill("sync");
   await expect(card(page, pricing)).toHaveCount(0);
   const start = (await card(page, sync).boundingBox())!;
@@ -194,5 +194,5 @@ test("the Undo message waits while the pointer is on it, then goes away", async
 
 test("filtering, zoom and renaming work from the header", async ({ page }) => {
-  await page.getByRole("textbox", { name: "Filter cards" }).fill("pricing");
+  await page.getByRole("combobox", { name: "Filter cards" }).fill("pricing");
   await expect(card(page, sync)).toHaveCount(0);
   await page.getByRole("button", { name: "Clear text" }).click();
````

`utils/filterQuery.spec.ts` (new):

````ts
import { describe, expect, it } from "vitest";
import type { Tag } from "@/types/kanban-types";
import type { FilterField } from "./cardFilter";
import { absorbTypedFilters, acceptSuggestion, isTypingValue, suggestFilters, textToSearch } from "./filterQuery";

const tags: Tag[] = [{ id: "t1", text: "Login" }, { id: "t2", text: "Release 2.0" }, { id: "t3", text: "Bugbash" }];
const names: Record<string, string> = { bug: "Bug", task: "Task", story: "Story", high: "High", week: "Next 7 days", subtasks: "Unfinished subtasks" };
const nameOf = (field: FilterField, value: string) =>
  value === "none" ? `No ${field}` : (tags.find((tag) => tag.id === value)?.text ?? names[value] ?? value);
const vocabulary = { tags, nameOf };

const suggest = (text: string) => {
  const { items, exact } = suggestFilters(text, [], vocabulary);
  return { found: items.map(({ field, value, not }) => `${not ? "-" : ""}${field}:${value}`), exact };
};
const type = (text: string) => absorbTypedFilters({ text, conditions: [] }, vocabulary);

describe("suggestions", () => {
  it("offers what the last word could mean, and knows a full name", () => {
    expect(suggest("login bug")).toEqual({ found: ["type:bug", "tag:t3"], exact: 0 });
    expect(suggest("login bu")).toEqual({ found: ["type:bug", "tag:t3"], exact: -1 });
  });

  it("keeps the words before the suggestion as text", () => {
    const { items } = suggestFilters("login bug", [], vocabulary);
    expect(acceptSuggestion({ text: "login bug", conditions: [] }, items[0]!)).toEqual({
      text: "login ",
      conditions: [{ field: "type", not: false, values: ["bug"], match: "any" }],
    });
  });

  it("finds names of several words", () => {
    expect(suggest("crash release 2.0")).toEqual({ found: ["tag:t2"], exact: 0 });
    expect(suggest("subtasks").found).toEqual(["has:subtasks"]);
  });

  it("excludes with a minus", () => {
    expect(suggest("-login")).toEqual({ found: ["-tag:t1"], exact: 0 });
    expect(suggest("-tag:log")).toEqual({ found: ["-tag:t1"], exact: -1 });
  });

  it("lists a field's values after its prefix", () => {
    expect(suggest("type:").found).toEqual(["type:story", "type:task", "type:bug", "type:none"]);
    expect(suggest("crash tag:rel").found).toEqual(["tag:t2"]);
    expect(suggest('tag:"release 2').found).toEqual(["tag:t2"]);
  });

  it("offers empty fields after no:", () => {
    expect(suggest("no:").found).toEqual(["type:none", "priority:none", "tag:none", "due:none"]);
    expect(suggest("no:priority")).toEqual({ found: ["priority:none"], exact: 0 });
  });

  it("offers nothing for one letter, or for a filter that is on", () => {
    expect(suggest("b").found).toEqual([]);
    const on = [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }];
    expect(suggestFilters("bug", on, vocabulary).items.map(({ value }) => value)).toEqual(["t3"]);
  });

  it("lists at most six values after a prefix", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ id: `x${i}`, text: `Tag ${i}` }));
    expect(suggestFilters("tag:", [], { tags: many, nameOf }).items).toHaveLength(6);
  });
});

describe("typed filters", () => {
  it("become conditions once a space follows", () => {
    expect(type("type:bug").conditions).toEqual([]);
    expect(type("crash type:bug,task ")).toEqual({
      text: "crash ",
      conditions: [{ field: "type", not: false, values: ["bug", "task"], match: "any" }],
    });
    expect(type('-tag:"release 2.0" ')).toEqual({
      text: "",
      conditions: [{ field: "tag", not: true, values: ["t2"], match: "any" }],
    });
    expect(type("no:priority ")).toEqual({
      text: "",
      conditions: [{ field: "priority", not: false, values: ["none"], match: "any" }],
    });
  });

  it("read several at once, as when pasted", () => {
    const { text, conditions } = type("type:bug tag:login crash");
    expect(text).toBe("crash");
    expect(conditions.map(({ field, values }) => [field, ...values])).toEqual([["type", "bug"], ["tag", "t1"]]);
  });

  it("stay as text when the value or prefix is unknown", () => {
    expect(type("type:nonsense ")).toEqual({ text: "type:nonsense ", conditions: [] });
    expect(type("http://example.com ")).toEqual({ text: "http://example.com ", conditions: [] });
  });

  it("do not hide cards while they are being typed", () => {
    expect(textToSearch("crash type:bu")).toBe("crash");
    expect(isTypingValue("crash type:bu")).toBe(true);
    expect(textToSearch("note: this")).toBe("note: this");
  });
});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run utils/filterQuery.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/board.spec --workers=2`

Expected: FAIL, because `utils/filterQuery.ts` does not exist, and the field is not a combobox.

- [ ] **Step 3: Write the code**

`components/kanban/filter/Field.vue`:

````diff
@@ -24,18 +24,29 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
     <input
       ref="input"
-      :value="filter.filter.value.text"
+      :value="text"
       class="filter-input min-w-0 flex-1 bg-transparent"
       type="text"
+      role="combobox"
       autocomplete="off"
       spellcheck="false"
+      aria-autocomplete="list"
+      aria-controls="filter-suggestions"
+      :aria-expanded="isListOpen"
+      :aria-activedescendant="isListOpen && active >= 0 ? `filter-suggestion-${active}` : undefined"
       :aria-label="$t('components.kanban.searchBar.placeholder')"
       :placeholder="$t('components.kanban.searchBar.placeholder')"
-      @input="filter.setText(($event.target as HTMLInputElement).value)"
+      @focus="open"
+      @click="open"
+      @blur="isOpen = false"
+      @input="onInput"
+      @keydown.down.prevent="move(1)"
+      @keydown.up.prevent="move(-1)"
+      @keydown.enter.prevent="onEnter"
       @keydown.esc.stop.prevent="onEscape"
     >
     <span v-if="filter.isOn.value" class="count" aria-hidden="true">{{ matchCount }}</span>
-    <kbd v-else-if="!filter.filter.value.text" aria-hidden="true">{{ shortcut }}</kbd>
+    <kbd v-else-if="!text" aria-hidden="true">{{ shortcut }}</kbd>
     <button
-      v-if="filter.filter.value.text"
+      v-if="text"
       type="button"
       class="icon-button -mr-1.5 size-7"
@@ -49,4 +60,31 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
     <KanbanFilterMenu />
     <span class="sr-only" aria-live="polite">{{ announcement }}</span>
+
+    <!-- Pressing the mouse here must not take focus from the field, which would close the list -->
+    <div v-if="isListOpen" class="menu-panel absolute right-0 top-11 w-full" @mousedown.prevent>
+      <div id="filter-suggestions" role="listbox" :aria-label="$t('components.kanban.filter.suggestions')">
+        <template v-for="(row, index) in rows" :key="row.key">
+          <p v-if="row.heading" class="text-dim px-2.5 pb-1 pt-0.5 text-xs font-semibold" role="presentation">{{ row.heading }}</p>
+          <div
+            :id="`filter-suggestion-${index}`"
+            class="menu-item"
+            :data-highlighted="index === active ? '' : undefined"
+            role="option"
+            :aria-selected="index === active"
+            @mousemove="active = index"
+            @click="choose(row)"
+          >
+            <KanbanFilterValueIcon v-if="row.suggestion" :field="row.suggestion.field" :value="row.suggestion.value" :tags="filter.tags.value" />
+            <span class="min-w-0 truncate">{{ row.label }}</span>
+            <span class="text-dim ml-auto text-[13px] tabular-nums">{{ row.detail }}</span>
+          </div>
+        </template>
+      </div>
+      <p v-if="suggested.items.length > 0" class="hints">
+        <span><kbd>↑</kbd> <kbd>↓</kbd> {{ $t("components.kanban.filter.hintMove") }}</span>
+        <span><kbd>↵</kbd> {{ $t("components.kanban.filter.hintAdd") }}</span>
+        <span><kbd>-</kbd> {{ $t("components.kanban.filter.hintExclude") }}</span>
+      </p>
+    </div>
   </div>
 </template>
@@ -54,9 +92,22 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <script setup lang="ts">
 import { boardFilterKey } from "@/composables/useBoardFilter";
+import { FILTER_FIELDS, searchTerms, toggleValue } from "@/utils/cardFilter";
+import { absorbTypedFilters, acceptSuggestion, isTypingValue, suggestFilters, type FilterSuggestion } from "@/utils/filterQuery";
 import { isMac } from "@/utils/platform";
 import { PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";
 
+interface Row {
+  key: string;
+  label: string;
+  detail: string | number;
+  /** Shown above the row, when it is the first of its kind. */
+  heading?: string;
+  suggestion?: FilterSuggestion;
+  run: () => void;
+}
+
 const { t } = useI18n();
 const filter = inject(boardFilterKey)!;
+const names = useFilterNames(filter.tags);
 const { openModals } = useModalStack();
 
@@ -64,4 +115,5 @@ const input = ref<HTMLInputElement | null>(null);
 const mac = isMac();
 const shortcut = mac ? "⌘F" : "Ctrl F";
+const text = computed(() => filter.filter.value.text);
 
 const matchCount = computed(() =>
@@ -74,4 +126,84 @@ const announcement = refDebounced(
 );
 
+/* Suggestions */
+
+const isOpen = ref(false);
+const active = ref(-1);
+const vocabulary = computed(() => ({ tags: filter.tags.value, nameOf: names.valueName }));
+const suggested = computed(() => suggestFilters(text.value, filter.filter.value.conditions, vocabulary.value));
+
+/** How many cards the suggestion would leave. */
+const countAfter = ({ field, value, not, start }: FilterSuggestion) =>
+  filter.count({
+    terms: searchTerms(text.value.slice(0, start)),
+    conditions: toggleValue(filter.query.value.conditions, field, value, not),
+  });
+
+const rows = computed((): Row[] => {
+  if (!isOpen.value) return [];
+  if (!text.value.trim()) {
+    return FILTER_FIELDS.map((field, index) => ({
+      key: field,
+      heading: index === 0 ? t("components.kanban.filter.filterBy") : undefined,
+      label: names.fieldName(field),
+      detail: `${field}:`,
+      run: () => setText(`${field}:`),
+    }));
+  }
+  return suggested.value.items.map((suggestion, index) => ({
+    key: `${suggestion.field}-${suggestion.value}`,
+    heading: index > 0 ? undefined : t(`components.kanban.filter.${isTypingValue(text.value) ? "chooseValue" : "didYouMean"}`),
+    label: names.sentence({ field: suggestion.field, not: suggestion.not, values: [suggestion.value], match: "any" }),
+    detail: countAfter(suggestion),
+    suggestion,
+    run: () => {
+      filter.set(acceptSuggestion(filter.filter.value, suggestion));
+      isOpen.value = false;
+    },
+  }));
+});
+const isListOpen = computed(() => rows.value.length > 0);
+watchEffect(() => {
+  filter.isSuggesting.value = isListOpen.value;
+});
+
+const open = () => {
+  if (isOpen.value) return;
+  isOpen.value = true;
+  active.value = -1;
+};
+
+const setText = (next: string) => {
+  filter.set(absorbTypedFilters({ ...filter.filter.value, text: next }, vocabulary.value));
+  isOpen.value = true;
+  // Only a filter named in full is ready for Enter, so searching for a word stays the default
+  active.value = suggested.value.exact;
+};
+
+const onInput = (event: Event) => {
+  const element = event.target as HTMLInputElement;
+  setText(element.value);
+  // The field keeps what was typed when the text it is bound to did not change
+  element.value = text.value;
+};
+
+const move = (step: number) => {
+  open();
+  const { length } = rows.value;
+  if (length > 0) active.value = active.value === -1 && step < 0 ? length - 1 : (active.value + step + length) % length;
+};
+
+const choose = (row: Row) => {
+  row.run();
+  input.value?.focus();
+};
+
+const onEnter = (event: KeyboardEvent) => {
+  if (event.isComposing) return;
+  const row = rows.value[active.value];
+  if (row) choose(row);
+  else isOpen.value = false;
+};
+
 const clearText = () => {
   filter.setText("");
@@ -80,5 +212,6 @@ const clearText = () => {
 
 const onEscape = () => {
-  if (filter.filter.value.text) filter.setText("");
+  if (isListOpen.value) isOpen.value = false;
+  else if (text.value) filter.setText("");
   else input.value?.blur();
 };
@@ -113,4 +246,15 @@ useEventListener(document, "keydown", (e: KeyboardEvent) => {
 }
 
+.hints {
+  display: flex;
+  flex-wrap: wrap;
+  gap: 4px 14px;
+  margin: 6px 4px 0;
+  padding: 8px 6px 3px;
+  border-top: 1px solid var(--border);
+  color: var(--text-dim);
+  font-size: 12px;
+}
+
 .count {
   color: var(--text-mid);
````

`composables/useBoardFilter.ts`:

````diff
@@ -21,5 +21,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 
 import { useNow } from "@vueuse/core";
-import { computed, shallowReactive, type InjectionKey, type Ref } from "vue";
+import { computed, ref, shallowReactive, type InjectionKey, type Ref } from "vue";
 import type { Board, Card, Tag } from "@/types/kanban-types";
 import {
@@ -38,4 +38,5 @@ import {
 import { isBoardTag } from "@/utils/cardText";
 import { isDivider } from "@/utils/cardValues";
+import { textToSearch } from "@/utils/filterQuery";
 
 /** Each board's filter, by board ID, kept until Kanri closes so leaving the board does not lose it. */
@@ -62,5 +63,5 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     return { text, conditions: withoutMissingTags(conditions, tags.value) };
   });
-  const query = computed<FilterQuery>(() => ({ terms: searchTerms(filter.value.text), conditions: filter.value.conditions }));
+  const query = computed<FilterQuery>(() => ({ terms: searchTerms(textToSearch(filter.value.text)), conditions: filter.value.conditions }));
   const isOn = computed(() => query.value.terms.length > 0 || query.value.conditions.length > 0);
 
@@ -71,4 +72,6 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     if (board.value) filters.set(board.value.id, next);
   };
+  /** While filters are suggested, "no cards match" would be too early to say. */
+  const isSuggesting = ref(false);
   const setConditions = (conditions: FilterCondition[]) => set({ ...filter.value, conditions });
 
@@ -77,4 +80,5 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     query,
     isOn,
+    isSuggesting,
     tags,
     total: computed(() => cards.value.length),
````

`i18n/locales/en.json`:

````diff
@@ -372,4 +372,11 @@
       },
       "filter": {
+        "filterBy": "Filter by",
+        "didYouMean": "Did you mean",
+        "chooseValue": "Choose a value",
+        "suggestions": "Filter suggestions",
+        "hintMove": "choose",
+        "hintAdd": "add filter",
+        "hintExclude": "before a word excludes it",
         "clearText": "Clear text",
         "clearAll": "Clear all",
````

`pages/kanban/[id].vue`:

````diff
@@ -902,5 +902,5 @@ const toggleBoardPin = () => {
 };
 
-const noMatches = computed(() => filter.isOn.value && filter.shownCount.value === 0);
+const noMatches = computed(() => filter.isOn.value && filter.shownCount.value === 0 && !filter.isSuggesting.value);
 
 const getGhostParent = () => {
````

`utils/filterQuery.ts` (new):

````ts
import type { Tag } from "@/types/kanban-types";
import { FILTER_FIELDS, fieldValues, isSelected, NONE, toggleValue, type BoardFilter, type FilterCondition, type FilterField } from "./cardFilter";
import { simplify } from "./quickSearch";

/** What typed text is read against. */
export interface FilterVocabulary {
  tags: Tag[];
  /** What a value is called, in the user's language. */
  nameOf: (field: FilterField, value: string) => string;
}

export interface FilterSuggestion {
  field: FilterField;
  value: string;
  not: boolean;
  /** Where the words it replaces start in the text. */
  start: number;
}

// The prefixes are the same in every language, so a filter can be typed from memory
const prefixes = [...FILTER_FIELDS, "no"].join("|");
/** A prefix at the end of the text whose value is still being typed. */
const pendingPattern = new RegExp(`(?:^|\\s)(-?)(${prefixes}):("?)([^"]*)$`, "i");
const finishedPattern = new RegExp(`(^|\\s)(-?)(${[...FILTER_FIELDS, "no"].join("|")}):("[^"]+"|[^\\s"]+)(?=\\s)`, "gi");

const plain = (text: string) => simplify(text.trim()).simple;
const maxSuggestions = 6;

/** The text without a filter that is still being typed, which should not hide every card meanwhile. */
export const textToSearch = (text: string): string => text.replace(pendingPattern, "");

export const isTypingValue = (text: string): boolean => pendingPattern.test(text);

/** The value a word means: its own name, or what it is called on screen. */
const findValue = (field: FilterField, word: string, { tags, nameOf }: FilterVocabulary) =>
  fieldValues(field, tags).find((value) => plain(value) === plain(word) || plain(nameOf(field, value)) === plain(word));

/** Turns every finished filter in the text, such as `type:bug,task `, into a condition. */
export const absorbTypedFilters = ({ text, conditions }: BoardFilter, vocabulary: FilterVocabulary): BoardFilter => {
  let next = conditions;
  const rest = text.replace(finishedPattern, (typed, _before, minus: string, prefix: string, list: string) => {
    const key = prefix.toLowerCase();
    if (key === "no") {
      const field = list.replaceAll('"', "").toLowerCase() as FilterField;
      if (!FILTER_FIELDS.includes(field) || field === "has") return typed;
      if (!isSelected(next, field, NONE, false)) next = toggleValue(next, field, NONE, false);
      return "";
    }
    const field = key as FilterField;
    const values = list.replaceAll('"', "").split(",").map((word) => findValue(field, word, vocabulary));
    if (values.some((value) => value === undefined)) return typed;
    const not = minus === "-";
    for (const value of values as string[]) {
      if (!isSelected(next, field, value, not)) next = toggleValue(next, field, value, not);
    }
    return "";
  });
  // The space that ended the last filter is not the start of a word
  return next === conditions ? { text, conditions } : { text: rest.trimStart(), conditions: next };
};

/** The filters that the last words of the text could mean. `exact` is the one named in full, or -1. */
export const suggestFilters = (
  text: string,
  conditions: FilterCondition[],
  vocabulary: FilterVocabulary,
): { items: FilterSuggestion[]; exact: number } => {
  const { tags, nameOf } = vocabulary;
  const items: FilterSuggestion[] = [];
  let exact = -1;
  const add = (item: FilterSuggestion, isExact: boolean) => {
    if (isSelected(conditions, item.field, item.value, item.not)) return;
    if (items.some(({ field, value }) => field === item.field && value === item.value)) return;
    if (isExact && exact === -1) exact = items.length;
    items.push(item);
  };

  const pending = pendingPattern.exec(text);
  if (pending) {
    const [typed, minus, prefix, , rest] = pending as unknown as [string, string, string, string, string];
    const start = pending.index + (/^\s/.test(typed) ? 1 : 0);
    const word = plain(rest);
    if (prefix.toLowerCase() === "no") {
      for (const field of FILTER_FIELDS) {
        if (field !== "has" && field.startsWith(word)) add({ field, value: NONE, not: false, start }, field === word);
      }
    } else {
      const field = prefix.toLowerCase() as FilterField;
      for (const value of fieldValues(field, tags)) {
        const name = plain(nameOf(field, value));
        if (name.includes(word) || plain(value).startsWith(word)) add({ field, value, not: minus === "-", start }, name === word || plain(value) === word);
      }
    }
    return { items: items.slice(0, maxSuggestions), exact: exact < maxSuggestions ? exact : -1 };
  }

  // The longest of the last three words first, so "release 2.0" comes before "2.0"
  const starts = [...text.matchAll(/\S+/g)].map((match) => match.index).slice(-3);
  for (const start of starts) {
    const not = text[start] === "-";
    const word = plain(text.slice(not ? start + 1 : start));
    if (word.length < 2) continue;
    for (const field of FILTER_FIELDS) {
      for (const value of fieldValues(field, tags)) {
        const name = plain(nameOf(field, value));
        if (name.startsWith(word) || name.includes(` ${word}`)) add({ field, value, not, start }, name === word);
      }
    }
  }
  return { items: items.slice(0, maxSuggestions), exact: exact < maxSuggestions ? exact : -1 };
};

/** Replaces the words a suggestion came from with its condition. */
export const acceptSuggestion = ({ text, conditions }: BoardFilter, { field, value, not, start }: FilterSuggestion): BoardFilter => ({
  text: text.slice(0, start),
  conditions: isSelected(conditions, field, value, not) ? conditions : toggleValue(conditions, field, value, not),
});
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run utils/filterQuery.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/board.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/filter/Field.vue composables/useBoardFilter.ts i18n/locales/en.json 'pages/kanban/[id].vue' test/e2e/board-filter.spec.ts test/e2e/board.spec.ts utils/filterQuery.spec.ts utils/filterQuery.ts
git commit -m "feat(board): suggest filters while typing"
```

---

### Task 6: Filter from a card, and show why it matched

**Files:**
- Modify: `components/kanban/Card.vue`
- Create: `components/kanban/filter/Highlight.vue`
- Modify: `i18n/locales/en.json`
- Modify: `test/e2e/board-filter.spec.ts`
- Modify: `test/e2e/card-editor.spec.ts`
- Modify: every other end-to-end spec listed in Global Constraints that opens a card by clicking its group
- Modify: `utils/cardFilter.spec.ts`
- Modify: `utils/cardFilter.ts`

**Interfaces:**
- Consumes: `filter.toggle` (Task 4), `isSelected`, `tagKey` (Task 3), `hiddenLines` (Task 1)
- Produces: `highlightParts(text, terms)`, `matchedLine(card, terms): string | null`, `KanbanFilterHighlight`

Tags now fill part of the card's middle, so a test that clicked the middle of a card clicks its name instead. Do the same in every spec listed in Global Constraints, including the Task 2 test that opens the editor, and including right-clicks that open a card menu.

- [ ] **Step 1: Add the tests**

`test/e2e/board-filter.spec.ts`:

````diff
@@ -95,5 +95,6 @@ test("the shortcut reaches the field, and text finds the right cards", async ({
 
 test("the shortcut does nothing behind a dialog", async ({ page }) => {
-  await card(page, dead).click();
+  // Not the middle of the card, where a tag is
+  await card(page, dead).getByText(dead).click();
   await expect(page.getByRole("dialog")).toBeVisible();
@@ -114,5 +115,5 @@ test("editing a card so it no longer matches hides it and leaves the editor open"
   await field(page).fill("redirect");
   await expect.poll(() => shownCards(page)).toEqual([loop]);
-  await card(page, loop).click();
+  await card(page, loop).getByText(loop).click();
   const editor = page.getByRole("dialog", { name: "Edit card" });
@@ -251,2 +252,34 @@ test("filters can be typed out, excluded and picked from the list", async ({ pag
   await expect.poll(() => shownCards(page)).toEqual([loop]);
 });
+
+test("a tag or type on a card filters by it, without opening the card", async ({ page }) => {
+  await card(page, dead).getByRole("button", { name: "Filter by tag: Release 2.0" }).click();
+  await expect(chips(page)).toHaveText(["Tag is Release 2.0"]);
+  await expect.poll(() => shownCards(page)).toEqual([dead, guide]);
+  await card(page, dead).getByRole("button", { name: "Filter by Bug" }).click();
+  await expect.poll(() => shownCards(page)).toEqual([dead]);
+  await card(page, dead).getByRole("button", { name: "Filter by Bug" }).click();
+  await expect(chips(page)).toHaveText(["Tag is Release 2.0"]);
+  await expect(page.getByRole("dialog")).toHaveCount(0);
+});
+
+test("dragging from a tag moves the card and does not filter", async ({ page }) => {
+  const start = (await card(page, intro).getByRole("button", { name: "Filter by tag: Docs" }).boundingBox())!;
+  const end = (await card(page, form).boundingBox())!;
+  await page.mouse.move(start.x + 10, start.y + 8);
+  await page.mouse.down();
+  await page.waitForTimeout(250);
+  await page.mouse.move(start.x + 20, start.y + 18, { steps: 5 });
+  await page.mouse.move(end.x + 40, end.y + 5, { steps: 20 });
+  await page.waitForTimeout(300);
+  await page.mouse.up();
+  await expect(column(page, "In Progress").getByRole("group", { name: intro })).toBeVisible();
+  await expect(chips(page)).toHaveCount(0);
+  await expect(page.getByRole("dialog")).toHaveCount(0);
+});
+
+test("a match in the description shows its line", async ({ page }) => {
+  await field(page).fill("networks");
+  await expect(card(page, loop).locator("mark")).toHaveText("networks");
+  await expect(card(page, loop)).toContainText("Seen on slow networks after a login.");
+});
````

`test/e2e/card-editor.spec.ts`:

````diff
@@ -205,8 +205,8 @@ test("the type and priority are saved, shown on the card and can be cleared", as
   await page.reload();
   const onBoard = page.getByRole("group", { name: "Pricing" });
-  await expect(onBoard.getByRole("img", { name: "Bug" })).toBeVisible();
-  await expect(onBoard.getByRole("img", { name: "High priority" })).toBeVisible();
+  await expect(onBoard.getByRole("button", { name: "Filter by Bug" })).toBeVisible();
+  await expect(onBoard.getByRole("button", { name: "Filter by High priority" })).toBeVisible();
 
-  await onBoard.click();
+  await onBoard.getByText("Pricing").click();
   await dialog.getByLabel("Priority").selectOption("None");
   await expect.poll(async () => "priority" in (await card(page))).toBe(false);
@@ -63,5 +63,5 @@ test.beforeEach(async ({ page }) => {
   await page.goto("/kanban/launch");
-  await page.getByRole("group", { name: "Pricing" }).click();
+  await page.getByRole("group", { name: "Pricing" }).getByText("Pricing").click();
   await expect(page.getByRole("dialog")).toBeVisible();
````

`utils/cardFilter.spec.ts`:

````diff
@@ -25,5 +25,7 @@ import {
   countWithValue,
   flipCondition,
+  highlightParts,
   inheritedFields,
+  matchedLine,
   matchesFilter,
   matchesText,
@@ -216,2 +218,32 @@ describe("what a new card inherits", () => {
   });
 });
+
+describe("showing why a card matched", () => {
+  const marked = (text: string, search: string) =>
+    highlightParts(text, searchTerms(search)).map((part) => (part.isMatch ? `[${part.text}]` : part.text)).join("");
+
+  it("marks every place, ignoring case and accents", () => {
+    expect(marked("Login page: login button", "login")).toBe("[Login] page: [login] button");
+    expect(marked("Le Café fermé", "cafe ferme")).toBe("Le [Café] [fermé]");
+  });
+
+  it("joins matches that overlap", () => {
+    expect(marked("important", "import portant")).toBe("[import][ant]");
+    expect(marked("plain", "")).toBe("plain");
+  });
+
+  it("finds the line for a word the board does not show", () => {
+    const card: Card = { name: "Redirect", description: "<p>First line</p><p>Seen after a login</p>", tasks: [{ name: "Reproduce", finished: false }] };
+    expect(matchedLine(card, ["login"])).toBe("Seen after a login");
+    expect(matchedLine(card, ["reproduce"])).toBe("Reproduce");
+    expect(matchedLine(card, ["redirect"])).toBeNull();
+  });
+
+  it("starts a long line near the match", () => {
+    const line = `${"word ".repeat(40)}needle at the end`;
+    const found = matchedLine({ name: "Card", description: `<p>${line}</p>` }, ["needle"])!;
+    expect(found.startsWith("…word")).toBe(true);
+    expect(found.endsWith("needle at the end")).toBe(true);
+    expect(found.length).toBeLessThan(60);
+  });
+});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/card-editor.spec --workers=2`

Expected: FAIL, because `highlightParts` is not exported, and a card's tags are not buttons.

- [ ] **Step 3: Write the code**

`components/kanban/Card.vue`:

````diff
@@ -56,24 +56,36 @@ limitations under the License.
         />
         <hr v-else-if="isDivider" class="w-full">
-        <p v-else class="card-name">{{ card.name }}</p>
+        <p v-else class="card-name"><KanbanFilterHighlight :text="card.name" :terms="terms" /></p>
+        <p v-if="reason" class="match-reason"><KanbanFilterHighlight :text="reason" :terms="terms" /></p>
 
         <div v-if="card.tags?.length" class="flex w-full flex-wrap gap-[0.35em]">
-          <KanbanTagDisplay v-for="tag in card.tags" :key="tag.id" :tag="tag" :surface="colors.background" />
+          <button
+            v-for="tag in card.tags"
+            :key="tag.id"
+            type="button"
+            class="filter-value max-w-full rounded-md"
+            :aria-label="$t('components.kanban.filter.filterByTag', { name: tag.text })"
+            :aria-pressed="isSelected(conditions, 'tag', tagKey(tag))"
+            :title="$t('components.kanban.filter.filterByTag', { name: tag.text })"
+            @click.stop="filter.toggle('tag', tagKey(tag))"
+          >
+            <KanbanTagDisplay class="block" :tag="tag" :surface="colors.background" />
+          </button>
         </div>
 
         <div v-if="hasDetails" class="card-details">
           <span v-if="card.number" class="card-number">#{{ card.number }}</span>
-          <component
-            :is="field.icon"
+          <button
             v-for="field in fields"
-            :key="field.label"
-            weight="bold"
-            class="size-[1.2em]"
-            role="img"
-            :aria-label="field.label"
-            :style="{ color: field.color }"
+            :key="field.field"
+            type="button"
+            class="filter-value -m-1 rounded-md p-1"
+            :aria-label="filterLabel(field.label)"
+            :aria-pressed="isSelected(conditions, field.field, field.value)"
+            :title="filterLabel(field.label)"
+            @click.stop="filter.toggle(field.field, field.value)"
           >
-            <title>{{ field.label }}</title>
-          </component>
+            <component :is="field.icon" weight="bold" class="size-[1.2em]" aria-hidden="true" :style="{ color: field.color }" />
+          </button>
           <PhTextAlignLeft
             v-if="hasDescription"
@@ -189,7 +201,9 @@ limitations under the License.
 <script setup lang="ts">
 import type { Card } from "@/types/kanban-types";
+import { boardFilterKey } from "@/composables/useBoardFilter";
 import { fileExists, fileUrl } from "@/utils/attachmentFiles";
 import { fileKind } from "@/utils/attachments";
 import { CARD_PRIORITIES, CARD_TYPES } from "@/utils/cardFields";
+import { isSelected, matchedLine, tagKey } from "@/utils/cardFilter";
 import { isDivider as isDividerCard } from "@/utils/cardValues";
 import { ensureReadable } from "@/utils/contrast";
@@ -237,4 +251,10 @@ const { contextMenuClass } = useContextMenuClasses();
 const cardElement = ref<HTMLElement | null>(null);
 
+const filter = inject(boardFilterKey)!;
+const conditions = computed(() => filter.filter.value.conditions);
+const terms = computed(() => filter.query.value.terms);
+const reason = computed(() => matchedLine(props.card, terms.value));
+const filterLabel = (value: string) => t("components.kanban.filter.filterByValue", { value });
+
 const isDivider = computed(() => isDividerCard(props.card));
 
@@ -251,9 +271,9 @@ const fields = computed(() => {
   const priority = CARD_PRIORITIES.find(({ value }) => value === props.card.priority);
   return [
-    type && { ...type, label: t(`modals.editCard.types.${type.value}`) },
-    priority && { ...priority, label: t("components.kanban.card.priority", { priority: t(`modals.editCard.priorities.${priority.value}`) }) },
+    type && { ...type, field: "type" as const, label: t(`modals.editCard.types.${type.value}`) },
+    priority && { ...priority, field: "priority" as const, label: t("components.kanban.card.priority", { priority: t(`modals.editCard.priorities.${priority.value}`) }) },
   ]
     .filter((field) => !!field)
-    .map(({ icon, color, label }) => ({ icon, label, color: ensureReadable(color, text, [background], 3) }));
+    .map(({ field, value, icon, color, label }) => ({ field, value, icon, label, color: ensureReadable(color, text, [background], 3) }));
 });
 
@@ -410,4 +430,22 @@ textarea:focus-visible {
 }
 
+.match-reason {
+  display: -webkit-box;
+  width: 100%;
+  padding-left: 0.6em;
+  overflow: hidden;
+  overflow-wrap: anywhere;
+  border-left: 2px solid var(--border);
+  color: var(--card-details);
+  font-size: 0.9em;
+  -webkit-box-orient: vertical;
+  -webkit-line-clamp: 2;
+  line-clamp: 2;
+}
+
+.filter-value:hover {
+  box-shadow: 0 0 0 1.5px var(--card-details);
+}
+
 .card-details {
   display: flex;
````

`components/kanban/filter/Highlight.vue` (new):

````vue
<template>
  <template v-for="(part, index) in parts" :key="index"><mark v-if="part.isMatch">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template>
</template>

<script setup lang="ts">
import { highlightParts } from "@/utils/cardFilter";

const props = defineProps<{ text: string; terms: string[] }>();

const parts = computed(() => highlightParts(props.text, props.terms));
</script>

<style scoped>
mark {
  border-radius: 3px;
  background-color: color-mix(in srgb, #eab308 45%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, #eab308 45%, transparent);
  color: inherit;
}
</style>
````

`i18n/locales/en.json`:

````diff
@@ -373,4 +373,6 @@
       "filter": {
         "filterBy": "Filter by",
+        "filterByValue": "Filter by {value}",
+        "filterByTag": "Filter by tag: {name}",
         "didYouMean": "Did you mean",
         "chooseValue": "Choose a value",
````

`utils/cardFilter.ts`:

````diff
@@ -185,2 +185,42 @@ export const inheritedFields = (conditions: FilterCondition[], tags: Tag[]): Pic
   return fields;
 };
+
+/** Splits a text into the parts that match the terms and those between them, in order. */
+export const highlightParts = (text: string, terms: string[]): { text: string; isMatch: boolean }[] => {
+  const { simple, positions } = simplify(text);
+  const at = (index: number) => positions?.[index] ?? index;
+  const ranges: [number, number][] = [];
+  for (const term of terms) {
+    for (let i = simple.indexOf(term); i !== -1; i = simple.indexOf(term, i + term.length)) ranges.push([at(i), at(i + term.length)]);
+  }
+  ranges.sort((a, b) => a[0] - b[0]);
+
+  const parts: { text: string; isMatch: boolean }[] = [];
+  let done = 0;
+  for (const [start, end] of ranges) {
+    const from = Math.max(start, done);
+    if (end <= from) continue;
+    if (from > done) parts.push({ text: text.slice(done, from), isMatch: false });
+    parts.push({ text: text.slice(from, end), isMatch: true });
+    done = end;
+  }
+  if (done < text.length) parts.push({ text: text.slice(done), isMatch: false });
+  return parts;
+};
+
+/** The line that explains a match the board would not show, cut to start near it. */
+export const matchedLine = (card: Card, terms: string[]): string | null => {
+  const shown = simplify(shownText(card)).simple;
+  const term = terms.find((wanted) => !shown.includes(wanted));
+  if (!term) return null;
+  for (const line of hiddenLines(card)) {
+    const { simple, positions } = simplify(line);
+    const index = simple.indexOf(term);
+    if (index === -1) continue;
+    const start = Math.max(0, (positions?.[index] ?? index) - 30);
+    // From the start of a word, so no word is cut in half
+    const from = start === 0 ? 0 : line.indexOf(" ", start) + 1;
+    return `${from > 0 ? "…" : ""}${line.slice(from).trim()}`;
+  }
+  return null;
+};
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run utils/cardFilter.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec e2e/card-editor.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/Card.vue components/kanban/filter/Highlight.vue i18n/locales/en.json test/e2e/board-filter.spec.ts test/e2e/card-editor.spec.ts utils/cardFilter.spec.ts utils/cardFilter.ts
git commit -m "feat(board): filter from a card and show why it matched"
```

---

### Task 7: New cards while a filter is on

**Files:**
- Modify: `components/kanban/Card.vue`
- Modify: `components/kanban/Column.vue`
- Modify: `composables/useBoardFilter.ts`
- Modify: `i18n/locales/en.json`
- Modify: `test/e2e/board-filter.spec.ts`

**Interfaces:**
- Consumes: `inheritedFields` (Task 3)
- Produces: `newCardFields`, `isKept(card)`, `keep(card)` on the board filter

- [ ] **Step 1: Add the tests**

`test/e2e/board-filter.spec.ts`:

````diff
@@ -284,2 +284,37 @@ test("a match in the description shows its line", async ({ page }) => {
   await expect(card(page, loop)).toContainText("Seen on slow networks after a login.");
 });
+
+type SavedCard = { name: string; type?: string; priority?: string; tags?: { text: string }[] };
+
+test("a new card takes what the filter is sure of, and matches", async ({ page }) => {
+  await field(page).click();
+  await page.keyboard.type("type:bug priority:high,urgent tag:login ");
+  await expect(chips(page)).toHaveCount(3);
+  await column(page, "In Progress").getByRole("button", { name: "Add card", exact: true }).click();
+  await expect(column(page, "In Progress")).toContainText("Your filter adds: Bug and Login.");
+  await page.keyboard.type("Session expires");
+  await page.keyboard.press("Enter");
+  const added = async () => {
+    const [board] = (await savedData(page)).boards as { columns: { cards: SavedCard[] }[] }[];
+    const found = board!.columns[1]!.cards.find(({ name }) => name === "Session expires");
+    return found && { type: found.type, priority: found.priority, tags: found.tags?.map(({ text }) => text) };
+  };
+  await expect.poll(added).toEqual({ type: "bug", priority: undefined, tags: ["Login"] });
+  // Its priority was unclear, so it does not match yet
+  await expect(card(page, "Session expires")).toContainText("Not in this filter");
+});
+
+test("a new card that does not match stays until the filter changes", async ({ page }) => {
+  await field(page).fill("intro");
+  await expect.poll(() => shownCards(page)).toEqual([intro]);
+  await column(page, "Backlog").getByRole("button", { name: "Add card", exact: true }).click();
+  await page.keyboard.type("Something else");
+  await page.keyboard.press("Enter");
+  await expect(card(page, "Something else")).toContainText("Shown because you just added it.");
+  await page.keyboard.press("Escape");
+  await field(page).fill("intr");
+  await expect.poll(() => shownCards(page)).toEqual([intro]);
+  await field(page).fill("");
+  await expect(card(page, "Something else")).toBeVisible();
+  await expect(card(page, "Something else")).not.toContainText("Not in this filter");
+});
````

- [ ] **Step 2: See them fail**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: FAIL, because a new card gets nothing from the filter.

- [ ] **Step 3: Write the code**

`components/kanban/Card.vue`:

````diff
@@ -161,4 +161,8 @@ limitations under the License.
         </div>
 
+        <p v-if="filter.isKept(card)" class="flex items-start gap-[0.4em] text-[0.9em]" :style="{ color: colors.textMid }">
+          <PhFunnel class="mt-[0.2em] size-[1.1em] shrink-0" />{{ $t("components.kanban.filter.kept") }}
+        </p>
+
         <div v-if="!isDivider && !isRenaming" class="card-actions no-drag" @click.stop>
           <button
@@ -216,4 +220,5 @@ import {
   PhCopy,
   PhDotsThree,
+  PhFunnel,
   PhLockSimple,
   PhPaperclip,
````

`components/kanban/Column.vue`:

````diff
@@ -137,4 +137,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
         @keydown.enter.prevent="!$event.isComposing && addCard()"
       />
+      <p v-if="inherited" class="text-dim-2 text-[0.9em]">{{ $t("components.kanban.filter.newCardGets", { fields: inherited }) }}</p>
       <div class="flex items-center gap-1.5 text-[0.93em]">
         <button class="primary-button px-3 py-1" type="submit">
@@ -195,5 +196,5 @@ const emit = defineEmits<{
 }>();
 
-const { t } = useI18n();
+const { t, locale } = useI18n();
 const settings = useSettingsStore();
 const { openModals } = useModalStack();
@@ -329,4 +330,15 @@ const stopAddingCard = () => {
 };
 
+/** What the filter gives a new card, in words. */
+const inherited = computed(() => {
+  const { type, priority, tags } = filter.newCardFields.value;
+  const parts = [
+    type && t(`modals.editCard.types.${type}`),
+    priority && t("components.kanban.card.priority", { priority: t(`modals.editCard.priorities.${priority}`) }),
+    ...(tags ?? []).map((tag) => tag.text),
+  ].filter((part) => !!part) as string[];
+  return new Intl.ListFormat(locale.value.replace("_", "-"), { type: "conjunction" }).format(parts);
+});
+
 // The form stays open, so several cards can be typed in a row
 const addCard = async () => {
@@ -344,6 +356,8 @@ const addCard = async () => {
     isDueDateCompleted: false,
     tags: [],
+    ...filter.newCardFields.value,
   };
   emit("addCard", props.id, card, addToTop.value);
+  filter.keep(card);
   newCardName.value = "";
````

`composables/useBoardFilter.ts`:

````diff
@@ -27,4 +27,5 @@ import {
   emptyFilter,
   flipCondition,
+  inheritedFields,
   matchesFilter,
   searchTerms,
@@ -67,7 +68,11 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
 
   const matching = (wanted: FilterQuery) => cards.value.filter((card) => matchesFilter(card, wanted, context.value));
-  const shown = computed(() => new Set(matching(query.value)));
+  /** New cards that don't match, shown until the filter changes so they do not vanish as they are added. */
+  const kept = ref(new Set<string>());
+  const isKept = (card: Card) => !!card.id && kept.value.has(card.id);
+  const shown = computed(() => new Set([...matching(query.value), ...cards.value.filter(isKept)]));
 
   const set = (next: BoardFilter) => {
+    kept.value = new Set();
     if (board.value) filters.set(board.value.id, next);
   };
@@ -86,4 +91,11 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     /** The cards of a column to show. Dividers separate nothing while cards are hidden. */
     visible: (column: Card[]) => (isOn.value ? column.filter((card) => shown.value.has(card)) : column),
+    /** What a new card takes from the filter. */
+    newCardFields: computed(() => inheritedFields(query.value.conditions, tags.value)),
+    isKept,
+    /** Call this after adding a card, so it stays in view even if it does not match. */
+    keep: (card: Card) => {
+      if (isOn.value && card.id && !matchesFilter(card, query.value, context.value)) kept.value = new Set([...kept.value, card.id]);
+    },
     /** How many cards another filter would show. */
     count: (wanted: FilterQuery) => matching(wanted).length,
````

`i18n/locales/en.json`:

````diff
@@ -385,4 +385,6 @@
         "count": "{shown} of {total}",
         "announcement": "{count} cards match",
+        "newCardGets": "Your filter adds: {fields}.",
+        "kept": "Not in this filter. Shown because you just added it.",
         "noneInColumn": "No matching cards",
         "noMatches": "No cards match this filter",
````

- [ ] **Step 4: See them pass**

Run: `E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/Card.vue components/kanban/Column.vue composables/useBoardFilter.ts i18n/locales/en.json test/e2e/board-filter.spec.ts
git commit -m "feat(board): fit new cards to the filter"
```

---

### Task 8: Store saved filters and the last filter

**Files:**
- Modify: `layouts/default.vue`
- Modify: `stores/boards.spec.ts`
- Modify: `stores/boards.ts`
- Create: `stores/lastFilters.spec.ts`
- Create: `stores/lastFilters.ts`
- Modify: `types/json-schemas.spec.ts`
- Modify: `types/json-schemas.ts`
- Modify: `types/kanban-types.d.ts`

**Interfaces:**
- Consumes: `BoardFilter`, `FILTER_FIELDS` (Task 3)
- Produces: `SavedFilter { id, name, text, conditions }`, `Board.savedFilters?`; boards store: `saveFilter(boardId, name, filter)`, `removeSavedFilter(boardId, filterId)`, `restoreSavedFilter(boardId, removed)`; `useLastFiltersStore()` with `filters`, `load(boardIds)`, `remember(boardId, filter)`

Saved filters are part of the board, so they are exported, imported and duplicated with it. The last filters are under their own key and are not exported.

- [ ] **Step 1: Add the tests**

`stores/boards.spec.ts`:

````diff
@@ -77,4 +77,26 @@ describe("boards store", () => {
   });
 
+  it("saves, replaces, removes and restores filters", () => {
+    const store = useBoardsStore();
+    const id = store.createBoard("Trip", []);
+    const names = () => store.boardById(id)?.savedFilters?.map(({ name }) => name);
+    const conditions = [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }];
+
+    store.saveFilter(id, " Bugs ", { text: "", conditions });
+    store.saveFilter(id, "Later", { text: "later", conditions: [] });
+    conditions[0]!.values.push("task");
+    expect(store.boardById(id)?.savedFilters?.[0]?.conditions[0]?.values).toEqual(["bug"]);
+
+    store.saveFilter(id, "Bugs", { text: "crash", conditions });
+    expect(names()).toEqual(["Bugs", "Later"]);
+    expect(store.boardById(id)?.savedFilters?.[0]?.text).toBe("crash");
+
+    const removed = store.removeSavedFilter(id, store.boardById(id)!.savedFilters![0]!.id)!;
+    expect(names()).toEqual(["Later"]);
+    store.restoreSavedFilter(id, removed);
+    expect(names()).toEqual(["Bugs", "Later"]);
+    expect(store.removeSavedFilter(id, "unknown")).toBeNull();
+  });
+
   it("marks the boards as failed when they cannot be read", async () => {
     tauriFile.reset();
````

`stores/lastFilters.spec.ts` (new):

````ts
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { useLastFiltersStore } from "./lastFilters";

const disk = vi.hoisted(() => ({ data: {} as Record<string, unknown> }));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      return disk.data[key];
    }
    async set(key: string, value: unknown) {
      disk.data[key] = JSON.parse(JSON.stringify(value));
    }
  },
}));

const bugs = { text: "", conditions: [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }] };

beforeEach(() => {
  disk.data = {};
  setActivePinia(createPinia());
});

it("offers the last filter again after a restart", async () => {
  await useLastFiltersStore().remember("a", bugs);
  setActivePinia(createPinia());
  const store = useLastFiltersStore();
  await store.load(["a", "b"]);
  expect(store.filters).toEqual({ a: bugs });
});

it("forgets boards that are gone and filters it can't read", async () => {
  disk.data.lastFilters = { gone: bugs, a: { text: 5 } };
  const store = useLastFiltersStore();
  await store.load(["a"]);
  expect(store.filters).toEqual({});
});
````

`types/json-schemas.spec.ts`:

````diff
@@ -246,2 +246,17 @@ describe("attachments on import", () => {
   });
 });
+
+describe("importing saved filters", () => {
+  const importFilters = (savedFilters: unknown) => kanriBoardSchema.parse({ id: "b", title: "B", columns: [], savedFilters }).savedFilters;
+  const good = { id: "f", name: "Bugs", text: "", conditions: [{ field: "type", not: false, values: ["bug"], match: "any" }] };
+
+  it("keeps the good ones and drops the rest", () => {
+    const unknownField = { ...good, conditions: [{ ...good.conditions[0], field: "mood" }] };
+    expect(importFilters([good, unknownField, { name: "No ID" }, 5])).toEqual([good]);
+  });
+
+  it("does without them", () => {
+    expect(importFilters(undefined)).toBeUndefined();
+    expect(importFilters("nonsense")).toBeUndefined();
+  });
+});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run stores types`

Expected: FAIL, because `stores/lastFilters.ts` and `saveFilter` do not exist.

- [ ] **Step 3: Write the code**

`layouts/default.vue`:

````diff
@@ -57,4 +57,5 @@ const theme = useThemeStore();
 const layout = useLayoutStore();
 const boards = useBoardsStore();
+const lastFilters = useLastFiltersStore();
 
 const systemPrefersDark = usePreferredDark();
@@ -92,4 +93,5 @@ onMounted(async () => {
     await load("attachments", () => cleanAttachments(boards.boards));
     markAttachmentsTidied();
+    await load("last filters", () => lastFilters.load(boards.boards.map(({ id }) => id)));
     ready.value = true;
   } else boardsFailed.value = true;
````

`stores/boards.ts`:

````diff
@@ -22,8 +22,9 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import { defineStore } from "pinia";
 import { toRaw } from "vue";
-import type { Attachment, Board, BoardJourney, Column, Card, CardComment, CardJourney, Tag } from "@/types/kanban-types";
+import type { Attachment, Board, BoardJourney, Column, Card, CardComment, CardJourney, SavedFilter, Tag } from "@/types/kanban-types";
 import { useTauriStore } from "@/stores/tauriStore";
 import { getContrast } from "@/utils/colorUtils";
 import { generateUniqueID } from "@/utils/idGenerator";
+import type { BoardFilter } from "@/utils/cardFilter";
 import { isDivider } from "@/utils/cardValues";
 import { hasFinished, updateFinishedAt, withDeployment, type DeploymentChange } from "@/utils/journey";
@@ -390,4 +391,32 @@ export const useBoardsStore = defineStore("boards", {
     },
 
+    // Saved filters
+    /** Saves a filter under a name. One that has the name already is replaced. */
+    saveFilter(boardId: string, name: string, { text, conditions }: BoardFilter) {
+      const b = this.boardById(boardId);
+      if (!b || !name.trim()) return;
+      const saved = b.savedFilters ?? [];
+      const known = saved.find(f => f.name === name.trim());
+      // A copy, so changing the filter later does not change the saved one
+      const filter: SavedFilter = JSON.parse(JSON.stringify({ id: known?.id ?? generateUniqueID(), name: name.trim(), text, conditions }));
+      b.savedFilters = known ? saved.map(f => (f === known ? filter : f)) : [...saved, filter];
+      b.lastEdited = new Date();
+    },
+    /** Returns the filter and its position, for `restoreSavedFilter`. */
+    removeSavedFilter(boardId: string, filterId: string): { filter: SavedFilter; index: number } | null {
+      const b = this.boardById(boardId);
+      const index = b?.savedFilters?.findIndex(f => f.id === filterId) ?? -1;
+      if (!b?.savedFilters || index === -1) return null;
+      const [filter] = b.savedFilters.splice(index, 1);
+      b.lastEdited = new Date();
+      return { filter: filter!, index };
+    },
+    restoreSavedFilter(boardId: string, { filter, index }: { filter: SavedFilter; index: number }) {
+      const b = this.boardById(boardId);
+      if (!b) return;
+      b.savedFilters = (b.savedFilters ?? []).toSpliced(index, 0, filter);
+      b.lastEdited = new Date();
+    },
+
     // Global Tags ops
     addGlobalTag(boardId: string, tag: Tag) {
````

`stores/lastFilters.ts` (new):

````ts
import { defineStore } from "pinia";
import { useTauriStore } from "@/stores/tauriStore";
import { kanriFilterSchema } from "@/types/json-schemas";
import type { BoardFilter } from "@/utils/cardFilter";

/** The filter each board had last, by board ID, offered again after a restart. Not part of an export. */
export const useLastFiltersStore = defineStore("lastFilters", {
  state: () => ({ filters: {} as Record<string, BoardFilter> }),
  actions: {
    /** Reads what was saved, leaving out boards that are gone and filters that can't be read. */
    async load(boardIds: string[]) {
      const saved = (await useTauriStore().store.get<Record<string, unknown>>("lastFilters")) ?? {};
      this.filters = Object.fromEntries(
        boardIds.flatMap((id) => {
          const filter = kanriFilterSchema.safeParse(saved[id]);
          return filter.success ? [[id, filter.data] as const] : [];
        }),
      );
    },
    async remember(boardId: string, filter: BoardFilter) {
      this.filters[boardId] = filter;
      await useTauriStore().store.set("lastFilters", this.filters);
    },
  },
});
````

`types/json-schemas.ts`:

````diff
@@ -22,4 +22,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 import { z } from "zod";
 import { maxBlockedBy } from "@/utils/cardLinks";
+import { FILTER_FIELDS } from "@/utils/cardFilter";
 import { hasCommentText, maxCommentLength } from "@/utils/comments";
 import { cleanFileName, fileKind, isBareFileName, isFileId, isWebUrl } from "@/utils/attachments";
@@ -206,4 +207,18 @@ const kanriBoardBackgroundSchema = z
   .nullable();
 
+export const kanriFilterSchema = z.object({
+  text: z.string(),
+  conditions: z.array(
+    z.object({
+      field: z.enum(FILTER_FIELDS),
+      not: z.boolean(),
+      values: z.array(z.string()).min(1),
+      match: z.enum(["any", "all"]),
+    })
+  ),
+});
+
+const kanriSavedFilterSchema = kanriFilterSchema.extend({ id: z.string().min(1), name: z.string().min(1) });
+
 export const kanriBoardSchema = z.object({
   globalTags: z.array(kanriTagSchema).optional().nullable(),
@@ -212,4 +227,10 @@ export const kanriBoardSchema = z.object({
   // Without a journey it can read, its cards go through the built-in steps
   journey: kanriBoardJourneySchema.optional().catch(undefined),
+  // A saved filter it can't read is dropped, instead of rejecting the whole file
+  savedFilters: z
+    .array(z.unknown())
+    .transform((filters) => filters.flatMap((filter) => kanriSavedFilterSchema.safeParse(filter).data ?? []))
+    .optional()
+    .catch(undefined),
   id: z.string(),
   lastEdited: z.string().optional(),
````

`types/kanban-types.d.ts`:

````diff
@@ -30,4 +30,13 @@ export declare interface Board {
   /** The board's own journey. Without it, its cards go through the built-in steps and environments. */
   journey?: BoardJourney;
+  /** Filters the user named, in the order they were saved. */
+  savedFilters?: SavedFilter[];
+}
+
+export declare interface SavedFilter {
+  id: string;
+  name: string;
+  text: string;
+  conditions: import("../utils/cardFilter").FilterCondition[];
 }
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run stores types`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add layouts/default.vue stores/boards.spec.ts stores/boards.ts stores/lastFilters.spec.ts stores/lastFilters.ts types/json-schemas.spec.ts types/json-schemas.ts types/kanban-types.d.ts
git commit -m "feat(board): store saved filters and each board's last filter"
```

---

### Task 9: Saved filters in the interface

**Files:**
- Modify: `components/kanban/filter/Chips.vue`
- Modify: `components/kanban/filter/Field.vue`
- Modify: `components/kanban/filter/Menu.vue`
- Create: `composables/useBoardFilter.spec.ts`
- Modify: `composables/useBoardFilter.ts`
- Modify: `i18n/locales/en.json`
- Modify: `test/e2e/board-filter.spec.ts`

**Interfaces:**
- Consumes: the stores from Task 8
- Produces: `saved`, `save(name)`, `removeSaved(id): () => void`, `last` on the board filter

The mockup had no way to remove a saved filter. It is in the funnel menu, with Undo.

- [ ] **Step 1: Add the tests**

`composables/useBoardFilter.spec.ts` (new):

````ts
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, expect, it, vi } from "vitest";
import { effectScope, ref } from "vue";
import { useLastFiltersStore } from "@/stores/lastFilters";
import type { Board } from "@/types/kanban-types";
import { useBoardFilter } from "./useBoardFilter";

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get() {}
    async set() {}
  },
}));

beforeEach(() => setActivePinia(createPinia()));

it("offers saved filters without the tags that were deleted since", () => {
  const byTag = { text: "", conditions: [{ field: "tag" as const, not: false, values: ["gone"], match: "any" as const }] };
  const board = ref<Board | null>({
    id: "b",
    title: "Board",
    columns: [{ id: "c", title: "Todo", cards: [{ name: "Card" }] }],
    savedFilters: [{ id: "f", name: "Release", text: "crash", conditions: byTag.conditions }],
  });
  useLastFiltersStore().filters = { b: byTag };

  const scope = effectScope();
  const filter = scope.run(() => useBoardFilter(board))!;
  expect(filter.saved.value).toEqual([{ id: "f", name: "Release", text: "crash", conditions: [] }]);
  // Nothing is left of the last one, so using it would do nothing
  expect(filter.last.value).toBeUndefined();
  scope.stop();
});
````

`test/e2e/board-filter.spec.ts`:

````diff
@@ -200,5 +200,5 @@ test("clearing everything can be undone, and a dead end offers the part to remov
   await page.keyboard.press("Escape");
   await field(page).fill("intro");
-  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeVisible();
+  await expect(page.getByRole("heading", { name: "No cards match this filter" })).toBeInViewport({ ratio: 1 });
   await expect(page.getByRole("button", { name: "“intro” 2 cards" })).toBeVisible();
 
@@ -319,2 +319,40 @@ test("a new card that does not match stays until the filter changes", async ({ p
   await expect(card(page, "Something else")).not.toContainText("Not in this filter");
 });
+
+test("a filter can be saved, used, removed and brought back", async ({ page }) => {
+  await field(page).click();
+  await page.keyboard.type("type:bug ");
+  await page.keyboard.press("Escape");
+  await page.getByRole("button", { name: "Save filter" }).click();
+  await page.keyboard.type("All bugs");
+  await page.keyboard.press("Enter");
+  await expect(page.getByRole("button", { name: "Save filter" })).toBeFocused();
+  await page.getByRole("button", { name: "Clear all" }).click();
+  await expect.poll(() => shownCards(page)).toHaveLength(5);
+
+  await field(page).click();
+  await page.getByRole("option", { name: /^All bugs/ }).click();
+  await expect(chips(page)).toHaveText(["Type is Bug"]);
+  await expect.poll(() => shownCards(page)).toEqual([dead, loop]);
+
+  await menuButton(page).click();
+  await page.getByRole("button", { name: "Remove saved filter: All bugs" }).click();
+  await expect(page.getByRole("region", { name: "Saved filters" })).toHaveCount(0);
+  // The message about clearing fades out first
+  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(1);
+  await page.getByRole("button", { name: "Undo" }).click();
+  await expect
+    .poll(async () => ((await savedData(page)).boards as { savedFilters?: { name: string }[] }[])[0]!.savedFilters?.map(({ name }) => name))
+    .toEqual(["All bugs"]);
+});
+
+test("after a restart the filter is off, and the last one is offered", async ({ page }) => {
+  await field(page).click();
+  await page.keyboard.type("type:bug ");
+  await expect.poll(async () => Object.keys(((await savedData(page)).lastFilters as object) ?? {})).toEqual(["launch"]);
+  await page.reload();
+  await expect.poll(() => shownCards(page)).toHaveLength(5);
+  await field(page).click();
+  await page.getByRole("option", { name: /^Use the last filter again/ }).click();
+  await expect(chips(page)).toHaveText(["Type is Bug"]);
+});
````

- [ ] **Step 2: See them fail**

Run: `pnpm exec vitest run composables/useBoardFilter.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: FAIL, because `saved` is undefined, and there is no "Save filter" button.

- [ ] **Step 3: Write the code**

`components/kanban/filter/Chips.vue`:

````diff
@@ -59,5 +59,21 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </button>
     </span>
-    <button type="button" class="quiet-button ml-auto h-[30px] px-2.5 text-[13px] font-medium" @click="clearAll">
+    <form v-if="isNaming" class="ml-auto flex gap-1.5" @submit.prevent="save" @keydown.esc.stop.prevent="stopNaming">
+      <input
+        v-model="name"
+        v-focus
+        class="field h-[30px] w-44 px-2.5 text-[13px]"
+        type="text"
+        maxlength="100"
+        :aria-label="$t('components.kanban.filter.saveName')"
+        :placeholder="$t('components.kanban.filter.saveName')"
+      >
+      <button type="submit" class="primary-button h-[30px] px-2.5 text-[13px]">{{ $t("general.saveAction") }}</button>
+      <button type="button" class="quiet-button h-[30px] px-2.5 text-[13px]" @click="stopNaming">{{ $t("general.cancelAction") }}</button>
+    </form>
+    <button v-else ref="saveButton" type="button" class="quiet-button ml-auto flex h-[30px] items-center gap-1.5 px-2.5 text-[13px] font-medium" @click="isNaming = true">
+      <PhBookmarksSimple class="size-[15px]" />{{ $t("components.kanban.filter.save") }}
+    </button>
+    <button type="button" class="quiet-button h-[30px] px-2.5 text-[13px] font-medium" @click="clearAll">
       {{ $t("components.kanban.filter.clearAll") }}
     </button>
@@ -68,5 +84,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 import { boardFilterKey } from "@/composables/useBoardFilter";
 import type { FilterCondition } from "@/utils/cardFilter";
-import { PhX } from "@phosphor-icons/vue";
+import { PhBookmarksSimple, PhX } from "@phosphor-icons/vue";
 
 const emit = defineEmits<{ focusField: [] }>();
@@ -97,4 +113,24 @@ const remove = async (index: number) => {
 };
 
+/* Saving */
+
+const isNaming = ref(false);
+const name = ref("");
+const saveButton = ref<HTMLElement | null>(null);
+
+const stopNaming = async () => {
+  isNaming.value = false;
+  name.value = "";
+  await nextTick();
+  saveButton.value?.focus();
+};
+
+const save = () => {
+  if (!name.value.trim()) return;
+  filter.save(name.value);
+  showMessage(t("components.kanban.filter.savedAs", { name: name.value.trim() }));
+  void stopNaming();
+};
+
 const clearAll = () => {
   const { set, filter: current } = filter;
````

`components/kanban/filter/Field.vue`:

````diff
@@ -76,4 +76,5 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
           >
             <KanbanFilterValueIcon v-if="row.suggestion" :field="row.suggestion.field" :value="row.suggestion.value" :tags="filter.tags.value" />
+            <component :is="row.icon" v-else-if="row.icon" />
             <span class="min-w-0 truncate">{{ row.label }}</span>
             <span class="text-dim ml-auto text-[13px] tabular-nums">{{ row.detail }}</span>
@@ -91,9 +92,10 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 
 <script setup lang="ts">
+import type { Component } from "vue";
 import { boardFilterKey } from "@/composables/useBoardFilter";
-import { FILTER_FIELDS, searchTerms, toggleValue } from "@/utils/cardFilter";
+import { FILTER_FIELDS, searchTerms, toggleValue, type BoardFilter } from "@/utils/cardFilter";
 import { absorbTypedFilters, acceptSuggestion, isTypingValue, suggestFilters, type FilterSuggestion } from "@/utils/filterQuery";
 import { isMac } from "@/utils/platform";
-import { PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";
+import { PhArrowCounterClockwise, PhBookmarksSimple, PhMagnifyingGlass, PhX } from "@phosphor-icons/vue";
 
 interface Row {
@@ -104,4 +106,5 @@ interface Row {
   heading?: string;
   suggestion?: FilterSuggestion;
+  icon?: Component;
   run: () => void;
 }
@@ -140,8 +143,24 @@ const countAfter = ({ field, value, not, start }: FilterSuggestion) =>
   });
 
+const countOf = ({ text: words, conditions }: BoardFilter) => filter.count({ terms: searchTerms(words), conditions });
+
 const rows = computed((): Row[] => {
   if (!isOpen.value) return [];
   if (!text.value.trim()) {
-    return FILTER_FIELDS.map((field, index) => ({
+    const use = (next: BoardFilter) => () => {
+      filter.set({ text: next.text, conditions: next.conditions });
+      isOpen.value = false;
+    };
+    const last = filter.last.value;
+    const again: Row[] = last ? [{ key: "last", icon: PhArrowCounterClockwise, label: t("components.kanban.filter.useLast"), detail: countOf(last), run: use(last) }] : [];
+    const saved = filter.saved.value.map((next, index): Row => ({
+      key: next.id,
+      icon: PhBookmarksSimple,
+      heading: index === 0 ? t("components.kanban.filter.saved") : undefined,
+      label: next.name,
+      detail: countOf(next),
+      run: use(next),
+    }));
+    const fields = FILTER_FIELDS.map((field, index): Row => ({
       key: field,
       heading: index === 0 ? t("components.kanban.filter.filterBy") : undefined,
@@ -150,4 +169,5 @@ const rows = computed((): Row[] => {
       run: () => setText(`${field}:`),
     }));
+    return [...again, ...saved, ...fields];
   }
   return suggested.value.items.map((suggestion, index) => ({
````

`components/kanban/filter/Menu.vue`:

````diff
@@ -32,4 +32,21 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
       </button>
     </template>
+    <section v-if="filter.saved.value.length > 0" class="saved" :aria-label="$t('components.kanban.filter.saved')">
+      <h2 class="text-dim px-2.5 pb-1 pt-0.5 text-xs font-semibold">{{ $t("components.kanban.filter.saved") }}</h2>
+      <div class="flex max-w-[690px] flex-wrap gap-1.5 px-1.5">
+        <span v-for="saved in filter.saved.value" :key="saved.id" class="saved-filter">
+          <button type="button" class="truncate pl-2.5 pr-1.5" @click="filter.set({ text: saved.text, conditions: saved.conditions })">{{ saved.name }}</button>
+          <button
+            type="button"
+            class="grid w-7 shrink-0 place-items-center"
+            :aria-label="$t('components.kanban.filter.removeSaved', { name: saved.name })"
+            :title="$t('components.kanban.filter.removeSaved', { name: saved.name })"
+            @click="removeSaved(saved)"
+          >
+            <PhTrash class="size-3.5" />
+          </button>
+        </span>
+      </div>
+    </section>
     <div class="grid w-[690px] max-w-[calc(100vw-40px)] grid-cols-3 gap-x-2.5">
       <div class="flex min-w-0 flex-col gap-1.5"><KanbanFilterValues field="type" /><KanbanFilterValues field="priority" /></div>
@@ -43,8 +60,16 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>. -->
 <script setup lang="ts">
 import { boardFilterKey } from "@/composables/useBoardFilter";
-import { PhFunnel } from "@phosphor-icons/vue";
+import type { SavedFilter } from "@/types/kanban-types";
+import { PhFunnel, PhTrash } from "@phosphor-icons/vue";
 
+const { t } = useI18n();
+const { show: showMessage } = useToast();
 const filter = inject(boardFilterKey)!;
 const count = computed(() => filter.filter.value.conditions.length);
+
+const removeSaved = ({ id, name }: SavedFilter) => {
+  const restore = filter.removeSaved(id);
+  showMessage(t("components.kanban.filter.savedRemoved", { name }), { label: t("components.toast.undo"), run: restore });
+};
 </script>
 
@@ -72,4 +97,24 @@ const count = computed(() => filter.filter.value.conditions.length);
 }
 
+.saved {
+  margin-bottom: 8px;
+  padding-bottom: 10px;
+  border-bottom: 1px solid var(--border);
+}
+
+.saved-filter {
+  display: inline-flex;
+  max-width: 240px;
+  height: 30px;
+  overflow: hidden;
+  border: 1px solid var(--border);
+  border-radius: 8px;
+  font-size: 13px;
+}
+
+.saved-filter button:hover {
+  background-color: var(--menu-hover);
+}
+
 p {
   border-color: var(--border);
````

`composables/useBoardFilter.ts`:

````diff
@@ -20,6 +20,8 @@ along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */
 
-import { useNow } from "@vueuse/core";
+import { useNow, watchDebounced } from "@vueuse/core";
-import { computed, ref, shallowReactive, type InjectionKey, type Ref } from "vue";
+import { computed, onBeforeUnmount, ref, shallowReactive, type InjectionKey, type Ref } from "vue";
+import { useBoardsStore } from "@/stores/boards";
+import { useLastFiltersStore } from "@/stores/lastFilters";
 import type { Board, Card, Tag } from "@/types/kanban-types";
 import {
@@ -77,4 +79,23 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     if (board.value) filters.set(board.value.id, next);
   };
+  const lastFilters = useLastFiltersStore();
+  // Only a filter that stays for a moment, so not every letter of a word being typed or erased
+  watchDebounced(
+    filter,
+    (latest) => {
+      if (isOn.value && board.value) void lastFilters.remember(board.value.id, latest);
+    },
+    { debounce: 400 },
+  );
+  onBeforeUnmount(() => {
+    if (isOn.value && board.value) void lastFilters.remember(board.value.id, filter.value);
+  });
+
+  /** Without the tags that were deleted since it was saved. */
+  const current = <T extends BoardFilter>(saved: T): T => ({ ...saved, conditions: withoutMissingTags(saved.conditions, tags.value) });
+  const last = computed(() => {
+    const saved = lastFilters.filters[board.value?.id ?? ""];
+    const found = saved && !isOn.value ? current(saved) : undefined;
+    return found && (found.text || found.conditions.length > 0) ? found : undefined;
+  });
+
+  const boards = useBoardsStore();
   /** While filters are suggested, "no cards match" would be too early to say. */
   const isSuggesting = ref(false);
@@ -112,4 +133,19 @@ export const useBoardFilter = (board: Ref<Board | null>) => {
     remove: (condition: FilterCondition) =>
       setConditions(filter.value.conditions.filter((c) => c.field !== condition.field || c.not !== condition.not)),
     clear: () => set(emptyFilter()),
+
+    saved: computed(() => (board.value?.savedFilters ?? []).map(current)),
+    save: (name: string) => {
+      if (board.value) boards.saveFilter(board.value.id, name, filter.value);
+    },
+    /** Returns a function that puts the filter back, even after another board is opened. */
+    removeSaved: (id: string) => {
+      const boardId = board.value?.id;
+      const removed = boardId && boards.removeSavedFilter(boardId, id);
+      return () => {
+        if (removed) boards.restoreSavedFilter(boardId, removed);
+      };
+    },
+    /** The filter this board had before, when none is on. */
+    last,
   };
 };
````

`i18n/locales/en.json`:

````diff
@@ -381,4 +381,11 @@
         "hintAdd": "add filter",
         "hintExclude": "before a word excludes it",
+        "save": "Save filter",
+        "saveName": "Name this filter",
+        "savedAs": "Saved “{name}”",
+        "saved": "Saved filters",
+        "savedRemoved": "Removed “{name}”",
+        "removeSaved": "Remove saved filter: {name}",
+        "useLast": "Use the last filter again",
         "clearText": "Clear text",
         "clearAll": "Clear all",
````

- [ ] **Step 4: See them pass**

Run: `pnpm exec vitest run composables/useBoardFilter.spec.ts && E2E_PORT=3966 pnpm exec playwright test e2e/board-filter.spec --workers=2`

Expected: PASS. Then run `pnpm exec eslint` on the changed files. Expected: no output.

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add components/kanban/filter/Chips.vue components/kanban/filter/Field.vue components/kanban/filter/Menu.vue composables/useBoardFilter.spec.ts composables/useBoardFilter.ts i18n/locales/en.json test/e2e/board-filter.spec.ts
git commit -m "feat(board): save filters and offer the last one again"
```

---

### Task 10: Glossary and final checks

**Files:**
- Modify: `GLOSSARY.md`
- Modify: `docs/superpowers/plans/2026-12-22-kanri-upgrades-high-priority.md`

**Interfaces:**
- Consumes: all tasks
- Produces: nothing

- [ ] **Step 1: Add the terms**

`GLOSSARY.md`:

````diff
@@ -53,4 +53,16 @@ A labelled, coloured marker defined once on a board and applied to any of that b
 _Avoid_: Label, category
 
+**Filter**:
+The text and conditions that decide which cards of one board are shown. It hides the others and never moves or changes a card.
+_Avoid_: Search (search finds cards on every board), view
+
+**Condition**:
+One part of a filter: a field, its chosen values, and whether a card must have them or must not. Shown as a chip.
+_Avoid_: Rule, criterion
+
+**Saved filter**:
+A filter the user named, kept on its board and exported with it.
+_Avoid_: View, preset
+
 ### Journey
````

- [ ] **Step 2: Mark the older plan's task as replaced**

In `docs/superpowers/plans/2026-12-22-kanri-upgrades-high-priority.md`, add this line below the heading "### Task 2: Board filter matches tags without regard to case (#43)":

```md
> Replaced by Task 1 of `2026-12-30-board-filter.md`. Do not do this one.
```

- [ ] **Step 3: Run everything**

Run: `pnpm test`, `pnpm generate` and `pnpm exec playwright test --workers=2`

Expected: all pass.

- [ ] **Step 4: Check by hand in the real app**

The tests run in a browser, so they cannot show these. Run `pnpm tauri dev`, then:

1. Press Cmd+F (Ctrl+F on Windows and Linux) on a board. The field gets focus and the webview's own search does not open.
2. Type `login bug` or a word and type from your own cards, then press Enter. A chip appears.
3. Drag a filtered card to another column.
4. Quit and reopen Kanri. No filter is on, and the empty field offers "Use the last filter again".

- [ ] **Step 5: Commit, if the user asked for commits**

```bash
git add GLOSSARY.md
git commit -m "docs: add filter terms to the glossary"
```
