<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 02: Agents can create tags

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** `kanri_create_tag`, which adds a tag to a board, or returns the existing one with the same name.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] Takes boardId, name (1–50 characters, trimmed) and an optional colour from the tag editor's set.
- [ ] Same name, ignoring case and surrounding spaces, returns the existing tag with `created: false`.
- [ ] The `kanri_tag_card` description no longer says agents can't create tags.
- [ ] Handler tests cover create, duplicate, bad board and bad colour.

## Comments

- Implemented in c61e7fe.
- The tag editor uses a free colour picker, so there is no fixed set: `kanri_create_tag` accepts any `#rrggbb` (stored lowercase).
