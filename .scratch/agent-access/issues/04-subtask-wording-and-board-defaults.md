<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 04: Subtask wording and the new board defaults

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** Checklist entries inside a card are called "Subtasks" everywhere in the UI, so that they are never confused with the Task card type. The New board form starts with the columns Backlog, Todo, Work in progress and Done.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] Every English UI string that refers to a checklist entry says "subtask" instead of "task" (title, add button, placeholder, progress, rename, delete).
- [ ] The Task card type keeps its name.
- [ ] Stored data keeps its current field names; nothing is migrated.
- [ ] Other locales keep their interpolation placeholders unchanged.
- [ ] The New board form's default columns are Backlog, Todo, Work in progress, Done.
- [ ] The "with examples" option still works.
- [ ] Playwright tests cover the new wording and the default columns.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
