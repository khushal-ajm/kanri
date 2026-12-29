# Collaboration and notifications: Trello vs Kanri

Research date: 22 December 2026. Scope is multi-user and communication capabilities only: workspaces, members, permissions, comments, mentions, activity, notifications, watching, email, assignments, and real-time sync. Board/card field inventory and automation/Power-Ups are out of scope except where they affect collaboration.

Kanri sources are the local repository at `/Users/khushal/code-playground/kanri`. Trello sources are official Atlassian support and developer docs fetched on this date.

---

## Is Kanri single-user only? Is there any sharing, sync, accounts, or multiplayer in the repo?

### Takeaway
Kanri is a single-user, offline desktop app with no accounts, no cloud sync, and no human multiplayer. The only non-UI access path is optional local agent access over a Unix socket, which is machine-local IPC for AI coding agents, not collaboration between people.

### Cited Findings
- The README states: “No internet connection or account needed.” — [README.md](/Users/khushal/code-playground/kanri/README.md)
- The README describes Kanri as “a simpler, more user-friendly *offline* alternative to other cloud-based Kanban applications” and states: “No matter what features get added, your data will always be yours, and there will never be any cloud sync built in.” — [README.md](/Users/khushal/code-playground/kanri/README.md)
- The README says a future option to save boards to different file paths “will make the usage of tools such as Syncthing easier, but it's up to you what you do with your data.” — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Core features listed in the README are Kanban layout, customization, “Offline data storage in one simple `.json` file”, keyboard shortcuts, and “Basic data import from Trello, granular or full export for backups”. Sharing, members, and notifications are not listed. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- The README roadmap lists “reminders, card images” as future small/mid-sized features. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- `package.json` describes the product as “Offline-first Kanban board desktop app”. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- `CLAUDE.md` describes Kanri as “an offline-first Kanban desktop app” and states that “All data lives in one Tauri `LazyStore` file, `.kanri.dat`”. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md)
- Persistence is a Pinia store wrapping `new LazyStore(".kanri.dat")`. — [stores/tauriStore.js](/Users/khushal/code-playground/kanri/stores/tauriStore.js)
- Tauri plugins registered in Rust are opener, os, fs, dialog, log, window-state, store, persisted-scope, autostart, and single-instance. There is no HTTP, notification, or auth plugin. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- `src-tauri/Cargo.toml` lists the same local plugins and no network client crate. — [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml)
- Frontend dependencies include Tauri store/dialog/fs/log/opener/os/autostart, but no HTTP client, auth SDK, or websocket library. — [package.json](/Users/khushal/code-playground/kanri/package.json)
- The app CSP `connect-src` is `'self' ipc: http://ipc.localhost`. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Capability allow-list for opening URLs is limited to `https://kanriapp.com/*`, `https://github.com/kanriapp/*`, and a Discord invite. — [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json)
- Tauri bundle long description: “Kanban board application made for offline usage”. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Pages in the app are board home, a kanban board, settings, import/export, and licenses. There is no login, members, or notifications page. — [pages/](/Users/khushal/code-playground/kanri/pages)
- App routes/pages present: `pages/index.vue`, `pages/kanban/[id].vue`, `pages/settings.vue`, `pages/import.vue`, license pages. — [pages/index.vue](/Users/khushal/code-playground/kanri/pages/index.vue)
- Sharing that exists is file-based: a board can be exported to JSON via a save dialog. — [utils/exportBoard.ts](/Users/khushal/code-playground/kanri/utils/exportBoard.ts); [pages/kanban/[id].vue](/Users/khushal/code-playground/kanri/pages/kanban/[id].vue)
- Full-data export writes boards and settings keys to a JSON file. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue)
- Import supports Kanri board/full JSON, Trello JSON, GitHub Project, and Kanban Electron. Trello import maps lists, cards, labels, checklists, description, and due date; it does not import Trello members, comments, or actions. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts)
- `Board` has `id`, `title`, `columns`, optional background, `lastEdited`, `createdAt`, and `globalTags`. There is no members, visibility, or workspace field. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- `Card` has color, description, due date, due-date flags, name, number, priority, tasks, type, tags, comments, blockedBy, and parent. There is no assignee/member field. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- A grep of the repo for `members` in TypeScript/Vue/JS found no card or board membership model (the only hit was GPL license text). — [pages/licenses/dev_js.vue](/Users/khushal/code-playground/kanri/pages/licenses/dev_js.vue)
- Agent access, when enabled, listens on a Unix socket (`agent.sock` / `agent-dev.sock`) “that only the user can open” and forwards requests to the local webview. It is Unix-only and not started on Windows. — [src-tauri/src/agent_relay.rs](/Users/khushal/code-playground/kanri/src-tauri/src/agent_relay.rs); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Settings expose `agentAccessEnabled`, default off: “Lets AI coding agents reach the boards while Kanri is open.” — [stores/settings.ts](/Users/khushal/code-playground/kanri/stores/settings.ts)
- Settings UI copy: “Lets AI coding agents such as Claude Code read and change your boards while Kanri is open. Agents can never delete anything.” — [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- Desktop builds use `tauri_plugin_single_instance` to focus the existing window if a second launch occurs. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Board mutations autosave locally 100 ms later; there is no remote save. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts)

