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

export declare type CardType = (typeof import("../utils/cardValues").CARD_TYPE_VALUES)[number];

export declare type CardPriority = (typeof import("../utils/cardValues").CARD_PRIORITY_VALUES)[number];

export declare type JourneyStep = (typeof import("../utils/journeyValues").JOURNEY_STEP_VALUES)[number];

export declare type JourneyStepState = (typeof import("../utils/journeyValues").JOURNEY_STEP_STATE_VALUES)[number];

/** Something to do in one step of a card's journey, such as a point of feedback. */
export declare interface JourneyPoint {
  id: string;
  step: JourneyStep;
  text: string;
  finished: boolean;
}

/** What the user set on a card's journey. Everything else is read from its column and tags. */
export declare interface CardJourney {
  /** Whether the user put the card on the journey or took it off. */
  isOn?: boolean;
  /** Place among the cards ahead, lowest first. */
  position?: number;
  steps?: Partial<Record<JourneyStep, JourneyStepState>>;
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
