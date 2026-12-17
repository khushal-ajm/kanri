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
