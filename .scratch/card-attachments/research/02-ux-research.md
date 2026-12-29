<!--
SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

SPDX-License-Identifier: Apache-2.0
-->

# Attachments on cards and in comments: UX research for Kanri

Date: 29 December 2026. Research only; no app code was changed.

**How to read this.** Claims carry a source URL. These tags show weaker evidence:

- **[snippet]**: read only as a search-result extract, because the page refused automated reading.
- **[code]**: read from the project's source, which is stronger than a help page but not tested in the running app.
- **[not verified]**: no source found. Do not rely on it.
- **[inference]**: my reasoning, not a source's statement.

No product was tested hands-on. Forum posts show that a problem happened, not how common it is.

**Gaps.** Two searches were blocked by this session's permission classifier and were not repeated another way: Asana's attachment help, and how Linear credits AI agents. Asana is therefore missing from the comparison, and Linear is missing from section 8. Height was not researched. Kanboard and Focalboard are covered only by their issue trackers, and Obsidian only by its attachment cleanup, not the Kanban plugin.

## Summary

1. Give files one owner. The worst failures (duplicates, stray files, broken links, lost data) come from unclear links between a comment, its file and the card.
2. Keep attachments below the description and tasks, and collapse them early. Long lists push the conversation out of reach.
3. Never set a cover automatically. This matters more in Kanri, because agents will attach screenshots often.
4. Hold comment files as drafts until the comment is sent.
5. Allow undo after a delete.
6. Mark agent files with the agent's name, and let the user filter by who added them.

## Comparison

| App | Ways to add | Display on the card | Comments | Preview | Cover | Delete |
| --- | --- | --- | --- | --- | --- | --- |
| Trello | Button, drop on a closed card, image paste, link [T1] | List under the description; no collapse per users [T2] | File also joins the card's attachments [T3] | Images in a lightbox; other types have changed over time [T4] | Automatic for the first uploaded image [T1][T5] | Permanent, no undo [T1][T6] |
| Jira Cloud | One "Add attachment" button, plus search or URL [J1] | Grid of up to 3 rows or list; type tabs [J1]; list is forced above 150 files [J2] | A shared file can be lost with the comment, per one user report [J3] | Not verified | Not researched | List view has delete [J2] |
| Linear | `/` menu, Cmd/Ctrl+Shift+U [L1] | "Attachments" in its API are external links, not files [L2] | Files sit in the text [L3, snippet] | Lightbox with zoom [L4] | Not verified | Not verified |
| GitHub Issues | Drop, paperclip, paste, CLI [G1] | No separate list found [not verified] | URL inserted in the text; uploads at once [G1] | Not verified | Not researched | Not verified |
| ClickUp | Drop, composer icon [C1, snippet] | Tiles; users ask for a list and sorting [C2, snippet] | A drop on the right side starts a comment [C1, snippet] | Click opens it [C1, snippet] | First picture is automatic; another can be pinned [C3, snippet] | Not verified |
| Notion | Drop, `/image`, `/file`, link [N1] | Blocks in the page | Not verified | Space opens full screen [N1] | Chosen per board: page cover, content or a file property [N2] | Not verified |
| Planka | Button, drop on the open card, paste of a file, URL or text [P1, code] | Rows with a thumbnail; first 4 shown [P2, code] | Not verified | Gallery with images, PDF, CSV, audio, video, text [P3, code] | Automatic if none is set [P4, code] | Files used to stay on disk [P5] |
| Vikunja | Button, drop on the page [V1, code]; paste into the editor has been buggy, current state unknown [V6, snippet] | Detailed, list or gallery; collapsible with a count [V1, code] | Uploads to the task and inserts a URL [V2, code] | Image zoom, PDF, video, audio [V1][V3, code] | Opt-in [V1, code] | Confirm dialog, "cannot be undone" [V1, code] |
| Wekan | Not verified | Not verified | Not verified | Viewer with next and previous [W1] | An option to disable covers was requested [W2] | Moved to soft delete with restore [W3] |

## 1. Ways to add

**Button.** Every app with a verified add flow has one. Jira merged three separate buttons into one "Add attachment" entry in July 2026 [J1]. Linear also has a shortcut, Cmd/Ctrl+Shift+U [L1].

