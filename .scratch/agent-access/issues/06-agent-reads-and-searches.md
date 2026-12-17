<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 06: An agent reads boards and cards, and searches them

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** An agent can see the state of my work: one board's columns, tags and card summaries; one card in full by its card number; and a search across all boards. Responses stay small enough to use and always pair IDs with names.

**Blocked by:** 03 (Every card has a card number), 05 (Tracer bullet: an agent lists my boards).

**Status:** resolved

- [ ] `kanri_get_board` returns columns, the board's tags and, per card, its number, name, card type, priority, due date, tag names, subtask progress and a divider flag; no descriptions.
- [ ] `kanri_get_board` on a board with more than 300 cards returns an error telling the agent to use `kanri_search_cards`.
- [ ] `kanri_get_card` takes a card number and returns the full card: description as Markdown, subtasks, tags, board and column (IDs and names), and a version.
- [ ] The version is a hash of the card's own content, not its position, so it changes when any field changes and only then.
- [ ] HTML descriptions convert to Markdown, covering the formatting the description editor supports.
- [ ] `kanri_search_cards` filters by text, board, column, tag, card type, priority and due-date range, returns at most 50 results per page, and returns a cursor when more exist.
- [ ] Every response includes every card field, normalised for old data that lacks some.
- [ ] Unknown card numbers, boards and columns return an error naming what was not found and how to find it.
- [ ] All three tools are marked read-only and return structured content plus a JSON text copy.
- [ ] Handler tests cover each tool, the size limits, pagination, dividers, old data and Markdown conversion.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
