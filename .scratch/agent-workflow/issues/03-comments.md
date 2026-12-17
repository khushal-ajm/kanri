<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 03: Cards have comments from the user and agents

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** Markdown comments on cards. Agents add them with `kanri_add_comment` and read them in `kanri_get_card`; I add, edit and delete them in the card editor. Each comment shows its author, with agents named by their MCP client.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] `comments` in the types and Zod schemas; survive export and import.
- [ ] `kanri_add_comment` (no version; comments are not in the version hash); `kanri_get_card` returns comments oldest first.
- [ ] The helper forwards the MCP client name; the handler stores it as `agentName`.
- [ ] Card editor: comment list with author and time, rendered Markdown without raw HTML; add, edit, delete.
- [ ] A comment count on the board card.
- [ ] Handler, helper and Playwright tests cover the above.

## Comments

- Implemented in 9dcc80e (merged eeab981), review fixes in 856b546.
- The user can edit only their own comments, and delete any comment after a confirmation.
- Links and images in comments render as plain text, as in card descriptions.
- Comments are not copied when a card is duplicated. Agent client names are trimmed to 100 characters.
