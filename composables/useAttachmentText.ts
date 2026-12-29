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

import type { Component } from "vue";
import type { Attachment, CardComment } from "@/types/kanban-types";
import { intlLocale, type FileKind } from "@/utils/attachments";
import { agentDisplayName } from "@/utils/comments";
import { PhFile, PhFileAudio, PhFilePdf, PhFileText, PhFileVideo, PhFileZip, PhImage, PhLink } from "@phosphor-icons/vue";
import { useNow } from "@vueuse/core";

export const kindIcons: Record<FileKind, Component> = {
  image: PhImage, video: PhFileVideo, audio: PhFileAudio, text: PhFileText, pdf: PhFilePdf, archive: PhFileZip, other: PhFile, link: PhLink,
};

/** Who added an attachment or comment, and when, as they are shown. */
export const useAttachmentText = () => {
  const { t, locale } = useI18n();
  const now = useNow({ interval: 60_000 });

  const authorName = (by: Attachment["addedBy"] | CardComment["author"], agentName?: string) =>
    by === "user" ? t("modals.editCard.commentAuthorYou") : (agentDisplayName(agentName) ?? t("modals.editCard.commentAuthorAgent"));

  const when = (date: Date | string) => {
    const minutes = Math.round((new Date(date).getTime() - now.value.getTime()) / 60_000);
    if (minutes > -1) return t("components.attachments.justNow");
    const format = new Intl.RelativeTimeFormat(intlLocale(locale.value), { numeric: "auto", style: "short" });
    if (minutes > -60) return format.format(minutes, "minute");
    if (minutes > -1440) return format.format(Math.round(minutes / 60), "hour");
    return format.format(Math.round(minutes / 1440), "day");
  };

  const fullTime = (date: Date | string) =>
    new Date(date).toLocaleString(intlLocale(locale.value), { dateStyle: "medium", timeStyle: "short" });

  return { authorName, when, fullTime };
};
