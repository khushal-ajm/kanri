<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 01: Cards can be blocked by other cards and have a parent

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** `blockedBy` and `parent` card fields, set by agents and in the card editor, validated in the boards store, shown in reads, in the editor and on the board.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] Fields in the types and Zod schemas; survive export and import.
- [ ] Store actions enforce the link rules: no self, divider or missing card; no blocked-by loop; one level of parents.
- [ ] `kanri_create_card` and `kanri_update_card` accept the fields; they are in the version.
- [ ] `kanri_get_card` returns blockedBy, parent and children with number, name, board and column, or deleted; summaries return numbers.
- [ ] Card editor edits both links and clicks through; a parent lists its children with their columns; the board shows a marker.
- [ ] Store, handler and Playwright tests cover the above.

## Comments

- Implemented in a833cea (merged 544f6c1), review fixes in 856b546.
- No `kanri_list_cards` tool exists; link numbers are in `kanri_get_board` and `kanri_search_cards` summaries.
- Import now numbers cards at import time and rewrites links. A full import keeps links to cards outside the file (they read as deleted, and new numbers start above them); a single-board import drops them, since old numbers could match unrelated cards. This departs from story 5 for single-board import.
- A link to a card deleted since can be kept when links are set again; a deleted card can't be newly linked.
- Renaming an already-linked card into a divider is not guarded.
