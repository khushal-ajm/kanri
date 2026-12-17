<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 02: Import and export keep every card field

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** Exporting my data and importing it again loses nothing. Today the import schema is behind the card and board types, so the due-date relative and completed flags and the board creation date are silently dropped on import.

**Blocked by:** None (can start immediately).

**Status:** resolved

- [ ] The import schema includes the due-date relative flag, the due-date completed flag and the board creation date.
- [ ] The schema's card and board shapes match the card and board types field for field.
- [ ] Exporting all data and importing it again produces the same boards, including those fields.
- [ ] Importing a single board keeps those fields too.
- [ ] Old exports without those fields still import.
- [ ] Schema tests and a Playwright export/import test cover the round trip.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
