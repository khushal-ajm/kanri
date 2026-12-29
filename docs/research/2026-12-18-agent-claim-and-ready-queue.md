<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Research: claiming cards and finding ready work when several agents share one Kanri

Date: 2026-12-18. Follows the top two items of `docs/research/2026-12-18-jira-zoho-sprints-gap-analysis.md`: (1) an atomic claim plus an `assignee` field, (2) a `kanri_list_ready` tool plus a few more search filters. Setting: one developer, several AI subagents in parallel, MCP over the helper and socket relay (`docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md`).

Citations are `file:line` in this repo (read only, nothing run) or URLs. Tags as in the earlier notes:

- **[Fetched]**: I read the cited page or file.
- **[Search summary]**: a search result stated it; I did not open the page.
- **[Inferred]**: my conclusion, not stated by a source.
- **[Unverified]**: could not be confirmed.

Part C is my proposal, not sourced fact.

## Summary

- **The race is real for the documented claim, and not for tag-based claims.** The tracker doc says to claim by `kanri_move_card` plus a comment (`docs/agents/issue-tracker-kanri.md:66`). Moving keeps the card's `version` (`agent/cards.ts:127-132`, `agent/catalogue.ts:335`), and a comment is outside the version (`agent/tools/add-comment.ts:26-27`). So two agents holding the same version both pass the check and both "claim" it, with no error.
- **The version check itself is sound.** Check and change run in one synchronous stretch (`agent/writes.ts:44-46`), and the only `await` comes after the store is mutated (`:47`). No two requests can interleave between check and apply.
- **Identity is a second gap.** The only agent identity is the MCP client name (`agent/handler.ts:45-46`). Parallel subagents of one client share it, so "claimed by claude-code" can't tell them apart.
- **Prior art agrees on the primitives, not on a claim tool.** Jira's REST docs and the Rovo MCP tool list have an assign operation and no concurrency token. SQS and DynamoDB supply the two patterns Kanri needs: a lease that expires (SQS visibility timeout) and a conditional write (DynamoDB).
- **Recommendation (Part C):** a dedicated `kanri_claim_card` with an `assignee` label chosen by the caller and a lease expiry, plus a `kanri_release_card`; a `kanri_list_ready` that takes the done column as input; and only `assignee` and `parent` added to `kanri_search_cards`.

---

## Part A: does the race exist today?

### What `version` is and where it is checked

- `cardVersion` is a 53-bit hash of the card's id, number, name, description, type, priority, due date and its two flags, colour, tags, subtasks, `blockedBy` and `parent` (`agent/cards.ts:133-151`).
- It leaves out the card's column and position ("a hash of its own content, not its position, so moving a card keeps its version", `agent/cards.ts:127-132`) and its comments (`agent/tools/add-comment.ts:26-27`).
- It is compared in one place, `changeCard`: `if (cardVersion(found.card) !== version) throw staleVersion()` (`agent/writes.ts:45`). The error text is "card changed since you read it; call kanri_get_card and retry" (`:31`).
- `kanri_get_board` and `kanri_search_cards` summaries carry no version (`agent/cards.ts:75-90`). Only `kanri_get_card` does, per `agent/catalogue.ts:142-146`. **[Inferred]** from the summary shape; I did not read `get-card.ts`.

### What each tool does with a stale version

| Tool | Stale version | Changes the version? | Source |
|---|---|---|---|
| `kanri_move_card` | Rejected, but only if some other field changed | **No**: moving keeps it | `agent/tools/move-card.ts:26-27`, `agent/catalogue.ts:335` |
| `kanri_tag_card` | Rejected | Yes, when it actually adds the tag (tags are hashed, `agent/cards.ts:146`) | `agent/tools/tag-card.ts:35` |
| `kanri_update_card` | Rejected | Yes, when a hashed field changes. A patch that sets the same values leaves it unchanged | `agent/tools/update-card.ts:32,47-54` |
| `kanri_add_comment` | **No version at all**: always applies, appends | No | `agent/tools/add-comment.ts:28-31`, `agent/catalogue.ts:302` |

Two details matter for claiming:

- `kanri_tag_card` runs the version check first, then does nothing if the tag is already there (`agent/tools/tag-card.ts:39,44`: `has !== apply`, and `previous: {}` when equal). An agent that read the card after another agent tagged it gets a **success reply** that changed nothing.
- `kanri_move_card` into the column the card is already in, with no `position`, returns early in the store without touching the card (`stores/boards.ts:549`). The tool still replies success, with `previous.column` set to that same column (`agent/tools/move-card.ts:38-42`).

