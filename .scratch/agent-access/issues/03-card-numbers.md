<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 03: Every card has a card number

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`. See `docs/adr/0002-card-numbers-are-one-global-sequence.md`.

**What to build:** Every card has a short, permanent card number such as `#142`, shown on the card and in the card editor, so that I can refer to a card when talking to an agent. Numbers come from one sequence shared by all boards and are never reused.

**Blocked by:** 01 (Kanri can wait for a save to finish, and every card has an ID), 02 (Import and export keep every card field).

**Status:** resolved

- [ ] Cards have an optional card number, and a global counter is persisted alongside the boards.
- [ ] On the first load after this ships, every card without a number gets one, ordered by board creation date (oldest first), then column order, then position in the column.
- [ ] Every new card, through any path (new card, duplicate, move), keeps or receives a number; a new card takes the next number.
- [ ] The counter never goes down, and deleting a card never frees its number.
- [ ] Moving a card to another board keeps its number.
- [ ] Imported cards always receive fresh numbers, so they never collide with existing ones.
- [ ] Export includes card numbers and the counter; import validates them.
- [ ] The card shows `#N` and the card editor shows it too, using theme colours.
- [ ] Dividers are not numbered and do not show a number.
- [ ] Store tests cover assignment, backfill order and import renumbering; Playwright tests cover the number on screen.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
