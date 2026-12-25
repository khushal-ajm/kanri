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

// My journey: the steps a card goes through, from deciding what to build to
// confirming it is live. A step the user has not set is read from the card's
// column and tags, so moving or tagging a card moves its journey along.

import type { Board, Card, CardJourney, Column, JourneyStep, JourneyStepState } from "@/types/kanban-types";
import { isDivider } from "./cardValues";
import { JOURNEY_STEP_VALUES } from "./journeyValues";

type Stage = "waiting" | "ready" | "progress" | "review" | "testing" | "finished" | "closed";

const stageNames: [Stage, RegExp][] = [
  ["closed", /^(closed|won.?t (do|fix)|cancell?ed|rejected)\b/i],
  ["finished", /^(done|finished|completed?|released|shipped|live)\b/i],
  ["review", /\breview/i],
  ["testing", /\b(test|testing|qa|verify|verification)\b/i],
  ["progress", /\b(progress|doing|wip)\b/i],
  ["ready", /^(ready|next|up next)\b/i],
];

/** What a column's name says about the cards in it. */
export const columnStage = (title: string): Stage =>
  stageNames.find(([, name]) => name.test(title.trim()))?.[0] ?? "waiting";

const releaseSteps = ["dev", "qa", "stage", "prod"] as const;

/** The environments a card's tags say it is on, from tags such as "on dev" or "on production". */
const releasedTo = (card: Card): Set<JourneyStep> => {
  const names = (card.tags ?? []).map((tag) => tag.text.trim().toLowerCase());
  return new Set(releaseSteps.filter((step) => names.includes(`on ${step}`) || (step === "prod" && names.includes("on production"))));
};

const hasUncommittedTag = (card: Card) => (card.tags ?? []).some((tag) => /\buncommitted\b/i.test(tag.text));

/** Whether the user set a step or added a point, which keeps the card on the journey. */
const isStarted = ({ journey }: Card) => Object.keys(journey?.steps ?? {}).length > 0 || (journey?.points ?? []).length > 0;

export interface JourneyStepView {
  step: JourneyStep;
  state: JourneyStepState;
  isCurrent: boolean;
}

export interface JourneyView {
  steps: JourneyStepView[];
  /** The step to work on now, or null when the journey is finished. */
  current: JourneyStep | null;
  isFinished: boolean;
  /** Steps that are done or not needed. */
  passed: number;
}

/** A card's steps, using what the user set and otherwise its column and tags. */
export const journeyView = (card: Card, columnTitle: string): JourneyView => {
  const stage = columnStage(columnTitle);
  const released = releasedTo(card);
  const isOut = released.size > 0;
  const inDoneColumn = stage === "finished" || stage === "closed";
  const uncommitted = hasUncommittedTag(card);
  const isWritten = isOut || inDoneColumn || stage === "review" || stage === "testing";
  const set = card.journey?.steps ?? {};

  const inferred: Record<JourneyStep, boolean> = {
    decide: isWritten || uncommitted || stage === "progress" || stage === "ready",
    build: isWritten || uncommitted,
    commit: isWritten && !uncommitted,
    polish: isWritten && !uncommitted,
    merge: isOut || inDoneColumn,
    dev: released.has("dev"),
    qa: released.has("qa"),
    stage: released.has("stage"),
    prod: released.has("prod"),
    confirm: inDoneColumn,
  };

  // Work that finished without any release, such as a document, never had the release steps
  const names = JOURNEY_STEP_VALUES.filter(
    (step) => !inDoneColumn || isOut || set[step] || ["decide", "build", "confirm"].includes(step),
  );
  const states = names.map((step): JourneyStepState => set[step] ?? (inferred[step] ? "done" : "todo"));

  // The first open step after the last one done: an earlier gap, such as a skipped environment, is not where the work is
  const afterLastDone = states.findIndex((state, i) => state === "todo" && i > states.lastIndexOf("done"));
  let currentIndex = afterLastDone === -1 ? states.indexOf("todo") : afterLastDone;
  if (inDoneColumn && !Object.values(set).includes("todo")) currentIndex = -1;

  return {
    steps: names.map((step, i) => ({ step, state: states[i]!, isCurrent: i === currentIndex })),
    current: names[currentIndex] ?? null,
    isFinished: currentIndex === -1,
    passed: states.filter((state) => state !== "todo").length,
  };
};

/** Whether the card is on the journey: as the user chose, or otherwise when it is being worked on or finished. */
export const isOnJourney = (card: Card, columnTitle: string): boolean => {
  if (isDivider(card)) return false;
  if (card.journey?.isOn !== undefined) return card.journey.isOn;
  const stage = columnStage(columnTitle);
  if (stage === "closed") return false;
  return stage === "progress" || hasUncommittedTag(card) || isStarted(card) || journeyView(card, columnTitle).isFinished;
};

export interface JourneyCard {
  board: Board;
  column: Column;
  card: Card;
  view: JourneyView;
}

const priorityOrder = ["urgent", "high", "medium", undefined, "low"];

const time = (date: Date | string | undefined) => (date ? new Date(date).getTime() || 0 : 0);

/** Every card on the journey: the finished ones, oldest first, and the ones ahead, in the user's order. */
export const journeyOf = (boards: Board[]): { finished: JourneyCard[]; ahead: JourneyCard[] } => {
  const cards = boards.flatMap((board) =>
    board.columns.flatMap((column) =>
      column.cards
        .filter((card) => isOnJourney(card, column.title))
        .map((card) => ({ board, column, card, view: journeyView(card, column.title) })),
    ),
  );
  const byNumber = (a: JourneyCard, b: JourneyCard) => (a.card.number ?? 0) - (b.card.number ?? 0);
  const position = ({ card }: JourneyCard) => card.journey?.position ?? Number.MAX_SAFE_INTEGER;
  const priority = ({ card }: JourneyCard) => priorityOrder.indexOf(card.priority);
  return {
    finished: cards
      .filter(({ view }) => view.isFinished)
      .sort((a, b) => time(a.card.journey?.finishedAt) - time(b.card.journey?.finishedAt) || byNumber(a, b)),
    ahead: cards
      .filter(({ view }) => !view.isFinished)
      .sort((a, b) => position(a) - position(b) || priority(a) - priority(b) || byNumber(a, b)),
  };
};

/**
 * Records when a card finished its journey, and forgets it when the card is opened again.
 * A card that was finished before the change keeps the date it has, or stays without one.
 */
export const updateFinishedAt = (card: Card, columnTitle: string, wasFinished: boolean, now = new Date()) => {
  if (isDivider(card)) return;
  if (journeyView(card, columnTitle).isFinished) {
    if (!wasFinished) card.journey = { ...card.journey, finishedAt: now };
  } else if (card.journey?.finishedAt) {
    const { finishedAt: _, ...rest } = card.journey;
    card.journey = rest satisfies CardJourney;
  }
};
