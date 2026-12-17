<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 03: Agents can't move cards into, out of, or within protected columns

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** One rule in the agent request handler: agents can read cards in Review, Needs you and Done but not change them, can't move or create cards into them with the ordinary tools, and can't move cards out of them.

**Blocked by:** 01 (Columns can be marked Review, Needs you or Done).

**Status:** needs-triage

- [ ] Every tool that changes a card refuses when the card is in a protected column, naming the column and saying only the user can change it; nothing is written.
- [ ] `kanri_move_card` refuses a protected target and a protected source.
- [ ] `kanri_create_card` refuses a protected target column.
- [ ] The rule lives in one place that every changing tool passes through, so a new tool can't skip it.
- [ ] Handler tests cover each changing tool against each role.
