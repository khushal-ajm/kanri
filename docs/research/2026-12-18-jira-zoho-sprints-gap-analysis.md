<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Research: what Jira and Zoho Sprints have that Kanri lacks, for a solo developer running AI agents

Date: 2026-12-18. Question: which features of Jira and Zoho Sprints should Kanri add, given one user, offline-first, with AI coding agents working cards over MCP.

Citations are URLs for Jira and Zoho, and `file:line` or file paths for Kanri. Tags used below:

- **[Fetched]**: I read the cited page itself.
- **[Search summary]**: the cited page came up in a search whose summary states the claim, but I did not open the page. Treat it as likely, not confirmed.
- **[Inferred]**: my conclusion from sources, not stated by them.
- **[Unverified]**: could not be confirmed from a primary source.

## Summary

Kanri today is a card store with links, comments and an optimistic-concurrency `version`. It deliberately has no workflow: `GLOSSARY.md` ("Tracker template ... Workflow rules live here, not in Kanri") and `agent/catalogue.ts:112-118` ("no built-in workflow"). Jira and Zoho Sprints are the opposite: they encode workflow, ownership, estimation and reporting in the product. For one person plus agents, most of that is overhead. The gaps that matter are the ones where the rules currently live only in markdown (`docs/agents/issue-tracker-kanri.md`) and agents must re-derive them each time: **who owns a card, which cards are ready, what happened to a card, and which column means what.**

Ranked recommendations (value to a solo dev running parallel agents; effort S under a day, M a few days, L over a week):

1. **Atomic claim and owner field (S).** Today a claim is "move to in-progress plus a comment" (`docs/agents/issue-tracker-kanri.md`, "Claiming a card"). But `kanri_move_card` "keeps the version" (`agent/catalogue.ts:335`), so two agents holding the same version can both move the same card and both succeed. The tracker doc's "if the move fails because the version changed" does not protect this case **[Inferred]** from the catalogue text. Add an `assignee` (user or agent name) and a `kanri_claim_card` that fails if the card is already claimed. Jira's equivalents: Assign action and assignable users (sources 3, 12).
2. **"Ready" query tool (S to M).** The "frontier" (tag `ready-for-agent`, not done or in progress, every blocker done) is computed by each agent from `kanri_get_board` output (`docs/agents/issue-tracker-kanri.md`, "Finding work: the frontier"). A server-side `kanri_list_ready` removes a multi-call, error-prone step. Jira's analogue is JQL plus saved filters (sources 5, 3: `searchJiraIssuesUsingJql`, `listJiraFilters`). A full query language is not needed; a few more filters on `kanri_search_cards` plus this one tool is.
3. **Per-card change history (M).** Jira exposes a changelog and agents can read it (`listJiraIssueChangelogs`, source 3, 14). Kanri returns the previous value in each write reply (`agent/catalogue.ts:215,240,316`) but stores none of it, and comments are the only trace. `docs/research/2026-12-17-agent-access.md` open decision 14 already raised an audit log. A bounded per-card history (field, old, new, actor, time) makes agent mistakes recoverable. This is the safety net for "agents never delete".
4. **Column roles and optional WIP limit (S).** "Done column" and "in-progress column" are strings in a markdown template. Let a board mark one column as done and one as in progress, then the frontier, claim and reports can use them. Add an optional WIP limit per column that only warns: Jira's column constraints are visual only (source 6), and Zoho's help describes warnings only (source 20). A limit of N on in-progress also caps how many agents run in parallel.
5. **Single numeric estimate (S).** Jira boards estimate in story points or time (sources 7, 8); Zoho has "estimation points" (source 17). One optional number on a card, with column totals, lets you size agent batches and compare. Skip time tracking and timesheets for now (see Skip section).
6. **External references and links (S).** Jira links branches, commits and PRs to a work item by key (source 15) and has remote links (source 3). Kanri has no structured field for them: a bug from Jira or Zoho keeps its ID "in its description" (`docs/agents/issue-tracker-kanri.md`, end of "publish" section). Add a small list of `{label, url}` references on the card (source ticket, PR, commit). It makes bug intake and "finishing a card" evidence queryable instead of buried in prose.
7. **Light iteration / milestone grouping with a burndown by card count (M).** Jira sprints are Scrum-only and sit on the backlog tab (source 2); burndown, velocity and CFD hang off them (sources 9, 10, 11). Zoho has the same set (source 16). For one developer, a named batch with optional dates, plus "cards remaining over time", answers "is this batch finishing?" without estimation ceremony. Needs history (item 3) to chart.
8. **Import from Jira/Zoho export (M).** Jira imports CSV and updates existing items by key (source 13). Zoho imports from Jira, Trello and Azure DevOps (source 17). Kanri has only its own export/import (`CLAUDE.md`: `exportJSON`, `importFromKanriFull` in `pages/import.vue`; `utils/exportBoard.ts`). A CSV importer for Jira/Zoho bug exports matches the stated bug-intake workflow. Lower rank because an agent can already create cards from a pasted bug.

