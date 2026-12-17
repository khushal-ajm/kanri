<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Agent workflow guardrails

Status: needs-triage

Builds on: `.scratch/agent-access/spec.md` (agent access, implemented on the `agent-access` branch). Vocabulary: `GLOSSARY.md`.

## Problem Statement

I run two flows with agents, and Kanri is the issue tracker in both:

- **Planned work:** task → research with agents → grilling → spec → tickets as Kanri cards → subagents pick cards from Kanri and implement them.
- **Bugs:** a bug arrives from Zoho, Jira or similar (an agent pulls it in and adds it to Kanri), or verbally (I add it). An agent picks the card and debugs it systematically.

Both flows end at "implement" or "debug", and four things go wrong:

1. **Nothing checks the work before it's called done.** Agents say they're done when they aren't: tests skipped, a fix that only hides the problem, a feature that's half there. Nothing in the flow catches it.
2. **Agents get stuck with nowhere to say so.** When the spec is wrong or a bug won't reproduce, an agent can guess or quit. It usually guesses.
3. **Subagents start with no context.** A subagent sees only what its card tells it.
4. **Small tasks don't need the whole pipeline.** Research, grilling, spec and tickets for a one-line change is wasted effort, and I'll start skipping the process altogether.

## Solution

Kanri enforces the workflow's hard rules itself, in the agent request handler, so no agent can skip them. Judgement rules are given to every agent as instructions.

- **Column roles.** I mark one column on a board as **Review**, one as **Needs you** and one as **Done**. These are the **protected columns**.
- **Review gate.** Agents enter Review only through `kanri_submit_for_review`, which requires **evidence**. Agents never move a card out of Review, and never into Done. Only I do.
- **Needs you.** Agents enter Needs you only through `kanri_flag_blocked`, with a reason and a question for me. Stopping to ask is explicitly acceptable.
- **Read-only.** Agents can read cards in protected columns but not change them.
- **Card context.** Cards carry a spec path, a source link and relevant files. Subtasks are the acceptance criteria. Agents can't create a card without context unless it's a quick card.
- **Quick cards.** A **quick** flag on any card type is the fast lane: no spec needed, straight to an agent. Quick cards still pass the Review gate with evidence.

## User Stories

### Column roles

1. As a Kanri user, I want to mark a column as Review, Needs you or Done in the column's settings, so that Kanri knows which columns are protected.
2. As a Kanri user, I want at most one column of each role per board, so that the rules are unambiguous.
3. As a Kanri user, I want a protected column to show its role on screen, so that I can see which columns agents can't move cards into.
4. As a Kanri user, I want new boards, mine or an agent's, to start with Backlog, Todo, Work in progress, Needs you, Review and Done, with the roles already set, so that the workflow works without setup.
5. As a Kanri user, I want to keep using boards that have no roles, so that nothing breaks on boards I don't use with agents.

### Review gate

6. As a Kanri user, I want agents unable to move a card into Review, Needs you or Done with `kanri_move_card`, so that the only ways in are the tools that demand evidence or a reason.
7. As a Kanri user, I want agents unable to move a card out of a protected column, so that only I decide what happens after review.
8. As a Kanri user, I want agents unable to change a card while it's in a protected column, so that the work I'm reviewing doesn't change under me.
9. As an agent, I want to submit a card for review with evidence, so that the user can check my claim of "done".
10. As a Kanri user, I want submission refused unless the evidence includes the test command with its passed and failed counts, and no failures, so that "tests pass" is a specific claim.
11. As a Kanri user, I want submission refused unless the evidence includes a commit SHA or a PR link, so that I can find the change.
12. As a Kanri user, I want submission of a Bug card refused unless the evidence names a regression test and includes its failing output from before the fix, so that the fix is shown to address the bug.
13. As a Kanri user, I want submission refused while any subtask is unfinished, so that unmet acceptance criteria can't be waved through.
14. As a Kanri user, I want submission refused on a board with no Review column, with a message telling the agent to ask me, so that the gate can't be bypassed by a missing column.
15. As a Kanri user, I want quick cards to need the same evidence, so that the fast lane skips planning, not checking.
16. As a Kanri user, I want the card editor to show the evidence in its own section, so that I can review it at a glance.
17. As a Kanri user, I want to be asked for an optional note, saying what's missing, when I move a card out of Review to any column other than Done, so that the agent knows why it was sent back.
18. As an agent, I want `kanri_get_card` to return the evidence and any "changes requested" note, so that I can pick up where review left off.

