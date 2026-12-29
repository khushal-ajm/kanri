/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>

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

import { getCurrentWebview } from "@tauri-apps/api/webview";
import { platform, type Platform } from "@tauri-apps/plugin-os";
import { onBeforeUnmount, onMounted, ref } from "vue";

export type DropZone = "card" | "comment";

interface FileDropOptions {
  /** Whether files can be dropped now, for example only while no preview covers the card. */
  active: () => boolean;
  onDrop: (paths: string[], zone: DropZone) => void;
}

interface Point {
  x: number;
  y: number;
}

/** Tauri reports physical pixels on Windows only, whatever its types say. */
export const toCssPoint = ({ x, y }: Point, system: Platform, pixelRatio: number): Point =>
  system === "windows" ? { x: x / pixelRatio, y: y / pixelRatio } : { x, y };

/** The area at a position. Anywhere else counts as the card. */
const zoneAt = (position: Point): DropZone => {
  const { x, y } = toCssPoint(position, platform(), window.devicePixelRatio);
  const area = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-zone]");
  return area?.dataset.dropZone === "comment" ? "comment" : "card";
};

/** Files dragged in from outside. Tauri reports a position in the window, and the real paths. */
export const useFileDrop = ({ active, onDrop }: FileDropOptions) => {
  const dragging = ref(false);
  const zone = ref<DropZone | null>(null);
  let stop: (() => void) | undefined;
  let unmounted = false;

  const end = () => {
    dragging.value = false;
    zone.value = null;
  };

  onMounted(async () => {
    const unlisten = await getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (payload.type === "leave" || !active()) return end();
      if (payload.type === "enter") dragging.value = payload.paths.length > 0;
      else if (payload.type === "over") zone.value = dragging.value ? zoneAt(payload.position) : null;
      else {
        const target = zoneAt(payload.position);
        const { paths } = payload;
        end();
        if (paths.length > 0) onDrop(paths, target);
      }
    });
    if (unmounted) unlisten();
    else stop = unlisten;
  });
  onBeforeUnmount(() => {
    unmounted = true;
    stop?.();
  });

  return { dragging, zone };
};
