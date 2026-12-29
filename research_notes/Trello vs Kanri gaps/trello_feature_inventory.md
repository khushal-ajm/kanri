# Trello feature inventory (as of 22 December 2026)

Research date: 22 December 2026. Sources are official Trello/Atlassian pages fetched that day unless noted. Trello is cloud-only (web, desktop, mobile); there is no on-premises edition. — [Trello pricing FAQ](https://trello.com/pricing)

Where official pages disagree, both claims are recorded. Older support articles sometimes lag the live pricing page and 2025–2026 product announcements.

---

## What are Trello's core board, list, and card capabilities (members, labels, due dates, checklists, attachments, comments, custom fields, card covers, card aging, templates, copy/move, archive, watch, stickers, voting, etc.)?

### Takeaway
Trello’s core model is still boards → lists → cards, with a dense card back (members, labels, dates, checklists, attachments, comments, covers, stickers) plus paid extras (custom fields, advanced checklists, mirroring, list colors/collapse). Many “classic” extras such as voting and card aging remain Power-Ups rather than built-in board settings.

### Cited Findings

**Boards, lists, cards (structure)**
- A board is a place to track information for a project, team, or workflow; lists organize cards by stage; cards are the smallest unit and hold the details. There is no documented limit on lists per board; cards per board are unlimited in marketing copy, with a hard API/product ceiling of 5,000 open cards per board. — [Trello 101](https://trello.com/guide/trello-101); [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [API limits example](https://developer.atlassian.com/cloud/trello/guides/rest-api/limits/)
- Performance guidance: keep fewer than 1,000 open cards on a board (under 500 if cards have many attachments or checklists). — [Troubleshooting a slow board](https://support.atlassian.com/trello/docs/troubleshooting-a-slow-board/)
- Every board belongs to a Workspace. New boards default to Workspace-visible. — [Create a board](https://support.atlassian.com/trello/docs/creating-a-new-board/)
- Lists can be added at the right of the board or inserted between lists by double-clicking. Lists can be renamed inline, dragged to reorder, moved to another board, copied (including cards’ descriptions, attachments, and comments), archived, and deleted. — [Create a board](https://support.atlassian.com/trello/docs/creating-a-new-board/); [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/); [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [Archive or delete a list](https://support.atlassian.com/trello/docs/archiving-lists-deleting-lists/)
- List actions include “Move all cards in this list” and “Archive all cards in this list.” — [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/); [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Cards in a list can be sorted by alphabetical order, due date, date created, and (when present) date or number Custom Fields. Sorting cannot be undone except by moving cards back. — [Sort cards in a list](https://support.atlassian.com/trello/docs/sorting-lists/)
- List colors (10 colors) and collapsible lists are Standard/Premium/Enterprise features. Collapse hides list content while keeping the name and card count; `\` toggles collapse on hover; the board menu can collapse/expand all lists. Announced 19 April 2024. — [Change the color of a list](https://support.atlassian.com/trello/docs/change-the-color-of-a-list/); [Collapse or expand a list](https://support.atlassian.com/trello/docs/collapse-or-expand-a-list/); [List colors and collapsible lists](https://www.atlassian.com/blog/trello/new-list-features); [Trello pricing](https://trello.com/pricing)
- Double-click empty board space to add a list at that position. Click-and-hold the board background to pan; Shift+scroll pans horizontally. — [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)
- Board title is edited inline (admins only). Board description lives in About this board, along with creator and comment/voting permissions. — [Changing a board's title and description](https://support.atlassian.com/trello/docs/changing-a-boards-title-and-description/); [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/)
- Board backgrounds: six colours, Unsplash photos, or custom uploads (custom uploads are a paid-subscriber feature). Uploaded images can be tiled or cover the screen, with light or dark board text. Background is shared with everyone viewing the board. — [Change a board background](https://support.atlassian.com/trello/docs/changing-board-backgrounds/)
- AI board backgrounds: prompt plus style presets (Realistic, Abstract, Watercolors, None); 10 generation credits per month, separate from card-cover credits; generated images save under Custom backgrounds. — [Change a board background](https://support.atlassian.com/trello/docs/changing-board-backgrounds/)
- Boards can be starred (unlimited), closed (hidden, not deleted), reopened, copied, moved between Workspaces, and deleted. Closing requires board admin or Premium Workspace admin. — [Star a board](https://support.atlassian.com/trello/docs/starring-a-board/); [Close a board](https://support.atlassian.com/trello/docs/closing-a-board/); [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/)
- Copying a whole board copies cards and descriptions but not comments, activity, card members, or archived cards. Copying a list is the fuller copy path. — [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/)
- Board menu (`]` shortcut) holds About this board, activity feed (All vs Comments), labels, archived items, Power-Ups, automation, stickers, settings, and print/export/share. — [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/); [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/)

**Adding and editing cards**
- Add a card at the bottom of a list, at the top via list actions, or in the middle by double-clicking between cards. Hover + Enter opens a card. Paste newline-separated text to create many cards at once. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Trello 101](https://trello.com/guide/trello-101)
- Quick-edit: hover a card and use the pencil, or right-click. Multi-select up to 20 cards with Shift (range in one list) or Cmd/Ctrl (individual). — [Copy a card, list, or board](https://support.atlassian.com/trello/docs/copying-cards-lists-or-boards/); [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/)
- Card descriptions support a rich editor (headings, bold/italic/strikethrough/code, lists, links, images, Markdown view). API description limit is 16,384 characters. — [Format text in Trello](https://support.atlassian.com/trello/docs/how-to-format-your-text-in-trello/); [Card object](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)
- Cards can be marked complete even without a due date (green check on front and back). Template and separator cards cannot be marked complete. Completing a card can trigger automation. — [Mark a card as complete](https://support.atlassian.com/trello/docs/mark-a-card-as-complete/)
- Drag-and-drop moves cards within and across lists. Cards and lists can also be moved to another board; history/activity is not copied, and members who are not on the target board are removed. — [Move cards or lists](https://support.atlassian.com/trello/docs/moving-cards-or-lists/)
- Archive (`c` while hovering) then optionally permanently delete. Archived cards stay indefinitely until deleted. Archived items are not loaded with the board. — [Archive or delete a card](https://support.atlassian.com/trello/docs/archiving-and-deleting-cards/)
- A new card back is rolling out: Add menu under the title, Actions menu, and a bottom nav for Power-Ups, automation buttons, and comments/activity. — [New card back](https://support.atlassian.com/trello/docs/new-card-back/)

**Members on cards**
- Board members can be assigned to cards; assignment auto-watches the card. Members cannot be added to Inbox cards. — [Add a person to a card](https://support.atlassian.com/trello/docs/adding-a-member-to-a-card/)
- Keyboard: Space adds yourself; `m` opens members. — [Learn Trello’s top tips and tricks](https://trello.com/guide/tips-tricks)

**Labels**
- 30 label colors plus a colorless label. Multiple labels per card. Colorless labels show only on the card back. Names are optional; `;` toggles label names on the board. Labels are board-scoped; moving a card copies labels onto the target board. Colorblind-friendly mode adds symbols. Label suggestions appear per list when a board has more than 10 labels. Shortcuts: `l` and number keys 0–9. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/)

**Dates**
- Cards can have start date, due date, and due time. Badges: grey (>24h), yellow (due within 24h), red (just due/overdue, 24h), light pink (overdue >24h), green (complete). Reminders are opt-in per date. Recurring due dates exist on web (not settable on mobile): marking complete advances the cadence. — [Add a due date or start date](https://support.atlassian.com/trello/docs/adding-dates-to-cards/)
- NLP due-date detection from a new card title (“Submit report by Friday”) shipped as a paid AI feature on 30 July 2026. English only; web create only; does not set start dates or times; does not work on existing titles, API, automation, or email-to-board. The same support article says both that the date phrase is removed from the title and that it remains — internal conflict. — [Set a due date from the card title](https://support.atlassian.com/trello/docs/set-a-due-date-from-the-card-title/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)
- AI writing on card descriptions and comments: generate, brainstorm, summarize/shorten, find action items, improve spelling and grammar. The writing article still says this is Premium/Enterprise only, while Standard can create cards with AI summaries. — [Use AI to help write or edit content](https://support.atlassian.com/trello/docs/use-atlassian-intelligence-to-help-write-or-edit-content/)

**Checklists**
- Multiple checklists per card; copy items from another checklist on the board; paste newline-separated items; drag to reorder or move between checklists; hide checked items; progress count on the card front and a progress bar on the back; convert an item to a card (name, due date, assignee carry over). Deleting a checklist or item is permanent. — [Add, delete, and manage checklists](https://support.atlassian.com/trello/docs/adding-checklists-to-cards/)
- Advanced checklists (assign a member and due date per item) are Standard+. Assigned items appear on Home → Your Items and on Calendar view. — [Set due dates for checklist items](https://support.atlassian.com/trello/docs/how-to-use-advanced-checklists-to-set-due-dates/); [Trello pricing](https://trello.com/pricing); [Powerful collaboration features](https://trello.com/guide/powerful-collaboration-features)
- AI-generated checklists from card title/description: paid plans, announced 30 July 2026. — [Add, delete, and manage checklists](https://support.atlassian.com/trello/docs/adding-checklists-to-cards/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)

**Attachments**
- Attach from computer, Trello, Confluence, Jira, or any URL. Computer uploads are stored copies (Amazon S3); cloud files are links. Drag-and-drop and clipboard paste of images work in supported browsers. In-app preview of many document types; rename and reorder attachments. File limits: 10 MB Free, 250 MB paid; no total storage cap. Uploaded attachments require board access (since 1 Dec 2023). WEBP/HEIC/TIFF not supported. Local `file://` paths cannot be attached. — [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/); [Trello pricing](https://trello.com/pricing)
- Card-to-card attachments create a link between cards. — [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/)

**Custom fields**
- Types: checkbox, date, dropdown, number, text. Title max 25 characters. Type cannot be changed later. Optional show-on-front. Max 50 fields per board; dropdowns max 50 options. Filter by field *values*, not field names. Included in JSON and CSV exports. Standard+. Values survive a downgrade to Free but become unavailable. The old Custom Fields Power-Up is gone. — [Add a Custom Field to a card](https://support.atlassian.com/trello/docs/using-custom-fields/); [Trello pricing](https://trello.com/pricing)

**Covers, stickers, separators, card types**
- Covers: color, upload, Unsplash, or existing attachment; half vs full cover; colorblind patterns; first uploaded image auto-covers; board admins can disable covers. AI-generated covers (paid, web/desktop, 10 credits/month). Animated GIF covers if <300px wide and <5 MB. — [Add a card cover](https://support.atlassian.com/trello/docs/what-is-a-card-cover/); [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/)
- Stickers: built-in set, GIPHY via board menu, custom uploads on paid Workspaces (128×128 recommended). — [Add custom stickers to cards](https://support.atlassian.com/trello/docs/adding-and-removing-stickers-from-cards/); [Tips and tricks](https://trello.com/guide/tips-tricks)
- Card types: default, template, board-link, separator (`---`), mirror (paid), link cards (URL previews for many services). Link cards cannot hold comments, dates, or descriptions. — [Card types](https://support.atlassian.com/trello/docs/card-types/); [Link cards](https://support.atlassian.com/trello/docs/link-cards/)
- Card mirroring: paid Workspaces; edit the source from any mirror; viewers need access to the source board; Free creates a Link card instead. Announced around January 2025; May 2025 update made mirrors visible in Table/Calendar/Timeline/Map and board filters. — [Card mirroring](https://support.atlassian.com/trello/docs/mirroring-cards/); [Mirror cards and Jira lists](https://www.atlassian.com/blog/trello/card-mirroring-and-jira-lists); [The new Trello is here](https://www.atlassian.com/blog/trello/new-trello-is-here)
- Merge cards (paid AI, 30 July 2026): drag one card onto another or bulk-merge; originals archived; undo available; web/desktop only. — [Merge cards](https://support.atlassian.com/trello/docs/merge-cards/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)

**Templates**
- Card templates: badge on front; “Create from template” at the bottom of lists; dates hidden and not copied; templates are board-local; can be hidden from the list. Mobile can create from templates but cannot create/edit templates. — [Create a template card](https://support.atlassian.com/trello/docs/creating-template-cards/)
- Board templates: Premium/Enterprise for Workspace templates; any public board can be made a community template. Comments/activity hidden; self-join disabled. Community gallery at trello.com/templates. — [Turn your board into a template](https://support.atlassian.com/trello/docs/creating-template-boards/); [Community template gallery](https://support.atlassian.com/trello/docs/community-template-gallery/); [Trello pricing](https://trello.com/pricing)
- AI board builder (paid, 30 July 2026): prompt generates lists, cards, checklists, due dates, labels, covers, and background; defaults private; web/desktop only. A January 2026 limited New Year’s board builder preceded GA. — [AI-generated boards](https://support.atlassian.com/trello/docs/ai-generated-boards/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you); [New Year board builder](https://www.atlassian.com/blog/trello/trello-new-year-board-builder)

**Watch, vote, aging, locations, dependencies**
- Watch a card, list, or board for comments, dates, moves, archives, and (for lists/boards) new cards. Card members auto-watch. Inbox cards cannot be watched. Eye icon indicates watching. — [Watch a card, list, or board](https://support.atlassian.com/trello/docs/watching-cards-lists-and-boards/)
- Voting is a Trello Power-Up: Vote button on the card back, `v` shortcut, configurable who may vote (members, observers, Workspace, or public). API still exposes `idMembersVoted`. — [Use the Voting Power-Up](https://support.atlassian.com/trello/docs/using-the-voting-power-up/); [Card object](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)
- Card aging is a Power-Up: Regular (fade) or Pirate modes; last-updated timestamp; Evergreen cards do not age. — [Use the Card Aging Power-Up](https://support.atlassian.com/trello/docs/using-the-card-aging-power-up/)
- Cards can store a location (address, name, coordinates) for Map view. — [Card object](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/); [Map view](https://support.atlassian.com/trello/docs/map-view/)
- Trello has no built-in task-dependency engine; docs recommend checklists + linked cards + automation. — [Create and manage task dependencies](https://support.atlassian.com/trello/docs/creating-and-managing-task-dependencies/)

**Delight / completion UX**
- Emoji reactions on comments; confetti when a card is dragged into a list whose title contains 🎉 🎊 🎇 🎆 ✨ 👖. — [Tips and tricks](https://trello.com/guide/tips-tricks); [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Card Repeater Power-Up copies a card on a daily/weekly/monthly/yearly cadence. — [Use the Card Repeater Power-Up](https://support.atlassian.com/trello/docs/using-the-card-repeater-power-up/)
- List Limits Power-Up highlights a list when card count exceeds a set limit. — [Integrate Trello with other apps](https://trello.com/guide/integrate-apps)

**Locations of work / personal surfaces that sit on top of cards**
- Home: Up Next (due/overdue, conversations needing reply, newly assigned), Highlights, Your Items (assigned checklist items), starred and recent boards. — [Your Trello home page](https://support.atlassian.com/trello/docs/the-home-page/)
- Cards page (`trello.com/my/cards`) lists all cards you are a member of, sortable by board or due date. Assigned checklist items appear on Home. — [View all cards you're a member of](https://support.atlassian.com/trello/docs/viewing-all-of-your-cards/); [Find cards and checklist items assigned to you](https://support.atlassian.com/trello/docs/my-work/)

### Inferences
- The “core Kanban” surface is only part of Trello: much of the product now sits in Inbox, Planner, views, automation, and AI capture.
- Voting and card aging being Power-Ups means they are optional board add-ons, not default card fields.

### Gaps
- Exact current numeric limits for labels, checklists, stickers, and attachments per card were only available as example API payloads (“limits may vary”), not as a published product table.
- Whether colorless labels and 30 colors are available on Free was not restated on the pricing table.
- Full list of built-in sticker names was not published on the fetched sticker article.

---

## What collaboration features exist (workspaces, sharing, guests, observers, comments, mentions, notifications, activity feed, email-to-board, Slack/Teams)?

### Takeaway
Collaboration is Workspace-centric: members, guests, and (Premium+) observers share boards with comments, @mentions, watching, and a board activity feed. Capture from email, Slack, and Microsoft Teams feeds a personal Inbox; Slack also has a full Trello app and Power-Up.

### Cited Findings

**Workspaces**
- A Workspace is the container for boards, members, and Workspace views. All boards must live in a Workspace. Free Workspaces: up to 10 open boards and 10 collaborators (members, guests, pending invites). Paid Workspaces: unlimited boards and collaborators. — [What is a Trello Workspace?](https://support.atlassian.com/trello/docs/what-are-trello-workspaces/); [Collaborator limit for free Workspaces](https://support.atlassian.com/trello/docs/workspace-user-limit/); [Trello pricing](https://trello.com/pricing)
- Free collaborator cap rolled out April–May 2024; over-limit Free Workspaces become view-only and automations stop. — [Update on Collaborator Limit](https://www.atlassian.com/blog/trello/new-collaborator-limits)
- Workspace visibility can be public or private (search-engine indexing of the Workspace itself). Board visibility is separate. — [Set permissions and admin controls](https://trello.com/guide/permissions-controls)
- Workspaces can be created, merged, deleted, and boards moved between Workspaces. Workspace settings cover boards, members/guests, visibility, billing, and (Premium) export. — [Merge Workspaces](https://support.atlassian.com/trello/docs/merging-workspaces/); [Move a board to a different Workspace](https://support.atlassian.com/trello/docs/moving-a-board-to-a-different-workspace/); [Manage a Workspace](https://support.atlassian.com/trello/docs/the-workspace-overview/)
- Board collections (Premium/Enterprise) are Workspace-visible labels used to filter boards in the switcher. — [Create a collection of boards](https://support.atlassian.com/trello/docs/creating-collections-for-premium-workspaces/); [Trello pricing](https://trello.com/pricing)

**Board visibility and membership**
- Visibility: Private (board members; paid Workspace admins can still see private boards), Workspace, Organization (Enterprise), Public (anyone with the link can view; only members edit). Current support text says public boards are **not** indexed by Google; the older Trello guide still says they are ranked on search engines. — [Change the visibility of a board](https://support.atlassian.com/trello/docs/changing-the-visibility-of-a-board/); [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/); [Create your first project](https://trello.com/guide/create-project)
- Roles: invited (pending), normal member, observer (Premium+), Workspace member, guest, board admin. Normal members can see and edit all cards on a board; there is no per-card ACL. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/); [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/)
- Invite by name/email or shareable link (and QR in the guide). Shareable links auto-join anyone who has the link. Premium/Enterprise can issue observer join links. — [Add a person to a board](https://support.atlassian.com/trello/docs/adding-people-to-a-board/); [Invite people with a shareable link](https://support.atlassian.com/trello/docs/inviting-people-by-using-a-shareable-link/); [Create your first project](https://trello.com/guide/create-project)
- Guests: board members who are not Workspace members. Single-board guests are not billed; multi-board guests on Standard/Premium are billed like members. Enterprise multi-board guests do not consume a license. Guests on paid Workspaces get paid board features except creating collections and making board templates. — [What is a Workspace guest?](https://support.atlassian.com/trello/docs/board-guests/); [Multi-board guests](https://support.atlassian.com/trello/docs/multi-board-guests/); [Trello pricing](https://trello.com/pricing)
- Observers (Premium/Enterprise): view, download attachments, comment and vote if enabled, export; cannot move/edit cards, upload attachments, tick checklists, or change settings. Unlimited observers; set per board, not Workspace-wide. — [Add an observer to a board](https://support.atlassian.com/trello/docs/adding-observers-to-boards/); [Trello pricing](https://trello.com/pricing)
- Commenting permissions: Disabled / Members / Members and Observers / Workspace members / Any Trello user (public boards only). Who can add/remove members: Admins vs All Members. Workspace editing can allow Workspace members to self-join non-private boards. — [Change permissions on a board](https://support.atlassian.com/trello/docs/changing-permissions-on-a-board/)

**Comments, mentions, activity**
- Comments on the card back; attach files or Trello cards/boards in a comment; @user, @card, @board; emoji reactions; edit/delete own comments; board admins can delete non-admin comments; link to a comment; live “someone is typing” avatars. Inbox comments cannot be shared and do not notify @board. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- @mentions of Workspace members work on Workspace-visible boards even if the person is not a board member; private boards do not notify non-members. — [Comment on a card](https://support.atlassian.com/trello/docs/commenting-on-cards/)
- Board activity feed in the board menu; card activity on the card back. Unlimited activity log is listed on all plans. — [The board menu](https://support.atlassian.com/trello/docs/the-board-menu/); [Trello pricing](https://trello.com/pricing)
- Real-time updates are a marketed collaboration property. — [Atlassian Trello product page](https://www.atlassian.com/software/trello)

**Notifications**
- Always notified when someone else mentions you, adds you to a card/board/Workspace, closes a board you are on, makes you admin, accepts your shareable link, or mentions/assigns you on a checklist item / changes that item’s due date. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/)
- Watching adds comment, due-date, complete, attachment, move/archive, and (list/board) new-card notifications. Due-date notifications require a reminder to be set. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/); [Watch a card, list, or board](https://support.atlassian.com/trello/docs/watching-cards-lists-and-boards/)
- Email frequency: Never / Periodically (hourly) / Instantly. Category opt-outs for watched activity. Browser desktop notifications require a Trello tab; desktop apps provide native OS notifications and a macOS dock badge. — [Receive Trello notifications](https://support.atlassian.com/trello/docs/receiving-trello-notifications/); [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/)
- Mobile push can be enabled per category or per action: card (added/removed, comment, attachment, change, new card), board (added/removed, made admin, closed), and Workspace (added/removed, made admin). Mentions and approaching due dates on watched cards can be toggled. Shareable-link joins are not controlled by these settings. — [Mobile push notification settings](https://support.atlassian.com/trello/docs/mobile-push-notification-settings-for-trello/)

**Email-to-board / email-to-card / Inbox email**
- Each board and each card has a per-user email address. Board email creates a card (email attached; copy kept 90 days). Card email adds a comment. Thread replies that include the board address become comments for 7 days. — [Create cards by email](https://support.atlassian.com/trello/docs/creating-cards-by-email/); [Integrate Trello with other apps](https://trello.com/guide/integrate-apps)
- Inbox: `inbox@app.trello.com` from the account email, or a unique Inbox address from any sender. — [Create cards by email](https://support.atlassian.com/trello/docs/creating-cards-by-email/); [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/)
- AI summary of inbound email/Slack (title, due date, checklist) on paid plans; Slack Inbox AI summary is described as available even when Workspace AI is off, unless Enterprise disabled AI. — [Create cards by email](https://support.atlassian.com/trello/docs/creating-cards-by-email/); [The Trello app for Slack](https://support.atlassian.com/trello/docs/the-trello-app-for-slack/); [Trello pricing](https://trello.com/pricing)

**Slack, Teams, Google Chat, Gmail**
- Slack app: create cards, unfurl Trello links, save messages to Inbox (Save for later, Save, `:inbox_tray:`, Create card from message), join linked Workspace, slash commands. Slack Power-Up adds board alerts. Previews of private boards are not unfurled. Slack app UI is English-only. — [The Trello app for Slack](https://support.atlassian.com/trello/docs/the-trello-app-for-slack/); [Save Slack messages to Inbox](https://support.atlassian.com/trello/docs/save-slack-messages-to-inbox/); [Integrate Trello with other apps](https://trello.com/guide/integrate-apps)
- Microsoft Teams: the integrations directory lists “Trello in Microsoft Teams” with the description “Embed interactive Trello boards in Microsoft Teams.” Inbox marketing and the May 2025 “new Trello” post also mention capturing tasks from Teams. Enterprise Inbox docs currently name email and Slack capture, not Teams. — [Trello integrations](https://trello.com/integrations); [Trello Inbox marketing](https://trello.com/inbox); [The new Trello is here](https://www.atlassian.com/blog/trello/new-trello-is-here); [Manage new Trello features as an Enterprise admin](https://support.atlassian.com/trello/docs/manage-new-trello-features-as-an-enterprise-admin/)
- Google Chat: alerts via Chat Power-Up; creating cards from Chat is not supported by that add-on (use Google Workspace add-on). — [Trello for Google Chat](https://support.atlassian.com/trello/docs/trello-for-google-hangouts-chat/)
- Gmail / Google Workspace add-on: create cards from an open email (subject → title, body → description). — [Trello for Google Workspace](https://support.atlassian.com/trello/docs/trello-for-gmail-add-on/)
- Browser extension (Chrome/Chromium): save page, image, highlight, or link to Inbox, with optional AI summary. — [Trello Browser Extension](https://support.atlassian.com/trello/docs/trello-browser-extension/)

**Inbox as a personal collaboration-adjacent surface**
- Inbox is personal: covers, dates, checklists, attachments allowed; no members, mirroring, or custom fields until the card is moved to a board. Drag Inbox cards onto a board; mark done in Inbox; filter by keyword, created date, status, and due date; sort newest, oldest, or alphabetical; custom background; separate archive. GA with the new Trello on 22 May 2025 (rollout through July 2025; Enterprise later). — [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/); [The new Trello is here](https://www.atlassian.com/blog/trello/new-trello-is-here); [Trello pricing](https://trello.com/pricing)

**Sharing links and print**
- Shareable links to board, card, comment, or action; private items require board membership. Print board (card fronts) or card (card back) from web only. — [Share a link](https://support.atlassian.com/trello/docs/sharing-links-to-cards-boards-comments-and-actions/); [Print a board or card](https://support.atlassian.com/trello/docs/printing-in-trello/)

### Inferences
- Trello collaboration is board-wide: inviting someone to a board exposes every card. Observers are the main read-mostly control, and they are a paid feature.
- Inbox/Planner made Trello more of a personal productivity tool in 2025, while Workspaces remain the team container.

### Gaps
- Official step-by-step docs for capturing Microsoft Teams messages into Inbox were not found; only marketing and the May 2025 announcement mention Teams capture.
- Whether Free users get AI Quick Capture is contradicted: pricing lists basic Quick Capture on Free and AI Quick Capture on Standard+; Slack docs say Inbox AI summary is included for all users.
- No official “presence” or live cursors documentation was found beyond typing indicators in comments.

---

## What views and planning tools exist (Board, Table, Calendar, Timeline, Dashboard, Map, Inbox, Planner, Board collections)?

### Takeaway
Board view is the default Kanban. Premium/Enterprise add Table, Calendar, Timeline, Dashboard, and Map on a board, plus Workspace Table and Calendar. Inbox and Planner (2025) sit beside the board for personal capture and time-blocking. Collections group boards inside a Premium Workspace.

### Cited Findings

**Board view**
- Default Kanban: drag cards across lists; card backs hold detail; Power-Ups and automation attach to the board. — [Activate different views](https://trello.com/guide/activate-views)

**Table (single board)**
- Spreadsheet of all cards on one board; add cards; edit name, due date, list, members, labels inline; filter/sort; drag to reorder when unsorted. Premium/Enterprise, including guests. — [Table view](https://support.atlassian.com/trello/docs/single-board-table-view/); [Trello Table view](https://trello.com/views/table); [Trello pricing](https://trello.com/pricing)

**Calendar (single board)**
- Week or month; start and due dates; drag to change dates; stretch for ranges; advanced checklist due dates; create cards; available on mobile. Custom date fields do not appear. Only due dates sync to external calendars. Premium/Enterprise. — [Calendar view](https://support.atlassian.com/trello/docs/calendar-view/); [Activate different views](https://trello.com/guide/activate-views); [Trello Calendar view](https://trello.com/views/calendar)
- Calendar Power-Up still exists for calendar display plus per-member iCal feeds. Calendar view can “Sync to personal calendar,” producing an iCal URL for Google Calendar, Outlook for Windows, and iOS Calendar. Anyone with the URL can view the feed. Outlook for Mac does not support iCal subscriptions. Third-party calendars refresh on their own interval, not instantly. — [Use the Calendar Power-Up](https://support.atlassian.com/trello/docs/using-the-calendar-power-up/); [Use Trello with Google Calendar](https://support.atlassian.com/trello/docs/using-trello-with-google-calendar/); [Use Trello with Microsoft Outlook](https://support.atlassian.com/trello/docs/using-trello-with-microsoft-outlook/); [Viewing your cards’ due dates on a calendar in iOS](https://support.atlassian.com/trello/docs/viewing-your-cards-due-dates-on-a-calendar-in-ios/); [Trello Calendar view](https://trello.com/views/calendar)

**Timeline**
- Lanes, unscheduled-card drawer, group by list/member/label, zoom day/week/month/quarter/year, stretch dates. Available on mobile. Premium/Enterprise. — [Timeline view](https://support.atlassian.com/trello/docs/timeline-view/); [Activate different views](https://trello.com/guide/activate-views); [Trello Timeline view](https://trello.com/views/timeline)

**Dashboard**
- Default tiles: cards per list, member, label, due-date status; bar or pie; add/remove tiles; 30-day cards-per-list history (guide). Cannot drill into the cards behind a chart, cannot use Custom Field calculations, cannot export, not on mobile (as of the Dashboard support FAQ). Premium/Enterprise. — [Dashboard view](https://support.atlassian.com/trello/docs/dashboard-view/); [Activate different views](https://trello.com/guide/activate-views); [Trello Dashboard view](https://trello.com/views/dashboard)

**Map**
- Cards with locations on Google Maps; search places; pin click shows card front; add card from the map; pin color from cover or first label. Mobile supported. Marketing says a Map view can be made public/shared. Premium/Enterprise. — [Map view](https://support.atlassian.com/trello/docs/map-view/); [Activate different views](https://trello.com/guide/activate-views); [Trello Map view](https://trello.com/views/map)

**Workspace views**
- Workspace Table and Workspace Calendar aggregate selected boards; filter/sort; edit cards in place; save views as Private or Workspace-visible. Premium/Enterprise. — [Workspace views](https://support.atlassian.com/trello/docs/workspace-views/); [Workspace Table view](https://support.atlassian.com/trello/docs/workspace-table-view/); [Workspace Calendar view](https://support.atlassian.com/trello/docs/workspace-calendar-view/); [Trello Workspace views](https://trello.com/views/workspace); [Trello pricing](https://trello.com/pricing)

**Inbox**
- Personal capture inbox; side-by-side with board/Planner; `g+i`. All plans. — [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/); [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/); [Trello pricing](https://trello.com/pricing)

**Planner**
- Calendar beside the board; Google Calendar and Microsoft Outlook; up to 10 connected accounts; 1/3/7-day views by window size. Due-dated cards appear if they are on a personal board or assigned to you on a shared board. Drag cards onto time slots to create focus time (does not change due date); link multiple cards to a focus block; focus events write back to the connected calendar. Filter which due cards appear. Mobile Planner exists. Pricing: Planner view-only on Free; full drag-and-drop Planner on Standard+. MCP docs say creating focus time requires Premium or Enterprise — conflict. AI-recommended focus time announced 30 July 2026 for paid users. — [Trello Planner](https://support.atlassian.com/trello/docs/trello-planner/); [Use Trello Planner on mobile](https://support.atlassian.com/trello/docs/use-trello-planner-on-mobile/); [Trello pricing](https://trello.com/pricing); [Connect Trello to AI Assistants with Trello MCP](https://support.atlassian.com/trello/docs/connect-trello-to-ai-assistants-with-trello-mcp/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)

**Collections**
- Premium/Enterprise board collections for grouping/filtering boards. — [Create a collection of boards](https://support.atlassian.com/trello/docs/creating-collections-for-premium-workspaces/); [Trello pricing](https://trello.com/pricing)

**Dashcards**
- Dashcards Power-Up: filter-based count cards on a board (including Custom Fields); Premium/Enterprise Slack alerts. — [Use the Dashcards Power-Up](https://support.atlassian.com/trello/docs/trello-dashcards/)

**Jira lists**
- Premium boards can add a list populated by a JQL query; syncs on board load/refresh, not real time; dragging out copies rather than moves. Requires Jira access. Announced January 2025. — [View work from Jira in a Trello list](https://support.atlassian.com/trello/docs/view-work-from-jira-in-a-trello-list/); [Mirror cards and Jira lists](https://www.atlassian.com/blog/trello/card-mirroring-and-jira-lists)

**Navigation chrome (2025)**
- Bottom navigation can show Inbox, Planner, and Board side by side, resizable. Board switcher (`b`) with starred/recent/Workspace boards, grid or list, optional pinned sidebar. Views switcher on Premium boards. — [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/); [The new Trello is here](https://www.atlassian.com/blog/trello/new-trello-is-here)

### Inferences
- Views are a Premium upsell; Standard’s planning story is Inbox + full Planner + Calendar Power-Up/iCal, not Timeline/Dashboard/Map.
- Planner and Calendar view overlap but serve different jobs: personal time-blocking vs board/Workspace deadline overview.

### Gaps
- Whether Standard includes Table view: pricing comparison marks Table/Calendar/Timeline/Dashboard/Map as Premium/Enterprise only; Standard marketing does not list board views.
- Dashboard FAQ still says “early version” limitations; unclear if those limits still hold in December 2026.
- MCP vs pricing conflict on which plan can create Planner focus time.

---

## What automation exists (Butler rules, scheduled commands, due-date commands, card buttons, board buttons)?

### Takeaway
Built-in no-code automation (formerly Butler) is on every plan, with monthly run quotas. It covers rules, card buttons, board buttons, calendar/scheduled commands, and due-date commands, plus email, Slack, Jira, Bitbucket, and HTTP actions.

### Cited Findings
- Automation types: Rules (trigger → actions), Card buttons, Board buttons, Scheduled/calendar commands (daily/weekly/monthly/yearly), Due-date commands (before, at, or after due). — [Automation overview](https://support.atlassian.com/trello/docs/automation-overview/); [Automate anything in Trello](https://trello.com/guide/automate-anything); [Automate your workflow](https://trello.com/butler-automation)
- Suggestions based on repetitive board actions; list-level automation builder; card-button builder from the card back; four prebuilt email reports. — [Automation overview](https://support.atlassian.com/trello/docs/automation-overview/)
- Example capabilities: move/sort/archive cards, assign members, add labels/checklists/due dates, post comments, mark complete, send email with variables, Slack posts, Jira create/comment, Bitbucket PRs/reviewers, HTTP GET/POST/PUT. — [Automate anything in Trello](https://trello.com/guide/automate-anything); [Trigger actions in Jira, Slack and Bitbucket](https://support.atlassian.com/trello/docs/using-the-jira-and-slack-integrations/); [Issue HTTP requests](https://support.atlassian.com/trello/docs/issuing-http-requests/)
- Quotas (pooled per Workspace; reset 1st of month 00:00 GMT): Free 250 runs / 2,500 operations / 250 emails; Standard 1,000 / 20,000 / 1,000; Premium and Enterprise unlimited runs, 150,000 operations + 10,000 per user capped at 250,000, emails 1,000 per paid user capped at 100,000. Max 20 actions/operations per run; max 20 card buttons and 20 board buttons enabled; 50 email recipients per send action; per-user automation storage 64,000 characters. — [Automation quotas and limits](https://support.atlassian.com/trello/docs/butler-quotas-and-limits/); [Trello pricing](https://trello.com/pricing)
- Premium/Enterprise admins can disable others’ shared automations; private buttons cannot be edited by admins. Automation libraries (tags) group, enable/disable, and share commands. — [Administrative powers in automation](https://support.atlassian.com/trello/docs/administrative-powers-in-butler/); [Organize and share automation with libraries](https://support.atlassian.com/trello/docs/working-with-command-libraries/); [Trello pricing](https://trello.com/pricing)
- Variables, pattern matching, find/lookup, Custom Field variables, timezone setting, automation logs, and quota usage views are documented. — [Automation overview](https://support.atlassian.com/trello/docs/automation-overview/); [Automation variables](https://support.atlassian.com/trello/docs/automation-variables/); [Pattern matching and wildcards](https://support.atlassian.com/trello/docs/pattern-matching-and-wildcards/); [Use the find and lookup actions](https://support.atlassian.com/trello/docs/finding-or-looking-up-cards-butler-advanced-topic/); [View automation logs](https://support.atlassian.com/trello/docs/opening-the-command-log/)
- One-way card sync via automation is the Free alternative to Mirror cards; docs warn against two-way sync loops. — [Synchronizing cards in a free Workspace](https://support.atlassian.com/trello/docs/synchronizing-cards/)
- Legacy Butler Bot still exists for some accounts; importer moves commands into built-in automation. Butler Bot cannot use Premium/Enterprise operation pools. — [Automation quotas and limits](https://support.atlassian.com/trello/docs/butler-quotas-and-limits/)
- Automation is available in all Workspaces. — [Automation overview](https://support.atlassian.com/trello/docs/automation-overview/); [Trello pricing](https://trello.com/pricing)

### Inferences
- For gap analysis, Trello treats automation as a first-class board feature, not an add-on, but Free/Standard are quota-limited.

### Gaps
- A complete catalog of every trigger and action was not fetched; docs say “most things you can do in Trello can be done with automation.”
- Exact per-minute run caps are described as existing but not numbered.

---

## What integrations, Power-Ups, API, webhooks, and import/export exist?

### Takeaway
Trello’s integration story is Power-Ups (unlimited on every plan; directory listed 241 integrations), first-party Atlassian/Slack/Google connectors, a REST API with webhooks, JSON export for everyone, and CSV/Workspace export on Premium+. There is no generic CSV/JSON board importer.

### Cited Findings

**Power-Ups and directory**
- Unlimited Power-Ups per board on all plans. Some partner Power-Ups cost extra. Pricing and the integrations page say 200+ / “over 200”; the live directory heading on 22 Dec 2026 read “All integrations 241.” Power-Ups may add board features; integrations tend to move data to or from another service. — [Trello pricing](https://trello.com/pricing); [Trello integrations](https://trello.com/integrations); [What are Power-Ups?](https://support.atlassian.com/trello/docs/what-are-power-ups/)
- Power-Ups can add board/card buttons, card badges, attachment sections, and attachment previews. Custom Power-Ups can be built and listed. — [Get Started Building on Trello](https://developer.atlassian.com/cloud/trello/)
- Trello-made Power-Ups documented in support: Calendar, Card Aging, Card Repeater, Voting, Dashcards, Google Drive, GitHub, Salesforce, Giphy, Box, MailChimp, Package Tracker, Evernote, plus Zendesk. Salesforce is one-way (leads, contacts, opportunities, cases) and requires Salesforce editions with API access. — [Power-Ups made by Trello](https://support.atlassian.com/trello/docs/power-ups-made-by-trello/); [Use the Salesforce Power-Up](https://support.atlassian.com/trello/docs/using-the-salesforce-power-up/)
- Guide still says “100+ public Power-Ups” in one chapter and “200+” in another; treat 241 / 200+ as current directory scale. — [Integrate Trello with other apps](https://trello.com/guide/integrate-apps); [Trello pricing](https://trello.com/pricing)

**First-party / Atlassian connectors**
- Jira: attach work items, Smart Links, Link cards, Jira lists (Premium), create a Jira work item from a Trello card (web; not Desktop, Firefox, or Safari). — [Use Jira in Trello](https://support.atlassian.com/trello/docs/use-jira-in-trello/); [Create Jira work items from Trello cards](https://support.atlassian.com/trello/docs/create-jira-work-items-from-trello-cards/)
- Confluence: attach pages, Smart Links, Link cards; guide also describes creating Confluence pages from cards. — [Use Confluence in Trello](https://support.atlassian.com/trello/docs/use-confluence-in-trello/); [Integrate Trello with other apps](https://trello.com/guide/integrate-apps)
- Bitbucket is marketed on the Atlassian Trello page and as an automation target. — [Atlassian Trello product page](https://www.atlassian.com/software/trello); [Trigger actions in Jira, Slack and Bitbucket](https://support.atlassian.com/trello/docs/using-the-jira-and-slack-integrations/)
- Google Drive Power-Up: search, attach, preview; guide mentions turning a board into Google Slides. — [Integrate Trello with other apps](https://trello.com/guide/integrate-apps)
- GitHub Power-Up attaches PRs, issues, commits; GitHub Enterprise over HTTPS supported. — [Use the GitHub Power-Up](https://support.atlassian.com/trello/docs/using-the-github-power-up/)

**API, auth, webhooks**
- REST API at api.trello.com for boards, cards, members, etc. Rate limits: 300 requests / 10s per API key and 100 / 10s per token; 429 on exceed. Webhooks recommended over polling; no documented webhook count limit. — [API Rate Limits](https://support.atlassian.com/trello/docs/api-rate-limits/); [Webhooks](https://developer.atlassian.com/cloud/trello/guides/rest-api/webhooks/); [Get started with Trello's REST API](https://support.atlassian.com/trello/docs/getting-started-with-trello-rest-api/)
- OAuth 2.0 3LO for Trello apps announced 15 September 2026 (granular scopes, short-lived tokens). Enterprise admins can view/revoke OAuth 2.0 tokens from 15 September 2026. — [Trello developer changelog](https://developer.atlassian.com/cloud/trello/changelog/); [Enterprise admin dashboard overview](https://support.atlassian.com/trello/docs/enterprise-admin-dashboard/)
- Also documented: nested resources, custom fields API, client.js, embedding cards/boards, GDPR personal-data storage for Power-Ups. Developer docs “Last updated Oct 1, 2026”; changelog “Last updated Dec 10, 2026”. — [Get Started Building on Trello](https://developer.atlassian.com/cloud/trello/)

**MCP (22 July 2026)**
- Official Trello MCP at `https://mcp.trello.com/v1`; OAuth 2.0; any plan (some actions paid); no permanent deletes (archive allowed); ChatGPT, Claude, Cursor, VS Code, Gemini CLI listed. Can create/update boards, lists, cards, checklists, comments, labels, custom fields, Inbox, Planner. Local file upload not supported. Enterprise admins can restrict MCP via Atlassian Administration / Rovo MCP controls. — [Trello MCP](https://trello.com/mcp); [Connect Trello to AI Assistants with Trello MCP](https://support.atlassian.com/trello/docs/connect-trello-to-ai-assistants-with-trello-mcp/); [Connect Trello to Your Favorite AI Assistants](https://www.atlassian.com/blog/trello/connect-trello-to-your-favorite-ai-assistants-with-trello-mcp)

**Import / export**
- No generic import tool. Options: paste newline-separated titles, REST API, third-party import Power-Ups. JSON/CSV cannot be re-imported to recreate a board. — [Import data into Trello](https://support.atlassian.com/trello/docs/importing-data-into-trello/); [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/)
- Any board member can export a board as JSON (last 1,000 actions/comments). Premium: board CSV (open cards; append `.csv` to URL to include archived), Workspace export of all boards as JSON+CSV, optional raw attachments ZIP, export history. Inbox cards cannot be exported until moved to a board. — [Export data from Trello](https://support.atlassian.com/trello/docs/exporting-data-from-trello/); [Trello Premium user guide](https://support.atlassian.com/trello/docs/trello-premium-user-guide/); [Trello pricing](https://trello.com/pricing)
- Automating exports is documented for developers. — [Automating Exports](https://developer.atlassian.com/cloud/trello/guides/rest-api/automating-exports/)

### Inferences
- Unlimited Power-Ups on Free is a major ecosystem difference versus older Trello; admin restriction of Power-Ups is Enterprise-only.
- Lack of a first-party importer matters for migration tooling; export is stronger on Premium.

### Gaps
- Power-Ups directory HTML was JS-rendered; the 241 count came from the integrations page, not a full enumerated catalog.
- Whether Trello is in Atlassian Government Cloud was only indirectly referenced (AGC app security requirements in the developer changelog), not confirmed as a Trello SKU.
- iOS cannot search across all boards; that is a client limitation, not an API limit. — [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)

---

## What admin, permissions, security, and enterprise features exist (SSO, SCIM, audit logs, data residency)?

### Takeaway
Free Workspaces make every member an admin. Standard/Premium add Workspace admin roles and board-level admin. Premium adds domain restrictions, observers, deactivation, private-board super-admin, and CSV/Workspace export. Enterprise adds org-wide permissions, Guard SSO (bundled), Power-Up/attachment controls, audit-log export, and data-movement restrictions. Trello is not listed among Atlassian apps that support data residency pinning.

### Cited Findings

**Plan-level admin**
- Free: all Workspace members are admins; they can invite/remove members, create invite links, convert guests, edit Workspace profile/visibility, upgrade, request Enterprise, delete Workspace. Free Workspace admin does **not** grant admin on other people’s boards. — [Workspace admin features](https://support.atlassian.com/trello/docs/workspace-admin-capabilities/); [Set permissions and admin controls](https://trello.com/guide/permissions-controls)
- Standard/Premium: designated admins; roles normal vs admin; admins have admin on all Workspace boards including private. Standard plan article also says Standard Workspace admins can see private boards. — [Workspace admin features](https://support.atlassian.com/trello/docs/workspace-admin-capabilities/); [Trello Standard plan](https://support.atlassian.com/trello/docs/trello-standard/)
- Premium extras: restrict invites by email domain; restrict who can create/delete boards by visibility; restrict who can add guests; convert single-board to multi-board guests; deactivate members (they stay assigned but lose access and stop consuming a seat); saved searches; collections; observers; Workspace export. — [Set permissions and admin controls](https://trello.com/guide/permissions-controls); [Trello Premium user guide](https://support.atlassian.com/trello/docs/trello-premium-user-guide/); [What is a deactivated user?](https://support.atlassian.com/trello/docs/what-is-a-deactivated-user/); [Trello pricing](https://trello.com/pricing)
- Saved searches: pricing and Standard plan article say Standard+; one search article says Premium; “Save search queries” says paid subscribers. Treat as paid (Standard+), with a Premium-only claim in older search docs. — [Trello pricing](https://trello.com/pricing); [Trello Standard plan](https://support.atlassian.com/trello/docs/trello-standard/); [Search for cards and boards](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/); [Save search queries](https://support.atlassian.com/trello/docs/saved-search/)

**Enterprise**
- Enterprise contains multiple Workspaces; all get Premium features; billed once per user across Workspaces. Pricing: $17.50/user/month billed annually; includes Atlassian Guard Standard and 24/7 Enterprise Admin support; Enterprise page says 50+ seats and $10k minimum spend. — [Trello pricing](https://trello.com/pricing); [Trello Enterprise](https://trello.com/enterprise); [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)
- Enterprise admin dashboard: licensed/unlicensed users, Workspaces, pending join requests, default Workspace, guests, org-wide permissions, attachment restrictions, public-board management, Power-Up administration, audit log export to Google Sheets, SSO pointer, API/OAuth token management, mobile session revoke. — [Enterprise admin dashboard overview](https://support.atlassian.com/trello/docs/enterprise-admin-dashboard/)
- Org-wide permissions: force Workspace visibility private; domain allowlists; board-creation limits; invitation restrictions; attachment-source restrictions (computer, Box, OneDrive, link, Drive, Dropbox). — [Enterprise wide permissions](https://support.atlassian.com/trello/docs/enterprise-wide-permissions/); [Enterprise admin dashboard overview](https://support.atlassian.com/trello/docs/enterprise-admin-dashboard/)
- Organization-visible boards: visible to managed users and members of any Enterprise Workspace. — [Organization visible boards](https://support.atlassian.com/trello/docs/organization-visible-boards/)
- Enterprise admins can list public boards in Enterprise Workspaces and change them to Workspace-visible. Public boards in personal spaces do not appear on that page. — [Manage public boards in an Enterprise](https://support.atlassian.com/trello/docs/managing-public-boards-within-an-enterprise/)
- Data restrictions: boards/lists/cards in Enterprise Workspaces cannot be copied or moved out; managed+licensed users can only create boards/Workspaces inside the Enterprise. — [What are Enterprise data restrictions?](https://support.atlassian.com/trello/docs/what-are-enterprise-data-restrictions/)
- Power-Up administration: allowlist Power-Ups; see usage counts. — [Enterprise Power-Up Administration](https://support.atlassian.com/trello/docs/enterprise-power-up-administration/)
- Workspace Reports (Enterprise): due/upcoming cards, assigned cards by member, cards by label; private boards excluded. Organization insights: active users by plan for org admins. — [Workspace Reports for Enterprise](https://support.atlassian.com/trello/docs/workspace-reports-for-enterprise/); [Organization insights](https://support.atlassian.com/trello/docs/organization-insights/)
- Managed accounts: claiming a domain manages Atlassian accounts on that domain; SSO can be required. Inbox/Planner content of managed+licensed users is Enterprise-owned. — [Managed Enterprise accounts](https://support.atlassian.com/trello/docs/managed-enterprise-accounts/); [Enterprise relationship with Planner and Inbox content](https://support.atlassian.com/trello/docs/enterprise-relationship-with-planner-and-inbox-content/)
- Shadow IT: org admins with Jira/JSM/Confluence Enterprise can require approval before managed users sign up for Trello. — [Manage Shadow IT in Trello](https://support.atlassian.com/trello/docs/manage-shadow-it-in-trello/)

**SSO, 2FA, SCIM**
- 2FA on all plans via Atlassian account. — [Trello pricing](https://trello.com/pricing); [Enable two-factor authentication](https://support.atlassian.com/trello/docs/enabling-two-factor-authentication-for-your-trello-account/)
- SAML SSO and enforced 2FA via Atlassian Guard. Pricing: Guard is a separate subscription from $4/user/month on Free/Standard/Premium; Enterprise includes Guard Standard and “Free SSO and user provisioning.” SSO can be configured without Trello Enterprise. — [Trello pricing](https://trello.com/pricing); [Configure SSO for Trello with Atlassian Guard](https://support.atlassian.com/trello/docs/configure-sso-for-trello-with-atlassian-guard/)
- Trello’s own SCIM API is being retired; provision Atlassian accounts via Atlassian SCIM / IdP, then invite into Trello. Users provisioned to an org are not automatically given a Trello Enterprise license. — [Linking a Trello Enterprise to an Atlassian organization](https://support.atlassian.com/trello/docs/linking-a-trello-enterprise-to-an-atlassian-organization/); [Configure SSO for Trello with Atlassian Guard](https://support.atlassian.com/trello/docs/configure-sso-for-trello-with-atlassian-guard/)

**Security, compliance, residency**
- Pricing FAQ: SOC 2 Type 2, ISO/IEC 27001, PCI-DSS. Enterprise marketing: 99.99% uptime. Mobile device management supported on iOS and Android on all plans. — [Trello pricing](https://trello.com/pricing); [Trello Enterprise](https://trello.com/enterprise)
- Attachments stored in Amazon S3; access-controlled since Dec 2023. Public vs private defaults favor privacy; member profile (name, username, bio, avatar) is public. — [Add an attachment to a card](https://support.atlassian.com/trello/docs/adding-attachments-to-cards/); [Public data vs. private data](https://support.atlassian.com/trello/docs/privacy/)
- Security/backup article now redirects to trello.com/security, which did not server-render in this research. — [Security, backup, and data](https://support.atlassian.com/trello/docs/security-backup-and-data/)
- Atlassian data residency documentation lists Jira, JSM, JPD, Confluence, Loom, and other apps; **Trello is not in the in-scope product list**. — [Understand data residency](https://support.atlassian.com/security-and-access-policies/docs/understand-data-residency/)
- AI can be toggled by Workspace (Standard/Premium) or Enterprise admins; default-on unless opted out before 9 July 2024. — [Activate AI for your Trello Workspace or Enterprise](https://support.atlassian.com/trello/docs/activate-atlassian-intelligence-for-your-trello-workspace/)
- Support has dedicated articles for Trello GDPR commitment, dormant-account policy, subject access requests, phishing protection, account-compromise recovery, and profile visibility. Article bodies for those topics were not fully extracted in this pass. — [Trello and GDPR](https://support.atlassian.com/trello/docs/trello-and-gdpr-our-commitment-to-data-privacy/); [Dormant Trello account policy](https://support.atlassian.com/trello/docs/dormant-trello-account-policy/); [Change Trello profile visibility](https://support.atlassian.com/trello/docs/removing-trello-content-from-google/); [Public data vs. private data](https://support.atlassian.com/trello/docs/privacy/)

**Billing admin notes**
- Paid features attach to the upgraded Workspace, not the user. Multi-Workspace membership can double-bill. Seats transferable within the period. Premium annual example in billing docs: $119.99/user/year (matches pre-Feb 2027 Premium annual). — [How billing works](https://support.atlassian.com/trello/docs/how-billing-works-with-trello-premium-and-standard/); [Trello pricing changes](https://support.atlassian.com/trello/docs/trello-pricing-changes/)

### Inferences
- For enterprise gap analysis, Trello’s admin depth is real but split across Trello Enterprise dashboard and Atlassian Guard/Admin; several controls (SSO, SCIM, org insights) are Atlassian-platform features rather than Trello-native.
- Absence of Trello from the data-residency product list is a material enterprise limitation as of 22 Dec 2026.

### Gaps
- trello.com/security and trello.com/legal/security did not yield readable body text (JS shell). Backup frequency, encryption-at-rest details, and data-processing locations for Trello specifically were not confirmed from a rendered security page.
- No Trello-specific audit log for ordinary board activity beyond the board activity feed; Enterprise audit log covers admin actions, exported to Google Sheets.
- FedRAMP: Atlassian marketing mentions FedRAMP for the company; Trello-specific FedRAMP authorization was not confirmed.

---

## What mobile, desktop, offline, accessibility, and keyboard-shortcut capabilities exist?

### Takeaway
Trello ships web, macOS/Windows desktop apps, and iOS/Android apps with widgets, Siri capture, and limited Android offline card-create. Desktop and web require a live connection and do not offline-sync. Keyboard shortcuts are extensive; accessibility includes colorblind modes and the ability to disable shortcuts.

### Cited Findings

**Platforms**
- Browsers: latest Chrome, Safari, Firefox, Edge. Vivaldi breaks drag-and-drop unless text selection in links is allowed. Mobile: iOS 26.5+; Android 10+ with Google Play. Desktop: macOS 12+ 64-bit and Windows 10/11 64-bit (desktop-app article still says macOS 11+). Non-mobile touchscreens unsupported. — [What browsers and platforms does Trello support?](https://support.atlassian.com/trello/docs/what-browsers-and-mobile-platforms-does-trello-support/); [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/); [Work from any device](https://trello.com/platforms)
- UI languages: English, Portuguese, French, Spanish, German, Finnish, Norwegian, Swedish, Russian, Polish, Hungarian, Ukrainian, Czech, Dutch, Italian, Turkish, Thai, Japanese, Traditional Chinese, Simplified Chinese, Vietnamese. Mobile follows OS language. — [Change your language in Trello](https://support.atlassian.com/trello/docs/changing-your-language-in-trello/)
- Light/dark theme in profile settings. — [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/)

**Desktop apps**
- Native window, OS notifications, macOS dock badge and menu bar, optional default board, Touch Bar shortcuts. Global shortcuts: open Trello; Quick card from anywhere (Ctrl+Opt+Space / Ctrl+Alt+Space). Extra shortcuts for boards page, My Cards, starred boards 1–9, copy/open URL, back/forward. **Require internet; no offline syncing.** — [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/); [Add a card](https://support.atlassian.com/trello/docs/adding-cards/)

**Mobile**
- Add card via long-press icon, widget, or + button. Inbox, Planner, Calendar, Timeline, Map available on mobile; Dashboard not (per Dashboard FAQ). Scan Text with camera into names, dates, descriptions, checklists, custom fields, locations. Voice capture (paid AI) from Inbox on mobile. iOS Siri Shortcut: “Hey Siri, add a card to Trello” (app 2025.13+). iOS URL scheme / x-callback-url for automation. Android: offline card creation is queued and synced when connectivity returns. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Trello Widgets for iOS](https://support.atlassian.com/trello/docs/trello-widgets-for-ios/); [Trello Widget for Android](https://support.atlassian.com/trello/docs/trello-widget-for-android/); [Scan text with your camera](https://support.atlassian.com/trello/docs/mobile-scan-text/); [Create cards with voice capture](https://support.atlassian.com/trello/docs/create-cards-with-voice-capture-in-trello/); [Trello Siri capture](https://support.atlassian.com/trello/docs/trello-siri-capture-through-shortcuts/); [Automate with URL Scheme](https://support.atlassian.com/trello/docs/automate-with-url-scheme/); [Trello mobile permissions on Android](https://support.atlassian.com/trello/docs/trello-on-android/); [Dashboard view](https://support.atlassian.com/trello/docs/dashboard-view/)
- iOS and Android widgets can create Inbox or board cards and mark cards complete from the home screen. — [Trello Widgets for iOS](https://support.atlassian.com/trello/docs/trello-widgets-for-ios/); [Trello Widget for Android](https://support.atlassian.com/trello/docs/trello-widget-for-android/)
- Mobile cannot: edit card templates, set recurring due dates, use AI board builder, merge cards, NLP title due dates, AI covers (those AI features are web/desktop). iOS cannot search all boards at once. — [Create a template card](https://support.atlassian.com/trello/docs/creating-template-cards/); [Add a due date or start date](https://support.atlassian.com/trello/docs/adding-dates-to-cards/); [AI-generated boards](https://support.atlassian.com/trello/docs/ai-generated-boards/); [Merge cards](https://support.atlassian.com/trello/docs/merge-cards/); [Set a due date from the card title](https://support.atlassian.com/trello/docs/set-a-due-date-from-the-card-title/); [Add a card cover](https://support.atlassian.com/trello/docs/what-is-a-card-cover/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)

**Offline**
- Desktop docs: no offline sync. Web: if disconnected, a warning appears and edits are not saved until reconnect and reload. Android: limited offline create. Atlassian marketing still says mobile works “even when you’re offline.” Treat full offline Kanban as unsupported; Android has a narrow offline create path. — [Trello desktop apps](https://support.atlassian.com/trello/docs/trello-desktop-apps/); [Losing connection to Trello servers](https://support.atlassian.com/trello/docs/losing-connection-to-trello-servers/); [Trello mobile permissions on Android](https://support.atlassian.com/trello/docs/trello-on-android/); [Atlassian Trello product page](https://www.atlassian.com/software/trello)

**Keyboard shortcuts (selected)**
- Shift+? opens the in-app shortcut list. Documented commonly used shortcuts: `b` board switcher; `f` filter; `x` clear filter; `t` edit title; `j`/`k` or arrows navigate cards; `n` insert card below; `c` archive; Shift+scroll pan; `r` repeat; `z` undo / Shift+Z redo. Also documented elsewhere: `q` my cards; `d` dates; `l` labels; `m` members; Space join; `s` watch; `;` label names; `e` quick edit; `/` focus search; `]` board menu; `g` then `i`/`p`/`b` for Inbox/Planner/Board. Shortcuts can be disabled in Account → Settings → Accessibility. Undo cannot reverse deletion of cards, lists, labels, etc. — [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/); [Tips and tricks](https://trello.com/guide/tips-tricks); [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/); [Undo an action](https://support.atlassian.com/trello/docs/undoing-an-action-in-trello/); [Repeat an action](https://support.atlassian.com/trello/docs/repeating-an-action-in-trello/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/)

**Accessibility**
- Colorblind-friendly labels and card covers. Disable keyboard shortcuts. Atlassian has a general accessibility site; a Trello-specific WCAG conformance report was not retrieved in this pass. — [Add a label to a card](https://support.atlassian.com/trello/docs/adding-labels-to-cards/); [Add a card cover](https://support.atlassian.com/trello/docs/what-is-a-card-cover/); [Keyboard shortcuts in Trello](https://support.atlassian.com/trello/docs/keyboard-shortcuts-in-trello/); [Accessibility at Atlassian](https://www.atlassian.com/accessibility)

**Labs**
- Trello Labs: opt-in experimental features. July 2026 post said AI widget cards (`/widget`) were coming to Labs later that month. Whether widget cards shipped by December 2026 was not confirmed. — [What is Trello Labs?](https://support.atlassian.com/trello/docs/what-is-trello-labs/); [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)

### Inferences
- Trello is online-first: desktop and web require a live connection, with only a narrow Android offline-create exception.
- Mobile is a first-class client for boards, Inbox, and Planner, but several 2026 AI features are still web/desktop-only.

### Gaps
- Full official shortcut list at trello.com/shortcuts did not render.
- iOS offline behavior was not documented as clearly as Android’s offline create.
- Current Trello Labs feature list was not fetched (requires login).
- No Trello VPAT/ACR was retrieved.

---

## What are current plan limits (Free vs Standard vs Premium vs Enterprise) that affect features?

### Takeaway
As of 22 December 2026, Free is capped at 10 boards and 10 collaborators; Standard unlocks unlimited boards, custom fields, advanced checklists, mirroring, list colors/collapse, saved searches, and AI; Premium adds views, Workspace views, observers, collections, admin controls, and export; Enterprise adds org-wide security. Standard/Premium prices are scheduled to rise on renewals on or after 1 February 2027.

### Cited Findings

**Prices (USD, 22 Dec 2026)**
- Free: $0; up to 10 collaborators per Workspace. — [Trello pricing](https://trello.com/pricing)
- Standard: $5/user/month annual or $6 monthly. — [Trello pricing](https://trello.com/pricing)
- Premium: $10/user/month annual or $12.50 monthly. Marketing: “teams up to 100.” — [Trello pricing](https://trello.com/pricing)
- Enterprise: $17.50/user/month billed annually ($210/user/year); 50+ seats; $10k minimum. — [Trello pricing](https://trello.com/pricing); [Trello Enterprise](https://trello.com/enterprise)
- Price increase on renewals on/after 1 Feb 2027: Standard $6 annual / $7.50 monthly; Premium $12 annual / $15 monthly. Enterprise and Free unchanged “at this time.” — [Trello pricing changes](https://support.atlassian.com/trello/docs/trello-pricing-changes/)
- 14-day Premium trial. Nonprofit and education discounts. Cloud-only. — [Trello pricing](https://trello.com/pricing)
- Paid plans bill Workspace members and multi-board guests. — [Trello pricing](https://trello.com/pricing); [How billing works](https://support.atlassian.com/trello/docs/how-billing-works-with-trello-premium-and-standard/)

**Free includes**
- Unlimited cards; up to 10 boards/Workspace; up to 10 collaborators; Inbox; Planner view-only; quick capture from email and Slack; unlimited Power-Ups; unlimited storage with 10 MB/file; 250 automation runs/month; custom backgrounds and stickers; unlimited activity log; assignees and due dates; iOS/Android; desktop app; 2FA; MDM; built-in automation; templates. — [Trello pricing](https://trello.com/pricing); [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)

**Standard adds**
- AI (pricing); unlimited boards; unlimited collaborators; AI Quick Capture; full Planner; advanced checklists; card mirroring; Custom Fields; list colors; collapsible lists; 250 MB/file; 1,000 automation runs/month; single-board guests; saved searches. — [Trello pricing](https://trello.com/pricing); [Trello Standard plan](https://support.atlassian.com/trello/docs/trello-standard/)

**Premium adds**
- Board views (Calendar, Timeline, Table, Dashboard, Map); Workspace Table and Calendar; unlimited automation runs; admin and security features; Workspace-level templates; collections; observers; simple data export; domain-restricted invites; deactivate members; command-run administration. — [Trello pricing](https://trello.com/pricing); [Which Trello plan is best for me?](https://support.atlassian.com/trello/docs/which-trello-plan-is-best-for-me/)

**Enterprise adds**
- Unlimited Workspaces; org-wide permissions; organization-visible boards; public board management; multi-board guests without extra license; attachment permissions; Power-Up administration; Guard SSO and provisioning included; 24/7 Enterprise admin support. — [Trello pricing](https://trello.com/pricing)

**Support tiers**
- Free: community. Standard: local business hours. Premium: 24/5. Enterprise: 24/7 Enterprise admin support. — [Trello pricing](https://trello.com/pricing)

**AI plan gating (conflicts)**
- Pricing (Dec 2026): AI summarization, AI organization, AI-generated boards on Standard+. — [Trello pricing](https://trello.com/pricing)
- July 2026 blog: seven AI features for every paid user on Standard, Premium, or Enterprise. — [The Board Should Work For You](https://www.atlassian.com/blog/trello/the-board-should-work-for-you)
- Older support article: writing/editing with AI only Premium/Enterprise; Standard has AI card summaries. April 2024 launch was Premium/Enterprise. Activation docs now mention Standard and Premium Workspaces. — [Use AI to help write or edit content](https://support.atlassian.com/trello/docs/use-atlassian-intelligence-to-help-write-or-edit-content/); [Introducing AI-powered Trello](https://www.atlassian.com/blog/trello/introducing-ai-powered-trello); [Activate AI](https://support.atlassian.com/trello/docs/activate-atlassian-intelligence-for-your-trello-workspace/)
- Voice capture allowances: Standard 25 min/month; Premium/Enterprise 50 min/month; 5 min per recording. — [Create cards with voice capture](https://support.atlassian.com/trello/docs/create-cards-with-voice-capture-in-trello/)

**Other hard limits that affect product use**
- 5,000 open cards/board (warn ~4,500); ~1,000 cards recommended for performance. — [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [API limits](https://developer.atlassian.com/cloud/trello/guides/rest-api/limits/); [Troubleshooting a slow board](https://support.atlassian.com/trello/docs/troubleshooting-a-slow-board/)
- Custom Fields: 50 per board. — [Add a Custom Field to a card](https://support.atlassian.com/trello/docs/using-custom-fields/)

### Inferences
- Feature gating is Workspace-scoped: a Premium user still sees Free limits on boards that live in a Free Workspace. — [Why doesn't my board have upgraded features?](https://support.atlassian.com/trello/docs/cant-find-premium-features/)

### Gaps
- “Which plan is best” still says Premium includes Atlassian Intelligence and does not list AI on Standard; prefer the live pricing page and July 2026 announcement for December 2026, and flag the stale article.
- Exact Guard Standard list price for Enterprise inclusion vs standalone Guard was not re-fetched from Guard’s own pricing page.
- Premium “teams up to 100” is marketing language, not a hard seat cap.

---

## What UX details are commonly cited as Trello strengths (quick-add, drag-and-drop, card modal, search, filters)?

### Takeaway
Official materials consistently emphasize low-friction capture, drag-and-drop Kanban, a detail-rich card modal, global search with operators, board filters, and keyboard speed. Third-party review sentiment was not used; these are product-documented UX patterns.

### Cited Findings

**Quick add / capture**
- “Add a card…” at the bottom of a list; Enter to create; Shift-Enter to create and open the card back. Paste many lines to create many cards. Desktop global Quick card. Mobile widgets, long-press, Siri, voice capture. Inbox as a holding area before organizing. Email, Slack, browser extension, Gmail. — [Trello 101](https://trello.com/guide/trello-101); [Tips and tricks](https://trello.com/guide/tips-tricks); [Add a card](https://support.atlassian.com/trello/docs/adding-cards/); [Trello Inbox](https://support.atlassian.com/trello/docs/trello-inbox/); [Trello pricing](https://trello.com/pricing)
- Suggested actions surface recently used labels or moves. — [Enable suggested actions](https://support.atlassian.com/trello/docs/suggested-actions/)
- NLP due dates from the title (paid, July 2026). — [Set a due date from the card title](https://support.atlassian.com/trello/docs/set-a-due-date-from-the-card-title/)

**Drag-and-drop**
- Cards between lists; lists across the board; Calendar/Timeline date drag and stretch; Planner drag onto time slots; Inbox drag onto a board; attachment drag-and-drop; sticker drag-and-drop; starred-board reorder; checklist reorder. Marketing: “cards move across lists to Done.” — [Create your first project](https://trello.com/guide/create-project); [Activate different views](https://trello.com/guide/activate-views); [Trello Planner](https://support.atlassian.com/trello/docs/trello-planner/); [Atlassian Trello product page](https://www.atlassian.com/software/trello)

**Card modal / card back**
- Click a card for the card back: description, members, labels, dates, checklists, attachments, covers, comments, activity, Power-Ups, automation buttons. New card back redesign reduces clutter with Add / Actions / bottom nav. Quick-edit from the board without fully opening. Card front badges: members, labels, due date, checklist progress, attachment/comment/description icons, cover. — [Create your first project](https://trello.com/guide/create-project); [New card back](https://support.atlassian.com/trello/docs/new-card-back/); [Card object badges](https://developer.atlassian.com/cloud/trello/guides/rest-api/object-definitions/)

**Search and filters**
- Global search (`/`): boards and cards; hover preview; Advanced search; operators (`@me`, `board:`, `label:`, `due:`, `has:`, `is:open`, `created:`, `edited:`, `sort:`, negation with `-`). Cross-app search into Jira/Confluence when those products are used. Saved searches on paid plans. — [Search for cards and boards](https://support.atlassian.com/trello/docs/searching-for-cards-all-boards/); [Trello pricing](https://trello.com/pricing)
- Board filter (`f`): keyword, members, card status, due date, labels, activity; any-match vs exact-match; persists across views until cleared (`x`); `q` for my cards; `*` shows card counts per list. Filter stays on when switching to Calendar. — [Filtering for cards on a board](https://support.atlassian.com/trello/docs/filtering-for-cards-on-a-board/); [Filtering vs. searching](https://support.atlassian.com/trello/docs/filtering-vs-searching/); [How to use Trello like a pro](https://support.atlassian.com/trello/docs/how-to-use-trello-like-a-pro/)

**Other UX patterns documented as product strengths**
- Visual board as source of truth; real-time collaboration; templates to skip blank-board setup. — [Trello guide](https://trello.com/guide); [Atlassian Trello product page](https://www.atlassian.com/software/trello)
- Home “Up Next” for due cards and conversations needing reply. — [Your Trello home page](https://support.atlassian.com/trello/docs/the-home-page/)
- Undo (`z`), repeat (`r`), archive instead of delete, recover description via API/JSON. — [Undo an action](https://support.atlassian.com/trello/docs/undoing-an-action-in-trello/); [Recover a deleted description](https://support.atlassian.com/trello/docs/recovering-the-description-or-card-title-that-was-changed/)
- Delight: stickers, emoji reactions, confetti lists, Unsplash backgrounds. — [Tips and tricks](https://trello.com/guide/tips-tricks)
- Side-by-side Inbox + Planner + Board (2025 navigation). — [Navigate Trello](https://support.atlassian.com/trello/docs/navigation-in-trello/)

### Inferences
- Trello’s UX strength is speed of capture and manipulation on a shared visual board, plus a large shortcut vocabulary. Search is global and operator-rich; filtering is in-place on the board.
- Several 2025–2026 additions (Inbox, Planner, AI capture) extend “quick add” beyond the list composer.

### Gaps
- Independent UX reviews and user-sentiment studies were out of scope; “commonly cited” here means patterns Trello itself documents and markets, not third-party review scores.
- No official task-completion time or usability-study metrics were found.
