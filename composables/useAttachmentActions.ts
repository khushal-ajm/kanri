/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, PwshLab

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2026 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import { openPath, openUrl, revealItemInDir } from "@tauri-apps/plugin-opener";
import type { Attachment } from "@/types/kanban-types";
import { filePath } from "@/utils/attachmentFiles";
import { canRun, isWebUrl } from "@/utils/attachments";
import emitter from "@/utils/emitter";

/** Opening an attachment outside Kanri. If that fails, such as when the file is gone, a message says so. */
export const useAttachmentActions = () => {
  const { t } = useI18n();
  const { show } = useToast();

  const attempt = async (action: () => Promise<void>, failed: string) => {
    try {
      await action();
    } catch (error) {
      console.error("Could not open an attachment:", error);
      show(failed);
    }
  };

  const openNow = (attachment: Attachment) =>
    attempt(async () => {
      if (attachment.kind === "file") await openPath(await filePath(attachment));
      else if (attachment.url && isWebUrl(attachment.url)) await openUrl(attachment.url);
    }, t("components.attachments.openFailed", { name: attachment.name }));

  /** Asks first when an agent added something that could run. */
  const openOutside = async (attachment: Attachment) => {
    if (attachment.kind === "file" && attachment.addedBy === "agent" && canRun(attachment.fileName!)) {
      emitter.emit("confirmOpenAttachment", { attachment, open: () => openNow(attachment) });
      return;
    }
    await openNow(attachment);
  };

  const reveal = (attachment: Attachment) =>
    attempt(
      async () => revealItemInDir(await filePath(attachment)),
      t("components.attachments.revealFailed", { name: attachment.name }),
    );

  return { openOutside, reveal };
};
