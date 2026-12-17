<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Spec: Agent access

Status: implemented (awaiting manual smoke test, ticket 12)

Sources: research in `docs/research/2026-12-17-agent-access.md`; decisions in `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md` and `docs/adr/0002-card-numbers-are-one-global-sequence.md`; vocabulary in `GLOSSARY.md`.

## Problem Statement

I plan and track my work in Kanri, but the AI agents I code with (Claude Code CLI and Cursor) can't see it. When I want an agent to pick up a piece of work, I copy the card's text into the chat by hand. When the agent finishes or discovers follow-up work, I copy its notes back into Kanri, create the new cards myself, and move cards between columns myself. My board and the agent's view of the work drift apart, and the copying is tedious.

I also don't want to hand an agent the keys to everything. An agent that misreads an instruction must not be able to delete a board or wipe out my cards. And Kanri is a desktop app with its data in a local file that the app rewrites constantly, so an agent can't just edit that file.

## Solution

Kanri gains **agent access**: an opt-in switch in Settings that lets agents read my boards and cards and create and change them while Kanri is open, but never delete anything.

I register a small helper program, shipped in this repo, once in Claude Code and once in Cursor, for all my projects. Settings gives me the exact setup command and snippet to copy. From then on, in any project, I can tell an agent "pick up #142", and it can read that card, tick its subtasks as it goes, append notes to its description, move it to "Work in progress" and then "Done", and create new cards for follow-up work. The changes show up in Kanri immediately, as if I had made them.

Every card gets a short, permanent **card number** like `#142`, shown in Kanri, so that I and my agents can refer to cards without random IDs.

Safety is designed in rather than requested:

- There is no tool that deletes boards, columns, cards or subtasks.
- An agent's change to a card is refused if the card changed since the agent last read it.
- Every change reports the value it replaced.
- If Kanri is closed, agents are told so and work again once I open it.
- If agent access is switched off, agents are told so.

## User Stories

### Setting up

1. As a Kanri user, I want agent access to be off until I switch it on, so that nothing can reach my boards without my say-so.
2. As a Kanri user, I want a single switch in Settings to turn agent access on and off, so that I can revoke access at any time.
3. As a Kanri user, I want Settings to show a ready-to-copy Claude Code setup command with the real path to the helper program filled in, so that I don't have to work out the configuration myself.
4. As a Kanri user, I want Settings to show a ready-to-copy Cursor configuration snippet with the real path filled in, so that I can set up Cursor just as easily.
5. As a Kanri user, I want Settings to show whether an agent is connected right now, so that I can tell whether my setup works.
6. As a Kanri user, I want to register the helper once for all my projects, so that an agent working in any codebase can see my boards.
7. As a Kanri user, I want agent access to work without a token or password, so that setup has no secret to manage or leak.
8. As a Kanri user, I want only programs running under my own user account to be able to reach agent access, so that other users on the machine and web pages in my browser cannot.
9. As a Kanri user, I want my agents to keep working after I quit and reopen Kanri, without reconnecting anything in Claude Code or Cursor, so that forgetting to open Kanri first is harmless.

### Reading

10. As an agent, I want to list all boards with their titles, column names and card counts, so that I can find the board the user means.
11. As an agent, I want to read one board's columns, tags and a short summary of every card, so that I can see the state of the work at a glance.
12. As an agent, I want card summaries to include the card number, name, card type, priority, due date, tag names and subtask progress, so that I can choose what to read in full.
13. As an agent, I want board reads to leave out descriptions, so that a large board fits in my context.
14. As an agent, I want to read one card in full, including its description, subtasks, tags and its current version, so that I can work on it and change it safely.
15. As an agent, I want to address a card by its card number, so that I can act on "#142" as the user said it.
16. As an agent, I want to search cards by text, board, column, tag, card type, priority and due date, so that I can find relevant work without reading every board.
17. As an agent, I want search results in pages of at most 50, with a marker when more exist, so that results never overflow my context.
18. As an agent, I want a very large board read to tell me to search instead, so that I don't receive a response too big to use.
19. As an agent, I want dividers to appear in reads marked as dividers, so that I see the column's layout but don't mistake a divider for work.
20. As an agent, I want descriptions as Markdown, so that I can read them easily and without the noise of HTML.
21. As an agent, I want every response to include names alongside IDs (board title, column title, tag name), so that I can talk to the user in terms they recognise.
22. As an agent, I want a card's fields always present in responses, even on old cards that lack them, so that I don't have to guess whether a missing field means "empty".

