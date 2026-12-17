<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 09: An agent edits descriptions, and the open description editor stays correct

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** An agent can replace a card's description or append notes to it, in Markdown. If I have that card open, the description editor shows the new text instead of saving my stale copy over it.

**Blocked by:** 01 (Kanri can wait for a save to finish, and every card has an ID), 06 (An agent reads boards and cards, and searches them).

**Status:** resolved

- [ ] `kanri_set_description` takes a card number, a version, a mode (`replace` or `append`) and Markdown.
- [ ] Markdown converts to the HTML the description editor stores, covering the formatting it supports; append adds new paragraphs at the end.
- [ ] The version check, previous value (the old description as Markdown), 50,000-character limit and save-before-reply behaviour apply.
- [ ] Description editor: when the description changes from outside while the editor is open and I am not typing, the editor shows the new text.
- [ ] Description editor: my next edit after an outside change does not overwrite that change with stale text.
- [ ] Handler tests cover replace, append, Markdown round trips and limits; a Playwright test covers a description change while the card is open.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