**Drop on the open card.** Planka makes the whole open card a drop zone with a "drop file to upload" overlay [P1, code]. Vikunja does the same for the page and treats the text editor as a separate target, so a file dropped there goes into the text [V1, code]. It shows the overlay only when the drag contains files, not dragged text [V1, code].

**Unclear drop targets cause errors.** Jira Data Center users report that a file dropped on a comment is attached to the issue instead [J4, snippet]. In ClickUp, the side of the task decides whether the drop becomes a comment [C1, snippet]. A drop zone should name its result, such as "Attach to card" or "Add to comment" [inference].

**Drop on a card on the board.** Trello supports this without opening the card [T1]. No source describes its hover feedback **[not verified]**.

**Paste.** Trello accepts pasted images with the card open or closed [T1]. Paste has a known trap: in Planka on iOS Safari, pasting plain text into the description created a `.txt` attachment [P6]. Text pasted in a field should stay text.

**URL.** Trello and Planka accept links [T1][P1]. Trello stores uploads as copies and links as links, and does not accept `file://` links [T1]. Kanri must choose between copying and linking a local file. Copying is safer, because a linked file breaks when it moves [inference].

**Tauri constraint.** Tauri's own drag handler is on by default. It must be turned off for HTML5 drag and drop on Windows [K1]. With it on, the app gets absolute paths but not DOM drag events, so the app has to manage the highlight itself. With it off, it gets browser `File` objects without paths [K2]. Kanri's `tauri.conf.json` does not set `dragDropEnabled`, so the default applies.

## 2. Display on the card

**List or grid.** Jira moved from a one-line strip, which showed about four items and needed arrow clicks, to a grid of up to three rows with a list option [J1]. Vikunja offers three modes and remembers the choice [V1, code]. Planka uses one row style: thumbnail or file extension, name, relative time, and actions [P2, code]. ClickUp users complain in both directions: some want a list by default, others dislike previews replacing file icons [C2, snippet].

**Metadata.** Vikunja shows name, size, author, date and a "used as cover" mark [V1, code]. Jira's list view adds size [J2].

**Actions.** Planka: download, make or remove cover, edit [P2, code]. Vikunja: download, copy URL, delete, set or unset cover, each with an accessible name [V1, code]. A Kanboard user asked for renaming in 2021, still open, because screenshots are named by date and time [B1].

**Names.** Wekan cut names to 30 characters and replaced extensions, which one administrator called the only thing blocking an upgrade [W4]. Shorten names on screen only, keep the extension visible, and keep the stored name intact.

**Sorting.** Requested in Kanboard (by date) [B2], ClickUp [C2, snippet] and Jira's old strip view [J5, snippet]. Newest first is a sensible default [inference].

**Collapse.** A 2018 Trello thread says a long list "blocks the logical flow from 'Description' to 'Comments'"; a reply seven years later says it is still not fixed [T2]. Planka shows 4, then a "show all" button [P2, code]. Vikunja collapses the whole section and keeps the count visible [V1, code].

**Position.** Planka's order is description, tasks, attachments, comments [P7, code]. That suits Kanri's left column.

## 3. Comments

**Inline or chips.** GitHub, Vikunja and Linear put files in the text [G1][V2][L3]. This gives the writer control over position but leaves markup in a plain textarea. Kanri's composer is a plain textarea, so an attachment row under the text fits better [inference].

**Before sending.** GitHub uploads immediately and inserts a URL [G1]. Jira Data Center does too, and the file stays if the comment is cancelled or the paste is undone, which one customer reported as a leak risk [J6]. Kanri should keep files in a draft row, each with a remove button, and store them on the card only on send.

**Comment files in the card's list.** Trello adds them, and users see the image twice, once "without any context" [T3]. Hiding them would make files hard to find. The better option is one stored file that appears in the comment and once in the card's list, marked "From comment" with a link to it [inference].

**Deleting the comment.** Three failures to avoid:

- Jira: one user reports that deleting a comment also deleted a file the description used, and that the dialog did not mention it [J3].
- Jira Service Management: files from email stay on the ticket after the comment is deleted [J7, snippet].
- Trello: deleting the file leaves "preview unavailable" in the comment. The request asks for a clear "deleted" state [T7].

**Rule for Kanri:** deleting a comment removes the files that only it uses, says how many, and offers undo. A file used elsewhere stays.

## 4. Preview