### Creating

23. As an agent, I want to create a board with a title and optional column titles, so that I can set up a board for new work.
24. As an agent, I want a board I create without column titles to get Backlog, Todo, Work in progress and Done, so that it matches the user's standard layout.
25. As an agent, I want to create a card in a given column of a given board with a name and any optional fields, so that I can record follow-up work I discover.
26. As an agent, I want a newly created card's card number in the response, so that I can tell the user which card I made.
27. As an agent, I want to be prevented from creating a card named like a divider, so that I can't create a divider by accident.
28. As a Kanri user, I want cards an agent creates to look exactly like cards I create, so that my board stays uniform.

### Changing cards

29. As an agent, I want to change a card's name, card type, priority, due date, due-date-done flag and colour in a single call, so that I can update a card in one step.
30. As an agent, I want to clear a card's due date, colour, card type or priority, so that I can undo a value that no longer applies.
31. As an agent, I want to replace a card's description with Markdown, so that I can rewrite it when that's what the user asked.
32. As an agent, I want to append Markdown to a card's description, so that I can add notes without disturbing what's there.
33. As an agent, I want to add a subtask to a card, so that I can break the work down.
34. As an agent, I want to rename a subtask and tick or untick it, so that I can record progress.
35. As an agent, I want to apply one of the board's existing tags to a card and to remove a tag from a card, so that I can keep cards categorised.
36. As an agent, I want to move a card to another column on the same board, optionally at a given position, so that I can reflect progress such as "Work in progress" and "Done".
37. As an agent, I want every change to report the previous value of anything it overwrote, so that the change can be put back if it was a mistake.
38. As an agent, I want a change to report success only once it has been saved to disk, so that "done" really means done.

### Safety and limits

39. As a Kanri user, I want agents to be unable to delete boards, columns, cards or subtasks, so that no agent mistake can destroy my work.
40. As a Kanri user, I want agents to be unable to rename, reorder or create columns, or to rename boards, so that my board structure stays as I set it.
41. As a Kanri user, I want agents to be unable to create tags, so that my tag set stays curated.
42. As a Kanri user, I want agents to be unable to move cards to another board, so that cards stay where I put them.
43. As an agent, I want a change to a card refused, with nothing written, if the card changed since I read it, so that I never overwrite the user's or another agent's edit.
44. As an agent, I want the refusal to tell me to re-read the card, so that I know how to recover.
45. As an agent, I want a clear error naming the missing thing when I use an unknown card number, board, column, tag or subtask, so that I can correct myself instead of believing a no-op succeeded.
46. As an agent, I want invalid input (a wrong card type, priority or date format) rejected with an error saying what is allowed, so that bad values are never silently dropped.
47. As an agent, I want over-long names (over 500 characters) and descriptions (over 50,000 characters) rejected with an error stating the limit, so that I know to shorten them.
48. As an agent, I want an empty or whitespace-only card name rejected, so that I can't create nameless cards.
49. As an agent, I want a clear "Kanri isn't running, open it and retry" error when Kanri is closed, so that I can tell the user what to do.
50. As an agent, I want a clear "agent access is turned off in Kanri's Settings" error when the switch is off, so that I can tell the user what to do.
51. As an agent, I want a request sent while Kanri is starting up to wait briefly and then fail with "Kanri is still loading", so that I can retry.
52. As a Kanri user, I want every agent request refused if Kanri failed to load my boards, so that an agent write can never cause an empty board list to be saved over my data.
53. As a developer, I want a development build of Kanri to use a separate connection from the installed app, and a way to point the helper at it, so that I can test changes without touching my real boards.

### Working alongside agents

