<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 01: Kanri can wait for a save to finish, and every card has an ID

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** A preparatory refactor for agent access. Code that changes boards can wait until that change has been written to disk, which agent tools need in order to reply only once a change is saved. And every card has an internal ID as soon as Kanri has loaded, including cards on boards that have never been opened, so that every card can be addressed.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] The boards store offers a way to wait for the next save of the boards to complete, which resolves after the data has been written and rejects if saving fails.
- [ ] Several changes made close together can all wait on the same save.
- [ ] On load, every card without an internal ID is given one, on every board, whether or not the board has been opened.
- [ ] Cards that already have an ID keep it.
- [ ] Existing autosave behaviour is unchanged for the UI.
- [ ] Store tests cover waiting for a save and the ID backfill.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
