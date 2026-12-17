<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 10: An agent manages subtasks and tags on cards

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** An agent can break a card down into subtasks and record progress on them, and can apply or remove the board's existing tags on a card. It cannot delete a subtask or create a tag.

**Blocked by:** 01 (Kanri can wait for a save to finish, and every card has an ID), 06 (An agent reads boards and cards, and searches them).

**Status:** resolved

- [ ] `kanri_add_subtask` adds a subtask by name to a card.
- [ ] `kanri_update_subtask` renames a subtask and/or sets it finished or not, addressed by the subtask ID that reads return.
- [ ] `kanri_tag_card` applies one of the board's existing tags by tag ID; `kanri_untag_card` removes it from the card, leaving the tag on the board.
- [ ] No tool deletes a subtask or creates a tag, and an unknown subtask or tag ID returns an error naming it.
- [ ] The version check, previous values, name limits and save-before-reply behaviour apply to all four tools.
- [ ] Changes appear in the open UI immediately, including in an open card editor.
- [ ] Handler tests cover each tool, unknown IDs and the version check.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
