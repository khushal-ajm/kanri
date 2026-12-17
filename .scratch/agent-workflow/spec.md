<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Kanri as an issue tracker for agents

Status: ready-for-agent

Builds on: `.scratch/agent-access/spec.md` (agent access, implemented on the `agent-access` branch). Vocabulary: `GLOSSARY.md`.

## Problem Statement

I want to use Kanri as the issue tracker for my agent workflows:

- **Planned work:** task → research → grilling → spec → tickets as Kanri cards → subagents pick cards and implement them.
- **Bugs:** a bug arrives from Zoho, Jira or similar (an agent adds it to Kanri), or verbally (I add it). An agent picks the card and debugs it.

Each project runs its own process: its own columns, tags, evidence and rules for when a card is done. Kanri can't judge whether an agent's work is good, so it shouldn't try to enforce a workflow. But three things are missing for any process to work:

1. **No links between cards.** A ticket can't name the tickets it waits on, so a skill can't tell when it is ready, and a spec's tickets can't be grouped under it.
2. **Agents can't create tags.** A project's triage tags (for example needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix) have to exist on a board before a skill can apply them.
3. **No conversation on a card.** An agent has nowhere to post evidence, a question or a progress note without rewriting the description, and I have nowhere to answer.

## Solution

Kanri stays neutral: it stores and shows links, tags and comments, and guards only the data (no duplicate tags, no link loops). Every workflow rule lives in the project's `docs/agents/issue-tracker.md`, and Kanri ships a template for it.

- **Card links:** a card can be **blocked by** other cards, and can have a **parent card**. Kanri reports where each linked card is; the project doc decides what "done" means.
- **`kanri_create_tag`:** agents create board tags; an existing tag with the same name is returned instead of a duplicate.
- **Comments:** I and agents add comments to a card. Agents can only add, never edit or delete.

## User Stories

### Card links

1. As an agent, I want to set the cards a card is blocked by, when creating or updating it, so that a ticket names what it waits on.
2. As an agent, I want to set a card's parent, so that a spec's tickets, or a story's tasks, are grouped under one card.
3. As an agent, I want `kanri_get_card` to show each blocking card, the parent and the children with their number, name, board and column, so that I can tell whether they are done by my project's rules.
4. As an agent, I want card summaries (`kanri_get_board`, `kanri_list_cards`, `kanri_search_cards`) to include blocked-by and parent numbers, so that I can find workable cards without reading each one.
5. As a Kanri user, I want a link to a deleted card reported as deleted, not silently dropped, so that nothing looks unblocked by accident.
6. As a Kanri user, I want a link refused if it points at the card itself, a divider or a missing card, or would make a loop, so that the links always make sense.
7. As a Kanri user, I want parents one level deep, so that the board stays readable.
8. As a Kanri user, I want to see and edit blocked-by and parent links in the card editor, and click through to the linked card, so that I can follow and fix them.
9. As a Kanri user, I want a parent card to list its children with the column each is in, so that I see a feature's progress.
10. As a Kanri user, I want a card with blockers or a parent to show a small marker on the board, so that I notice links without opening it.
11. As a Kanri user, I want a card with no links to behave exactly as now, so that cards I add for verbal requests are workable straight away.

### Tags

12. As an agent, I want to create a tag on a board with a name and optional colour, so that my project's tags can exist before I apply them.
13. As an agent, I want creating a tag that already exists (same name, ignoring case and surrounding spaces) to return the existing tag, so that a skill can call it every time without making duplicates.

### Comments

14. As an agent, I want to add a Markdown comment to a card, so that I can post evidence, questions and progress notes.
15. As an agent, I want `kanri_get_card` to return the card's comments, oldest first, with author and time, so that I see the history and the user's answers.
16. As a Kanri user, I want each comment to show who wrote it: me, or the agent by its client name (for example "Claude Code" or "Cursor"), so that I know who said what.
17. As a Kanri user, I want to add, edit and delete comments in the card editor, so that I can answer agents and tidy up.
18. As a Kanri user, I want agents unable to edit or delete any comment, so that the record of what was said is reliable.
19. As an agent, I want adding a comment not to change the card's version, so that commenting never makes my or another agent's next update fail.
20. As a Kanri user, I want a comment count on the card on the board, so that I see cards with discussion.