Not recommended: sprints with capacity planning, workflow transition rules, notifications, permissions, a query language. See "Skip on purpose".

---

## Kanri today (from the repo)

Read: `types/kanban-types.d.ts`, `agent/catalogue.ts`, `GLOSSARY.md`, `docs/agents/issue-tracker-kanri.md`, `docs/agents/triage-labels.md`; grepped `stores/boards.ts`.

- **Structure:** boards with columns (`types/kanban-types.d.ts:22-42`). Cards sit in exactly one column. Board-level tags (`:50-55`, `GLOSSARY.md` "Tag").
- **Card fields** (`types/kanban-types.d.ts:72-92`): name, description, colour, due date with relative/completed flags, `number` (global, never reused), `priority`, `type` (Story, Task, Bug per `GLOSSARY.md`), subtasks (checklist), tags, comments (author `user` or `agent`, `agentName`), `blockedBy` (card numbers), `parent` (one level, `agent/catalogue.ts:98-100`).
- **No field exists** for assignee, estimate, time spent, sprint, attachments, reminders, custom fields, activity history or templates. A grep of `types/kanban-types.d.ts` and `stores/boards.ts` for those terms found nothing relevant. I did not grep the rest of the app, so a UI-only feature outside those files would be missed **[Unverified]**.
- **Concurrency:** every agent write needs the card's `version`, a content hash that excludes position (`agent/cards.ts:128-131`; `agent/catalogue.ts:76`).
- **MCP tools (15)** (`agent/catalogue.ts:121-344`): `list_boards`, `get_board`, `get_card`, `search_cards`, `create_board`, `create_card`, `set_description`, `add_subtask`, `update_subtask`, `tag_card`, `create_tag`, `untag_card`, `add_comment`, `update_card`, `move_card`. None deletes. Cross-board moves are refused (`:335`).
- **Search filters** (`agent/catalogue.ts:156-167`): text, board, column, tag, card type, priority, due range, paging. No saved filters, no owner or blocked/ready filter.
- **Workflow lives in a markdown template**, not the app: done column, in-progress column, triage tags, claim and finish rules (`docs/agents/issue-tracker-kanri.md`; `docs/agents/triage-labels.md`).

---

## Feature-by-feature comparison

Verdict key: **add** (worth building), **maybe** (build only if the need shows up), **skip** (does not fit).