### Inferences
- Kanri is single-user by product design, not by an unfinished feature. The README explicitly rules out built-in cloud sync.
- File export/import is the only sharing mechanism between people. Two people cannot open the same live board.
- Agent comments and MCP tools create a local human–agent conversation on one machine. That is not multi-user collaboration.
- Absence of auth, HTTP, notification plugins, member types, and account pages is evidence of absence, not an overlooked search miss.
- Syncthing-style file sync is mentioned as a possible future user-managed workaround, not as a Kanri feature.

### Gaps
- Whether any unreleased branch or website copy contradicts the README’s “never be any cloud sync” statement was not checked beyond this checkout and the README.
- Windows agent access is documented as unavailable; that does not change the single-user conclusion.

---

## What Trello workspace/board membership model exists (admin, member, observer, guest, public boards, invite links)?

### Takeaway
Trello is account-based and multi-user. Boards live in Workspaces; people are Workspace members, board admins, normal board members, Premium observers, or Workspace guests. Boards can be private, Workspace-visible, Organization-visible (Enterprise), or public. Invites work by email/username, shareable join links, and join requests.

### Cited Findings
- “Workspaces can be thought of as containers for boards, and all boards must be in a Workspace.” — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/)
- On free Workspaces, all members are equal: anyone can invite members, edit the Workspace profile, and change some settings. Free Workspace admin status does not grant admin control over other people’s boards. — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/)
- On Standard and Premium, Workspace admins have admin control over any board in the Workspace without being invited by the board admin. — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/)
- “You must be a Workspace admin to add new members to a Workspace.” Invites can use email or Trello username; people without accounts get a signup email. Bulk invite uses semicolon-separated emails/usernames. — [Invite people to a Workspace](https://support.atlassian.com/trello/docs/inviting-people-to-a-workspace/)
- Adding someone to a Workspace does not automatically add them to boards. — [Invite people to a Workspace](https://support.atlassian.com/trello/docs/inviting-people-to-a-workspace/)
- Workspace guests can be converted to members from the Members page. — [Invite people to a Workspace](https://support.atlassian.com/trello/docs/inviting-people-to-a-workspace/)
- People added to a board are board members. “Normal board members can always see and edit all cards on a board.” Add via Share, searching name/username/email, then choose member or observer. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- If Share is missing, the board may allow only admins to invite. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- A person invited to a board who is not a Workspace member becomes a guest automatically. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- Logged-in users who open a board they cannot access can request to join. Board admins approve as Admin, Member, or Observer if the plan allows. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- Someone without a Trello account can be invited by email; they remain a virtual/unverified user until they verify. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- Virtual users are placeholder accounts created when someone is invited but has not finished signup. They can still be added to cards or boards. — [What's a virtual user?](https://support.atlassian.com/trello/docs/whats-a-virtual-user/)
- Board permission types documented: Invited Members, Board Members, Observers (Premium Workspaces only), Workspace Members, Guest, Board Admin. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- “A 'Normal' member is simply a member of a board. Normal members can edit or add to the board without restrictions.” — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- “An observer is a member with read-only access to a board. (Observers are only available to Workspaces with Trello Premium).” — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- Only a board admin can remove users and change commenting permissions. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- Who can add/remove board members can be set to Admins only, or All Members (default). — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- Workspace editing can let any Workspace member join and edit a non-private Workspace board without an invite. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)
- Board visibility levels: Private (board members, plus Workspace admins in paid Workspaces), Workspace (visible and editable by Workspace members by default; admins can block join/edit), Organization (Enterprise), Public (anyone with the link can view; only members can edit; public boards can allow any Trello account to vote or comment). — [Change the visibility of a board](https://support.atlassian.com/trello/docs/changing-the-visibility-of-a-board/)
- Public boards “are visible to anyone on the internet, but not indexed by search engines such as Google.” — [Change the visibility of a board](https://support.atlassian.com/trello/docs/changing-the-visibility-of-a-board/)
- Organization-visible boards can be viewed by anyone who is a member of at least one Workspace in that Enterprise. — [Organization visible boards](https://support.atlassian.com/trello/docs/organization-visible-boards/)
- Observers on Premium can view the board and cards, download attachments, comment and vote if enabled, and export. They cannot move or edit cards, upload attachments, tick checklists, or change board settings. Observer is a per-board permission, not a Workspace-level role. — [Add an observer to a board](https://support.atlassian.com/trello/docs/adding-observers-to-boards/)
- Only Workspace admins and board admins can change a member to observer. — [Add an observer to a board](https://support.atlassian.com/trello/docs/adding-observers-to-boards/)
- “A Workspace guest is person who is a member of a board, but is not a member of the board’s Workspace.” Guests see only invited boards and all cards on those boards. Guests are normal board members by default. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Workspace admins can restrict invitations to Workspace members only. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Single-board guest: invited to one board, not billable. Multi-board guest: on two or more Standard/Premium boards, billed like a member. Guests are free on free Workspace boards. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Only Workspace admins can add a guest to a second Standard or Premium board, because that increases subscription cost. — [Multi-board guests](https://support.atlassian.com/trello/docs/multi-board-guests/)
- Shareable links can invite people to a board or Workspace. Anyone with the link can join, including if the link is forwarded. Links can be deleted. A member’s link works only if that member still has invite permission when it is redeemed. — [Invite people with a shareable link](https://support.atlassian.com/trello/docs/inviting-people-by-using-a-shareable-link/)
- Premium/Enterprise boards can generate observer invite links. — [Invite people with a shareable link](https://support.atlassian.com/trello/docs/inviting-people-by-using-a-shareable-link/)
- When someone joins via a shareable link, the inviter gets an in-app notification; on mobile they also get a push notification. — [Invite people with a shareable link](https://support.atlassian.com/trello/docs/inviting-people-by-using-a-shareable-link/)
- Board admins “can control all aspects of a board, and all boards must have at least one admin.” Only board admins, and Workspace admins in paid Workspaces, can make someone a board admin. — [Make someone an admin of a board](https://support.atlassian.com/trello/docs/making-a-user-an-admin-of-a-board/)
- If a Workspace admin is invited to a board or self-joins, they are added as board admins by default. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/)
- Free Workspaces are limited to 10 collaborators (Workspace members, guests, and pending invites). Over the limit, boards become view-only. — [Collaborator limit for free Workspaces](https://support.atlassian.com/trello/docs/workspace-user-limit/)
- Workspace visibility is Private (default) or Public. Public Workspaces can be found in search engines; members and public boards are visible. Private boards inside a public Workspace stay hidden. — [Set the visibility of a Workspace](https://support.atlassian.com/trello/docs/setting-the-visibility-of-a-workspace-to-public-or-private/)
- API board memberships include `memberType` values such as `"admin"` and `"normal"`, plus `unconfirmed` and `deactivated`. Board prefs include `permissionLevel`, `comments`, `invitations`, and `selfJoin`. — [Trello REST API Object Definitions](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)
- API endpoints include `GET /boards/{id}/memberships`, `PUT /boards/{id}/members/{idMember}`, `DEL /boards/{id}/members/{idMember}`, and invite-by-email. — [Trello REST API Boards](https://developer.atlassian.com/cloud/trello/rest/api-group-boards/)
- Action types include `addMemberToBoard`, `removeMemberFromBoard`, `makeAdminOfBoard`, `makeNormalMemberOfBoard`, `makeObserverOfBoard`, `unconfirmedBoardInvitation`. — [Trello Action Types](https://developer.atlassian.com/cloud/trello/guides/rest-api/action-types/)
- Kanri has no Workspace type, no board membership, no roles, no invite flow, and no visibility setting. Boards are a flat local list. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts); [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts)

### Inferences
- Trello’s membership model is inherent to a hosted multi-account product. Kanri cannot offer admin/member/observer/guest without accounts and a shared backend.
- Kanri’s closest analogue to sharing is exporting a JSON file and having another person import it, which creates a separate copy rather than a shared board.
- Trello guests exist specifically so outsiders can collaborate on one board without joining the Workspace. Kanri has no equivalent outsider role.

### Gaps
- Exact observer availability wording: support docs say Premium; the shareable-link article also mentions Premium and Enterprise. Standard-plan observer availability was not independently confirmed beyond those pages.
- The API object sample shows `memberType` `"admin"` and `"normal"`; observer as an API `memberType` was not confirmed in the fetched sample, though support docs and `makeObserverOfBoard` confirm the product role.

---

## How do Trello comments, @mentions, reactions, and comment editing work vs Kanri comments?

### Takeaway
Both products have card comments that can be added, edited, and deleted. Trello comments are multi-user conversation: named accounts, @mentions that notify people, emoji reactions, attachments, typing presence, shareable comment links, and admin moderation. Kanri comments are local Markdown notes authored as either “You” or an agent, with no mentions, reactions, or notifications.

### Cited Findings
- Trello: “Comments allow you to engage in a conversation on the back of a card.” Comments live in the “Comments and activity” section. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- After commenting on a card you are not already a member of, Trello can offer Watch so you get later comment/edit notifications. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Trello comments can include attachments via the paperclip, including attaching another Trello card or board. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Mentions: type `@` plus username, or use the @ picker. Mentioned users get a notification. Workspace members can be mentioned on any of the user’s boards. If the tagged user is not a board member, they are notified only if the board is Workspace-visible, not if it is Private. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- `@card` mentions all card members; `@board` mentions all board members. Mentions on Inbox cards do not send notifications. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Emoji reactions: Add reaction, pick an emoji; counts update as others react. Anyone who can comment can react. Clicking your own reaction removes it. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Edit/delete: you can edit or delete any comment you made. You cannot edit another user’s comment. Board admins can delete comments made by non-admins. Deleting is permanent. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- A specific comment can be shared via a link icon. Inbox comments cannot be shared. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/); [Share a link to a board, card, comment, or action](https://support.atlassian.com/trello/docs/sharing-links-to-cards-boards-comments-and-actions/)
- If another user is typing a comment, Trello shows their avatar and a speech bubble above the comment box. Inbox cards do not show this. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Commenting permissions: Disabled; Members (default); Members and Observers; Workspace members; Any Trello user (public boards only). Only board admins can change this. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/); [Disable commenting on a board](https://support.atlassian.com/trello/docs/disabling-comments-on-cards/)
- API: `PUT /actions/{id}/text` updates a comment; reactions have GET/POST/DELETE plus a reactions summary. Only comment actions can be updated. — [Trello REST API Actions](https://developer.atlassian.com/cloud/trello/rest/api-group-actions/)
- `commentCard` is an included action type. — [Trello Action Types](https://developer.atlassian.com/cloud/trello/guides/rest-api/action-types/)
- Kanri `CardComment`: `id`, `author: "user" | "agent"`, optional `agentName`, `text`, `createdAt`, optional `editedAt`. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- Zod comment schema allows only those fields; max length 10,000; text must contain non-whitespace. — [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts); [utils/comments.ts](/Users/khushal/code-playground/kanri/utils/comments.ts)
- Kanri comment UI lists comments oldest first, shows author and timestamp, marks edited comments, and lets the user add a Markdown comment. — [components/card-editor/Comments.vue](/Users/khushal/code-playground/kanri/components/card-editor/Comments.vue)
- User comments can be edited in the UI. Agent comments have delete but no edit button (`comment.author === 'user'`). Any comment can be deleted. — [components/card-editor/Comments.vue](/Users/khushal/code-playground/kanri/components/card-editor/Comments.vue)
- Author display is “You” for user comments, or a friendly agent name / “Agent”. — [components/card-editor/Comments.vue](/Users/khushal/code-playground/kanri/components/card-editor/Comments.vue); [i18n/locales/en.json](/Users/khushal/code-playground/kanri/i18n/locales/en.json)
- Comment Markdown is rendered without raw HTML; links and images are disabled. — [utils/commentMarkdown.ts](/Users/khushal/code-playground/kanri/utils/commentMarkdown.ts)
- Store actions: `addComment`, `editComment` (sets `editedAt`), `deleteComment`. — [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts)
- Deleting a comment asks for confirmation because comments have no undo. — [pages/kanban/[id].vue](/Users/khushal/code-playground/kanri/pages/kanban/[id].vue)
- Cards show a comment count badge when comments exist. — [components/kanban/Card.vue](/Users/khushal/code-playground/kanri/components/kanban/Card.vue)
- Agents add comments via `kanri_add_comment`. Agents cannot edit or delete comments. Comments are excluded from card version so commenting does not invalidate an agent’s next card write. — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts); [agent/tools/add-comment.ts](/Users/khushal/code-playground/kanri/agent/tools/add-comment.ts)
- Agent catalogue tells agents to post evidence, questions, and progress notes with comments rather than rewriting the description. — [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)
- A grep for mention/reaction/emoji in Kanri app code found no comment-mention or reaction feature. — [utils/quickSearch.ts](/Users/khushal/code-playground/kanri/utils/quickSearch.ts) (emoji hits are search/pin UI only)
- Trello JSON import into Kanri does not map Trello comments. — [pages/import.vue](/Users/khushal/code-playground/kanri/pages/import.vue); [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts)

### Inferences
- Local comments already exist in Kanri, including edit, delete, timestamps, and Markdown. The collaboration gap is identity, mentions, reactions, attachments-on-comments, moderation roles, and notifying other people.
- Kanri’s two-author model (`user` vs `agent`) is a local analogue of conversation, aimed at a person and coding agents on one machine.
- Trello comment links and @mentions require hosted URLs and accounts; they cannot exist as-is in an offline single-user app.
- Importing a Trello board currently drops the comment history that Trello stores as actions.

### Gaps
- Whether Trello comments support Markdown/rich text beyond the mention/attachment features was not the focus of the commenting article and was not fully inventoried.
- Kanri comment reactions or @-style agent mentions were not found; if they exist under different names they were not located.

---

## What notification channels does Trello have (in-app, email, mobile push, desktop) vs Kanri?

### Takeaway
Trello delivers notifications in-app, by email, as browser/desktop notifications, as native OS notifications from the Trello desktop apps, and as mobile push. Kanri has no notification system: no in-app notification drawer, no email, no OS notifications, and no notification plugin.

### Cited Findings
- “Trello notifications are found in the notification drawer ( ) in the header.” — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Default in-app notifications when someone else: mentions you in a comment; adds you to a card, board, or Workspace; closes a board you belong to; makes you a board or Workspace admin; accepts an invite via your shareable link; mentions you in a checklist item; assigns you to a checklist item; adds or changes a due date on a checklist item you are assigned to. You are not notified of your own actions, including your automations. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Watching a card notifies on comments, due-date add/change, complete/incomplete, attachments, and move/archive. Watching a list or board adds new-card notifications. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Due-date notifications fire only if a due date reminder is set, for watched cards/lists/boards or assigned checklist items. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Email: Trello does not send an email if you already read the in-app notification. Frequency is Never, Periodically (hourly summary), or Instantly. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Email category opt-outs for watched boards/lists/cards: Comments, Due dates, You’re removed from a card, Attachments added, Cards created, Cards moved, Cards archived. Invites, direct mentions, and being added to a card always email. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Browser desktop notifications: “Trello desktop notifications come from your browser. Trello must be open in a browser tab to get desktop notifications.” Enabled via Account settings → Allow desktop notifications. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Default email behavior is periodic for notifications not dismissed in the web UI. Instant email can be enabled in account settings. — [Notifications are not working](https://support.atlassian.com/trello/docs/notifications-are-not-working/)
- Mobile push can be enabled per category or action. Categories include card (added/removed, comment, attachment, change, new card), board (added/removed, made admin, closed), and Workspace (added/removed, made admin). Users can choose mention and watched due-date pushes. — [Mobile push notification settings](https://support.atlassian.com/trello/docs/mobile-push-notification-settings-for-trello/)
- Trello desktop apps for macOS and Windows “allow you to receive native notifications for your operating system.” macOS can show a dock badge and menu-bar icon. The desktop apps “require an active internet connection and do not support offline syncing.” — [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/)
- API: `GET /members/{id}/notifications`, notification read/unread, mark all read, and per-channel blocked notification keys. Sample notification type includes `cardDueSoon`. Notifications have `unread`, `date`, `idMemberCreator`, `idAction`. — [Trello REST API Notifications](https://developer.atlassian.com/cloud/trello/rest/api-group-notifications/); [Trello REST API Members](https://developer.atlassian.com/cloud/trello/rest/api-group-members/)
- Kanri settings cover locale, animations, autostart, spellcheck, sidebar, zoom, add-to-top, card counts, relative due dates, agent access, and board sorting. There is no notification preference. — [stores/settings.ts](/Users/khushal/code-playground/kanri/stores/settings.ts)
- No `tauri-plugin-notification` (or similar) appears in `package.json`, `Cargo.toml`, `lib.rs`, or capabilities. A repo grep for notification plugin names returned no matches. — [package.json](/Users/khushal/code-playground/kanri/package.json); [src-tauri/Cargo.toml](/Users/khushal/code-playground/kanri/src-tauri/Cargo.toml); [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs); [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json)
- Kanri UI uses in-app toasts (`ToastHost`) in the default layout; that is local UI feedback, not a notification inbox. — [layouts/default.vue](/Users/khushal/code-playground/kanri/layouts/default.vue)
- Kanri has no email sending path: CSP blocks general network, and opener URLs are limited to Kanri/GitHub/Discord. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json); [src-tauri/capabilities/main.json](/Users/khushal/code-playground/kanri/src-tauri/capabilities/main.json)
- README roadmap lists reminders as a future feature. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- Email, mobile push, and multi-user in-app alerts are inherent to Trello’s hosted accounts. Kanri cannot send “someone mentioned you” without other users.
- Local OS due-date reminders could exist in Kanri without becoming a multi-user product; the README already lists reminders as planned, and the code currently has none.
- Trello’s desktop app notifications still depend on the cloud service and an internet connection, unlike Kanri’s offline desktop model.

### Gaps
- A complete enumerated list of every Trello notification `type` string was not extracted from the API docs; the fetched sample showed `cardDueSoon`.
- Whether Kanri’s changelog modal or load-error UI should be counted as “notifications” is a product-language question; they are not activity alerts.

---

## Does Trello have activity feeds, watch/subscribe, due-date reminders? Does Kanri?

### Takeaway
Trello has card-level comments-and-activity, a board activity log, watch/subscribe on cards, lists, and boards, and optional due-date reminders. Kanri has due dates with overdue styling on the card, a board `lastEdited` timestamp, and card comments, but no activity feed, no watch/subscribe, and no due-date reminders.

### Cited Findings
- Trello card back has a “Comments and activity” section. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/); [New card back](https://support.atlassian.com/trello/docs/new-card-back/)
- Board menu Activity: “A log of board activity can be found in the activity section. Select All to view all activity, or Comments to view only the comment history on all cards on the board. Select Load more activity at the bottom of the activity feed to view older board activity.” — [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/)
- Board description can mention members. — [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/)
- Home page Highlights shows card conversations from boards you belong to, and Up Next shows due-soon/overdue cards, mention replies, and assigned cards. — [Your Trello home page](https://support.atlassian.com/trello/docs/the-home-page/)
- Watching notifies when another user changes a card, list, or board. Watching a card covers comments, due dates, moves, and archives. Watching a list or board also covers newly created cards. Mentions, membership, admin, and assigned checklist due dates notify regardless of watch. Inbox cards cannot be watched. — [Watch a card, list, or board](https://support.atlassian.com/trello/docs/watching-cards-lists-and-boards/)
- Adding a member to a card automatically starts watching that card. — [Watch a card, list, or board](https://support.atlassian.com/trello/docs/watching-cards-lists-and-boards/); [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Watch state is shown with an eye icon on board, list, and card. Shortcut `s` watches or unwatches a card. — [Watch a card, list, or board](https://support.atlassian.com/trello/docs/watching-cards-lists-and-boards/); [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/)
- API card field `subscribed`: “Whether this member is subscribed to the card”. — [Trello REST API Object Definitions](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)
- Due date reminders are set with the due date. Choose a reminder time or None. “You must set a due date reminder in order to receive a due date notification.” Archived cards do not send due-date notifications. Mobile apps have Set Reminder. Recurring due dates exist on web. — [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/)
- Due-date badge colors: grey (>24h), yellow (due within 24h), red (just due/overdue for 24h), light pink (overdue >24h), green (complete). — [Add a due date or start date to a card](https://support.atlassian.com/trello/docs/adding-dates-to-cards/)
- You must be a card member or watching the card/list/board to get due-date notifications. — [Notifications are not working](https://support.atlassian.com/trello/docs/notifications-are-not-working/)
- JSON board export includes the 1000 most recent actions, including comments. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- API: `GET /boards/{boardId}/actions` and `GET /members/{id}/actions`. Boards expose `dateLastActivity`. — [Trello REST API Boards](https://developer.atlassian.com/cloud/trello/rest/api-group-boards/); [Trello REST API Actions](https://developer.atlassian.com/cloud/trello/rest/api-group-actions/)
- Kanri cards can have `dueDate`, `isDueDateCounterRelative`, and `isDueDateCompleted`. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- Card UI shows due date text and an overdue style when the date is past and not marked complete. Relative countdown text updates while the board stays open. — [components/kanban/Card.vue](/Users/khushal/code-playground/kanri/components/kanban/Card.vue)
- Due dates are edited in the card editor. — [components/modal/EditCard.vue](/Users/khushal/code-playground/kanri/components/modal/EditCard.vue); [components/card-editor/DueDate.vue](/Users/khushal/code-playground/kanri/components/card-editor/DueDate.vue)
- Boards store `lastEdited` and bump it on mutations; home can sort by last edited. That is a board timestamp, not an action log. — [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts); [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- Kanri comments are stored on the card, not as a board-wide activity feed of moves, edits, and membership changes. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- No Kanri watch/subscribe field exists on Board or Card. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- README lists reminders as a future feature, not a current one. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Settings include `defaultRelativeDueDatesEnabled`, which changes due-date display, not reminders. — [stores/settings.ts](/Users/khushal/code-playground/kanri/stores/settings.ts)

### Inferences
- Watch/subscribe is a multi-user notification preference. In a single-user app it has little meaning unless local reminders or agent activity should ping the user.
- A local activity feed of the user’s own edits could exist offline; Trello’s feed is valuable because it records other people’s actions.
- Kanri already surfaces due dates and overdue state on the card. The missing piece versus Trello is reminder scheduling and notification delivery.
- `lastEdited` is not a substitute for Trello’s activity log: it does not record who did what.

### Gaps
- Whether Trello’s card “Comments and activity” feed includes every action type shown in the board menu was not fully enumerated from support docs.
- Kanri undo toasts exist for some destructive actions; they were not treated as an activity feed.

---

## How do assignments/members on cards work in Trello vs Kanri?

### Takeaway
Trello cards can have one or more board members assigned; assignment auto-watches the card and drives notifications, filters, Home, and “cards assigned to you”. Kanri cards have no assignee or member field, so there is no assignment model.

### Cited Findings
- “Board members can be added to cards. A person must be a member of a board in order to add them to a card. When a member is added to a card, they will automatically start watching the card.” — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Card members are notified of all comments, due-date add/change/upcoming, and card moves/archives, unless they later unwatch. — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Members can be added from the card back, quick-edit “Change members”, dragging an avatar from the board header onto a card, Space to add yourself, or `a` to add another member. — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- People cannot be added to Inbox cards until the card is moved to a board. — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- “Once someone is added as a member of a board, they'll be able to see all cards and lists on that board. There isn’t a way to only show someone the cards they’re added to.” — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Virtual users can be added to cards to assign tasks before they finish signup. — [What's a virtual user?](https://support.atlassian.com/trello/docs/whats-a-virtual-user/)
- Cards page lists all cards you are a member of, sortable by board or due date. URL: `https://trello.com/u/my/cards`. — [View all cards you're a member of](https://support.atlassian.com/trello/docs/viewing-all-of-your-cards/)
- Home “Your Items” shows checklist items assigned to you. — [Your Trello home page](https://support.atlassian.com/trello/docs/the-home-page/)
- Workspace Table view can filter by member. — [Workspace Table view](https://support.atlassian.com/trello/docs/workspace-table-view/)
- API card object includes `idMembers`: “An array of member IDs that are on this card”. — [Trello REST API Object Definitions](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)
- Members API includes `GET /members/{id}/cards`. — [Trello REST API Members](https://developer.atlassian.com/cloud/trello/rest/api-group-members/)
- Action types include `addMemberToCard` and `removeMemberFromCard`. — [Trello Action Types](https://developer.atlassian.com/cloud/trello/guides/rest-api/action-types/)
- Default notifications include being added to a card and being assigned to a checklist item. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Kanri `Card` has no members, assignee, or owner field. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)
- Kanri card schema likewise has no member/assignee key. — [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts)
- Kanri agent identity is the MCP client name stored on comments (`agentName`), not a card assignee. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts); [agent/cards.ts](/Users/khushal/code-playground/kanri/agent/cards.ts)
- Trello import schema does not include `idMembers`. — [types/json-schemas.ts](/Users/khushal/code-playground/kanri/types/json-schemas.ts)

### Inferences
- Card assignment in Trello is both a people field and a notification subscription. Without other users, Kanri assignment would be a label-like field unless it drove local reminders.
- Kanri tags could be used informally as assignee labels, but the data model has no first-class assignment.
- Checklist-item assignment in Trello is a further collaboration feature Kanri’s subtasks do not have; Kanri tasks are `{ finished, id?, name }` only. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)

### Gaps
- Whether Trello allows multiple members on one card is implied by “members” plural and `idMembers` as an array; the support article does not state a maximum.
- Checklist-item assignment details were only confirmed via notification docs, not a dedicated checklist-assignment article.

---

## What about real-time updates when two people edit the same board?

### Takeaway
Trello is a connected multi-user service: other members’ comment typing is visible, edits require a live server connection, and the desktop apps do not work offline. Kanri has no multiplayer session at all; one local process owns `.kanri.dat`. Official Trello docs reviewed here do not describe conflict-resolution internals.

### Cited Findings
- If another user is typing a comment, Trello shows their avatar and speech bubble. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- If the client loses connection to Trello servers, a disconnect notice appears. “While you are disconnected from the Trello servers any edits that you make to your Trello cards will not be synced or saved to your boards.” Users are told to reload after reconnecting before editing. — [Losing connection to Trello servers](https://support.atlassian.com/trello/docs/losing-connection-to-trello-servers/)
- Trello desktop apps “require an active internet connection and do not support offline syncing.” — [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/)
- Webhooks notify developer apps when a model changes, via HTTP POST of the action and updated model. — [Trello Webhooks](https://developer.atlassian.com/cloud/trello/guides/rest-api/webhooks/)
- Board members share one board view; guests “can see and use most of the paid features” and get “an identical shared view”. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Kanri data is local `.kanri.dat` with Pinia autosave. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [stores/tauriStore.js](/Users/khushal/code-playground/kanri/stores/tauriStore.js)
- Kanri CSP allows only self/IPC connections. — [src-tauri/tauri.conf.json](/Users/khushal/code-playground/kanri/src-tauri/tauri.conf.json)
- Single-instance plugin focuses the already running Kanri window rather than opening a second editor. — [src-tauri/src/lib.rs](/Users/khushal/code-playground/kanri/src-tauri/src/lib.rs)
- Agent writes go through the boards store and wait for `whenSaved()`. Concurrent agent requests are serialized in the local handler; that is same-machine agent access, not two people. — [CLAUDE.md](/Users/khushal/code-playground/kanri/CLAUDE.md); [agent/tools/add-comment.ts](/Users/khushal/code-playground/kanri/agent/tools/add-comment.ts)
- README: there will never be built-in cloud sync. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- README notes Syncthing as a possible future user-managed file-sync aid, not live multiplayer. — [README.md](/Users/khushal/code-playground/kanri/README.md)

### Inferences
- Real-time multiplayer is inherent to Trello’s hosted architecture and incompatible with Kanri’s stated offline, no-cloud-sync design.
- Trello’s disconnect article implies the live board is server-authoritative: offline edits are not saved.
- If two people copied Kanri’s data file, they would diverge; there is no merge, presence, or locking.
- Agent version checks are local concurrency control for tools, not collaborative editing.

### Gaps
- Official Trello docs reviewed did not describe the transport (websocket vs polling), operational transform/CRDT behavior, or what happens if two people edit the same card field at once.
- Presence beyond comment-typing avatars (for example, who is viewing a board) was mentioned only indirectly in an admin-recovery article title (“Presence and admin indicators”) and was not fetched as a full article.

---

## Are there team features like board collections, workspace views, or admin controls?

### Takeaway
Trello Workspaces add team structure: members pages, admin roles, guest controls, Premium collections, Premium/Enterprise Table and Calendar views across boards, and paid-plan admin powers over every board. Kanri has a personal home list, board pins, and local settings, with no Workspace, collection, cross-board team view, or admin model.

### Cited Findings
- Workspaces group boards for a team or company; Workspace-visible boards can be seen on one page. — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/)
- Collections are a Premium feature for grouping boards inside a Workspace. Atlassian recommends one Workspace plus collections rather than many Workspaces just to group boards. — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/)
- “A collection is a label that Workspace members can apply to boards to group them together.” Collections are viewable by all Workspace members. Boards can be filtered by collection. — [Create a collection of boards in a Premium Workspace](https://support.atlassian.com/trello/docs/creating-collections-for-premium-workspaces/)
- Guests cannot create or edit collections. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Workspace views show cards from multiple boards as Table or Calendar, filterable by label, list, or members. Views are Premium or Enterprise. Visibility can be Private or Workspace visible. — [Workspace views](https://support.atlassian.com/trello/docs/workspace-views/)
- Workspace Table is available to all Workspace members, max 20 boards, and allows basic editing of list, label, member, and due date. Guests outside the Workspace cannot see it. — [Workspace Table view](https://support.atlassian.com/trello/docs/workspace-table-view/)
- Workspace Calendar shows start/due dates across up to 20 boards for Workspace members. — [Workspace Calendar view](https://support.atlassian.com/trello/docs/workspace-calendar-view/)
- Free Workspace admins can invite/remove members and guests, create invite links, convert guests to members, edit Workspace profile, change visibility, upgrade, and delete the Workspace. They cannot administer other people’s boards unless invited as board admin. — [Workspace admin features](https://support.atlassian.com/trello/docs/workspace-admin-capabilities/)
- Standard/Premium Workspace admins can set members to normal vs admin and have admin status on all Workspace boards, including private boards. Premium admins can also control who creates/deletes boards by visibility and who can add guests. — [Workspace admin features](https://support.atlassian.com/trello/docs/workspace-admin-capabilities/)
- Enterprise adds Enterprise admins who enforce security and privacy across Workspaces. — [Workspace admin features](https://support.atlassian.com/trello/docs/workspace-admin-capabilities/)
- A Workspace admin is created by inviting a normal member, then changing Normal to Admin. All free Workspace members are admins. — [Add an admin to a Workspace](https://support.atlassian.com/trello/docs/adding-an-admin-to-a-workspace/)
- Premium can link a Google Apps domain to add a company to the Workspace. — [Invite people to a Workspace](https://support.atlassian.com/trello/docs/inviting-people-to-a-workspace/)
- Workspace admins can export all boards in a Premium Workspace. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- Kanri home lists local boards with search, sort, pin, export, rename, and delete. — [pages/index.vue](/Users/khushal/code-playground/kanri/pages/index.vue)
- Pins are local: `{ id, title, pinIcon?, pinIconText? }` stored with boards. — [stores/boards.ts](/Users/khushal/code-playground/kanri/stores/boards.ts)
- Kanri settings are personal appearance and board-display preferences, plus agent access. — [stores/settings.ts](/Users/khushal/code-playground/kanri/stores/settings.ts); [pages/settings.vue](/Users/khushal/code-playground/kanri/pages/settings.vue)
- There is no Workspace, collection, or admin type in Kanri board types. — [types/kanban-types.d.ts](/Users/khushal/code-playground/kanri/types/kanban-types.d.ts)

### Inferences
- Trello collections and Workspace views are team navigation over shared boards. Kanri pins and home search organize one person’s local boards.
- Admin controls exist because Trello has shared ownership and billing. Kanri has a single owner of local files, so admin roles do not apply.
- Some Trello team views (table/calendar across boards) could theoretically exist locally without multiplayer, but they are still team features in Trello because they are Workspace-scoped and member-filterable.
- Paid-plan differences (observers, collections, Workspace views, admin granularity) matter for Trello teams and have no Kanri counterpart.

### Gaps
- Trello dashboard/map/timeline views were out of scope except as they relate to collaboration; they were not researched in depth.
- Enterprise organization-wide permission articles were only sampled via Organization-visible boards and Workspace admin features.

---

## Cross-cutting: inherent vs locally possible gaps

### Takeaway
Most Trello collaboration features require accounts, a shared server, and other people. A smaller set of communication features already exist locally in Kanri or could exist offline without becoming Trello.

### Cited Findings
- Inherent to Trello’s hosted multi-user design, and absent from Kanri: Workspaces, accounts, board membership and roles, guests, observers, invite links, public boards, @mentions, comment reactions, watch/subscribe, email, mobile push, multi-user in-app notifications, card assignees, live co-editing, Workspace admin controls, collections, and Workspace views. Sources: Trello support URLs cited above; Kanri type/store/plugin absence cited above.
- Already present locally in Kanri: card comments with add/edit/delete, Markdown rendering, timestamps, user vs agent authorship, comment counts on cards, due dates with overdue styling, JSON export/import, board `lastEdited`. — [components/card-editor/Comments.vue](/Users/khushal/code-playground/kanri/components/card-editor/Comments.vue); [components/kanban/Card.vue](/Users/khushal/code-playground/kanri/components/kanban/Card.vue); [utils/exportBoard.ts](/Users/khushal/code-playground/kanri/utils/exportBoard.ts)
- Could exist locally without multiplayer, and currently do not: OS due-date reminders (README lists reminders as future work), a local activity history of the user’s own edits, local comment reactions. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Explicitly rejected by Kanri’s stated product direction: built-in cloud sync. — [README.md](/Users/khushal/code-playground/kanri/README.md)
- Agent access is local collaboration with coding agents, not human teammates. — [src-tauri/src/agent_relay.rs](/Users/khushal/code-playground/kanri/src-tauri/src/agent_relay.rs); [agent/catalogue.ts](/Users/khushal/code-playground/kanri/agent/catalogue.ts)

### Inferences
- Comparing Trello and Kanri on collaboration is mostly a comparison of a hosted team product with a single-user offline tool. Feature gaps in membership, notifications, and real-time sync follow from that architecture.
- The fairest local comparison is comments, due dates, and export: Kanri already has personal versions of comments and due dates, but not Trello’s team communication layer around them.

### Gaps
- This note does not estimate implementation cost or recommend which local features Kanri should add.
