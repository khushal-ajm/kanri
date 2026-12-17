<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 01: Cards can be blocked by other cards and have a parent

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** `blockedBy` and `parent` card fields, set by agents and in the card editor, validated in the boards store, shown in reads, in the editor and on the board.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Fields in the types and Zod schemas; survive export and import.
- [ ] Store actions enforce the link rules: no self, divider or missing card; no blocked-by loop; one level of parents.
- [ ] `kanri_create_card` and `kanri_update_card` accept the fields; they are in the version.
- [ ] `kanri_get_card` returns blockedBy, parent and children with number, name, board and column, or deleted; summaries return numbers.
- [ ] Card editor edits both links and clicks through; a parent lists its children with their columns; the board shows a marker.
- [ ] Store, handler and Playwright tests cover the above.