| Feature | Jira | Zoho Sprints | Kanri today | Verdict |
|---|---|---|---|---|
| Sprints / iterations | Scrum boards only: "Only Scrum teams can use sprints"; planned on the Backlog tab; recommends two-week sprints (source 2 [Fetched]). Parallel sprints optional (source 1 [Search summary]) | Backlog plans "upcoming sprint cycles"; scrum board runs active sprints (source 16 [Fetched]) | None | **maybe**: a named batch with optional dates (rec 7). Not capacity planning |
| Backlog | Scrum backlog lists work items in backlog and sprints; drag to rank and assign (source 1 [Search summary]) | Backlog shows "all unplanned work items", set priorities (source 16 [Fetched]) | A `Backlog` column by default (`agent/catalogue.ts:174`), ordered by position | **skip**: column order already ranks |
| Estimation: story points | Board estimates in story points or original time (sources 7, 8 [Search summary]); burndown counts parent story points only (source 9 [Fetched]) | Roll-up of "estimation points"; velocity compares committed and completed points (sources 16, 17 [Fetched/Search summary]); planning poker named in a search summary only | None | **add**: one numeric estimate (rec 5). Skip planning poker |
| Time tracking | Log work, remaining estimate; MCP `addOrEditJiraIssueWorklog` (sources 7, 3 [Fetched for tool]) | Timesheets and a global timer; Timesheet Management from Starter (sources 16, 18 [Fetched]) | None | **skip** for a solo dev; agent time is not billable. Revisit as "agent run duration" only if cost tracking matters |
| Workflow: statuses and transitions | Statuses and one-way transitions with conditions, validators and post functions (source 4 [Search summary]); MCP `listJiraIssueTransitions`, `transitionJiraIssue` (source 3 [Fetched]) | Custom status from Starter; status timelines (sources 16, 18 [Fetched]) | Columns are the statuses; any move is allowed; rules are prose (`docs/agents/issue-tracker-kanri.md`) | **maybe**: column roles only (rec 4). Skip transition rules; see Skip section |
| WIP limits | Column min/max; "visual only", header turns red or yellow (source 6 [Search summary]) | WIP settings from Premier (source 18 [Fetched]); help page describes "Most/Least Occupied" bars; marketing says it blocks overload, which the help page does not support (source 20 [Search summary]) | None | **add**, as a warning only (rec 4) |
| Assignee / ownership | Assign action in automation (source 12 [Fetched]); MCP lists assignable users, no explicit assign tool; `editJiraIssue` may set it, page does not say (source 3 [Fetched]) | Item details list assignees; assignees get emails (source 21 [Search summary]) | None. Claim = move + comment | **add**: `assignee` plus atomic claim (rec 1) |
| Claiming for parallel agents | No claim primitive found in the MCP tool list (source 3 [Fetched]); closest is assign + transition **[Inferred]** | Not found in the sources read **[Unverified]** | `version` check, but moves keep the version (`agent/catalogue.ts:335`) | **add** (rec 1). This is Kanri's own gap, neither tool solves it |
| Epics / hierarchy | Default three levels: epic, standard item, sub-task; custom levels possible; custom epic types not fully supported on board/backlog/timeline (source 22 [Search summary]); MCP `convertJiraIssueHierarchy` (source 3 [Fetched]) | Epics break up large stories; Epic Management from Starter; sub-items under parent items in 3.0 (sources 16, 18, 19 [Fetched]) | `parent` one level deep, children listed by `kanri_get_card` (`agent/catalogue.ts:98-100,144`) | **skip**: one level suits spec-to-tickets. Add an epic-level rollup (progress of children) only if it hurts |
| Issue types | Work types per space, configurable by admins (source 22 [Search summary]) | Custom Work Item type from Elite (source 18 [Fetched]) | Fixed Story, Task, Bug (`utils/cardValues`, `GLOSSARY.md`) | **skip**: tags cover extra kinds (the tracker template already uses a `research` tag) |
| Custom fields | Up to 50 per team-managed space; per work type (source 22 [Search summary]); MCP `getJiraIssueTypeMetaWithFields` (source 3 [Fetched]) | About 20 field types incl. formula and lookup; API names start `UDF_`; custom layouts from Premier (sources 23, 18 [Search summary/Fetched]) | None; Zod strips unknown keys (`CLAUDE.md`) | **maybe**: only `estimate` and `externalRefs` (recs 5, 6). Generic custom fields are heavy |
| Saved filters / query language | JQL: field, operator, value, `ORDER BY`, parentheses (source 5 [Fetched]); MCP `searchJiraIssuesUsingJql`, `listJiraFilters` (source 3 [Fetched]) | Quick and custom search filters; Save filters from Starter; global custom views from Premier (source 18 [Fetched]) | `kanri_search_cards` with 8 filters (`agent/catalogue.ts:156-167`) | **add**, narrowly: ready/blocked/assignee filters and `kanri_list_ready` (rec 2). Skip a parser |
| Dashboards | Dashboards exist; MCP lists them (`listJiraDashboards`, source 3 [Fetched]) | Project, sprint and user dashboards on Free (source 18 [Fetched]) | None | **skip**; board view is the dashboard |
| Burndown | Actual vs estimated remaining work in a sprint; Scrum boards only (source 9 [Fetched]) | Burndown with ideal line, compare up to five sprints (source 16 [Search summary]); sprint burndown on every tier (source 16 [Search summary]) | None | **maybe**: count-based, after history exists (rec 7) |
| Velocity | Commitment vs completed per sprint, average line; company-managed Scrum only (source 10 [Fetched]) | Velocity report (sources 16, 17 [Fetched]) | None | **skip**: one-person velocity is noise, and agent throughput is not human velocity |
| Cumulative flow | Area chart of work per status over time; company-managed spaces (source 11 [Fetched]) | CFD, lead time and cycle time reports (source 17 [Fetched]) | None | **maybe**: cheap once history exists; useful to spot a stuck column |
| Automation rules | Triggers, conditions, actions; actions include assign, transition, create, comment, send web request, create GitHub/GitLab/Bitbucket branch, `Use Rovo agent` (sources 12, 24 [Fetched/Search summary]) | Custom functions in Deluge and webhooks, Premier; layout rules (sources 18, 23 [Fetched/Search summary]) | None. Agents do the follow-up steps themselves | **maybe**: one rule, "when a card moves to Done, tick/flag its parent if all children are done", or a webhook on change. Skip a rule builder |
| Activity history / audit log | Work item History and Work log tabs; changelog readable via MCP (`listJiraIssueChangelogs`) (sources 14, 3 [Search summary/Fetched]) | Activity stream per item; API endpoint for item activity (source 21 [Search summary]) | Previous values returned in write replies only (`agent/catalogue.ts:215,240,316`); board `lastEdited` | **add** (rec 3) |
| Attachments | Add, download, delete; MCP upload and download (source 14, 3 [Search summary/Fetched]) | Up to 50 MB, image annotation (source 21 [Search summary]) | None. Markdown turns images into text with the address in brackets (`agent/catalogue.ts:211`) | **maybe**: local file references only. Binary blobs in `.kanri.dat` would bloat the single-file autosave (`docs/research/2026-12-17-agent-access.md` §2) |
| Notifications / reminders | Watchers; changes batched into summary emails; no reminders found in the pages searched (source 14 [Search summary]) | Email reminders by date, followers, automated reminders on Premier (source 21 [Search summary]) | Due dates only; whether the app shows OS notifications was not checked **[Unverified]** | **maybe**: a local OS reminder for due cards. Skip email and watchers |
| Templates | Space templates (source 1 [Search summary]); automation templates (source 24) | Project templates (5 on Starter), checklist templates from Elite, email templates from Premier (source 18 [Fetched]) | `create_board` defaults only (`agent/catalogue.ts:174`) | **maybe**: card templates (bug, spec ticket) as plain text a skill can paste. Low value while skills hold the format |
| Import / export | CSV import into a space, updates by key, about 1500 items per file recommended (source 13 [Search summary]) | Import from file, Jira, Trello, Azure DevOps; export XLS/CSV (sources 17, 18 [Fetched]) | Kanri JSON export/import only (`utils/exportBoard.ts`, `CLAUDE.md`) | **add** CSV/Jira import (rec 8); **maybe** CSV export |
| GitHub / dev-tool integration | Branch, commit and PR link by work item key in branch name, commit message or PR title; development panel (source 15 [Search summary]) | Lists GitLab, Jenkins, Azure DevOps, Bitbucket; GitHub is not listed on the features page (source 16 [Fetched]) | None | **maybe**: store PR/commit URLs (rec 6). Skip a two-way sync |
| Webhooks | REST-registered webhooks expire after 30 days, need Connect/OAuth apps (source 25 [Search summary]) | Per-module webhooks with URL, events, headers; Premier (sources 23, 18 [Search summary/Fetched]) | None | **maybe**: only if something outside agents must react. Agents poll via MCP |
| Releases / versions | Create, update, release versions; MCP tools (source 3 [Fetched]) | Release management from Premier (source 18 [Fetched]) | None | **skip**; git tags do this |
| Permissions / roles | OAuth 2.1 respects existing permissions; admin-gated `delete_jira`, `manage_jira` groups off by default (sources 26, 3 [Fetched]) | Role-based reminder permissions (source 21 [Search summary]) | One user; agent access is on/off, never deletes (`GLOSSARY.md` "Agent access") | **skip** roles. **Keep** the no-delete default; it mirrors Atlassian's disabled-by-default delete group |
| AI / MCP | Rovo MCP: OAuth 2.1, optional API token; read/write/search/delete/manage groups; create, edit, transition, JQL, sprint management, comments, worklogs (sources 26, 3 [Fetched]). Tool calls that use search or context consume Rovo credits (source 26 [Fetched]) | Zoho MCP integration lets agents read work items, sprint progress and team activity (source 19 [Fetched]); progressive server with 5 meta-tools (source 27 [Search summary]). Exact Sprints tool names not found **[Unverified]** | 15 tools, no delete, no sprint or assign tools, `version` on writes (`agent/catalogue.ts`) | Kanri's MCP is already tighter than Atlassian's on safety. Gaps are assign/claim, history and ready-query (recs 1-3). Atlassian has the `manage_jira` group and `convertJiraIssueHierarchy`; neither is needed |

