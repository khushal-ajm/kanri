# Views, search, automation, integrations, API, import/export, templates, and clients: Trello vs Kanri

Research date: 22 December 2026. Scope is planning views, discovery (search and filters), automation, platform extension, public API, import/export, templates, and clients (desktop, mobile, widgets). Collaboration, notifications, and card-field inventory are covered by other notes.

Kanri evidence is the local repository at `/Users/khushal/code-playground/kanri` (app version 0.8.2). Trello evidence is official Atlassian Support, Trello marketing, and developer.atlassian.com pages fetched on this date.

Gap labels used below:
- **Product gap**: Kanri could add the capability without abandoning local-first storage.
- **Offline-first consequence**: the capability depends on a cloud account, hosted servers, third-party OAuth, or a public internet callback, which Kanri’s stated design excludes.

---

## What views does Trello offer beyond the board (Table, Calendar, Timeline, Dashboard, Map, Inbox, Planner)? Does Kanri have any of these?

### Takeaway
Trello offers Board plus Table, Calendar, Timeline, Dashboard, Map, Workspace Table, Workspace Calendar, Inbox, and Planner. Kanri’s UI is a board home plus a single Kanban board; it has due dates and a date picker, but no alternate planning views.

### Cited Findings
- Trello’s views marketing page headlines Board, Timeline, Calendar, Dashboard, Table, Map, and “Manage work across multiple boards”. — [Trello Views](https://trello.com/views)
- Trello’s platforms page describes Inbox as capturing details from emails, Slack, and more, and Planner as syncing a calendar and allocating focused time slots. — [Trello platforms](https://trello.com/platforms)
- Premium plan features include “Views: Map view, Calendar view, Dashboard view, Timeline view, Workspace Table view”. — [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)
- Single-board Table view shows one board’s cards in a list, filters by label, members, and due dates, and allows inline edits of name, due date, list, members, and labels. It requires a Premium or Enterprise Workspace. — [Table view](https://support.atlassian.com/trello/docs/single-board-table-view/)
- Workspace Table view shows cards from up to 20 boards in one Workspace, filters by list, label, member, due date, and keywords, and is Premium/Enterprise only. — [Workspace Table view](https://support.atlassian.com/trello/docs/workspace-table-view/)
- Calendar view (Premium/Enterprise) shows card and checklist dates on one board, supports week or month scope, drag-and-drop due-date changes, and start/end dates. Workspace Calendar covers up to 20 boards. — [Calendar view](https://support.atlassian.com/trello/docs/calendar-view/); [Workspace Calendar view](https://support.atlassian.com/trello/docs/workspace-calendar-view/)
- Timeline view (Premium/Enterprise) is a time-based layout with start/end dates, grouping by list, member, or label, and unscheduled cards. The article states it is available in the web browser and desktop app, and is no longer accessible on mobile. — [Timeline view](https://support.atlassian.com/trello/docs/timeline-view/)
- Dashboard view (Premium) shows tiles such as cards per list, due date, member, and label as bar or pie charts. Dashboard export is not available; Dashboard is not on mobile. — [Dashboard view](https://support.atlassian.com/trello/docs/dashboard-view/)
- Map view (Premium) plots cards that have a location. Map is available in Trello’s mobile apps. — [Map view](https://support.atlassian.com/trello/docs/map-view/)
- Workspace views can be saved as Table or Calendar, with Private or Workspace-visible visibility, and filters persist automatically. — [Workspace views](https://support.atlassian.com/trello/docs/workspace-views/)
- Inbox is a personal capture list, available on web and mobile, with email-to-inbox, Slack capture, filter, and sort. Inbox cards can later be moved onto a board. — [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/)
- Planner sits beside a board, connects Google Calendar and Microsoft Outlook (up to 10 accounts), shows due-date cards, and lets the user schedule focus time. Focus time does not change the card due date. Planner on mobile is documented; a 14-day Premium trial is offered for Planner. — [Trello Planner](https://support.atlassian.com/trello/docs/trello-planner/); [Use Trello Planner on mobile](https://support.atlassian.com/trello/docs/use-trello-planner-on-mobile/)
- A Calendar Power-Up also exists and can show due dates on a calendar and enable an iCalendar feed. — [Use the Calendar Power-Up](https://support.atlassian.com/trello/docs/using-the-calendar-power-up/)
- Kanri pages are board home (`pages/index.vue`), a Kanban board (`pages/kanban/[id].vue`), settings, import/export, and license pages. There is no table, calendar, timeline, dashboard, map, inbox, or planner route. — [pages/](/Users/khushal/code-playground/kanri/pages)
- Kanri cards have `dueDate`, `isDueDateCompleted`, and `isDueDateCounterRelative`. There is no start date, end date, or location field. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- Kanri’s due-date editor uses `VDatePicker` from `v-calendar`. That is a card-field picker, not a board calendar view. — [components/card-editor/DueDate.vue](/Users/khushal/code-playground/kanri/components/card-editor/DueDate.vue); [package.json](/Users/khushal/code-playground/kanri/package.json)
- The Kanri README lists “Familiar Kanban board layout” as a core feature and does not list alternate views. The roadmap mentions a future “widget panel”, not Table/Calendar/Timeline. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- Missing Table, Calendar, Timeline, and Dashboard in Kanri is a **product gap**: those views can be computed from local cards and due dates without a cloud.
- Missing Map is a **product gap** for a local map UI, but card locations and map tiles typically need a geocoding/map service; a fully offline map would be extra work.
- Missing Inbox and Planner is partly a **product gap** (a local capture list and a due-date agenda) and partly an **offline-first consequence** (Trello Inbox ingest from email/Slack, and Planner calendar sync, require hosted accounts and third-party calendar OAuth).
- Trello’s richer views are mostly Premium. Free Trello is closer to Kanri’s board-only UI, except that Trello still has Inbox, search, and the Calendar Power-Up.

### Gaps
- Official docs conflict on Timeline on mobile: Dashboard FAQ says “we do offer Timeline View on mobile”; the Timeline article says Timeline “is no longer accessible on mobile devices”. The Timeline article is the dedicated source.
- Whether free Trello boards can enable the Calendar Power-Up independently of Premium Calendar view was not re-checked beyond the Power-Up article, which does not state a plan gate.
- Trello’s views marketing page is JS-rendered; view names were confirmed from headings and support articles, not from a full marketing body.

---

## How powerful is Trello search (operators, saved searches, workspace search) vs Kanri search?

### Takeaway
Trello search is cross-board, operator-rich, and (on paid plans) savable, with optional search across Jira and Confluence. Kanri has three local search surfaces: board-title search, in-board card filter, and a quick switcher over board titles, card names, and actions. Agent search is richer than the Kanri UI, but it is MCP-only.

### Cited Findings
- Trello web search finds cards and boards from the top search box. Advanced search can search Workspaces and members, apply operators, and save searches. Users of other Atlassian apps can also search Jira and Confluence from the Trello search bar. — [Search for cards (all boards)](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/)
- Documented Trello search operators include `-operator` negation; `@name` / `member:` / `@me`; `board:`; `created:day|week|month|N`; `description:`, `checklist:`, `comment:`, `name:`; `due:day|week|month|overdue|complete|incomplete|N`; `edited:`; `has:attachments|description|cover|members|stickers`; `is:open`; `is:starred`; `label:`; `list:`; `sort:created|due|edited`. — [Search for cards (all boards)](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/)
- Advanced search at `https://trello.com/search` can sort by last updated, filter by last updated window, board, closed boards/archived cards, starred boards, and whether to include descriptions. — [Search for cards (all boards)](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/)
- Saved searches are a paid feature. One article says Premium; the Standard plan article also lists saved searches. The search article says saved searches cannot be named; the Premium and Standard guides say a saved search can be named. — [Search for cards (all boards)](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/); [Save search queries](https://support.atlassian.com/trello/docs/saved-search/); [Trello Standard](https://support.atlassian.com/trello/docs/trello-standard/); [Trello Premium user guide](https://support.atlassian.com/trello/docs/trello-premium-user-guide/)
- Searching finds cards with all listed keywords and can search descriptions. Filtering stays on the board. On iOS, there is currently no way to search all boards at once. On Android, the homepage magnifying glass searches across boards. — [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)
- The Cards page lists cards the user is a member of, sortable by board or due date, with the same filters as boards. — [View all cards you're a member of](https://support.atlassian.com/trello/docs/viewing-all-of-your-cards/); [My work](https://support.atlassian.com/trello/docs/my-work/)
- Kanri home search matches board titles only (`board.title.toLowerCase().includes(text)`). — [utils/boardList.ts](/Users/khushal/code-playground/kanri/utils/boardList.ts); [pages/index.vue](/Users/khushal/code-playground/kanri/pages/index.vue)
- Kanri’s in-board search bar is labelled “Filter cards”. Empty query shows suggestions for `name:`, `tag:`, and `description:`. — [components/kanban/SearchBar.vue](/Users/khushal/code-playground/kanri/components/kanban/SearchBar.vue); [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- Default in-board matching uses a fuzzy name matcher (character-in-order, 0.6 threshold) or a case-sensitive tag substring (`tag.text.includes(searchQuery)`). Prefixed `name:`, `tag:`, and `description:` are case-insensitive substring matches. Default search does not look at descriptions. — [components/kanban/Column.vue](/Users/khushal/code-playground/kanri/components/kanban/Column.vue)
- Kanri’s quick switcher searches board titles, card names across all boards, and command names. Matching is case- and accent-insensitive substring, preferring word-start matches, limited to 5 results per group. It does not search descriptions, tags, comments, or subtasks. — [components/QuickSwitcherSearch.vue](/Users/khushal/code-playground/kanri/components/QuickSwitcherSearch.vue); [utils/quickSearch.ts](/Users/khushal/code-playground/kanri/utils/quickSearch.ts)
- Agent tool `kanri_search_cards` searches all boards with optional `text` (name, description, subtask names), `boardId`, `columnId`, `tag`, `cardType`, `priority`, `dueFrom`, `dueTo`, `limit` (max 50), and `cursor`. — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts); [agent/tools/search-cards.ts](/Users/khushal/code-playground/kanri/agent/tools/search-cards.ts)
- Kanri has no saved-search store, no search operators beyond the three board-filter prefixes, and no workspace concept. — [pages/](/Users/khushal/code-playground/kanri/pages); [GLOSSARY.md](/Users/khushal/code-playground/kanri/GLOSSARY.md)

### Inferences
- Cross-board card search in the Kanri UI is a **product gap**: the data is already local, and the quick switcher already walks every board’s card names.
- Trello-style operators (`due:`, `has:`, `comment:`, `created:`) and saved searches are a **product gap** for a local query UI. Kanri’s agent search already implements due-date, tag, type, and priority filters that the human UI lacks.
- Searching Jira/Confluence from Trello search is an **offline-first consequence**.
- Kanri’s default tag match being case-sensitive is a current implementation detail, not a product capability.

### Gaps
- Official docs disagree on whether saved searches are Standard or Premium, and on whether they can be named.
- Trello search result ranking beyond “last created cards appear first” was not documented in the fetched article.
- Whether Kanri’s in-board filter persists after leaving the board was not checked beyond the board page holding `searchQuery` in local component state.

---

## What filters exist in each product?

### Takeaway
Trello board filters cover keyword, members, card status, due date, labels, and activity, with any-match vs exact-match, and they persist across views. Kanri’s human filter is a single text query over name, tag, and description. Agent search has more structured filters than the Kanri UI.

### Cited Findings
- Trello board filter categories are keyword, members, card status, due date, labels, and activity. Filters persist until cleared, including after leaving the board or switching views. Shortcuts: `f` open filter, `q` my cards, `x` clear. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/)
- Trello keyword filter searches card name or custom field. Unquoted multi-word filter is any-keyword; quoted text is exact match. Any match vs exact match also applies across selected members and labels. Card status can be marked complete or not. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/)
- Trello mobile board filter supports keyword, member (`@`), label, and due date. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/)
- Inbox filters are Keyword, Card Created, Card Status, and Due Date; sort is Newest, Oldest, or Alphabetical. — [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/)
- Planner can filter due-date cards to personal boards, assigned-to-me, or per-board rules. — [Trello Planner](https://support.atlassian.com/trello/docs/trello-planner/)
- Workspace Table and Workspace Calendar filter by members, due date, lists, labels, and keywords, and by which boards are included. — [Workspace Table view](https://support.atlassian.com/trello/docs/workspace-table-view/); [Workspace Calendar view](https://support.atlassian.com/trello/docs/workspace-calendar-view/)
- Dashcards (Power-Up) track filtered card sets, including Custom Fields, and can export the Dashcard table as CSV. — [Dashcards](https://support.atlassian.com/trello/docs/trello-dashcards/)
- Kanri board filter prefixes: `name:`, `tag:`, `description:`. Default query matches name (fuzzy) or tags. There is no due-date, priority, type, column, completion, or comment filter in the UI. — [components/kanban/SearchBar.vue](/Users/khushal/code-playground/kanri/components/kanban/SearchBar.vue); [components/kanban/Column.vue](/Users/khushal/code-playground/kanri/components/kanban/Column.vue)
- Kanri home board list can be sorted by name, date created, or last edited, and reversed. That is sort, not a card filter. — [pages/index.vue](/Users/khushal/code-playground/kanri/pages/index.vue); [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- `kanri_search_cards` filters: text, board, column, tag, card type, priority, dueFrom, dueTo. Dividers are never returned. — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)
- Kanri cards have type (`story`/`task`/`bug`), priority, due date, due-date-done, tags, and parent/blockedBy links, none of which the board filter UI exposes except tags. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)

### Inferences
- Structured board filters (due date, type, priority, overdue, completed due date, blocked) are a **product gap**: the fields already exist locally.
- Member filters, activity filters, and custom-field filters are **offline-first consequences** of Kanri having no members, activity feed, or custom fields.
- Filter persistence across views is moot in Kanri because there is only the board view.

### Gaps
- The Trello filter article lists “5 filter categories” and then names six (keyword, members, card status, due date, labels, and activity). The extra activity category is stated in the same article.
- Exact Trello due-date filter buckets (overdue, next day, week, etc.) were not fully enumerated in the fetched filter article.

---

## What can Trello Butler automation do (rules, scheduled, due date, buttons)? Does Kanri have any automation?

### Takeaway
Trello Automation (formerly Butler) is a no-code system with rules, scheduled runs, due-date triggers, card buttons, and board buttons, plus variables, HTTP requests, email reports, and Jira/Slack/Bitbucket actions. Kanri has no automation engine, scheduler, or rule UI.

### Cited Findings
- Trello Automation types: Rules, Card button, Board button, Scheduled, and Due Date. Example: assign and move a new card; card button that assigns, sets a due date, and adds a label; board button that reorders or moves matching cards; daily sort by due date; label a card 7 days before due. Automation is available on all plans; paid plans have higher quotas. — [Automation overview](https://support.atlassian.com/trello/docs/automation-overview/)
- Custom automations have a trigger and up to 20 actions. Rules, scheduled, and due-date automations also fire on other people’s actions. Buttons fire when pressed and are not shared by default. Advanced triggers can AND extra conditions. Cascade actions can affect other cards. — [Create and manage automations](https://support.atlassian.com/trello/docs/create-and-manage-automations/)
- Due-date automations trigger at midnight in the device timezone unless a specific time is set. — [Create and manage automations](https://support.atlassian.com/trello/docs/create-and-manage-automations/)
- Quotas: Free 250 runs / 2,500 operations / 250 emails per month; Standard 1,000 / 20,000 / 1,000; Premium and Enterprise unlimited runs, 150,000 operations plus 10,000 per user capped at 250,000, emails 1,000 per paid user capped at 100,000. Max 20 card buttons and 20 board buttons enabled at once. — [Automation quotas and limits](https://support.atlassian.com/trello/docs/butler-quotas-and-limits/)
- Automation supports wildcards `{*}`, `{* }`, `{?}` in names and descriptions, and variables such as `{date}`, `{cardname}`, `{username}`, `{httpresponse}`. — [Pattern matching and wildcards](https://support.atlassian.com/trello/docs/pattern-matching-and-wildcards/); [Automation variables](https://support.atlassian.com/trello/docs/automation-variables/)
- Automation can send GET, POST, and PUT HTTP requests, with optional headers and JSON payload; the response is available as `{httpresponse}`. — [Issuing HTTP requests](https://support.atlassian.com/trello/docs/issuing-http-requests/)
- Automation can create Jira work items, comment on Jira, send Slack messages, and open Bitbucket pull requests or assign reviewers, after connecting those apps. — [Trigger actions in Jira, Slack and Bitbucket](https://support.atlassian.com/trello/docs/using-the-jira-and-slack-integrations/)
- Email reports: four prebuilt reports (board snapshot, due soon, overdue, my cards) and custom scheduled reports, up to 100 cards. — [Create email reports with automation](https://support.atlassian.com/trello/docs/creating-reports-with-butler/)
- Automation libraries group automations by a tag for filter, enable/disable, and share. — [Working with command libraries](https://support.atlassian.com/trello/docs/working-with-command-libraries/)
- Card Repeater Power-Up copies a card every day, week, month, or year; docs also say repeating can be done with automation. — [Card Repeater Power-Up](https://support.atlassian.com/trello/docs/using-the-card-repeater-power-up/)
- Kanri has no automation, Butler, rule, schedule, or button-macro files. Settings cover appearance, board display, language, autostart, agent access, and data. — [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue); [pages/](/Users/khushal/code-playground/kanri/pages)
- Kanri’s glossary states the app “never judges whether work is done” and that workflow rules live in a project markdown template, not in Kanri. — [GLOSSARY.md](/Users/khushal/code-playground/kanri/GLOSSARY.md); [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)
- A grep of Kanri source for reminder/notification found no due-date reminder feature. The README roadmap lists “reminders” as a future small/mid-sized feature. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- Local rules, scheduled list sorts, due-date labels, and card/board buttons are a **product gap**: they can run entirely on-device.
- Automation HTTP requests, Slack/Jira/Bitbucket actions, and email reports are **offline-first consequences**.
- Kanri’s MCP agent tools can perform some of the same card mutations an automation would, but only when an external agent is connected and Kanri is open. That is not in-app automation.

### Gaps
- A complete official catalogue of every Trello trigger and action category was not fetched as a single list; capabilities above are from overview, builder, HTTP, variables, and connected-app articles.
- Whether free Trello can use Jira/Slack automation actions was not stated on the connected-apps article.

---

## What Power-Ups, marketplace integrations, and native integrations (Slack, Jira, Google Drive, etc.) does Trello have? What does Kanri have?

### Takeaway
Trello has unlimited Power-Ups per board, a public Power-Up platform, first-party Power-Ups (Google Drive, GitHub, Calendar, Dashcards, and others), and native Slack, Jira, Confluence, Gmail, Google Chat, browser-extension, and MCP integrations. Kanri has file import from Trello and GitHub Projects, URL opening limited to its own site/GitHub/Discord, and local MCP agent access. It has no plugin marketplace.

### Cited Findings
- Power-Ups add features or connect services. Integrations tend to bring information in or send it out. Many are free; some have third-party costs. Directories: Power-Ups and integrations. Developers can build on Trello’s Platform. — [What are Power-Ups?](https://support.atlassian.com/trello/docs/what-are-power-ups/)
- There is no limit on the number of Power-Ups a board can have, on any plan. Free plan also lists “Unlimited Power-Ups”. — [Enable and manage a Power-Up](https://support.atlassian.com/trello/docs/enabling-power-ups/); [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)
- Power-Ups made by Trello, as listed on the official topic set: Calendar, Card Aging, Card Repeater, Dashcards, GitHub, Google Drive, Box, MailChimp, Package Tracker, Salesforce, Evernote, Zendesk. Giphy is listed as no longer available. — [Power-Ups made by Trello](https://support.atlassian.com/trello/docs/power-ups-made-by-trello/)
- Google Drive Power-Up links Drive files or folders to cards; files stay in Google. Each user authenticates their own Drive account. — [Google Drive Power-Up](https://support.atlassian.com/trello/docs/using-the-google-drive-power-up/)
- GitHub Power-Up attaches branches, commits, issues, or pull requests to cards, including GitHub Enterprise. — [GitHub Power-Up](https://support.atlassian.com/trello/docs/using-the-github-power-up/)
- Integrations made by Trello include Trello MCP, Slack app, save Slack messages to Inbox, browser extension, Google Chat, and Google Workspace/Gmail add-on. — [Integrations made by Trello](https://support.atlassian.com/trello/docs/integrations-made-by-trello/)
- Trello app for Slack: create cards, preview links, save messages to Inbox, slash commands (`/trello create`, `/trello search`, link a channel to a board), and Slack notifications when combined with the Slack Power-Up. — [The Trello app for Slack](https://support.atlassian.com/trello/docs/the-trello-app-for-slack/)
- Jira-in-Trello: attach Jira work items, Smart Links, link cards, Jira lists driven by JQL (Premium board required for Jira lists), automation actions, and creating a Jira work item from a Trello card. — [Use Jira in Trello](https://support.atlassian.com/trello/docs/use-jira-in-trello/); [View work from Jira in a Trello list](https://support.atlassian.com/trello/docs/view-work-from-jira-in-a-trello-list/); [Create Jira work items from Trello cards](https://support.atlassian.com/trello/docs/create-jira-work-items-from-trello-cards/)
- Confluence: attachments, Smart Links, link cards, and send highlighted text to Trello Inbox. — [Use Confluence in Trello](https://support.atlassian.com/trello/docs/use-confluence-in-trello/)
- Gmail/Google Chat add-on creates cards from email or chat; paid plans can use AI summarization. — [Trello for Google Workspace](https://support.atlassian.com/trello/docs/trello-for-gmail-add-on/)
- Browser extension (Chrome and other Chromium browsers) saves a page, image, highlight, or link to Inbox. — [Trello browser extension](https://support.atlassian.com/trello/docs/trello-browser-extension/)
- Boards can sync due dates to Google Calendar or Outlook via an iCal URL from Calendar view. Google Calendar updates may take up to 24 hours. — [Use Trello with Google Calendar](https://support.atlassian.com/trello/docs/using-trello-with-google-calendar/); [Use Trello with Microsoft Outlook](https://support.atlassian.com/trello/docs/using-trello-with-microsoft-outlook/)
- Email-to-board and email-to-inbox create cards; a card’s unique email address adds comments. — [Create cards by email](https://support.atlassian.com/trello/docs/creating-cards-by-email/)
- Developer docs: “The best way to build on top of Trello is to create a Power-Up”, with card/board buttons, attachment previews, and more. Last updated 1 Oct 2026 on the fetched developer home. — [Get Started Building on Trello](https://developer.atlassian.com/cloud/trello/)
- Kanri README core features do not include integrations. Import sources are Kanri, Trello, and GitHub Projects (plus KanbanElectron full import). — [README.md](/Users/khushal/code-playground/kanri/README.md); [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue)
- Kanri’s Tauri capability allow-list for opening URLs is only `https://kanriapp.com/*`, `https://github.com/kanriapp/*`, and a Discord invite. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json)
- Kanri CSP `connect-src` is `'self' ipc: http://ipc.localhost`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Kanri frontend dependencies include no HTTP client, OAuth SDK, or third-party integration library. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- Kanri agent access is described in the glossary as “Agent access”, with “Avoid: API, integration, MCP”. — [GLOSSARY.md](/Users/khushal/code-playground/kanri/GLOSSARY.md)

### Inferences
- A local plugin/Power-Up system is a **product gap**, but most named Trello integrations (Slack, Jira, Drive, Gmail, calendar sync, email-to-board) are **offline-first consequences**.
- GitHub Projects TSV import is a one-shot file import, not a live GitHub Power-Up.
- Kanri’s Discord/GitHub/kanriapp.com opener links are support links, not product integrations.

### Gaps
- The full third-party Power-Up marketplace catalogue was not enumerated; `trello.com/power-ups` is JS-rendered and did not yield a list.
- Voting Power-Up is documented in support (`using-the-voting-power-up`) but was not in the “Power-Ups made by Trello” topic-set extract.

---

## Does Trello have a public REST API, webhooks, OAuth apps? Does Kanri have an API besides local MCP agent tools?

### Takeaway
Trello has a public REST API at `https://api.trello.com/1`, webhooks, Trello Auth tokens, OAuth 1.0, OAuth 2.0, Power-Up apps, and a cloud MCP server. Kanri has no public REST API, no webhooks, and no OAuth. Its only programmatic interface is local MCP agent access over a Unix socket, and that is not offered on Windows.

### Cited Findings
- Trello REST API can retrieve boards, cards, and members, or create, update, and delete content. Methods: GET, POST, PUT, DELETE. Full docs: `https://developer.atlassian.com/cloud/trello`. Example: `curl 'https://api.trello.com/1/members/me/boards?key={yourKey}&token={yourToken}'`. — [Getting started with Trello REST API](https://support.atlassian.com/trello/docs/getting-started-with-trello-rest-api/)
- API keys are tied to a Power-Up. A user token plus key can read boards, create and update cards/lists/boards/workspaces, and more. Tokens should be treated as passwords. — [Getting started with Trello REST API](https://support.atlassian.com/trello/docs/getting-started-with-trello-rest-api/)
- Authorization options: `1/authorize` token flow with scopes `read`, `write`, `account` and expirations `1hour`, `1day`, `30days`, `never`; basic OAuth 1.0; OAuth 2.0 3LO with limited-lifetime refreshable tokens and granular scopes. — [Authorization](https://developer.atlassian.com/cloud/trello/guides/rest-api/authorization/); [Getting Started with OAuth 2.0](https://developer.atlassian.com/cloud/trello/guides/rest-api/oauth-2-getting-started/)
- Webhooks notify a `callbackURL` when a watched model changes. They belong to tokens. Creation requires the callback to answer HTTP HEAD with 200. OAuth 2.0 apps use `POST /1/webhooks`. There is no limit on the number of webhooks. — [Webhooks](https://developer.atlassian.com/cloud/trello/guides/rest-api/webhooks/); [API Rate Limits](https://support.atlassian.com/trello/docs/api-rate-limits/)
- Rate limits: 300 requests per 10 seconds per API key and 100 per 10 seconds per token; excess returns 429. — [API Rate Limits](https://support.atlassian.com/trello/docs/api-rate-limits/)
- Trello MCP is a cloud bridge at `https://mcp.trello.com/v1`, using OAuth 2.0, available on any plan, for ChatGPT, Claude, Cursor, VS Code, and Gemini CLI. It can read, search, and write boards/cards; destructive deletes are not supported. — [Connect Trello to AI Assistants with Trello MCP](https://support.atlassian.com/trello/docs/connect-trello-to-ai-assistants-with-trello-mcp/)
- Kanri’s Rust side “registers plugins and the agent relay, and has no custom commands”. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Agent access: helper `kanri-agent-helper` is a stdio MCP server; relay listens on `agent.sock` (`agent-dev.sock` in debug) in the app data folder; handler runs in the webview. Tools are listed in `agent/catalogue.ts`. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [agent-helper/package.json](/Users/khushal/code-playground/kanri/agent-helper/package.json); [src-tauri/src/agent_relay.rs](/Users/khushal/code-playground/kanri/src-tauri/src/agent_relay.rs)
- Catalogue tools: `kanri_list_boards`, `kanri_get_board`, `kanri_get_card`, `kanri_search_cards`, `kanri_create_board`, `kanri_create_card`, `kanri_set_description`, `kanri_add_subtask`, `kanri_update_subtask`, `kanri_tag_card`, `kanri_create_tag`, `kanri_untag_card`, `kanri_add_comment`, `kanri_update_card`, `kanri_move_card`. “No tool deletes anything.” — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)
- Agent access is opt-in in Settings, Unix-only (macOS and Linux), and requires Kanri to be open for calls. The helper can list tools while Kanri is closed, but forwarding needs the socket. — [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue); [utils/platform.ts](/Users/khushal/code-playground/kanri/utils/platform.ts); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [agent-helper/src/server.ts](/Users/khushal/code-playground/kanri/agent-helper/src/server.ts)
- Full JSON export includes `agentAccessEnabled`, but import never restores that flag: “a file must not be able to let agents in”. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue)

### Inferences
- Kanri MCP is **not** a general public API: it is local IPC for AI coding agents, opt-in, non-destructive, and unavailable on Windows.
- A local REST/HTTP API or webhooks that call out to the internet would conflict with Kanri’s CSP and “never cloud sync” stance. A localhost-only API could be a **product gap**, but it is not present.
- Trello’s public API, OAuth apps, and cloud MCP are **offline-first consequences**.
- Trello MCP and Kanri MCP overlap in purpose (AI tools acting on cards) but differ in transport: Trello MCP is cloud OAuth; Kanri MCP is a local helper plus Unix socket.

### Gaps
- The Trello REST OpenAPI/Swagger file was downloaded (`swagger.v3.json`, 275 KB) but not fully inventoried endpoint-by-endpoint.
- Whether Kanri’s helper can be used as a generic local API by non-MCP clients was not tested; the helper is documented as MCP over stdio.

---

## What import/export exists (Trello JSON, CSV, print, PDF)? What can Kanri import/export?

### Takeaway
Trello exports board JSON on all plans, CSV and Workspace bulk export on Premium, and can print a board or card from the web. Trello has no generic JSON/CSV re-import. Kanri imports Kanri JSON, Trello JSON, GitHub Projects TSV, and KanbanElectron JSON, and exports Kanri board JSON, full JSON backup, and theme JSON. Kanri has no CSV, print, or PDF.

### Cited Findings
- All Trello board members can export a board as JSON. Premium boards can export CSV. Trello cannot re-import JSON or CSV to recreate a board. JSON includes the 1,000 most recent actions, including comments. CSV omits comments and archived cards unless `.csv` is appended to the board URL. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- Premium Workspace admins can export all Workspace boards as CSV and JSON, optionally with raw attachments in a ZIP. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/); [Trello Premium user guide](https://support.atlassian.com/trello/docs/trello-premium-user-guide/)
- Inbox cards cannot be exported until moved to a board. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- Trello has no generic import tool. Options: paste newline-separated titles as cards, use the REST API, or use third-party import Power-Ups. — [Import data into Trello](https://support.atlassian.com/trello/docs/importing-data-into-trello/)
- Trello print (web only, not mobile): print a board (card fronts only) or a single card (card back; comments if the activity section is open). Third-party print Power-Ups and Chrome extensions exist. No native PDF export is documented. — [Printing in Trello](https://support.atlassian.com/trello/docs/printing-in-trello/)
- Dashcards can export their table as CSV. — [Dashcards](https://support.atlassian.com/trello/docs/trello-dashcards/)
- Kanri import (add boards): Kanri JSON, Trello JSON, GitHub Projects TSV. Full replace: Kanri JSON, KanbanElectron JSON. Export: one board JSON, or everything (boards, pins, theme, settings). — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- Trello import maps open lists, card name/description/due/labels, flattens all checklists into Kanri subtasks, and copies board labels. Closed lists are skipped. Card `closed` is in the Zod schema but the conversion loop does not skip closed cards on open lists. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts)
- GitHub import expects TSV header `Title	URL	Assignees	Status	Labels`; URL becomes the description; assignees are ignored. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue)
- Board export from the board menu or home tile writes one board as JSON. — [utils/exportBoard.ts](/Users/khushal/code-playground/kanri/utils/exportBoard.ts); [pages/kanban/[id].vue](/Users/khushal/code-playground/kanri/pages/kanban/[id].vue)
- Custom themes can be imported and exported as JSON. — [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue)
- README: “Basic data import from Trello, granular or full export for backups”. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Kanri source has no print, CSV, or PDF export path (grep of app source for those features found none outside license text). — repository grep of `*.{vue,ts,js}`

### Inferences
- CSV export, print, and PDF are **product gaps**: they can be generated from local JSON.
- Trello’s inability to re-import its own JSON is a Trello limitation; Kanri’s JSON round-trip is stronger for backups.
- Trello import into Kanri is lossy for members, comments, attachments, custom fields, start dates, archived cards on closed lists, and multiple named checklists (flattened). That is a conversion gap, not a missing importer.
- Workspace bulk export with attachments is an **offline-first consequence** of Trello’s hosted attachment store. Kanri has no attachments.

### Gaps
- Whether Trello’s browser print dialog can “Save as PDF” was not stated; the print article only describes printing.
- Kanri Trello import behaviour for archived (`closed: true`) cards on open lists was inferred from code, not from a runtime test.
- Personal Data Export for Trello accounts is mentioned but the dedicated article was not fetched.

---

## What mobile apps, offline mobile, widgets, and desktop apps exist for Trello vs Kanri (Tauri desktop, any mobile)?

### Takeaway
Trello ships web, iOS, Android, widgets, and Mac/Windows desktop apps, all requiring network except limited Android offline card creation that syncs later. Kanri is a Tauri desktop app for Windows, macOS, and Linux, works offline by design, and has no mobile app or widgets. Linux desktop is a Kanri advantage; mobile is a Trello advantage.

### Cited Findings
- Trello desktop apps: macOS and Windows. They “require an active internet connection and do not support offline syncing.” Features include OS notifications, global shortcuts, and quick-add. The desktop article says macOS 11.0+; the platforms support article says macOS 12+ and Windows 10 or 11, 64-bit. — [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/); [What browsers and mobile platforms does Trello support?](https://support.atlassian.com/trello/docs/what-browsers-and-mobile-platforms-does-trello-support/)
- Trello web: latest Chrome, Safari, Firefox, Edge. Mobile apps: iOS 26.5+ and Android 10+ with Google Play (as of the fetched support article). — [What browsers and mobile platforms does Trello support?](https://support.atlassian.com/trello/docs/what-browsers-and-mobile-platforms-does-trello-support/)
- Trello platforms marketing page lists Web, Mobile, and Desktop. — [Trello platforms](https://trello.com/platforms)
- If Trello loses server connection, edits “will not be synced or saved”; the user is told to reload after reconnecting. — [Losing connection to Trello servers](https://support.atlassian.com/trello/docs/losing-connection-to-trello-servers/)
- Android: when offline, creating a card is saved and executed when the connection returns. Assigned cards are synced periodically for due-date reminders. — [Trello on Android](https://support.atlassian.com/trello/docs/trello-on-android/)
- iOS and Android widgets can add cards to Inbox or a chosen list and mark cards complete. — [Trello Widgets for iOS](https://support.atlassian.com/trello/docs/trello-widgets-for-ios/); [Trello Widget for Android](https://support.atlassian.com/trello/docs/trello-widget-for-android/)
- Inbox, Planner, Map, and card templates (create-from-template) work on mobile; Dashboard does not; Timeline mobile support is disputed (see views section). Printing is not on mobile. — [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/); [Map view](https://support.atlassian.com/trello/docs/map-view/); [Dashboard view](https://support.atlassian.com/trello/docs/dashboard-view/); [Printing in Trello](https://support.atlassian.com/trello/docs/printing-in-trello/)
- iOS can subscribe to a board iCal feed in Apple Calendar; that setup is done in the phone browser, not the Trello app. — [Viewing your cards’ due dates on a calendar in iOS](https://support.atlassian.com/trello/docs/viewing-your-cards-due-dates-on-a-calendar-in-ios/)
- Kanri README: available for Windows, macOS, and Linux; download page, GitHub releases, Homebrew cask. “No internet connection or account needed.” Data stays in a local file; “there will never be any cloud sync built in.” — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Kanri is a Tauri 2 desktop bundle (`targets: all`), product name `kanri`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- `src-tauri/src/lib.rs` has `#[cfg_attr(mobile, tauri::mobile_entry_point)]`, and Cargo excludes autostart/single-instance/window-state on Android/iOS, but there is no mobile app target, store listing, or mobile UI in the repo. README download instructions are desktop-only. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml); [README.md](/Users/khushal/code-playground/kanri/README.md)
- README roadmap: after 1.0, maintenance; before 1.0, “a widget panel”. No mobile app is listed. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- `pnpm dev` in a browser is not full Kanri: Tauri plugin calls fail. Real use is `pnpm tauri dev`. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)

### Inferences
- Offline desktop use is Kanri’s core design, not a gap. Trello desktop is an online shell.
- Linux desktop support is a Kanri capability Trello’s official desktop apps do not list.
- Mobile apps and home-screen widgets are a **product gap**. They do not require a cloud if they read the same local store, but Trello’s mobile value (push, widgets, Inbox capture, offline queue with later sync) is partly an **offline-first / no-account consequence**.
- Kanri’s Tauri mobile entry point is scaffolding, not a shipped client.

### Gaps
- Official Trello docs did not give a full offline-capability matrix for the iOS app; Android offline create-and-sync is documented.
- The macOS minimum version conflict (11 vs 12) is unresolved between two official articles.
- Whether Trello offers a Linux desktop app: official desktop docs list only macOS and Windows.

---

## Does Trello have templates gallery, board templates, card templates? Kanri?

### Takeaway
Trello has a community template gallery, board templates (Premium/Enterprise for private/Workspace templates; public templates free), and card templates. Kanri can create a board with default columns or example cards, and can duplicate a board. It has no template gallery, no saved board templates, and no card templates.

### Cited Findings
- Community template gallery at `trello.com/templates`, also via Create → Start with a Template. Templates may be from Trello or the community. Creating a board from a template can keep or discard cards. Gallery locales: English, French, Portuguese. — [Community template gallery](https://support.atlassian.com/trello/docs/community-template-gallery/)
- A board can be turned into a template. Premium/Enterprise can make private or Workspace-visible templates; any public board can be a public template for free. Templates hide comments and activity. Mobile can view and copy templates; converting to/from template is web-only. — [Turn your board into a template](https://support.atlassian.com/trello/docs/creating-template-boards/)
- Premium plan features include “Template boards”. — [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)
- Card templates: Make template on a card; create from template on the card back or at the bottom of a list. Dates are hidden and not copied. Editing a template does not update cards already created from it. Templates are not shared across boards. Mobile can create from a template but cannot create or edit templates. — [Create a template card](https://support.atlassian.com/trello/docs/creating-template-cards/)
- AI-generated boards are a separate Trello feature listed in support navigation. — [Trello resources](https://support.atlassian.com/trello/resources/)
- Kanri new-board form: user names the board and edits column titles; default columns are Backlog, Todo, Work in progress, Done. A checkbox “example columns” copies a fixed example board (Todo / Doing-style sample cards). — [components/NewBoardForm.vue](/Users/khushal/code-playground/kanri/components/NewBoardForm.vue); [utils/boardDefaults.ts](/Users/khushal/code-playground/kanri/utils/boardDefaults.ts); [utils/exampleData.ts](/Users/khushal/code-playground/kanri/utils/exampleData.ts)
- Duplicate board copies columns and cards, appends “ (duplicate)”, and assigns new card numbers. — [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts)
- Agent `kanri_create_board` creates an empty board with default or caller-supplied columns and “never adds example cards”. — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)
- Kanri glossary “Tracker template” is a markdown file of project rules (`docs/agents/issue-tracker-kanri.md`), not an in-app board or card template. — [GLOSSARY.md](/Users/khushal/code-playground/kanri/GLOSSARY.md)
- No Kanri UI string or page implements a templates gallery, “make template”, or “create from template”. — [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json); [pages/](/Users/khushal/code-playground/kanri/pages)

### Inferences
- Board templates, card templates, and a local starter gallery are **product gaps**. Duplicate board is a partial substitute for reusing a board layout.
- A hosted community gallery with public sharing is an **offline-first consequence**. A bundled set of local starter boards would not be.
- Kanri’s example-columns checkbox is a single built-in sample, not a template system.

### Gaps
- The live gallery contents and template count were not retrieved; `https://trello.com/templates` requires JavaScript.
- Whether free Trello can save personal card templates was not explicitly plan-gated in the card-template article.

---

## Cross-cutting gap summary for the report writer

| Capability Trello has | Kanri today | Gap type |
| --- | --- | --- |
| Table, Calendar, Timeline, Dashboard views | Board only | Product gap |
| Map view | No location field | Product gap (map tiles may need network) |
| Inbox + Planner | No capture inbox or calendar planner | Mixed: local versions possible; email/Slack/calendar sync is offline-first |
| Cross-board search with operators and saved searches | Title search, in-board filter, name-only quick switcher | Product gap |
| Structured board filters (due, member, status, activity) | Text filter on name/tag/description | Product gap for local fields; member/activity is offline-first |
| Butler/Automation (rules, schedule, due date, buttons) | None | Product gap for local rules; HTTP/email/Jira/Slack actions are offline-first |
| Power-Ups and Slack/Jira/Drive/Gmail integrations | File import only | Mostly offline-first; a local plugin API would be a product gap |
| Public REST API, webhooks, OAuth apps, cloud MCP | Local MCP agent tools only (Unix, app must be open) | Offline-first for public/cloud API; local API is a product gap |
| CSV export, print | JSON only | Product gap |
| Trello JSON import | Yes, lossy | Kanri has this |
| iOS/Android apps and widgets | Desktop only | Product gap |
| Linux desktop | Yes | Kanri has this; Trello desktop docs omit Linux |
| Offline desktop | Yes | Kanri has this; Trello desktop requires internet |
| Template gallery, board templates, card templates | Example board + duplicate | Product gap for local templates; public gallery is offline-first |

Kanri MCP must not be described as a public API. It is opt-in local agent access, documented in-repo as distinct from an API (`GLOSSARY.md`: Agent access, “Avoid: API, integration, MCP”).