- **Images:** Planka's gallery has previous and next, captions, wheel zoom and download [P3, code]. Vikunja has zoom buttons, reset, wheel, double-click, pan and a spoken zoom level, but opens one image at a time [V3, code].
- **Zoom:** Linear raised its limit and shows sharp pixels beyond full size [L4], which helps with screenshots.
- **Other files:** Planka previews PDF, CSV, audio, video and UTF-8 text up to a size limit. Beyond that it says the file is too big to display, or that no preview is available [P3, code]. Text matters for Kanri because agents will attach logs and reports.
- **Type changes cause complaints:** Trello users objected when PDFs stopped opening in the lightbox [T4].
- **Esc:** Linear had to fix Esc leaving the page instead of closing the image [L5]. Kanri has the same risk, because its editor modal closes on Escape. Esc must close only the preview.
- **Stale content:** Wekan showed the previous PDF after moving to the next [W1].
- **Fallback:** show the type, size, "Open in default app" and "Show in folder" [inference; both suit a desktop app].

## 5. Card face

**Automatic covers draw complaints.** Trello, ClickUp and Planka set them automatically [T1][C3][P4]. Trello users ask for covers "only … if I explicitly set a card cover", and one says uploads overwrite the colour covers in their templates [T5]. The workaround is an automation that removes the cover. Trello's own switch turns off all covers [T1]. The formal request has only 2 votes [T8], so the size of the demand is unclear. Some users do want automatic covers [T9].

**Opt-in works elsewhere.** Vikunja has "set as cover" on each image [V1, code]. Notion makes it a board setting [N2].

**Size and crop.** A Planka user says covers waste space and wants control of their size [P8]. A Wekan user asked to keep proportions [W5]. Notion has a "Fit image" switch and "Reposition" [N2].

**Broken covers.** Wekan 9 showed empty cover areas on cards without attachments [W6]. If the image is missing, show no cover.

**Count badge.** Kanri's card already shows icon and number pairs for comments. A paperclip with a count fits that row.

## 6. States

| State | Evidence | For Kanri |
| --- | --- | --- |
| Progress | Vikunja shows a bar for the batch, and no percentage for the first file [V1, code] | Local copies are fast. Show progress only after a short delay |
| Failed | Planka left the spinner running after a failed upload [P9] | Replace the row with the reason, Retry and Remove |
| Too large | GOV.UK: "The selected file must be smaller than [largest file size]" [A1] | Name the file and the limit; keep the other files |
| Missing file | Trello's vague message [T7]; Wekan's empty area [W6] | Keep the row, say "File not found", offer Locate and Remove |
| Empty | None found [not verified] | One quiet line with the button, not a large box |
| Delete | Trello cannot undo it [T6]. Vikunja confirms [V1]. Wekan now has soft delete and restore [W3] | Delete at once with undo; confirm only for several files |
| Storage | Planka kept files after the card was deleted [P5]. Obsidian users complain of clutter and add cleanup plugins [O1]. One plugin rechecks references before it moves a file to the trash [O2] | Remove a file when nothing refers to it, after the undo period |

## 7. Accessibility

- **Dragging:** WCAG 2.5.7 needs a way to do it with a single pointer and no dragging. Keyboard support alone does not satisfy it [A2]. The page does not discuss files dragged from the operating system. A visible button covers both cases.
- **Preview dialog:** focus moves in on open, stays inside, and returns to the opener on close. Escape closes it [A3]. After a delete, move focus to the next file, or to the add button [inference].
- **Announcements:** use `role="status"` for progress and results, and `role="alert"` for errors, without moving focus [A4].
- **Section toggle:** Vikunja uses `aria-expanded` on the heading button and `aria-pressed` on view modes [V1, code].
- **Alt text:** Notion lets users add it and shows an ALT label [N1]. Kanri can use the file name at first and let users and agents add a description.
- **Hidden actions:** Kanri's comment actions appear on hover or focus. Attachment actions should do at least that, and stay visible on touch screens [inference].

## 8. Files from bots and agents

- **GitHub:** a comment by an app for a user shows the user's avatar with the app's badge [G2]. This credits both.
- **ClickUp:** a November 2026 request says its MCP server cannot attach to comments, so a QA agent's screenshots do not preview where it reports results [C4].
- **Vikunja:** a request asks for uploads through MCP, for screenshots and logs, without needing a path on the server [V4].
- **Duplicates on retry:** another Vikunja request asks for content hashes, because a retry after a lost response creates duplicate screenshots and logs [V5]. Linear updates an attachment when the same URL is sent for the same issue [L2].
- **Focalboard:** duplicates also came from templates [F1].
- **Linear's agent credit:** not researched, see Gaps.

