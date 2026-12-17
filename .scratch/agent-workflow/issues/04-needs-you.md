<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 04: Agents can flag a card as needing me

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** kanri_flag_blocked moves a card to the board's Needs you column with a reason and a question, which I see on the card and in the editor. When I move the card out, I can answer, and the blocker stays as a resolved note.

**Blocked by:** 01, 02 (the version hash), 03.

**Status:** needs-triage

- [ ] `blocker` on cards (types, schema, export and import, version, reads).
- [ ] `kanri_flag_blocked` takes the card number, version, reason (`spec-wrong`, `cant-reproduce`, `missing-access`, `other`) and question (1–2,000 characters); it moves the card to the end of Needs you, stores the blocker, replies after save with previous values, and is not idempotent.
- [ ] It refuses on a board with no Needs you column, telling the agent to stop and ask the user in its session.
- [ ] Cards in Needs you show the reason and question on the board and in the editor.
- [ ] Moving a card out of Needs you offers an optional answer; the blocker becomes resolved, with the answer, and `kanri_get_card` returns it.
- [ ] Handler tests and Playwright tests cover the above.
