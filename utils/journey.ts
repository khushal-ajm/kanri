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
// A board can have its own steps and environments, and say which step each column is.

import type { Board, BoardJourney, Card, CardJourney, Column, JourneyPart, JourneyStepState } from "@/types/kanban-types";
import { isDivider } from "./cardValues";
import { JOURNEY_ENVIRONMENT_VALUES, JOURNEY_STEP_VALUES, RELEASE_STEP } from "./journeyValues";

/** What the journey needs to know about a card's column and board. */
export type JourneyColumn = Pick<Column, "title" | "journeyStep">;
export type JourneyBoard = Pick<Board, "journey">;

type Stage = "waiting" | "ready" | "progress" | "review" | "testing" | "finished" | "closed";

// The first match wins. "Done (needs QA)" and "Released to QA" are not finished, so they go on to a later line.
const stageNames: [Stage, RegExp][] = [
  ["closed", /^(closed|won.?t (do|fix)|cancell?ed|rejected)\b/i],
  ["waiting", /^not\b/i],
  ["finished", /^(all )?(done|finished|completed?|resolved)\b(?!.*\b(needs?|awaiting|pending)\b)/i],
  ["finished", /^((released|shipped|deployed)\b(?!.*\b(dev|development|qa|test|testing|uat|stage|staging)\b)|live( (on|in) prod(uction)?)?$)/i],
  ["review", /\breview/i],
  ["testing", /\b(test|testing|tested|qa|uat|verify|verification)\b|^staging$|^(released|shipped|deployed)\b/i],
  ["progress", /\bin progress\b|^progress$|\b(doing|wip)\b|^(in |under )?development$|^(active|working on|implementation)$/i],
  ["ready", /^(ready|next|up next)\b/i],
];

/** The words of a column's name, without the emoji, numbering or brackets around them. */
export const plainName = (title: string) => title.replace(/[\s_-]+/g, " ").replace(/^[^\p{L}]+|[^\p{L}]+$/gu, "");

/** What a column's name says about the cards in it. */
export const columnStage = (title: string): Stage => {
  const plain = plainName(title);
  return stageNames.find(([, name]) => name.test(plain))?.[0] ?? "waiting";
};

export const builtInJourney: BoardJourney = {
  steps: JOURNEY_STEP_VALUES.map((id) => ({ id })),
  environments: JOURNEY_ENVIRONMENT_VALUES.map((id) => ({ id })),
};

/** The steps and environments the board's cards go through. */
export const journeyOfBoard = ({ journey }: JourneyBoard): BoardJourney => {
  if (!journey || journey.steps.length === 0) return builtInJourney;
  const hasRelease = journey.steps.some(({ id }) => id === RELEASE_STEP);
  if (journey.environments.length === 0 && hasRelease && journey.steps.length > 1)
    return { ...journey, steps: journey.steps.filter(({ id }) => id !== RELEASE_STEP) };
  if (journey.environments.length > 0 && !hasRelease) return { ...journey, steps: [...journey.steps, { id: RELEASE_STEP }] };
  return journey;
};

/** What the user set for the column, or undefined when its name decides. */
const placeOf = ({ journeyStep }: JourneyColumn, { steps }: BoardJourney) =>
  journeyStep === "finished" || journeyStep === "none" || steps.some(({ id }) => id === journeyStep) ? journeyStep : undefined;

const stageOf = (column: JourneyColumn, journey: BoardJourney): Stage => {
  const place = placeOf(column, journey);
  if (place === undefined) return columnStage(column.title);
  return place === "finished" ? "finished" : "waiting";
};

const environmentAliases: Record<string, string> = { development: "dev", staging: "stage", production: "prod" };

/** An environment's name in one form, so "Prod" and "production" are the same one. */
export const environmentKey = (name: string) => {
  const key = name.trim().toLowerCase().replace(/\s+/g, " ");
  return Object.hasOwn(environmentAliases, key) ? environmentAliases[key]! : key;
};

/** Whether a tag, such as "on dev" or "on production", says the card is on the environment. */
const isTaggedOn = (card: Card, { id, name }: JourneyPart) =>
  (card.tags ?? []).some((tag) => {
    const [, tagged] = tag.text.trim().match(/^on\s+(.+)$/i) ?? [];
    return tagged !== undefined && environmentKey(tagged) === environmentKey(name ?? id);
  });