### Are requests serial?

- Rust relay: each helper connection is served by its own task, and within one connection each line is answered before the next is read (`src-tauri/src/agent_relay.rs:157,267-280`). Different connections run concurrently. Each running helper holds one connection (`:15-16`).
- Whether parallel subagents of one client share one helper process or start one each is not something I could establish from this repo **[Unverified]**. Either way, plan for concurrent requests.
- Webview: every request event gets its own handler call (`plugins/agentAccess.client.ts:38-41`). Nothing queues them. The handler is `async` (`agent/handler.ts:70`), so two requests can be in flight at once.
- Where they can interleave: only at `await` points. In `handler.ts` that is the wait for boards to load (`:72`, startup only) and the tool call itself (`:85`). In `changeCard`, lines 44-46 (find, compare, mutate) contain no `await`; the one `await` is `store.whenSaved()` at `:47`. `whenSaved` resolves after a debounced save, 100 ms after the last change (`stores/boards.ts:574-578,586-600`).
- Consequence **[Inferred]**: JavaScript runs each synchronous stretch to completion, so a second request can never see a half-applied change. It sees the first request's change as soon as that request reaches its `await`. Version comparison is therefore a correct compare-and-set **for the fields the version covers**.
- Side effect of that ordering: the store is changed before the save finishes. If the save then fails, the agent gets an error (`agent/handler.ts:86-90`) although the change stays in memory and is retried by the next autosave. The relay's timeout reply says the same ("The change may still have been applied", `agent/protocol.ts:63-64`). A claim tool has to be safe to repeat.

### Interleaving: two agents claim card #7 the documented way

Both previously ran `kanri_get_card` and hold version `V`. The card is in Todo.

1. Agent A: `kanri_move_card(7, V, inProgress)`. `changeCard` compares `V` to the current version: equal (`writes.ts:45`). `moveCard` moves it (`move-card.ts:42`). The version is still `V`. A awaits the save (`writes.ts:47`).
2. Agent B: the same call arrives while A waits. The card is now in In progress; its version is still `V`; the check passes.
3. `moveCard` returns early: same column, no position (`stores/boards.ts:549`). B's reply is success, `previous.column` = In progress.
4. Both call `kanri_add_comment("started")`. No version is needed (`add-comment.ts:28`), both succeed.
5. Both work on #7.

The tracker doc's "If the move fails because the version changed" (`docs/agents/issue-tracker-kanri.md:66`) does not cover this: nothing changed the version. The only hint is `previous.column`, which the doc never tells agents to check. **The race exists.** It needs no unlucky timing, only both agents reading before either writes, which is the normal case when subagents start together.

### A tag-based claim, for comparison

If the claim is `kanri_tag_card(7, V, claimed)`:

- Both read `V`. A tags it and the version becomes `V2` (tags are hashed). B's call with `V` is refused as stale. **Exclusive.**
- If B read after A's tag, B holds `V2`, the check passes, and the tool reports success without changing anything (`tag-card.ts:39,44`). B must notice the tag in its own read. Nothing makes it.
- A tag carries no owner and no expiry.

---

## Part B: prior art

### Jira Cloud REST

- Assign: `PUT /rest/api/3/issue/{issueIdOrKey}/assignee` "Assigns an issue to a user"; `accountId` `"-1"` means the project's default assignee and `null` unassigns. Needs the Assign Issues permission. **[Fetched]** from Atlassian's OpenAPI document, https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json (the developer.atlassian.com page is too long for the fetcher to reach this section).
- Transition: `POST .../transitions` "Performs an issue transition"; `GET .../transitions` returns the transitions allowed from the issue's current status (same document). A transition that is not allowed from the current status is not listed.
- Edit: `PUT /rest/api/3/issue/{issueIdOrKey}` takes `update` and `fields`; its parameters are `notifyUsers`, `overrideScreenSecurity`, `overrideEditableFlag`, `returnIssue` and `expand`. A search of the whole document for `If-Match` and `ETag` found nothing (same document).
- Does and does not guarantee: assignment is a plain overwrite. I found no conditional header, no version field and no "assign only if unassigned" option in the specification. I did not search Atlassian's separate documentation on concurrency. **[Unverified]** that no other mechanism exists.

### GitHub issue assignees

