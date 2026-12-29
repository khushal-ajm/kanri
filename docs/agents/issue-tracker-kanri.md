<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Issue tracker: Kanri

<!-- Template. Copy this file to your project as docs/agents/issue-tracker.md, fill in the <placeholders>, and change any rule to suit the project. Kanri enforces none of them. -->

Issues and specs for this project live as cards on a Kanri board, reached through the `kanri_*` MCP tools. Kanri must be open with agent access on; if a tool says Kanri isn't running, ask the user to open it.

Kanri has no workflow of its own. The rules below are this project's.

## Setup

- **Board**: `<board title>` (ID `<board id>`, from `kanri_list_boards`).
- **Done column**: `<Done>`. A card is done when it is in this column, and only then.
- **In-progress column**: `<Work in progress>`.
- A ticket is referred to by its card number, such as `#142`.

## Triage tags

| Role in the skills | Tag on the board  | Meaning                              |
| ------------------ | ----------------- | ------------------------------------ |
| `needs-triage`     | `needs-triage`    | The user needs to evaluate this card |
| `needs-info`       | `needs-info`      | Waiting on the user for information  |
| `ready-for-agent`  | `ready-for-agent` | Fully specified, ready for an agent  |
| `ready-for-human`  | `ready-for-human` | Needs a person to implement it       |
| `wontfix`          | `wontfix`         | Will not be actioned                 |

Before applying a tag, call `kanri_create_tag` with the board ID and the tag name. It returns the existing tag if there is one, so call it every time, then pass its ID to `kanri_tag_card`. Remove a role tag that no longer applies with `kanri_untag_card`.

## When a skill says "publish to the issue tracker"

For a spec with tickets:

1. Create the **parent card** with `kanri_create_card` in `<Backlog>`: the spec's title as the name, and in the description the spec's path in the repo and a short summary.
2. Create one card per ticket, in order, with `parent` set to the spec card's number. In the description: what to build, the spec path, and the files most relevant to the ticket.
3. Set `blockedBy` to the card numbers of the tickets it waits on. Create the blockers first so their numbers exist.
4. Add each acceptance criterion as a subtask with `kanri_add_subtask`.
5. Tag each ticket with its triage role.

A single issue or bug is one card with no parent. A bug from another tracker (Zoho, Jira) keeps the original link and ID in its description.

## When a skill says "fetch the relevant ticket"

Call `kanri_get_card` with the card number. It returns the description, subtasks, tags, comments, links (with each linked card's column) and the version that later changes need. Read the parent card too when the ticket has one.

## Comments

Where a skill appends to a `## Comments` section, call `kanri_add_comment` instead. Comments can't be edited or deleted by agents, so never repeat a call that succeeded, and never rewrite the description to hold conversation.

## Journey: feedback and deployments

`kanri_get_card` also returns the card's `journey`. Its unfinished `feedback` is work the user wants done: read it before starting.

After a deployment has succeeded, call `kanri_record_deployment` for each card it contains, with the environment's name. Don't record a deployment that is only planned or still running, and don't use an "on <environment>" tag for it as well.

## Finding work: the frontier

A card is on the frontier when it:

- has the `ready-for-agent` tag;
- is not in the done or in-progress column;
- has every `blockedBy` card in the done column. A blocker reported as `deleted: true` is not done: ask the user.

To find it, call `kanri_get_board` (each card's summary lists `blockedBy` numbers; the board shows which column every card is in), or `kanri_search_cards` with `tag: "ready-for-agent"` on large boards, then `kanri_get_card` for blockers on other boards. Lowest card number first.

## Claiming a card

Before any work: read the card, move it to the in-progress column with `kanri_move_card`, and add a comment saying you've started. If the move fails because the version changed, read the card again; if another agent has claimed it, pick another card.

## Finishing a card

Add one comment with the evidence, then move the card to the done column. Attach screenshots, recordings and logs with `attachments` on that comment.

The evidence:

- the tests run, with the command and pass/fail counts;
- the commit hash or PR link;
- for a bug, the regression test and its failing output from before the fix;
- anything left undone or changed from the spec.

Tick the subtasks that are met with `kanri_update_subtask`.

## When stuck

Add a comment with the question and what you have tried, tag the card `needs-info`, remove `ready-for-agent`, and stop work on it. Asking is always acceptable; guessing is not. The user answers in a comment.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a parent card; each **child** ticket is a card with that parent.

- **Map**: a parent card whose description holds the Notes / Decisions-so-far / Fog body. Update it with `kanri_set_description`.
- **Child ticket**: a card with `parent` set to the map's number and the question in its description. A tag records the ticket type: `research`, `prototype`, `grilling` or `task`, created with `kanri_create_tag` like the triage tags.
- **Blocking**: `blockedBy` on the child. A child is unblocked when every blocker is resolved.
- **Frontier**: the map's `children` from `kanri_get_card` that are not claimed, not resolved and unblocked; lowest card number first.
- **Claim**: as above, move to the in-progress column before any work.
- **Resolve**: add the answer as a comment, move the card to the done column, then append a context pointer (gist and `#N`) to the map's Decisions-so-far: read the map, then `kanri_set_description` in replace mode with the pointer added.