const hasUncommittedTag = (card: Card) => (card.tags ?? []).some((tag) => /\buncommitted\b/i.test(tag.text));

export interface JourneyStepView {
  step: string;
  /** The name the user gave it. A built-in step has none. */
  name?: string;
  state: JourneyStepState;
  isCurrent: boolean;
  /** Who or what decided the state: the user, or for a done step the column, the tags or a deployment. */
  reason?: "user" | "column" | "tags" | "release";
}

export interface EnvironmentView extends JourneyPart {
  /** Done when the card was deployed to it. */
  state: JourneyStepState;
  /** When it was last deployed there. A tag does not say when. */
  deployedAt?: Date | string;
}

export interface ReleaseView {
  environments: EnvironmentView[];
  /** The environment the card was last deployed to. */
  last: EnvironmentView | null;
  /** The furthest environment the card has reached. */
  furthest: EnvironmentView | null;
  /** The environment to deploy to next, or null when the card needs no more. */
  next: EnvironmentView | null;
}

export interface JourneyView {
  steps: JourneyStepView[];
  /** The step to work on now, or null when the journey is finished. */
  current: string | null;
  isFinished: boolean;
  /** Steps that are done or not needed. */
  passed: number;
  /** Where the card is released, or null when it has no release step. */
  release: ReleaseView | null;
}

const time = (date: Date | string | undefined) => (date ? new Date(date).getTime() || 0 : 0);

const releaseView = (card: Card, environments: JourneyPart[]): ReleaseView => {
  const views = environments.map((environment): EnvironmentView => {
    const state = card.journey?.steps?.[environment.id] ?? (isTaggedOn(card, environment) ? "done" : "todo");
    const deployedAt = state === "done" ? card.journey?.releases?.[environment.id] : undefined;
    return { ...environment, state, ...(deployedAt ? { deployedAt } : {}) };
  });
  const furthestIndex = views.findLastIndex(({ state }) => state === "done");
  const furthest = views[furthestIndex] ?? null;
  // An earlier environment can be deployed to again. Without a date for the furthest one, that can't be known.
  const last = furthest?.deployedAt
    ? views.reduce((latest, view) => (time(view.deployedAt) > time(latest.deployedAt) ? view : latest), furthest)
    : furthest;
  // A missed environment before the furthest one is not where the work is
  const next = views.find(({ state }, i) => state === "todo" && i > furthestIndex) ?? null;
  return { environments: views, last, furthest, next };
};

const releaseState = ({ furthest, next }: ReleaseView): JourneyStepState => {
  if (next) return "todo";
  return furthest ? "done" : "skipped";
};