### Data

21. As a Kanri user, I want links, tags and comments kept through export and import, so that nothing is lost.

## Implementation Decisions

- **Card fields** (optional, in `types/kanban-types.d.ts` and the Zod schemas):
  - `blockedBy?: number[]`: card numbers, at most 50, no repeats;
  - `parent?: number`: a card number;
  - `comments?: Comment[]`, with `Comment = { id: string; author: "user" | "agent"; agentName?: string; text: string; createdAt: Date | string; editedAt?: Date | string }`. Text is Markdown, 1–10,000 characters.
- **Links are by card number** (ADR 0002), so they work across boards and survive moves.
- **Link rules**, enforced in boards-store actions so the UI and agents share them:
  - no link to the card itself, a divider or a card number that doesn't exist;
  - no loop through blocked-by links;
  - a parent can't have a parent, and a card with children can't be given one.
- **Reads:** `kanri_get_card` returns `blockedBy`, `parent` and `children` as `{ number, name, boardId, boardTitle, columnTitle }`, or `{ number, deleted: true }` for a missing card. Summaries return the numbers only.
- **Writes:** `kanri_create_card` takes `blockedBy` and `parent`. `kanri_update_card` takes them too: `blockedBy` replaces the whole list, and null clears either field. Both are in the card's version.
- **Deleting a card** doesn't touch links that point at it; they read as deleted.
- **`kanri_create_tag`:** takes `boardId`, `name` (1–50 characters, trimmed) and an optional colour from the same set the tag editor offers. Returns the tag and `created: true | false`. Idempotent.
- **`kanri_add_comment`:** takes `cardNumber` and `text`. No version needed, and comments are left out of the version hash. Bumps `lastEdited`. Returns the comment. Not idempotent.
- **Agent name:** the helper reads the MCP client's name from initialisation (`clientInfo`) and sends it with each request; the handler stores it as `agentName`, and the UI shows a friendly name for known clients.
- **Comment rendering:** Markdown rendered without raw HTML, using theme colours.
- **Server instructions:** the helper sends a short MCP `instructions` text, from the shared catalogue: Kanri has no built-in workflow; follow the project's issue-tracker doc, and use comments for evidence and questions.
- **Tracker template:** `docs/agents/issue-tracker-kanri.md`, for projects that use Kanri with the skills. It maps the tracker operations to Kanri tools, and sets out the process the project can adopt or change:
  - which board, and which column counts as done;
  - the triage tags, created with `kanri_create_tag` on first use;
  - publishing a spec's tickets: a parent card for the spec, a child per ticket, blocked-by links, acceptance criteria as subtasks, the spec path and relevant files in the description;
  - the frontier: cards tagged ready-for-agent whose blockers are all in the done column; claiming one;
  - evidence when finishing, as a comment: tests run with counts, the commit or PR, and for bugs a regression test with its output before the fix;
  - when stuck: comment with the question, tag needs-info, and stop. Asking is always acceptable; guessing is not;
  - the "## Comments" convention maps to `kanri_add_comment`.
- **Wording:** new UI strings go in the English locale.

## Testing Decisions

Same seams and prior art as agent access: handler tests with `agentTest()`, Playwright with `agentRequest()`, the in-memory MCP client for the helper, and store unit tests.

- **Store:** every link rule; deleted targets; links across boards.
- **Handler:** link reads and writes, version changes, summaries; `kanri_create_tag` create and duplicate; `kanri_add_comment`, its author and that the version is unchanged.
- **Helper:** the client name is forwarded; `instructions` is served, also while Kanri is closed.
- **Playwright:** link editing and click-through, the children list, board markers, comments add/edit/delete, author labels, comment count, export and import round-trip.

## Out of Scope

- Any workflow rule in Kanri: protected columns, required evidence, required context, special column meanings. These belong in project docs. A per-column "agents can't move cards in or out" switch can be added later if agents misbehave.
- A "ready" filter in Kanri: readiness depends on the project's done column.
- Searching comment text.
- Pulling bugs from Zoho or Jira inside Kanri. The agent does that with its own tools.
- Moving the existing `.scratch/` tracker into Kanri.

## Further Notes

- Links, tags and comments can be built in parallel. The tracker template and server instructions come after them, then a manual check with real agents.
