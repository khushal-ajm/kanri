<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 08: An agent changes and moves cards, and the open card editor stays correct

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** An agent can change a card's fields and move it between columns of its board, safely: the change is refused if the card changed since the agent read it, and the response reports what was overwritten. If I have that card open in the card editor at the time, the editor shows the agent's change and my own edits keep working.

**Blocked by:** 01 (Kanri can wait for a save to finish, and every card has an ID), 06 (An agent reads boards and cards, and searches them).

**Status:** resolved

- [ ] `kanri_update_card` takes a card number, a version and a partial patch of name, card type, priority, due date, due-date-done and colour; `null` clears a field.
- [ ] `kanri_move_card` takes a card number, a version, a column on the same board and an optional position (default: end). Moving to another board is rejected.
- [ ] A version mismatch writes nothing and returns "card changed since you read it; call kanri_get_card and retry".
- [ ] Every response includes the new version and the previous value of each changed field.
- [ ] Renaming a card to the divider name, or to an empty name, is rejected; the input limits from ticket 07 apply.
- [ ] Both tools reply only once the change is saved.
- [ ] Card editor: the name field shows a rename made while the editor is open, and clicking out of it without typing does not revert the rename.
- [ ] Card editor: after the open card is moved to another column, my edits in the editor still save to the card.
- [ ] The Playwright Tauri stub can deliver an agent request into the page the way the relay does.
- [ ] Handler tests cover patches, clearing, moves, version mismatch and previous values; Playwright tests cover rename-while-open and move-while-open.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
