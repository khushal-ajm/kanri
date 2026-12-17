<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 02: Cards carry context and a quick flag

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** Cards gain optional spec path, source link, relevant files and a quick flag, editable in the card editor and shown on reads. Agents creating a non-quick card must give context and acceptance criteria.

**Blocked by:** None (can start immediately).

**Status:** needs-triage

- [ ] `quick`, `specPath`, `sourceUrl`, `files` on cards, in the types and import schema, normalised in responses and included in the card version.
- [ ] The card editor edits them; a quick card shows a "Quick" badge on the board, using theme colours.
- [ ] `kanri_get_card` returns them; `kanri_search_cards` filters by `quick`.
- [ ] `kanri_create_card` and `kanri_update_card` accept them, with the limits in the spec; `kanri_create_card` accepts `subtasks: string[]`.
- [ ] `kanri_create_card` refuses a non-quick card without (`specPath` or `sourceUrl`) and at least one subtask, with an error saying what is needed; the UI never refuses.
- [ ] Export and import keep the new fields.
- [ ] Handler tests and Playwright tests cover the above.
