<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 07: An agent creates boards and cards

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** An agent can set up a new board and record new work as cards. A new board without column titles gets Backlog, Todo, Work in progress and Done. A new card's card number comes back in the response, and the tool replies only once the change is saved to disk.

**Blocked by:** 01 (Kanri can wait for a save to finish, and every card has an ID), 04 (Subtask wording and the new board defaults), 06 (An agent reads boards and cards, and searches them).

**Status:** resolved

- [ ] `kanri_create_board` takes a title and optional column titles; without columns it uses Backlog, Todo, Work in progress, Done. It never adds example cards.
- [ ] `kanri_create_card` takes a board, a column, a name and optional fields (card type, priority, due date, colour, description in Markdown), and returns the card's number and version.
- [ ] Names are trimmed and must be 1 to 500 characters; descriptions are at most 50,000 characters; dates are ISO 8601. Invalid values are rejected with an error stating what is allowed, never silently dropped.
- [ ] A card cannot be created with the divider name.
- [ ] Both tools reply only after the change has been saved to disk, and are not marked idempotent.
- [ ] Created boards and cards appear in the open UI immediately and look exactly like ones I create.
- [ ] Handler tests cover defaults, every validation error, and the save-before-reply behaviour.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
