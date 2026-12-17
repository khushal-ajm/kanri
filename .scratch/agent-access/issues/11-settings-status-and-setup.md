<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 11: Settings shows connection status and setup to copy

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** The agent access section in Settings tells me whether an agent is connected, and gives me the exact Claude Code command and Cursor snippet to copy, with the real path to the helper program filled in. Agents get a distinct message when agent access is switched off rather than Kanri being closed.

**Blocked by:** 05 (Tracer bullet: an agent lists my boards).

**Status:** resolved

- [ ] Settings shows whether an agent is connected right now, updating live.
- [ ] Settings shows a copyable `claude mcp add --scope user …` command and a copyable Cursor configuration snippet for the user-wide Cursor config, both with the helper's real path.
- [ ] Each has a copy button.
- [ ] The agent access section is hidden on Windows.
- [ ] When agent access is off, the helper reports "agent access is turned off in Kanri's Settings"; when Kanri is closed, it reports "Kanri isn't running". If telling these apart proves unreliable, one combined message is acceptable and the ticket notes why.
- [ ] All new strings are in the English locale and use theme colours.
- [ ] Playwright tests cover the section's states and copy buttons; helper tests cover the two messages.

## Comments

- 2026-12-17: Implemented and merged into the `agent-access` integration branch (final merge f20b54f, after code-review fixes).
