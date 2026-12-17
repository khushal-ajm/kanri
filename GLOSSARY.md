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

**Tag**:
A labelled, coloured marker defined once on a board and applied to any of that board's cards.
_Avoid_: Label, category

### Agent access

**Agent**:
An AI coding assistant, such as Claude Code or Cursor, acting on the user's behalf through agent access.
_Avoid_: Bot, AI, assistant

**Agent access**:
The user's opt-in permission for agents to read and change cards while Kanri is open, without ever deleting anything.
_Avoid_: API, integration, MCP

### Agent workflow

**Column role**:
A column's part in the agent workflow: Review, Needs you or Done. A board has at most one column of each role.
_Avoid_: Status, stage, lane type

**Protected column**:
A column with a role. Agents can read its cards but not change them, and only special tools move cards into it.
_Avoid_: Locked column, read-only column

**Evidence**:
What an agent hands in with a card it says is done: the passing test run, the commit or PR, and, for a Bug, the failing regression test.
_Avoid_: Proof, report

**Review gate**:
The rule that an agent can put a card into Review only with evidence, and that only the user moves it on.
_Avoid_: Approval, sign-off

**Blocker**:
An agent's note, on a card in Needs you, saying why it stopped and what it needs from the user.
_Avoid_: Impediment, issue

**Quick card**:
A card in the fast lane, which an agent picks up without a spec but which still passes the review gate.
_Avoid_: Small task, chore, fast-track card
