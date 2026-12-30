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

export declare interface Board {
  background?: BackgroundSettings | null;
  columns: Array<Column>;
  id: string;
  lastEdited?: Date | string;
  createdAt?: Date | string;
  title: string;
  globalTags?: Array<Tag> | null;
  /** The board's own journey. Without it, its cards go through the built-in steps and environments. */
  journey?: BoardJourney;
  /** Filters the user named, in the order they were saved. */
  savedFilters?: SavedFilter[];
}

export declare interface SavedFilter {
  id: string;
  name: string;
  text: string;
  conditions: import("../utils/cardFilter").FilterCondition[];
}

/** A step or an environment. A built-in one that was not renamed has no name: it is translated. */
export declare interface JourneyPart {
  id: string;
  name?: string;
}

export declare interface BoardJourney {
  /** In order. Holds the release step when there are environments. */
  steps: JourneyPart[];
  /** Where the board's work is deployed to, in order, such as Dev, Stage and Prod. */
  environments: JourneyPart[];
}

export declare interface BackgroundSettings {
  blur: string;
  brightness: string;
  src: string;
}

export declare interface Column {
  cards: Array<Card>;
  id: string;
  title: string;
  /** The journey step its cards are at, or "finished" or "none". Without it, the column's name decides. */
  journeyStep?: string;
}

export declare interface Task {
  finished: boolean;
  id?: string;
  name: string;
}

export declare interface Tag {
  id?: string;
  text: string;
  style?: string;
  color?: string | null;
}

/** A Markdown note on a card, from the user or an agent. */
export declare interface CardComment {
  id: string;
  author: "user" | "agent";
  /** The agent's MCP client name, such as `claude-code`, when an agent wrote it. */
  agentName?: string;
  text: string;
  createdAt: Date | string;
  editedAt?: Date | string;
}

/** A file or web link on a card, added to the card itself or with a comment. */
export declare interface Attachment {
  /** Unique within its card. */
  id: string;
  kind: "file" | "link";
  /** Shown to the user, who can change it. */
  name: string;
  /** The comment it was added with. Without it, it was added to the card itself. */
  commentId?: string;
  addedBy: "user" | "agent";
  /** The agent's MCP client name, such as `claude-code`, when an agent added it. */
  agentName?: string;
  createdAt: Date | string;
  /** The stored copy, in `attachments/files/<fileId>/<fileName>`. Copies of a card share it. */
  fileId?: string;
  fileName?: string;
  /** In bytes. */
  size?: number;
  /** Only on files from agents: recognises the same file sent twice. */
  sha256?: string;
  /** Links only: http or https. */
  url?: string;
}

export declare type CardType = (typeof import("../utils/cardValues").CARD_TYPE_VALUES)[number];

export declare type CardPriority = (typeof import("../utils/cardValues").CARD_PRIORITY_VALUES)[number];

export declare type JourneyStepState = (typeof import("../utils/journeyValues").JOURNEY_STEP_STATE_VALUES)[number];

/** Something to do in one step of a card's journey, such as a point of feedback. */
export declare interface JourneyPoint {
  id: string;
  /** The ID of a step, which the board may have removed since. */
  step: string;
  text: string;
  finished: boolean;
}

/** What the user set on a card's journey. Everything else is read from its column and tags. */
export declare interface CardJourney {
  /** Whether the user put the card on the journey or took it off. */
  isOn?: boolean;
  /** Place among the cards ahead, lowest first. */
  position?: number;
  /** What the user set, by the ID of the step or environment. An environment that is done was deployed to. */
  steps?: Record<string, JourneyStepState>;
  /** When the card was last deployed to an environment, by the environment's ID. */
  releases?: Record<string, Date | string>;
  points?: JourneyPoint[];
  finishedAt?: Date | string;
}

export declare interface Card {
  color?: string;
  description?: string;
  dueDate?: Date | string | null;
  id?: string;
  isDueDateCounterRelative?: boolean;
  isDueDateCompleted?: boolean;
  name: string;
  /** Card number, shown as `#N`: unique across all boards and never reused. Dividers have none. */
  number?: number;
  priority?: CardPriority;
  tasks?: Array<Task>;
  type?: CardType;
  tags?: Array<Tag> | null;
  /** Oldest first. */
  comments?: Array<CardComment>;
  /** Oldest first, those from comments included. */
  attachments?: Attachment[];
  /** ID of the attachment shown as the card's cover. Only the user sets it. */
  coverId?: string;
  /** Card numbers of the cards this card is blocked by. A number may belong to a card since deleted. */
  blockedBy?: number[];
  /** Card number of this card's parent card. */
  parent?: number;
  journey?: CardJourney;
}

export declare interface Theme {
  accent: string;
  accentDarker: string;
  bgPrimary: string;
  elevation1: string;
  elevation2: string;
  elevation3: string;
  text: string;
  textButtons: string;
  textD1: string;
  textD2: string;
  textD3: string;
  textD4: string;
}

export declare type ThemeIdentifiers =
  | "catppuccin"
  | "custom"
  | "dark"
  | "light"
  | "auto";

export default {
  Board,
  Card,
  Column,
  ThemeIdentifiers,
};
