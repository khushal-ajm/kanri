<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Kanri

An offline-first Kanban app: a person organises work as cards on boards, and AI coding agents can read and change those cards while the app is open.

## Language

### Boards

**Board**:
A named Kanban board made of an ordered set of columns.
_Avoid_: Project, workspace

**Column**:
A named, ordered lane on a board that holds cards.
_Avoid_: List, lane, status

**Card**:
A single unit of work on a board, sitting in exactly one column.
_Avoid_: Item, ticket, issue, task

**Divider**:
A separator line in a column, which looks like a card but holds no work and is not counted as one.
_Avoid_: Separator card, divider card

**Card number**:
A card's short, permanent number, shown as `#142`, unique across all boards and never reused.
_Avoid_: Card ID, key, ticket number

**Card type**:
The kind of work a card holds: Story, Task or Bug.
_Avoid_: Category, kind

**Subtask**:
A checklist entry inside a card, which is either finished or not.
_Avoid_: Task, todo, checklist item

**Attachment**:
A file or web link on a card, added to the card itself or with one of its comments. Kanri keeps its own copy of a file.
_Avoid_: Upload, asset, document

**Cover**:
The attached image shown at the top of a card on the board. Only the user chooses it.
_Avoid_: Thumbnail, banner

**Tag**:
A labelled, coloured marker defined once on a board and applied to any of that board's cards.
_Avoid_: Label, category

**Filter**:
The text and conditions that decide which cards of one board are shown. It hides the others and never moves or changes a card.
_Avoid_: Search (search finds cards on every board), view

**Condition**:
One part of a filter: a field, its chosen values, and whether a card must have them or must not. Shown as a chip.
_Avoid_: Rule, criterion

**Saved filter**:
A filter the user named, kept on its board and exported with it.
_Avoid_: View, preset

### Journey

**My journey**:
The page that shows the user's cards from every board as one route: the finished ones, then the ones ahead.
_Avoid_: Roadmap, timeline

**Step**:
One stage of a card's journey, which is done, not needed or still to do. A board uses the built-in steps, from Decide to Confirm, or its own. A step the user has not set is read from the card's column and tags.
_Avoid_: Stage, phase, status

**Point**:
A thing to do within one step of a card's journey, such as a piece of feedback.
_Avoid_: Subtask (a subtask belongs to the whole card)

**Environment**:
A place a board's work is deployed to, such as Dev, Stage or Production. Each board has its own, in order, and they make up the Release step.
_Avoid_: Server, stage (Stage is the name of one environment)

**Deployment**:
The user's or an agent's record that a card reached an environment, and when. A tag such as "on dev" also counts, without a date. Kanri does not detect deployments.
_Avoid_: Release (the step), rollout

### Agent access

**Agent**:
An AI coding assistant, such as Claude Code or Cursor, acting on the user's behalf through agent access.
_Avoid_: Bot, AI, assistant

**Agent access**:
The user's opt-in permission for agents to read and change cards while Kanri is open, without ever deleting anything.
_Avoid_: API, integration, MCP

### Agent workflow

**Blocked by**:
A card's link to the cards that must be finished before it can be worked on. What counts as finished is up to the project.
_Avoid_: Depends on, dependency, prerequisite

**Parent card**:
A card that groups other cards, its **child cards**, such as a spec and its tickets. One level deep only.
_Avoid_: Epic, subcard, subtask (a subtask is a checklist item inside a card)

**Comment**:
A Markdown note on a card from the user or an agent, shown with its author. Agents can add comments but not edit or delete them.
_Avoid_: Note, message, reply

**Tracker template**:
`docs/agents/issue-tracker-kanri.md`: a project's rules for using Kanri as its issue tracker. Workflow rules live here, not in Kanri.
_Avoid_: Workflow config, agent guide