---

## What Jira's and Zoho's MCP offerings add that Kanri lacks

All from the Rovo supported-tools page (source 3 [Fetched]) unless noted.

- **Permission groups:** `read_jira`, `write_jira`, `search_jira`, `delete_jira`, `manage_jira`. The last two are disabled by default and an admin must turn them on. Kanri has one switch. A per-tool allowlist in Settings (read-only vs read-write) is a cheap addition **[Inferred]**; not in the top 8.
- **Metadata tools:** `listJiraIssueTransitions`, `getJiraIssueTypeMetaWithFields`, `listJiraStatuses`, `getJiraBoardConfig`. These let an agent learn the allowed states and fields before writing. Kanri's equivalent is the markdown template plus `kanri_get_board`. Column roles (rec 4) would let `kanri_get_board` say which column is done.
- **Read history:** `listJiraIssueChangelogs`. Rec 3.
- **Agent-in-the-loop automation:** the automation action "Use Rovo agent" must be paired with a text-output action such as Add comment (source 12 [Fetched]). Kanri's agents are external, so this has no equivalent and none is needed.
- **Credits and rate:** Rovo calls that search or fetch context consume credits (source 26 [Fetched]). Not relevant locally.
- **Zoho:** MCP exposes work items, sprint progress and team activity for analysis (source 19 [Fetched]); the tool list is not published on the pages I found **[Unverified]**.
- **MCP spec:** I did not re-read the MCP specification for this note. Annotations (`readOnlyHint` etc.) are already used by Kanri (`agent/catalogue.ts:36-48`) and were checked in `docs/research/2026-12-17-agent-access.md`.

