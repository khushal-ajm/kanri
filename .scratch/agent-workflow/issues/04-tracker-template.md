<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 04: A tracker template and server instructions

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** `docs/agents/issue-tracker-kanri.md`, a template a project copies to use Kanri as its issue tracker with the skills, and a short MCP `instructions` text pointing agents at their project's doc.

**Blocked by:** 01, 02, 03.

**Status:** resolved

- [ ] The template covers every point under "Tracker template" in the spec.
- [ ] The instructions text lives in the shared catalogue; the helper sends it at initialisation, also while Kanri is closed.
- [ ] A helper test covers the instructions.

## Comments

- Implemented in 2bd1892.
- The template also maps the `/wayfinder` operations (map, child, blocking, frontier, claim, resolve); wayfinding ticket types are tags.