/** A card's steps, using what the user set and otherwise its column and tags. */
export const journeyView = (card: Card, column: JourneyColumn, board: JourneyBoard): JourneyView => {
  const journey = journeyOfBoard(board);
  const stage = stageOf(column, journey);
  const release = releaseView(card, journey.environments);
  const isOut = release.furthest !== null;
  const isInFinishedColumn = stage === "finished" || stage === "closed";
  const uncommitted = hasUncommittedTag(card);
  const set = card.journey?.steps ?? {};
  const ids = journey.steps.map(({ id }) => id);

  const columnIndex = ids.indexOf(column.journeyStep ?? "");
  const isPassed = (id: string, index: number, isOut: boolean, uncommitted: boolean): boolean => {
    if (columnIndex !== -1) return index < columnIndex || (uncommitted && (id === "decide" || id === "build"));
    // What a column's name and the tags say about the built-in steps
    const isWritten = isOut || isInFinishedColumn || stage === "review" || stage === "testing";
    const read = new Map([
      ["decide", isWritten || uncommitted || stage === "progress" || stage === "ready"],
      ["build", isWritten || uncommitted],
      ["commit", isWritten && !uncommitted],
      ["polish", isWritten && !uncommitted],
      ["merge", isOut || isInFinishedColumn],
      ["confirm", isInFinishedColumn],
    ]);
    // A step of the user's own is passed once a later step is
    return read.get(id) ?? (isInFinishedColumn || (isOut && index < ids.indexOf(RELEASE_STEP)) || ids.slice(index + 1).some((later) => read.get(later)));
  };
  const reasonFor = (id: string, index: number): JourneyStepView["reason"] => {
    if (set[id]) return "user";
    if (id === RELEASE_STEP || !isPassed(id, index, isOut, uncommitted)) return undefined;
    if (isPassed(id, index, false, false)) return "column";
    return isPassed(id, index, false, uncommitted) ? "tags" : "release";
  };

  const all = journey.steps.map(({ id, name }, index) => {
    const inferred = id === RELEASE_STEP ? releaseState(release) : isPassed(id, index, isOut, uncommitted) ? "done" : "todo";
    const reason = reasonFor(id, index);
    return { step: id, ...(name ? { name } : {}), state: set[id] ?? inferred, ...(reason ? { reason } : {}) };
  });
  // Finished work on a board without its own steps may be a document: then it never had the steps in between
  const hasRelease = isOut || journey.environments.some(({ id }) => set[id]);
  const steps = all.filter(
    ({ step }) => board.journey || !isInFinishedColumn || hasRelease || set[step] || ["decide", "build", "confirm"].includes(step),
  );

  let currentIndex: number;
  if (isInFinishedColumn) {
    // Only a step the user opened again keeps the card from being finished
    currentIndex = steps.findIndex(({ step }) => set[step] === "todo");
  } else {
    // The first open step after the last one done, and not before the column's own step or the release it is in:
    // an earlier gap is not where the work is
    const start = columnIndex !== -1 ? columnIndex : isOut ? ids.indexOf(RELEASE_STEP) : 0;
    const lastDone = steps.findLastIndex(({ state }) => state === "done");
    currentIndex = steps.findIndex(({ state }, i) => state === "todo" && i >= start && i > lastDone);
    if (currentIndex === -1) currentIndex = steps.findIndex(({ state }) => state === "todo");
  }

  return {
    steps: steps.map((step, i) => ({ ...step, isCurrent: i === currentIndex })),
    current: steps[currentIndex]?.step ?? null,
    isFinished: currentIndex === -1,
    passed: steps.filter(({ state }) => state !== "todo").length,
    release: steps.some(({ step }) => step === RELEASE_STEP) ? release : null,
  };
};

/** Whether the user set a step the board still has, or added a point, which keeps the card on the journey. */
const isStarted = ({ journey }: Card, { steps, environments }: BoardJourney) =>
  [...steps, ...environments].some(({ id }) => journey?.steps?.[id]) || (journey?.points ?? []).length > 0;

/** Whether the card is on the journey: as the user chose, or otherwise when it is being worked on, released or finished. */
export const isOnJourney = (card: Card, column: JourneyColumn, board: JourneyBoard): boolean => {
  if (isDivider(card)) return false;
  if (card.journey?.isOn !== undefined) return card.journey.isOn;
  const journey = journeyOfBoard(board);
  const stage = stageOf(column, journey);
  if (stage === "closed") return false;
  if (journey.steps.some(({ id }) => id === column.journeyStep)) return true;
  const isWorkedOn = stage === "progress" || stage === "review" || stage === "testing";
  if (isWorkedOn || hasUncommittedTag(card) || isStarted(card, journey)) return true;
  const { isFinished, release } = journeyView(card, column, board);
  return isFinished || !!release?.furthest;
};

/** The step to show a point on. The points of a step the board no longer has move to the step the card is at. */
export const pointStep = (step: string, { steps, current, release }: JourneyView): string => {
  if (steps.some((view) => view.step === step)) return step;
  // Environments were steps of their own before
  if (release && (JOURNEY_ENVIRONMENT_VALUES as readonly string[]).includes(step)) return RELEASE_STEP;
  return current ?? steps.at(-1)!.step;
};

export type DeploymentChange = "deployed" | "skipped" | "clear";