---

## Skip on purpose

- **Roles, permission schemes, notification schemes, org-wide admin.** Jira's workflow conditions limit who may run a transition (source 4 [Search summary]); one user has no "who".
- **Transition rules, validators and post functions.** Kanri's value is "no built-in workflow" (`agent/catalogue.ts:112-118`). The rules belong in the project's `issue-tracker.md`, which differs per repo. Enforcing them in the app would force one workflow on every project. Column roles are the only structural piece worth adding.
- **Sprint capacity planning, velocity, planning poker, story-point calibration.** Team coordination tools; a solo developer sets the batch.
- **Time tracking and timesheets.** Aimed at billing and team accountability (Zoho gates Timesheet Management and advanced settings by plan, source 18 [Fetched]).
- **Email notifications, followers and watchers.** Need a server; Kanri is offline-first (`CLAUDE.md`).
- **Cloud features: OAuth 2.1 sites, multi-site, webhooks with expiry and registration limits.** Jira REST webhooks expire after 30 days and need renewal (source 25 [Search summary]). An offline app should not depend on that.
- **Two-way Jira or GitHub sync.** Conflicts, tokens and an always-on process. One-way import (rec 8) and stored links (rec 6) cover intake.
- **Dashboards, releases, budgets, OKRs.** Not tied to the agent workflow.
- **A custom query language (JQL equivalent).** Jira's own docs say "JQL is not a database query language" (source 5 [Fetched]); a parser, validator and error messages are more than a few fixed filters cost.
- **Blob attachments in the store.** The whole boards array is rewritten on every change (`docs/research/2026-12-17-agent-access.md` §2); binaries would make every autosave heavier.
- **Plan-gated tiers.** Zoho puts WIP, webhooks, custom functions and release management on Premier or above (source 18 [Fetched]); Kanri should not gate anything.