Kanri already stores `author: "user" | "agent"` and `agentName` on comments. Attachments should use the same fields and show the same name.

## Recommended patterns for Kanri

1. **One file, one record.** The file belongs to the card and may be linked to a comment. It is listed once.
2. **Four ways to add:** button, drop on the open card, paste, and link. Drop on a board card is a good second step.
3. **Named drop zones:** the card area says "Attach to card"; the composer says "Add to comment".
4. **Position:** after tasks and before comments, with a count in the heading. Show about 4 to 6 items, then "Show all".
5. **Composer:** a paperclip button and a row of draft files with remove buttons. Allow a comment with files and no text. Store files on send. Warn before losing a draft with files.
6. **Comment display:** images as small thumbnails below the text, other files as chips.
7. **Preview:** arrows, zoom, Esc closes only the preview. Images, PDF and text first; everything else opens in the default app.
8. **Card face:** a paperclip count. Covers are opt-in per image, and agents cannot set one unless the user allows it.
9. **Delete:** immediate, with undo. The message names linked comments.
10. **Agents:** show the agent's name on each file, filter by You or Agents, and skip identical files on retry.
11. **Names:** keep the original, shorten in the middle, allow rename.

## Directions to mock up

### A. Section in the main column

Attachments sit between tasks and comments, as rows with small thumbnails. A switch changes rows to a grid.

- **For:** closest to Trello, Planka and Vikunja. The width suits names, sizes and authors. Handles logs and reports well.
- **Against:** the left column gets longer, and comments move down. It depends on good collapsing.
- **Best when:** files are mixed and there are up to about 10 per card.

### B. Files panel in the right column

The 360px side has two tabs, Details and Files. Files shows a grid of thumbnails with a filter by author, and stays visible while the comments scroll.

- **For:** files and conversation can be seen together. The left column does not grow. Copes with many agent files.
- **Against:** fields and files cannot be seen at once. Files are hidden behind a tab, so the tab needs a count. 360px is narrow for long names.
- **Best when:** agents add many files per card.

### C. Files in the conversation

Files live in the comment stream. A file added to the card creates a small entry, such as "You added screenshot.png". A thin strip of thumbnails under the card name gives quick access to all files.

- **For:** every file keeps its context, which answers the Trello complaint. Agent reports read as a story.
- **Against:** finding an old file is harder. The strip can become the kind of strip Jira replaced. A file with no comment feels less natural, and it is the largest change to the data model.
- **Best when:** most files arrive with an agent's or the user's comment.

**Suggested choice:** start with A, and borrow C's "From comment" link. Mock up B with 30 files, because that is where A is weakest.

**Test each mockup with:** no files, 3 mixed files, 30 agent files, a missing file, a file that is too large, and a long name.

## Sources

**Trello**
- T1 https://support.atlassian.com/trello/docs/adding-attachments-to-cards
- T2 https://community.atlassian.com/forums/Trello-questions/Expanding-collapsing-attachments-in-Trello/qaq-p/729983
- T3 https://community.atlassian.com/forums/Trello-questions/Images-pasted-into-cards-are-always-duplicated/qaq-p/2347939
- T4 https://community.atlassian.com/forums/Trello-questions/How-to-view-Trello-card-attachments-without-opening-a-new-tab/qaq-p/1827474
- T5 https://community.atlassian.com/forums/Trello-questions/Can-you-disable-image-attachments-from-automatically-becoming/qaq-p/1472298
- T6 https://community.atlassian.com/forums/Trello-questions/How-do-I-undo-delete-an-attachment/qaq-p/2178470
- T7 https://jira.atlassian.com/browse/TRELLO-1585
- T8 https://jira.atlassian.com/browse/TRELLO-691
- T9 https://community.atlassian.com/forums/Trello-questions/Images-not-defaulting-as-covers-for-cards/qaq-p/2093504