/** The card's journey after it was deployed to an environment, does not need it, or was not deployed there after all. */
export const withDeployment = (card: Card, environmentId: string, change: DeploymentChange, board: JourneyBoard, now = new Date()): CardJourney => {
  const { [environmentId]: _state, ...steps } = card.journey?.steps ?? {};
  const { [environmentId]: _date, ...releases } = card.journey?.releases ?? {};
  if (change === "deployed") {
    const { [RELEASE_STEP]: _notNeeded, ...others } = steps;
    return { ...card.journey, steps: { ...others, [environmentId]: "done" }, releases: { ...releases, [environmentId]: now } };
  }
  if (change === "skipped") return { ...card.journey, steps: { ...steps, [environmentId]: "skipped" }, releases };
  const environment = journeyOfBoard(board).environments.find(({ id }) => id === environmentId);
  const isTagged = !!environment && isTaggedOn(card, environment);
  return { ...card.journey, steps: isTagged ? { ...steps, [environmentId]: "todo" } : steps, releases };
};

/**
 * Whether the card is where the filter asks: "none" for not released anywhere, "furthest:<id>" for
 * released up to an environment, or "missing:<id>" for not deployed to one it still needs.
 */
export const matchesRelease = ({ release, steps }: JourneyView, filter: string): boolean => {
  if (!release || steps.some(({ step, state }) => step === RELEASE_STEP && state === "skipped")) return false;
  if (filter === "none") return !release.furthest;
  const [kind, id] = [filter.slice(0, filter.indexOf(":")), filter.slice(filter.indexOf(":") + 1)];
  if (kind === "furthest") return release.furthest?.id === id;
  return release.environments.some((environment) => environment.id === id && environment.state === "todo");
};

export interface JourneyCard {
  board: Board;
  column: Column;
  card: Card;
  view: JourneyView;
}

const priorityOrder = ["urgent", "high", "medium", undefined, "low"];

/** Every card on the journey: the finished ones, oldest first, and the ones ahead, in the user's order. */
export const journeyOf = (boards: Board[]): { finished: JourneyCard[]; ahead: JourneyCard[] } => {
  const cards = boards.flatMap((board) =>
    board.columns.flatMap((column) =>
      column.cards
        .filter((card) => isOnJourney(card, column, board))
        .map((card) => ({ board, column, card, view: journeyView(card, column, board) })),
    ),
  );
  const byNumber = (a: JourneyCard, b: JourneyCard) => (a.card.number ?? 0) - (b.card.number ?? 0);
  const position = ({ card }: JourneyCard) => card.journey?.position;
  const priority = ({ card }: JourneyCard) => priorityOrder.indexOf(card.priority);

  const open = cards.filter(({ view }) => !view.isFinished).sort((a, b) => priority(a) - priority(b) || byNumber(a, b));
  const ahead = open.filter((item) => position(item) !== undefined).sort((a, b) => position(a)! - position(b)!);
  // A card the user has not placed goes after the last one that is at least as important
  for (const item of open.filter((item) => position(item) === undefined))
    ahead.splice(ahead.findLastIndex((other) => priority(other) <= priority(item)) + 1, 0, item);

  return {
    ahead,
    finished: cards
      .filter(({ view }) => view.isFinished)
      .sort((a, b) => time(a.card.journey?.finishedAt) - time(b.card.journey?.finishedAt) || byNumber(a, b)),
  };
};

/**
 * The order of all the cards ahead, by number, after putting one at a place in the list shown.
 * It goes right past its new neighbour, because a filter can hide the cards in between.
 */
export const placeAmong = (order: number[], shown: number[], number: number, place: number): number[] => {
  const from = shown.indexOf(number);
  const neighbour = shown[place];
  if (neighbour === undefined || neighbour === number) return order;
  const next = order.filter((other) => other !== number);
  next.splice(next.indexOf(neighbour) + (place > from ? 1 : 0), 0, number);
  return next;
};

/** Whether the card has finished its journey. A divider has none. */
export const hasFinished = (card: Card, column: JourneyColumn, board: JourneyBoard): boolean =>
  !isDivider(card) && journeyView(card, column, board).isFinished;

/**
 * Records when a card finished its journey, and forgets it when the card is opened again.
 * A card that was finished before the change keeps the date it has, or stays without one.
 */
export const updateFinishedAt = (card: Card, column: JourneyColumn, board: JourneyBoard, wasFinished: boolean, now = new Date()) => {
  if (isDivider(card)) return;
  if (journeyView(card, column, board).isFinished) {
    if (!wasFinished) card.journey = { ...card.journey, finishedAt: now };
  } else if (card.journey?.finishedAt) {
    const { finishedAt: _, ...rest } = card.journey;
    card.journey = rest satisfies CardJourney;
  }
};