---

## Not verified

- Direct pages for Jira sprint docs at `/what-is-a-jira-software-sprint/`, `/configure-columns-and-statuses/` and `/limit-work-in-progress/` returned 404. I used `what-is-a-sprint` (fetched) and a search summary of `configure-columns` instead.
- `https://sprints.zoho.com/apidoc.html` returned only its title when fetched, so I could not confirm which API modules, item fields (assignee/owner) or rate limits it lists. Claims about the Zoho API rest on the help-center introduction (source 28), which says REST, JSON, OAuth 2.0 and mentions no rate limit.
- Zoho planning poker, WIP enforcement, claim semantics, GitHub integration and the Sprints MCP tool list: not confirmed from a page I opened.
- Jira saved-filter behaviour: the advanced-search page only links to it (source 5). Saved filters are confirmed only by the existence of the MCP `listJiraFilters` tool (source 3).
- Jira reminders: not found in the searched pages.
- Burndown details for Zoho (ideal line, five-sprint comparison) are from a search summary of Zoho's help page, which noted the article was about 414 days old.
- Whether Kanri already raises OS notifications for due dates, or has features in UI files I did not grep.
- Plan prices and tier names change; the Zoho plan page lists Free, Starter, Elite, Premier and Enterprise as of fetch (source 18).

---

## Sources

Jira / Atlassian