54. As a Kanri user, I want agent changes to appear on screen immediately, so that I can watch work progress.
55. As a Kanri user, I want the card editor to show an agent's rename if it happens while I have the card open, so that I see the current name.
56. As a Kanri user, I want clicking out of the name field not to undo an agent's rename when I typed nothing, so that agent changes stick.
57. As a Kanri user, I want the card editor to show an agent's description change if it happens while I have the card open, so that my next keystroke doesn't save my old text over it.
58. As a Kanri user, I want my edits to still save if an agent moves the card I have open to another column, so that my work isn't silently lost.

### Card numbers

59. As a Kanri user, I want every card to have a short card number like `#142`, so that I can refer to it when talking to an agent.
60. As a Kanri user, I want a card's number shown on the card and in the card editor, so that I can find it when I need it.
61. As a Kanri user, I want my existing cards numbered automatically the first time I open the new version, so that every card has one.
62. As a Kanri user, I want a card's number never to change, even when I move it to another board, so that references to it stay valid.
63. As a Kanri user, I want numbers never reused, even after a card is deleted, so that an old reference never points at a different card.
64. As a Kanri user, I want imported cards to get fresh numbers, so that an import never creates duplicates.
65. As a Kanri user, I want every card, including those on boards I haven't opened, to be addressable by agents, so that agents can reach all my work.

### Consistency

66. As a Kanri user, I want the "New board" form to start with Backlog, Todo, Work in progress and Done, so that my boards and agent-created boards look alike.
67. As a Kanri user, I want checklist entries called "Subtasks" throughout the UI, so that they're never confused with the Task card type.
68. As a Kanri user, I want importing and exporting to keep every card field, including the due-date flags, board creation date and card number, so that no data is lost on a round trip.

## Implementation Decisions

### Shape

