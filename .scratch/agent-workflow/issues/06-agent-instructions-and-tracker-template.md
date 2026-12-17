<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# 06: Agents are told the workflow, including that asking is fine

Spec: `.scratch/agent-workflow/spec.md`. Vocabulary: `GLOSSARY.md`.

**What to build:** The helper sends MCP server instructions describing the workflow: submit for review with evidence, never claim done otherwise, and flag blocked and stop rather than guess. A template issue-tracker doc lets projects use Kanri as their tracker with the skills in my flow.

**Blocked by:** 04, 05.

**Status:** needs-triage

- [ ] The instructions text lives in the shared catalogue; the helper sends it at initialisation, also while Kanri is closed.
- [ ] `kanri_get_card` and `kanri_move_card` descriptions repeat: if the spec looks wrong, a bug won't reproduce, or context is missing, call `kanri_flag_blocked` and stop.
- [ ] `docs/agents/issue-tracker-kanri.md` maps the tracker operations (publish, fetch, status, resolve, the spec-to-tickets step) to Kanri tools and fields.
- [ ] Helper tests cover the instructions.