1. https://support.atlassian.com/jira-software-cloud/docs/use-your-scrum-backlog/ (via search summary, with `/enable-sprints/`, `/complete-a-sprint/`, `/enable-the-backlog/`)
2. https://support.atlassian.com/jira-software-cloud/docs/what-is-a-sprint/
3. https://support.atlassian.com/atlassian-rovo-mcp-server/docs/supported-tools/
4. https://support.atlassian.com/jira-cloud-administration/docs/work-with-issue-workflows/ and https://support.atlassian.com/jira-cloud-administration/docs/edit-an-issue-workflow/ (search summary)
5. https://support.atlassian.com/jira-software-cloud/docs/what-is-advanced-search-in-jira-cloud/
6. https://support.atlassian.com/jira-software-cloud/docs/configure-columns/ (search summary)
7. https://support.atlassian.com/jira-software-cloud/docs/configure-estimation-and-tracking/ (search summary)
8. https://support.atlassian.com/jira-software-cloud/docs/estimate-an-issue/ and https://support.atlassian.com/jira-software-cloud/docs/log-time-on-an-issue/ (search summary)
9. https://support.atlassian.com/jira-software-cloud/docs/view-and-understand-the-burndown-chart/
10. https://support.atlassian.com/jira-software-cloud/docs/view-and-understand-the-velocity-chart/
11. https://support.atlassian.com/jira-software-cloud/docs/view-and-understand-the-cumulative-flow-diagram/
12. https://support.atlassian.com/cloud-automation/docs/jira-automation-actions/ (list may be truncated)
13. https://support.atlassian.com/jira-cloud-administration/docs/import-data-from-a-csv-file/ and https://support.atlassian.com/jira-software-cloud/docs/import-issues-into-an-existing-space-in-jira-using-csv/ (search summary)
14. https://support.atlassian.com/jira-software-cloud/docs/watch-share-and-comment-on-a-work-item/ and https://support.atlassian.com/jira-cloud-administration/docs/configure-notification-schemes/ (search summary)
15. https://support.atlassian.com/jira-cloud-administration/docs/use-the-github-for-jira-app/ and https://support.atlassian.com/jira-software-cloud/docs/reference-issues-in-your-development-work/ (search summary)
22. https://support.atlassian.com/jira-cloud-administration/docs/what-are-issue-types/ and https://support.atlassian.com/jira-software-cloud/docs/customize-an-issues-fields-in-team-managed-projects/ (search summary)
24. https://support.atlassian.com/cloud-automation/docs/jira-automation-triggers/ and https://support.atlassian.com/cloud-automation/docs/create-and-edit-jira-automation-rules/ (search summary)
25. https://developer.atlassian.com/cloud/jira/platform/webhooks/ and https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-webhooks/ (search summary)
26. https://support.atlassian.com/atlassian-rovo-mcp-server/docs/getting-started-with-the-atlassian-remote-mcp-server/

Zoho Sprints

16. https://www.zoho.com/sprints/features.html
17. https://www.zoho.com/sprints/features.html (import, reports, estimation points) and https://www.zoho.com/sprints/reports.html (search summary)
18. https://www.zoho.com/sprints/plan-comparison.html
19. https://www.zoho.com/blog/sprints/presenting-zoho-sprints-3.0.html
20. https://help.zoho.com/portal/en/kb/zoho-sprints/board/articles/manage-items-on-board and https://help.zoho.com/portal/en/kb/zoho-sprints/quickstart-guide/articles/zoho-sprints-quickstart-guide (search summary)
21. https://help.zoho.com/portal/en/kb/zoho-sprints/backlog/backlog-and-work-items/articles/view-and-manage-item-details, https://help.zoho.com/portal/en/kb/zoho-sprints/backlog/reminders/articles/set-and-manage-reminder, https://help.zoho.com/portal/en/kb/zoho-sprints/backlog/backlog-and-work-items/articles/add-work-item-followers, https://help.zoho.com/portal/en/kb/zoho-sprints/automation/automated-reminders/articles/automated (search summary)
23. https://help.zoho.com/portal/en/kb/zoho-sprints/custom-module/articles/run-automations-for-custom-module-records and https://www.zoho.com/sprints/agile-custom-module.html (search summary)
27. https://help.zoho.com/portal/en/kb/mcp/getting-started/articles/progressive-zoho-mcp-server and https://www.zoho.com/mcp/services/zoho-services.html (search summary)
28. https://help.zoho.com/portal/en/kb/zoho-sprints/api-guide/articles/introduction-to-zoho-sprints-api (https://sprints.zoho.com/apidoc.html fetched but returned only its title)

Kanri (this repo)

- `types/kanban-types.d.ts`, `agent/catalogue.ts`, `agent/cards.ts`, `GLOSSARY.md`, `docs/agents/issue-tracker-kanri.md`, `docs/agents/triage-labels.md`, `CLAUDE.md`, `utils/exportBoard.ts`, `docs/research/2026-12-17-agent-access.md`
