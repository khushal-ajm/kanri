<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 05: Manual check with real agents

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** I run both flows against a real Kanri with Claude Code and Cursor, using a project with the tracker template.

**Blocked by:** 01 to 04.

**Status:** ready-for-human

- [ ] An agent turns a spec into a parent card and linked child cards, creating the triage tags it needs.
- [ ] Subagents pick only unblocked cards and post evidence as comments.
- [ ] A stuck agent comments a question, tags the card and stops; my answer in a comment reaches the next agent.
- [ ] A card I add by hand is picked up with no setup.
- [ ] Findings that contradict the spec go under Comments.
