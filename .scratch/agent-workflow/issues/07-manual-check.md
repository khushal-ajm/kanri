<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 07: Manual check with real agents

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** I run both flows from the screenshot against a real Kanri with Claude Code and Cursor and confirm the guardrails hold.

**Blocked by:** 01 to 06.

**Status:** ready-for-human

- [ ] An agent's attempt to claim done without evidence, or to move a card to Done, is refused, and the agent recovers by submitting evidence.
- [ ] A Bug submission without a failing regression test is refused.
- [ ] An agent given a wrong spec flags the card instead of guessing.
- [ ] A subagent given only a card number starts with the right context.
- [ ] A quick card goes straight to an agent and through review.
- [ ] Findings that contradict the spec go under Comments.
