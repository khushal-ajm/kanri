<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 12: Manual smoke test and docs

Spec: `.scratch/agent-access/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** A person verifies the parts of agent access that automated tests cannot reach, against a real Kanri and real clients, and the project docs describe the feature.

**Blocked by:** 01 to 11 (all other tickets).

**Status:** ready-for-human

- [ ] The socket is readable and writable only by the owning user.
- [ ] An installed Kanri and `pnpm tauri dev` use separate sockets, and `KANRI_SOCKET` selects the dev build.
- [ ] A change made by an agent is on disk when the tool replies (quit Kanri right after a reply and check the change survived).
- [ ] With Kanri's window hidden, tool calls still reply promptly and changes still save.
- [ ] Quitting Kanri mid-request gives the agent an error, not a hang.
- [ ] Each tool has been exercised from a real Claude Code session, and the read and write tools from a real Cursor session, noting how Cursor behaves when Kanri is closed or reopened and which protocol revision it negotiates.
- [ ] Any finding that contradicts the spec is recorded on this ticket under Comments.
- [ ] CLAUDE.md's test section is corrected (tests run with `pnpm test` and `pnpm test:e2e`) and gains a short agent access section: the three parts, the shared catalogue, and the rule that agent writes go through the boards store.

## Comments

- 2026-12-17: The CLAUDE.md part (test section corrected; agent access section added) was done on `agent-access` in the review fixes. The manual checks above remain for a human.