**Jira**
- J1 https://jirareleases.atlassian.com/announcements/one-place-for-everything-attached-to-your-work
- J2 https://support.atlassian.com/jira-software-cloud/docs/switch-between-the-strip-and-list-view-for-attachments
- J3 https://community.atlassian.com/forums/Jira-Service-Management/Bug-deleting-comment-deletes-attachment-used-in-description-data/qaq-p/2637735
- J4 https://community.atlassian.com/forums/Jira-questions/Cannot-drag-and-drop-attachment-to-comment/qaq-p/2857249
- J5 https://jira.atlassian.com/browse/JRACLOUD-76047
- J6 https://jira.atlassian.com/browse/JRASERVER-79505
- J7 https://jira.atlassian.com/browse/JSDCLOUD-11801

**Linear**
- L1 https://linear.app/docs/editor
- L2 https://linear.app/developers/attachments
- L3 https://linear.app/developers/how-to-upload-a-file-to-linear
- L4 https://linear.app/changelog and https://linear.app/changelog/page/4 (pages move as entries are added)
- L5 https://linear.app/changelog/page/6

**GitHub**
- G1 https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files
- G2 https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-with-a-github-app-on-behalf-of-a-user

**ClickUp**
- C1 https://help.clickup.com/hc/en-us/articles/6309666546199-Attachments-in-Tasks
- C2 https://feedback.clickup.com/feature-requests/p/show-attachments-in-list-view-by-default , https://feedback.clickup.com/feature-requests/p/attachments-are-now-showing-as-preview-instead-of-a-file-icon-causing-unnecessar , https://feedback.clickup.com/feature-requests/p/add-sorting-options-for-attachments-by-date-and-file-type
- C3 https://help.clickup.com/hc/en-us/articles/6310349813015-Pin-a-Cover-Image
- C4 https://feedback.clickup.com/feature-requests/p/mcp-tool-for-attaching-files-to-comments-so-images-and-videos-preview-inline

**Notion**
- N1 https://www.notion.com/help/images-files-and-media
- N2 https://www.notion.com/help/boards

**Planka** (code under https://github.com/plankanban/planka/blob/master/)
- P1 https://github.com/plankanban/planka/blob/master/client/src/components/cards/CardModal/AddAttachmentZone/AddAttachmentZone.jsx
- P2 https://github.com/plankanban/planka/blob/master/client/src/components/attachments/Attachments/ItemContent.jsx and Attachments.jsx beside it
- P3 https://github.com/plankanban/planka/blob/master/client/src/components/attachments/Attachments/Item.jsx and Attachments.jsx beside it
- P4 https://github.com/plankanban/planka/blob/master/server/api/helpers/attachments/create-one.js
- P5 https://github.com/plankanban/planka/issues/385
- P6 https://github.com/plankanban/planka/issues/1420
- P7 https://github.com/plankanban/planka/blob/master/client/src/components/cards/CardModal/ProjectContent.jsx
- P8 https://github.com/plankanban/planka/issues/197
- P9 https://github.com/plankanban/planka/issues/711

**Vikunja**
- V1 https://github.com/go-vikunja/vikunja/blob/main/frontend/src/components/tasks/partials/Attachments.vue
- V2 https://github.com/go-vikunja/vikunja/blob/main/frontend/src/components/tasks/partials/Comments.vue
- V3 https://github.com/go-vikunja/vikunja/blob/main/frontend/src/components/misc/ImageLightbox.vue
- V4 https://github.com/go-vikunja/vikunja/issues/4358
- V5 https://github.com/go-vikunja/vikunja/issues/3395
- V6 https://community.vikunja.io/t/images-pasted-into-text-fields-like-description-or-a-comment/470

**Wekan, Kanboard, Focalboard, Obsidian**
- W1 https://github.com/wekan/wekan/issues/7017
- W2 https://github.com/wekan/wekan/issues/1747
- W3 https://github.com/wekan/wekan/issues/6789
- W4 https://github.com/wekan/wekan/issues/6984
- W5 https://github.com/wekan/wekan/issues/548
- W6 https://github.com/wekan/wekan/issues/6315
- B1 https://github.com/kanboard/kanboard/issues/4752
- B2 https://github.com/kanboard/kanboard/issues/5013
- F1 https://github.com/mattermost-community/focalboard/issues/4380
- O1 https://forum.obsidian.md/t/remove-unused-orphan-attachments/4856
- O2 https://community.obsidian.md/plugins/safe-attachment-trash

**Accessibility and platform**
- A1 https://design-system.service.gov.uk/components/file-upload
- A2 https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements
- A3 https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/
- A4 https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html
- K1 https://v2.tauri.app/reference/config/
- K2 https://react-dropzone.js.org/guide/tauri/
