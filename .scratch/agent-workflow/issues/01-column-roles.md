<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 01: Columns can be marked Review, Needs you or Done

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** Columns gain an optional role (review, blocked, done), set in the column's settings, at most one per role per board, shown on screen. New boards, from the form or kanri_create_board without column titles, start with Backlog, Todo, Work in progress, Needs you, Review, Done with roles set.

**Blocked by:** None (can start immediately).

**Status:** needs-triage

- [ ] `role?: "review" | "blocked" | "done"` on columns, in the types and the import schema; survives export and import.
- [ ] The column settings set and clear a role; giving a role to a second column moves it from the first.
- [ ] Protected columns show their role ("Review", "Needs you", "Done") using theme colours.
- [ ] `utils/boardDefaults.ts` defaults to the six columns with roles; the "with examples" option still works.
- [ ] Reads (`kanri_list_boards`, `kanri_get_board`, `kanri_get_card`) return each column's role.
- [ ] Boards without roles behave as before.
- [ ] Handler tests and Playwright tests cover the above.