### Needs you

19. As an agent, I want to flag a card as blocked, with a reason (spec is wrong, can't reproduce, missing access, or other) and a question for the user, so that I can stop instead of guessing.
20. As a Kanri user, I want a flagged card moved to my Needs you column, with the reason and question shown on the card and in the editor, so that I see what needs me.
21. As a Kanri user, I want flagging refused on a board with no Needs you column, with a message telling the agent to stop and ask me in its session, so that the agent still stops.
22. As a Kanri user, when I move a card out of Needs you, I want the blocker kept on the card as a resolved note, along with my answer if I give one, so that the next agent sees the history.
23. As an agent, I want to be told, when I connect and when I read a card, that stopping to ask is always acceptable and guessing is not, so that I choose to ask.

### Card context

24. As a Kanri user, I want cards to have an optional spec path, source link and list of relevant files, editable in the card editor, so that a subagent has what it needs.
25. As an agent, I want `kanri_get_card` to return the spec path, source link, files, acceptance criteria (subtasks) and quick flag, so that a card number is enough to start work.
26. As an agent, I want `kanri_create_card` and `kanri_update_card` to accept the spec path, source link, files and quick flag, so that the spec-to-tickets step and the bug intake step can fill them in.
27. As a Kanri user, I want an agent's `kanri_create_card` refused for a non-quick card unless it has a spec path or a source link, and at least one subtask, so that agent-made tickets always carry context.
28. As a Kanri user, I want cards I create myself never refused, so that my own quick notes stay quick.

### Quick cards

29. As a Kanri user, I want to mark any card as quick, whatever its card type, so that a small bug is still a Bug.
30. As a Kanri user, I want quick cards marked on the board, so that I can see what's in the fast lane.
31. As an agent, I want to filter search results by the quick flag, so that I can find fast-lane work.

### Data

32. As a Kanri user, I want column roles, the quick flag, card context, evidence, review notes and blockers kept through export and import, so that nothing is lost.

## Implementation Decisions

- **Column role:** a new optional field on columns, `role?: "review" | "blocked" | "done"`. At most one column per role per board, enforced by the UI, which moves a role when it is given to another column. The user-facing name of `blocked` is "Needs you".
- **Defaults:** the board default columns (`utils/boardDefaults.ts`) become Backlog, Todo, Work in progress, Needs you (`blocked`), Review (`review`) and Done (`done`), for the New board form and `kanri_create_board`. An agent passing its own column titles gets no roles. Existing boards get no roles automatically; there is no migration.
- **Protected-column rules:** enforced in the agent request handler, in one place, so that every tool goes through it:
  - every tool that changes a card refuses when the card is in a protected column. The message names the column and says only the user can change it;
  - `kanri_move_card` refuses a protected target and a protected source;
  - `kanri_create_card` refuses a protected target column.
- **New card fields** (all optional, normalised for old data in responses):
  - `quick?: boolean`;
  - `specPath?: string`, a repo-relative path, at most 500 characters;
  - `sourceUrl?: string`, an http(s) URL, for a bug pulled from Zoho, Jira and similar;
  - `files?: string[]`, at most 50 paths of at most 500 characters each;
  - `evidence?: Evidence`, written only by `kanri_submit_for_review`;
  - `review?: { status: "changes-requested"; note?: string; at: Date | string }`, written only by the UI;
  - `blocker?: { reason: "spec-wrong" | "cant-reproduce" | "missing-access" | "other"; question: string; at: Date | string; resolved?: boolean; answer?: string }`.
- **Evidence:** `{ tests: { command: string; passed: number; failed: number }; commit?: string; prUrl?: string; regressionTest?: { name: string; failingOutput: string }; notes?: string; submittedAt: Date | string }`.
  - `failed` must be 0 and `passed` at least 1;
  - at least one of `commit` (7–40 hex characters) or `prUrl` (http(s));
  - Bug cards require `regressionTest`, with `failingOutput` capped at 4,000 characters;
  - every subtask must be finished.
- **The card's version** hash includes the new fields.
- **`kanri_submit_for_review`:** takes the card number, version and evidence. It moves the card to the end of the Review column and stores the evidence, replacing any earlier evidence, which is returned as the previous value. It clears `review`. It is not idempotent.
- **`kanri_flag_blocked`:** takes the card number, version, reason and question (1–2,000 characters). It moves the card to Needs you and stores `blocker`. It is not idempotent.
- **When the user moves a card out of Review** to anything but Done, a small dialog asks "What's missing?", which is optional. It sets `review`. The evidence stays, shown as superseded until the next submission.
- **When the user moves a card out of Needs you,** an optional answer field appears. The blocker gets `resolved: true` and the answer.
- **Agent creation rule:** `kanri_create_card` requires `quick: true`, or (`specPath` or `sourceUrl`) plus at least one entry in a new `subtasks: string[]` input. The UI never enforces this.
- **Agent instructions:** the helper sends MCP server `instructions` at initialisation, from the shared catalogue, stating the workflow:
  - pick up a card, read it, work;
  - submit for review with evidence; never claim done any other way;
  - if the spec looks wrong, a bug won't reproduce, or context is missing, call `kanri_flag_blocked` and stop. Asking is always acceptable; guessing is not.

  The `kanri_get_card` and `kanri_move_card` descriptions repeat the key line.
- **Skill integration:** a template `docs/agents/issue-tracker-kanri.md` for projects that use Kanri as their issue tracker with the skills in the screenshot flow. It maps the tracker operations (publish a ticket, fetch one, set its status, resolve it) to Kanri tools, and the spec-to-tickets step to cards with a spec path, subtasks and files.
- **Wording:** new UI strings go in the English locale and use theme colours.

## Testing Decisions

The seams and prior art are the same as agent access: handler tests with `agentTest()`, Playwright with `agentRequest()`, and helper tests with the in-memory MCP client.

- **Handler:**
  - every protected-column refusal, for every changing tool;
  - submit_for_review: each evidence rule, Bug versus non-Bug, quick cards, unfinished subtasks, a board with no Review column;
  - flag_blocked: the rules, and a board with no Needs you column;
  - the create_card context rule;
  - new fields in reads and the version hash.
- **Playwright:**
  - setting and moving column roles;
  - role badges;
  - the evidence, blocker and review-note UI;
  - the "What's missing?" and answer dialogs;
  - the quick badge and context fields in the card editor;
  - new-board defaults;
  - export and import round-trip of the new fields.
- **Helper:** `instructions` is served at initialisation, also while Kanri is closed.

## Out of Scope

- Kanri running tests or checking commits itself. Evidence is the agent's specific, checkable claim; verifying it is mine.
- Card dependencies ("blocked by #N") for the spec-to-tickets task graph. This is a separate decision.
- Pulling bugs from Zoho or Jira inside Kanri. The agent does that with its own MCP tools and calls `kanri_create_card` with `sourceUrl`.
- Moving the existing `.scratch/` tracker into Kanri.

## Further Notes

- **Ordering:**
  - column roles and card fields can land in parallel;
  - then protected-column enforcement;
  - then Needs you and the Review gate in parallel;
  - then instructions and the tracker template;
  - then a manual check with a real agent session.