- https://docs.github.com/en/rest/issues/assignees **[Fetched]**: add-assignees "Adds up to 10 assignees to an issue"; "Users already assigned to an issue are not replaced"; "Only users with push access can add assignees to an issue. Assignees are silently ignored otherwise." A check endpoint returns 204 or 404 for "can be assigned".
- The page says nothing about ETags, `If-Match`, locking or simultaneous updates. Adding is a set union: two agents adding themselves both end up assignees. Assignment does not exclude anyone.

### Zoho Sprints

- The UI lets several users be assigned to one work item (https://help.zoho.com/portal/en/kb/zoho-sprints/faqs/sprint/articles/can-multiple-people-be-assigned-to-a-work-item-zs2) **[Search summary]**.
- The API reference (https://sprints.zoho.com/apidoc.html) returned only its title when fetched earlier (see the gap analysis, "Not verified"). **[Unverified]**: the API's assignee/owner field name, update semantics and any concurrency control. A second search this time returned only other Zoho products.

### Atlassian Rovo MCP server

- https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/ **[Fetched]**. Relevant Jira tools: `lookupJiraAccountId`, `listJiraIssueAssignableUsers`, `listJiraIssueTransitions`, `listJiraIssueChangelogs`, `editJiraIssue` ("only fields editable on that work item can be set"), `transitionJiraIssue` ("Transition an work item to a new status, and/or assign it to a sprint or backlog").
- No dedicated assign-to-user tool is listed; whether `editJiraIssue` sets the assignee is not stated. None of the tool descriptions mentions concurrency, versions or conflicts. There is no claim tool.

### MCP specification

- Annotations (schema, revision 2026-07-28, https://modelcontextprotocol.io/specification/2026-07-28/schema **[Fetched]**): "all properties in `ToolAnnotations` are hints", clients "should never make tool use decisions based on" them from untrusted servers.
  - `readOnlyHint`: "the tool does not modify its environment", default false.
  - `destructiveHint`: "may perform destructive updates"; false means "only additive updates"; meaningful only when not read-only; default true.
  - `idempotentHint`: "calling the tool repeatedly with the same arguments will have no additional effect on its environment"; meaningful only when not read-only; default false.
  - `openWorldHint`: default true.
- The tools page (https://modelcontextprotocol.io/specification/2026-07-28/server/tools **[Fetched]**) says nothing about concurrent calls, ordering or locking. Its "Stateful Tools" section (non-normative) advises explicit handles with a stated lifetime: "the server's retention policy should be stated in the creation tool's description" and an expired handle should return a tool error so "the model can recover". That fits a lease.
- Tasks (https://modelcontextprotocol.io/extensions/tasks/overview.md **[Fetched]**) are an optional extension for long-running operations with a `taskId`, polling and status values `working`, `input_required`, `completed`, `failed`, `cancelled`. It is about async results, not about which of several clients owns a piece of work. The page says nothing on claiming or multiple clients. Not a fit.
- Claude Code treats `readOnlyHint` calls as parallel-safe and may retry `idempotentHint` calls once after a dropped connection (https://code.claude.com/docs/en/mcp, as recorded in `docs/research/2026-12-17-agent-access.md:47`; not re-fetched today). A claim tool marked idempotent must therefore tolerate a retry.

### Lease and claim patterns

- **Amazon SQS visibility timeout** (https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html **[Fetched]**):
  - A received message "becomes temporarily invisible to other consumers"; default 30 seconds.
  - If it isn't deleted in time, including "application errors, crashes, or connectivity problems", it "becomes visible again" and "can then be retrieved by the same or a different consumer".
  - `ChangeMessageVisibility` extends or ends the timeout; a heartbeat is the recommended way to hold a long job. Maximum 12 hours from first receipt.
  - Does not guarantee: "no absolute guarantee that a message won't be delivered more than once during the visibility timeout period" (at-least-once). A slow consumer whose lease lapsed can still be working while a second consumer starts. Work must tolerate that.
- **DynamoDB conditional writes** (https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html **[Fetched]**):
  - "A conditional write succeeds only if the item attributes meet one or more expected conditions. Otherwise, it returns an error." Conditions are checked "against the most recently updated version of the item."
  - The page's example is two users updating one item: without a condition "Alice's earlier update is lost"; with `Price = :currval`, the second write fails.
  - A conditional write on the attribute being changed is idempotent: a retry after an unknown outcome applies only if the state is still the expected one.
  - Does not provide expiry: a condition succeeding once says nothing about the writer later vanishing.
- Neither source is a claim tool. Their guarantees are the two halves of what Kanri needs: exclusive acquire (conditional write) and recovery from a vanished holder (lease).

---

## Part C: design options (my proposal)

### What the sources and the code imply

- **[Inferred]** Exclusivity needs a check-and-set in one synchronous stretch in the handler, which Kanri already has (`agent/writes.ts:44-46`). It does not need a version if the claim is its own tool.
- **[Inferred]** A crash is not detectable from inside Kanri: the relay sees a closed connection (`agent_relay.rs:189-208`) but cannot tell which card the agent held. A lease with an expiry is the SQS answer and needs no liveness detection.
- Kanri has no concept of "in progress" or "done" (`agent/catalogue.ts:112-118`, `GLOSSARY.md`: "Workflow rules live here, not in Kanri").

### The claim: three options

| | (a) CAS on `assignee` through `kanri_update_card` | (b) `kanri_claim_card` with a lease | (c) Tag convention only |
|---|---|---|---|
| Exclusive acquire | Yes if `assignee` is in the version and agents pass the version they read | Yes, by a check inside the tool; no version needed | Only for agents that read before the tag was added; later readers get a silent no-op (`tag-card.ts:44`) |
| Overwrite protection | None for an agent holding a fresh version: `update_card` would overwrite another agent's assignee | Refuses when held by someone else and the lease is live | None |
| Crash recovery | Manual: someone clears the field | Automatic: expired lease counts as unclaimed | Manual |
| Identity | Free text in a field | Caller-supplied label, returned in conflicts | None |
| Renewal | Changes the version, so it can stale-fail the holder's own next write | Own call, outside the version | n/a |
| Schema cost | One field, in `cardVersion` | Two fields, kept out of `cardVersion` | None |
| Tool surface | None new, but `update_card` gets a field that behaves unlike the others | Two tools (claim, release) | None |

(a) is correct as CAS but gives the wrong semantics: a field setter should overwrite, a claim should refuse. (c) is today's convention with a known hole. **Recommend (b).** Keep a plain `assignee` in `kanri_update_card` out of scope for now, so claims cannot be overwritten by accident.

### Proposed claim shape

Card fields (optional, so old data needs nothing): `assignee?: string`, `claimedUntil?: Date | string`.

`kanri_claim_card` (additive-write semantics, defended below):

- Input: `cardNumber`; `assignee` (trimmed string, 1 to 50 characters, "a name that is unique to you for this piece of work, such as agent-3; your client name is shared by parallel agents"); `leaseMinutes` (int, 1 to 480, default 30); `columnId` (optional: move the card here in the same step, since Kanri has no "in progress" role).
- Behaviour, all in one synchronous stretch before any `await`:
  - No `assignee`, or `claimedUntil` in the past: set both, move if asked, reply success.
  - Held by the same `assignee`: extend the lease (this is the heartbeat), reply success.
  - Held by another `assignee` with a live lease: throw an `AgentError` naming the holder and `claimedUntil`, change nothing.
  - Then `await boards.whenSaved()`, like `changeCard`.
- Reply: `{ cardNumber, assignee, claimedUntil, version, previous: { assignee, claimedUntil, column? } }`, matching the "previous value" style of `agent/catalogue.ts:215,240,316`.
- Annotations: `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: true` (a repeat by the same holder only moves the expiry; the hint is advisory per the spec). Retries after a timeout are therefore safe.
- `kanri_release_card`: `{ cardNumber, assignee }`; clears the claim only if `assignee` matches, otherwise an error naming the holder. Never moves the card.
- Keep both fields out of `cardVersion` (`agent/cards.ts:133-151`), as comments are, so a heartbeat or another agent's claim never makes the holder's next write stale. Cost: a claim is not a version-checked change, which is fine because it has its own check. If the owner prefers them in the version, append them to the hashed array only when set, so unclaimed cards keep today's hash; adding a fixed element would change every card's version once on upgrade, which is harmless but would stale-fail any agent mid-task.
- Expose `assignee` and `claimedUntil` in `cardSummary` and `cardDetail` (`agent/cards.ts:75-107`), with `claimedUntil` as ISO from `isoDate` (`:32-36`). Treat an expired lease as unclaimed in replies by also returning `claimed: boolean`.
- Lease honesty: as with SQS, an agent that outlives its lease can still be working while another claims the card. Say so in the tool description and tell agents to renew while working.

### `kanri_list_ready`

Kanri cannot define ready by itself, because "done" and "ready-for-agent" are project rules (`docs/agents/issue-tracker-kanri.md:12-13,28,56-62`). So the project passes them in, and the tool does the repeated multi-call work.

"Ready" for this tool, precisely. A card is ready when all of these hold:

1. It is on the given board and is not a divider (`isDivider`, as in `search-cards.ts:80`).
2. It is not in the done column and not in the in-progress column.
3. If `readyTag` is given, it has that tag (matched by ID or name as in `search-cards.ts:63-74`).
4. It is not actively claimed: no `assignee`, or `claimedUntil` has passed.
5. Every number in its `blockedBy` belongs to a card that exists and sits in a done column. A blocker that no longer exists counts as not done (the tracker doc says to ask the user, `issue-tracker-kanri.md:60`). A blocker on another board is done when its column has the same title as the done column; this is a guess, see the open questions.
6. If `excludeParents` is true (default), it has no children (`boards.childrenOf`, as used in `agent/links.ts:56`): a spec card groups its tickets and is not itself work. A card's own `parent` does not make it not ready.

Proposed entry (same style as `agent/catalogue.ts:150-169`):

```ts
kanri_list_ready: {
  title: "List ready cards",
  description:
    "Lists the cards on one board that an agent can start now, lowest card number first: not in the done or in-progress column, " +
    "carrying readyTag if you give one, not claimed (or with an expired claim), and with every blockedBy card in the done column. " +
    "A blocker that was deleted counts as not done. Kanri doesn't know your project's columns, so you pass them: use the done and in-progress " +
    "columns from docs/agents/issue-tracker.md. Cards with children are left out unless excludeParents is false. " +
    "Claim the card you pick with kanri_claim_card; this tool only reads. Returns each card as kanri_search_cards does, plus its version, " +
    "and counts of the cards it left out and why.",
  input: z.strictObject({
    boardId: z.string().describe("The board's ID, from kanri_list_boards."),
    doneColumnId: z.string().describe("The column whose cards count as finished."),
    inProgressColumnId: z.string().optional().describe("A column of work already started; its cards are never ready."),
    readyTag: z.string().min(1).optional().describe("Only cards with this tag: a tag ID, or a tag name (ignoring case)."),
    excludeParents: z.boolean().optional().describe("Leave out cards that have child cards. Default: true."),
    limit: z.number().int().min(1).max(maxSearchPage).optional().describe(`Cards per page, at most ${maxSearchPage} (the default).`),
    cursor: z.string().optional().describe("The nextCursor of the previous page."),
  }),
  annotations: readOnly,
},
```

Output: `{ cards: [...cardSummary, board, column, version, assignee, claimedUntil], total, nextCursor, skipped: { blocked, claimed, parent, other } }`. `skipped.blocked` lets an agent report "nothing ready: 4 blocked by #12" instead of looping. Reuse `encodeCursor`/`decodeCursor` from `search-cards.ts:39-49` (move them to a shared file).

Why a separate tool and not `ready: true` on search: "ready" needs the done column, which is a parameter no other search filter has. Putting it in search would make `kanri_search_cards` the first tool with filters that fail without a companion filter.

### Extra search filters

| Filter | Verdict | Reason |
|---|---|---|
| `assignee` (a string, or `none`) | Add | Shows what each agent holds; needed to find stale claims. Cheap |
| `parent` (card number) | Add | The tracker's "children of the spec" (`issue-tracker-kanri.md:90`) without `kanri_get_card` plus a lookup per child |
| `tag`, `columnId`, `boardId` | Already there | `agent/catalogue.ts:158-160` |
| `hasOpenBlockers` / `blocked` | Skip in search | Needs "done", which search lacks; `kanri_list_ready` covers it |
| `updatedSince` | Skip | Cards have no timestamp. Only board `lastEdited` exists (`stores/boards.ts:478,490`). Needs a new per-card field, and no workflow in the notes needs it |

### Schema and migration, from CLAUDE.md

- `types/kanban-types.d.ts` (`Card`, `:72-92`): add `assignee?: string` and `claimedUntil?: Date | string` (dates come back from disk as strings).
- `types/json-schemas.ts` (`kanriCardSchema`, near `:92`): add both as `.optional()` with `.catch(undefined)`, like `parent`. Zod strips unknown keys, so without this a claim is lost on import and a lease never survives a backup. Decision: should a claim survive import at all? Probably not, see the open questions.
- No migration: both are optional and absent on old data. Only versions change, and only if the fields go into `cardVersion`.
- The "export/import key lists" in CLAUDE.md are for settings (`exportJSON`, `importFromKanriFull` in `pages/import.vue`). I did not read that file, so I can't say whether card fields need an entry there beyond the Zod schema **[Unverified]**.
- Also touch: `agent/cards.ts` (summary and detail), `agent/catalogue.ts`, `agent/tools/index.ts` (register tools), new files in `agent/tools/`, and the helper's tool count if anything hard-codes it **[Unverified]**.
- UI: nothing in this note covers the card editor. A person needs a way to see and clear a claim; I did not read the editor components.
- Docs: `docs/agents/issue-tracker-kanri.md` "Finding work" and "Claiming a card" (`:54-66`) and `GLOSSARY.md` (new terms: claim, lease, assignee) change with this.

### Open questions for the owner

1. Claim identity: caller-supplied label as proposed, or a server-issued `claimToken` returned by the claim and required on release and renewal (stronger, but agents must remember it)?
2. Default lease length and the maximum. 30 minutes and 8 hours are my placeholders; coding tasks vary a lot.
3. Should an expired claim be cleared (visible in history) or just ignored? Ignoring is simpler; clearing needs a timer or a sweep on read.
4. Should a person see and clear a claim in the card UI, and should a user's manual move of a claimed card release it?
5. Should `assignee` also be a free-form field for people (a plain setter in `kanri_update_card`)? That brings back the overwrite risk from option (a).
6. Cross-board blockers: "same column title as done" is a guess. Alternatives: a `done` flag per column (the gap analysis's column roles item, rec 4), which would also remove `doneColumnId` from this tool's input.
7. Does a parent card count as ready work? I default to no.
8. Should claim and move be one call (`columnId`), or does the tracker doc keep them separate? One call removes a crash window between them.
9. Should claims survive export and import, or be stripped on import?
10. Should `kanri_claim_card` be capped (for example, one live claim per `assignee`) to limit how many cards one agent can hold?
11. Whether to keep `version` out of claim and renew calls (proposed) or require it.

---

## Not verified

- Whether parallel subagents of one MCP client share a helper process or each start one: not determined from this repo.
- Zoho Sprints API assignee field and concurrency behaviour: not found; the Zoho UI claim on multiple assignees is from a search summary.
- Jira: that no concurrency mechanism exists anywhere. I only searched the REST OpenAPI document for `If-Match` and `ETag`.
- Atlassian's `editJiraIssue` may set the assignee; the tools page doesn't say.
- `kanri_get_card` replying with the version was taken from the catalogue text (`agent/catalogue.ts:142-146`), not from `agent/tools/get-card.ts`.
- `pages/import.vue`, `utils/exportBoard.ts` and the card editor components were not read.
- Nothing here was run. The interleaving in Part A is derived from reading the code and not reproduced by a test.

## Sources

External (all fetched 2026-12-18 unless noted)

- https://dac-static.atlassian.com/cloud/jira/platform/swagger-v3.v3.json
- https://docs.github.com/en/rest/issues/assignees
- https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/
- https://modelcontextprotocol.io/specification/2026-07-28/server/tools
- https://modelcontextprotocol.io/specification/2026-07-28/schema
- https://modelcontextprotocol.io/extensions/tasks/overview.md
- https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
- https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/WorkingWithItems.html
- https://help.zoho.com/portal/en/kb/zoho-sprints/faqs/sprint/articles/can-multiple-people-be-assigned-to-a-work-item-zs2 (search summary)
- https://code.claude.com/docs/en/mcp (via `docs/research/2026-12-17-agent-access.md`, not re-fetched)

Kanri (this repo)

- `agent/catalogue.ts`, `agent/writes.ts`, `agent/cards.ts`, `agent/handler.ts`, `agent/protocol.ts`, `agent/links.ts`, `agent/tools/{move-card,update-card,tag-card,add-comment,search-cards}.ts`, `stores/boards.ts`, `plugins/agentAccess.client.ts`, `src-tauri/src/agent_relay.rs`, `types/kanban-types.d.ts`, `types/json-schemas.ts`, `docs/agents/issue-tracker-kanri.md`, `docs/agents/triage-labels.md`, `GLOSSARY.md`, `docs/adr/0001-agent-access-through-a-stdio-helper-and-unix-socket.md`, `CLAUDE.md`