- Three parts, connected in a chain:
  1. **Helper program** (new): a TypeScript package in this repo, built to one JS file and run with `node`. It speaks MCP over stdio to Claude Code or Cursor, using the official MCP TypeScript SDK and supporting whichever protocol revisions the SDK negotiates. It is a pure forwarder: it holds no board logic.
  2. **Socket relay** (new, Rust, in Kanri's Tauri process): listens on a Unix socket in Kanri's app data folder, created with owner-only permissions. It passes each request to the webview as a Tauri event tagged with a request ID, and waits for the matching reply event. Its only logic is the ID-matching and a timeout. It holds no board data.
  3. **Agent request handler** (new, frontend): the single place that implements every tool. It validates input, checks the version, applies changes through the boards store's actions, waits for the save, and builds the response. This is the deep module of the feature.
- **Shared tool catalogue** (new): one module, used by both the helper and the handler, defining every tool's name, description, input schema and annotations. The helper serves the tool list from it, even while Kanri is closed. The handler validates against the same schemas, so the two can't drift apart.
- **Socket path:** fixed. Installed builds use `agent.sock` in the app data folder, dev builds use `agent-dev.sock`. The helper connects to the installed app's socket by default, and the `KANRI_SOCKET` environment variable overrides the path.
- **Wire format:** newline-delimited JSON messages over the socket, each carrying a request ID, the tool name and arguments, or the result or error.
- **Supported platforms:** macOS and Linux only (Unix sockets). On Windows, agent access is not offered: the Settings switch is hidden, and the relay doesn't start.
- **No new Tauri capability is needed:** the webview's side uses event listen and emit, which `core:default` already grants. Confirm this during the build.

### Lifecycle and errors

- **Kanri closed, or socket missing:** the helper returns a tool error, "Kanri isn't running. Open Kanri and retry." It reconnects on every call, so no restart is needed.
- **Agent access switched off:**
  - the relay keeps no socket open;
  - the helper reports "agent access is turned off in Kanri's Settings";
  - switching the setting off takes effect immediately;
  - telling "off" apart from "closed" relies on a marker the relay leaves in the app data folder. If that proves unreliable, one shared message covering both cases is acceptable.
- **Boards still loading:** requests wait up to 5 seconds, then fail with "Kanri is still loading, retry shortly".
- **Boards failed to load:** every request is refused, with a message saying the boards failed to load.
- **Relay timeout:** the relay times out a reply after a bounded period, for example because the webview is reloading, and returns an error.
- **Tool errors:** all business errors (unknown IDs, version mismatch, validation, limits, state) are MCP tool execution errors with actionable text, never protocol errors.
- **Write durability:** a change replies only after the boards store's next save to disk has completed. This needs a way to await the save, which the store doesn't expose today.

### Tools

Every tool is prefixed `kanri_`. Read tools are annotated read-only. No tool is annotated destructive. `create_*` tools are not marked idempotent.

| Tool | Behaviour |
|---|---|
| `list_boards` | ID, title, column names, card counts |
| `get_board` | Columns, tags and card summaries: number, name, card type, priority, due date, tag names, subtask progress, divider flag. No descriptions. Above 300 cards, returns an error pointing to `search_cards` |
| `get_card` | Full card by card number: description as Markdown, subtasks, tags, board and column (IDs and names), version |
| `search_cards` | Filters: text, board, column, tag, card type, priority, due-date range. At most 50 per page, with a continuation cursor |
| `create_board` | Title and optional column titles. Default columns: Backlog, Todo, Work in progress, Done |
| `create_card` | Board, column, name and optional fields. Returns the new card number |
| `update_card` | Partial patch of name, card type, priority, due date, due-date-done, colour. Null clears a field |
| `set_description` | Mode `replace` or `append`, with Markdown |
| `move_card` | To a column on the same board, at an optional position (default: end) |
| `add_subtask` | Adds a subtask by name |
| `update_subtask` | Renames a subtask and/or sets finished |
| `tag_card` / `untag_card` | Applies or removes one of the board's existing tags by tag ID |

- **Version:** every tool that changes an existing card requires `version`, a hash of the card's own content, not its position. A mismatch writes nothing and returns "card changed since you read it; call get_card and retry". `create_card` and `create_board` take no version.
- **Previous values:** every change response includes the new version and the previous value of each field it overwrote.
- **Addressing:** cards by card number; boards, columns, tags and subtasks by the IDs that reads return.
- **Limits:**
  - card names 1–500 characters after trimming;
  - descriptions up to 50,000 characters;
  - a card can't be created or renamed to the divider name;
  - dates are ISO 8601 on the wire.
- **Descriptions:** stored as HTML, as today. Converted to Markdown on read, and from Markdown on write, using the formatting set the description editor supports. Append adds new paragraphs at the end.
- **Responses:** every field always present, normalised for old data. Names always accompany IDs. Structured content is returned alongside a JSON text copy.
- **Agent-created cards** are not marked in any way.

### Data model changes

- **Card number:**
  - a new optional numeric field on cards;
  - a persisted global counter, never decremented;
  - both added to the Kanri JSON schema, export and import.
  - **Assignment:** on load, cards without a number get one, in board-creation order, then column order, then position, so that existing cards are numbered once.
  - **New cards:** created through any path, they take the next number.
  - **Imports:** imported cards are always renumbered.
- **Card IDs:** on load, every card without an internal ID gets one, so that cards on never-opened boards can be addressed.
- **Import schema:** brought up to date with the card and board types, adding the due-date relative and completed flags, the board creation date and the card number. Agent input is validated with strict schemas that reject invalid values, never the lenient import behaviour of silently dropping them.
- **Stored names don't change.** The data keeps `tasks` and `type: "task"`; only user-facing and agent-facing wording changes to Subtask.

### UI changes

- **Settings — agent access section** (macOS and Linux only):
  - the on/off switch, a new persisted setting following the usual settings plumbing (state, load, setter, export and import key lists, schema);
  - the connection status;
  - a copyable Claude Code command (`claude mcp add --scope user …`) and Cursor snippet (for `~/.cursor/mcp.json`), with the helper's real path.
- **Card editor:**
  - the name field reflects outside changes and saves only when the user actually edited it;
  - the description editor updates when the description changes from outside, unless the user is mid-edit;
  - edits address the card by its identity, not a column captured when the editor opened.
- **Card number:** shown as `#N` on cards and in the card editor.
- **New board form:** defaults to Backlog, Todo, Work in progress, Done.
- **Wording:** every UI string that says "task" for a checklist entry says "subtask" instead. The Task card type keeps its name. New strings go in the English locale.

## Testing Decisions

- **What makes a good test:** it drives the feature through its public seam and asserts on observable outcomes (the response, the resulting boards, what's on screen), never on internal function calls or intermediate state. Tests should survive a refactor of internals.
- **Seam 1, the agent request handler (main seam):** vitest tests that send a tool request to the handler, backed by a real boards store, and assert on the response and the resulting boards. They cover:
  - every tool's happy path and its error cases (unknown IDs, version mismatch, invalid input, limits, divider protection);
  - the no-delete guarantee (no request shape can remove a board, column, card or subtask);
  - Markdown round-trips, pagination and the large-board refusal;
  - the loading, failed-load and switched-off states;
  - card-number assignment and backfill, and ID backfill.

  Prior art: `stores/boards.spec.ts`, which builds a fresh Pinia store per test.
- **Seam 2, Playwright UI tests:** these reuse the existing Tauri stub in `test/e2e/fixtures.ts`, extended so a test can deliver an agent request into the page the way the relay does, then assert on the UI. They cover:
  - the three card-editor fixes (rename while open, description change while open, move while open);
  - the Settings section;
  - card numbers on screen;
  - the Subtask wording and the new-board defaults;
  - import and export round-tripping the new fields.

  Prior art: `test/e2e/card-editor.spec.ts`, `settings.spec.ts`, `new-board.spec.ts`, `data.spec.ts`.
- **Seam 3, the helper program:** tests use the MCP SDK's in-memory client against the helper connected to a fake socket server. They cover:
  - the tool list is served while no socket exists;
  - "Kanri isn't running", then recovery once the fake starts;
  - faithful forwarding of requests and results;
  - the `KANRI_SOCKET` override.

  There is no prior art in the repo for this seam.
- **Seam 3 helpers:** the schema and catalogue modules are covered through seams 1 and 3, with their own tests only where the logic is non-trivial (for example Markdown conversion edge cases). Prior art: `types/json-schemas.spec.ts`.
- **Socket relay (Rust): not automated.** A manual smoke test with `pnpm tauri dev` and a real Claude Code session checks:
  - owner-only socket permissions;
  - separate dev and installed sockets;
  - that replies arrive after the save;
  - what happens with Kanri's window hidden;
  - quitting Kanri mid-request.
- **Run with:** `pnpm test` (vitest) and `pnpm test:e2e` (Playwright). CLAUDE.md's statement that tests don't run is out of date and should be corrected.

## Out of Scope

- Agent access while Kanri is closed, including any direct reading or writing of the data file.
- Windows support.
- Deleting anything: boards, columns, cards, subtasks or tags.
- Creating, renaming, reordering or removing columns; renaming boards; creating or editing tags; changing board backgrounds or settings.
- Moving cards to another board.
- Creating dividers.
- An activity log, an undo button, or marking agent-created cards.
- Tokens, passwords or any network-reachable endpoint.
- Publishing the helper program to npm, or bundling it inside the app.
- Clients other than Claude Code and Cursor. Others that speak MCP over stdio may work, but aren't tested.
- Contributing this upstream. It's for the personal fork.

## Further Notes

- **Needs checking during the build:**
  - whether a hidden Kanri window on macOS delays event delivery or the save timer, which would slow replies;
  - whether Kanri flushes a pending save when quitting;
  - whether the app's own Tauri commands need a capability entry, if a command is used instead of events;
  - Cursor's current MCP documentation, since `cursor.com/docs` redirects elsewhere, along with how Cursor reconnects and which protocol revisions it accepts.
- **Development builds and the installed app share Kanri's data folder and data file.** The separate socket keeps agents apart, but the two apps still share boards. Close the installed app before testing a dev build against real data.
- **Prompt injection:** card text written by anyone, including an earlier agent, is untrusted input to the next agent. Having no delete tools limits the damage.
- **Ordering suggestion:** the groundwork can land first and stands alone:
  - card numbers and ID backfill;
  - the schema update;
  - the card-editor fixes;
  - Subtask wording and the board defaults.

  Then the handler and catalogue, then the relay and helper, then Settings.
