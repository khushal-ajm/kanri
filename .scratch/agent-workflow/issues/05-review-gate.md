<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 05: Agents submit work for review with evidence

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** kanri_submit_for_review is the only way an agent gets a card into Review, and it requires evidence: passing tests, a commit or PR, and for bugs a regression test with its failing output. I see the evidence in the card editor; when I send a card back I can say what's missing.

**Blocked by:** 01, 02, 03.

**Status:** needs-triage

- [ ] `evidence` and `review` on cards (types, schema, export and import, version, reads).
- [ ] `kanri_submit_for_review` validates the evidence rules in the spec (tests with at least 1 passed and 0 failed; a commit or a PR link; Bug cards need a regression test with failing output, at most 4,000 characters; all subtasks finished), with an error per rule. It applies to quick cards too.
- [ ] On success it moves the card to the end of Review, stores the evidence (the previous evidence is returned), clears `review`, replies after save, and is not idempotent.
- [ ] It refuses on a board with no Review column, telling the agent to ask the user.
- [ ] The card editor shows an Evidence section; superseded evidence is marked.
- [ ] Moving a card out of Review to any column but Done asks "What's missing?" (optional) and sets `review`; `kanri_get_card` returns it.
- [ ] Handler tests and Playwright tests cover the above.
