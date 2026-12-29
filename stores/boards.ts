/* SPDX-FileCopyrightText: Copyright (c) 2022-2026 trobonox <hello@trobo.dev>, qunm00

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

import { defineStore } from "pinia";
import { toRaw } from "vue";
import type { Board, BoardJourney, Column, Card, CardComment, CardJourney, Tag } from "@/types/kanban-types";
import { useTauriStore } from "@/stores/tauriStore";
import { getContrast } from "@/utils/colorUtils";
import { generateUniqueID } from "@/utils/idGenerator";
import { isDivider } from "@/utils/cardValues";
import { hasFinished, updateFinishedAt, withDeployment, type DeploymentChange } from "@/utils/journey";
import type { ColumnSteps } from "@/utils/journeySetup";
import { CardLinkError, linkProblem, type CardLinks } from "@/utils/cardLinks";

type Pin = { id: string; title: string; pinIcon?: string; pinIconText?: string };

export interface RemovedCard {
  card: Card;
  index: number;
}

export interface RemovedColumn {
  column: Column;
  index: number;
}

// Per store instance, so each Pinia (one per test) has its own autosave.
// Keyed by the raw store: in development, Pinia's devtools call actions with a different proxy as `this`.
const autoSaves = new WeakMap<object, { next: () => Promise<void> }>();

// Whether a card had finished its journey in the column it was last dragged out of. Keyed by the raw card.
const hadFinished = new WeakMap<Card, boolean>();

export const useBoardsStore = defineStore("boards", {
  state: () => ({
    boards: [] as Board[],
    pins: [] as Pin[],
    /** The highest card number ever handed out. Never goes down, so numbers are never reused. */
    lastCardNumber: 0,
    initialized: false,
    // Set when the saved boards could not be read. Nothing may save then, or the saved boards would be lost.
    loadFailed: false,
  }),
  getters: {
    boardById: (state) => (id: string) => state.boards.find(b => b.id === id) ?? null,
    /** The card with this card number, with the board and column it is in. */
    cardByNumber: (state) => (number: number): { board: Board; column: Column; card: Card } | null => {
      for (const board of state.boards) {
        for (const column of board.columns) {
          const card = column.cards.find(c => c.number === number);
          if (card) return { board, column, card };
        }
      }
      return null;
    },
    /** The cards whose parent card is this one, in board, column and card order. */
    childrenOf: (state) => (number: number): { board: Board; column: Column; card: Card }[] =>
      state.boards.flatMap(board =>
        board.columns.flatMap(column =>
          column.cards.filter(card => card.parent === number).map(card => ({ board, column, card })),
        ),
      ),
    isPinned: (state) => (id: string) => !!state.pins.find(p => p.id === id),
    recentBoards: (state): Board[] => {
      const pinned = new Set(state.pins.map(p => p.id));
      const editedAt = (b: Board) => (b.lastEdited ? new Date(b.lastEdited).getTime() : 0);
      return state.boards
        .filter(b => !pinned.has(b.id))
        .sort((a, b) => editedAt(b) - editedAt(a))
        .slice(0, 5);
    },
  },
  actions: {
    async init() {
      if (this.initialized) return;
      const tauri = useTauriStore().store;

      try {
        this.boards = (await tauri.get("boards")) || [];
        this.pins = (await tauri.get("pins")) || [];
        this.lastCardNumber = (await tauri.get<number>("lastCardNumber")) || 0;
      } catch (error) {
        this.loadFailed = true;
        throw error;
      }
      this.initialized = true;

      this._propagateCreatedAtDates(); // add creation dates for old boards that don't have it
      const gaveIds = this._backfillCardIds(); // so cards on boards that were never opened can be addressed
      const gaveNumbers = this._backfillCardNumbers();
      this._setupAutoSave();
      // Save what was given out now, so IDs and numbers stay the same after a restart
      if (gaveIds || gaveNumbers) this.whenSaved().catch(() => {}); // the save logs its own failure
    },
    async forceReloadBoards() {
      const tauri = useTauriStore().store;
      this.boards = (await tauri.get("boards")) || [];
      this._backfillCardIds();
      this._backfillCardNumbers();
    },
    async save() {
      const tauri = useTauriStore().store;
      try {
        await tauri.set("boards", this.boards);
        await tauri.set("pins", this.pins);
        await tauri.set("lastCardNumber", this.lastCardNumber);
        await tauri.save();
      } catch (error) {
        console.error("Failed to save boards/pins:", error);
        // Consider user notification or rollback strategy
        throw error;
      }
    },

    // Board CRUD
    createBoard(title: string, columns: Column[]): string {
      const now = new Date();
      const id = generateUniqueID();
      this._numberCards(columns);
      this.boards.push({ id, title, columns, createdAt: now, lastEdited: now });
      return id;
    },
    upsertBoard(board: Board) {
      const i = this.boards.findIndex(b => b.id === board.id);
      board.lastEdited = new Date();

      if (i === -1) {
        if (!board.id) {
          board.id = generateUniqueID();
        }
        if (!board.createdAt) {
          board.createdAt = new Date();
        }
        this._numberCards(board.columns);
        this.boards.push(board);
        return;
      }

      this._numberCards(board.columns);
      this.boards[i] = board;
    },
    removeBoard(id: string) {
      this.boards = this.boards.filter(b => b.id !== id);
      this.pins = this.pins.filter(p => p.id !== id);
    },
    duplicateBoard(id: string) {
      const b = this.boardById(id);
      if (!b) return;
      
      const copy: Board = JSON.parse(JSON.stringify(b));
      copy.id = generateUniqueID();
      copy.title = `${copy.title} (duplicate)`;
      copy.lastEdited = new Date();
      copy.createdAt = new Date();
      // The copies are new cards, so they must not share the originals' numbers
      for (const column of copy.columns) {
        for (const card of column.cards) {
          delete card.number;
          delete card.journey;
        }
      }
      this._numberCards(copy.columns);
      this.boards.push(copy);
    },
    renameBoard(id: string, title: string) {
      const b = this.boardById(id);
      if (!b) return;

      b.title = title;
      // also update pin title
      const pin = this.pins.find(p => p.id === id);
      if (pin) {
        pin.title = title;
      }

      b.lastEdited = new Date();
    },
    _propagateCreatedAtDates() {
      const now = new Date();
      this.boards.forEach((board, index) => {
        if (!board.createdAt) {
          // Give missing boards slightly older dates based on their index to preserve initial creation order
          board.createdAt = new Date(now.getTime() - (this.boards.length - index) * 1000);
          console.log(`Added creation date for board ${board.title} (ID: ${board.id}). This should only happen once!`)
        }
      });
    },
    /** Gives every card and subtask an ID. Returns whether any got one. */
    _backfillCardIds(): boolean {
      let changed = false;
      for (const board of this.boards) {
        for (const column of board.columns) {
          for (const card of column.cards) {
            if (!card.id) {
              card.id = generateUniqueID();
              changed = true;
            }
            // Subtasks too, so agents can address them
            for (const task of card.tasks ?? []) {
              if (task.id) continue;
              task.id = generateUniqueID();
              changed = true;
            }
          }
        }
      }
      return changed;
    },
    /**
     * Numbers every card that has none, oldest board first, then by column and
     * position. Returns whether any card got a number.
     */
    _backfillCardNumbers(): boolean {
      const time = (b: Board) => (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      const highest = Math.max(
        0,
        ...this.boards.flatMap(b => b.columns.flatMap(c => c.cards.map(card => card.number ?? 0))),
      );
      // A counter behind the cards (an older save, a hand-edited file) must not reuse their numbers
      this.lastCardNumber = Math.max(this.lastCardNumber, highest);

      const before = this.lastCardNumber;
      for (const board of [...this.boards].sort((a, b) => time(a) - time(b))) this._numberCards(board.columns);
      return this.lastCardNumber !== before;
    },
    _numberCards(columns: Column[]) {
      for (const column of columns) {
        for (const card of column.cards) this._numberCard(card);
      }
    },
    /** Gives a card the next number if it needs one. */
    _numberCard(card: Card) {
      if (card.number || isDivider(card)) return;
      card.number = ++this.lastCardNumber;
    },

    togglePin(id: string) {
      // Unpinning comes first, so it also works when the board no longer exists
      if (this.isPinned(id)) {
        this.pins = this.pins.filter(p => p.id !== id);
        return;
      }

      const b = this.boardById(id);
      if (!b) return;

      // TODO: see what order this creates
      this.pins.push({ id, title: b.title });
    },
    updateBoardPin(id: string) {
      // simple update: board title only
      const b = this.boardById(id);
      if (!b) return;

      this.mutateBoardPin(id, (pin) => {
        pin.title = b.title;
      });
    },
    async mutateBoardPin(id: string, mut: (pin: Pin) => void) {
      const pin = this.pins.find(p => p.id === id);
      if (pin) {
        mut(pin);
      }
    },

    // Global Tags ops
    addGlobalTag(boardId: string, tag: Tag) {
      const b = this.boardById(boardId);
      if (!b) return;
      if (!b.globalTags) b.globalTags = [];

      // only add if it doesn't exist already
      if (b.globalTags.find(t => t.id === tag.id)) return;

      b.globalTags.push(tag);
      b.lastEdited = new Date();
    },
    removeGlobalTag(boardId: string, tagId: string) {
      const b = this.boardById(boardId);
      if (!b) return;

      // Remove from globalTags list
      if (b.globalTags) {
        b.globalTags = b.globalTags.filter(t => t.id !== tagId);
      }

      // Remove references from all cards on this board
      for (const col of b.columns) {
        for (const card of col.cards) {
          if (!card.tags || card.tags.length === 0) continue;
          const wasFinished = hasFinished(card, col, b);
          card.tags = card.tags.filter(t => t && t.id !== tagId);
          updateFinishedAt(card, col, b, wasFinished);
        }
      }

      b.lastEdited = new Date();
    },
    setGlobalTagColor(boardId: string, tagId: string, color: string) {
      const b = this.boardById(boardId);
      if (!b || !b.globalTags) return;
      const tag = b.globalTags.find(t => t.id === tagId);
      if (!tag) return;

      const textColor = getContrast(color) === "text-gray-50" ? "#f4f4f5" : "#1e293b";
      tag.style = `background-color: ${color}; color: ${textColor}`;
      tag.color = color;

      // Propagate changes to all cards using this tag
      this._propagateGlobalTag(boardId, tag);
      b.lastEdited = new Date();
    },
    updateGlobalTagName(boardId: string, tagId: string, newName: string) {
      const b = this.boardById(boardId);
      if (!b || !b.globalTags) return;
      const tag = b.globalTags.find(t => t.id === tagId);
      if (!tag) return;

      tag.text = newName;

      // Propagate changes to all cards using this tag
      this._propagateGlobalTag(boardId, tag);
      b.lastEdited = new Date();
    },

     // Update all cards that reference the global tag (mutate in place)
    _propagateGlobalTag(boardId: string, updated: Tag) {
      const b = this.boardById(boardId);
      if (!b) return;

      for (const col of b.columns) {
        for (const card of col.cards) {
          if (!card.tags?.length) continue;
          const wasFinished = hasFinished(card, col, b);

          for (let i = 0; i < card.tags.length; i++) {
            const match = card.tags[i];
            if (!match) continue;
            if (match.id !== updated.id) continue;

            // Update element, modify all properties except id
            card.tags[i] = {
              ...match,
              text: updated.text,
              color: updated.color,
              style: updated.style,
            };
          }
          updateFinishedAt(card, col, b, wasFinished);
        }
      }
    },

    // Column ops
    addColumn(boardId: string, title = "New Column") {
      const b = this.boardById(boardId);
      if (!b) return;
      b.columns.push({ id: generateUniqueID(), title, cards: [] });
      b.lastEdited = new Date();
    },
    /** Returns the column and its position, for `restoreColumn`. */
    removeColumn(boardId: string, columnId: string): RemovedColumn | null {
      const b = this.boardById(boardId);
      if (!b) return null;
      const index = b.columns.findIndex(c => c.id === columnId);
      const column = b.columns[index];
      if (!column) return null;

      b.columns.splice(index, 1);
      b.lastEdited = new Date();
      return { column, index };
    },
    /** Returns false when the board no longer exists. */
    restoreColumn(boardId: string, { column, index }: RemovedColumn): boolean {
      const b = this.boardById(boardId);
      if (!b) return false;
      b.columns.splice(index, 0, column);
      b.lastEdited = new Date();
      return true;
    },
    reorderColumns(boardId: string, nextColumns: Column[]) {
      const b = this.boardById(boardId);
      if (!b) return;
      b.columns = nextColumns;
      b.lastEdited = new Date();
    },
    /** Cards that a new name makes finished stay undated: it does not say when they were finished. */
    setColumnTitle(boardId: string, columnId: string, title: string) {
      const b = this.boardById(boardId);
      if (!b) return;
      const col = b.columns.find(c => c.id === columnId);
      if (!col) return;
      
      col.title = title;
      b.lastEdited = new Date();
    },
    updateColumn(boardId: string, column: Column) {
      const b = this.boardById(boardId);
      if (!b) return;
      const i = b.columns.findIndex(c => c.id === column.id);
      if (i !== -1) b.columns[i] = column;
      b.lastEdited = new Date();
    },

    // Card ops
    createCard(boardId: string, columnId: string, card: Card, addToTop?: boolean) {
      const b = this.boardById(boardId);
      if (!b) return;
      const col = b.columns.find(c => c.id === columnId);
      if (!col) return;
      const problem = linkProblem(this.boards, {}, { blockedBy: card.blockedBy, parent: card.parent });
      if (problem) throw new CardLinkError(problem);

      this._numberCard(card);
      updateFinishedAt(card, col, b, false);
      if (addToTop) {
        col.cards.unshift(card);
      } else {
        col.cards.push(card);
      }
      b.lastEdited = new Date();
    },
    duplicateCard(boardId: string, columnId: string, cardId: string) {
      const b = this.boardById(boardId);
      if (!b) return;
      const col = b.columns.find(c => c.id === columnId);
      if (!col) return;
      const card = col.cards.find(c => c.id === cardId);
      if (!card) return;

      const copy: Card = JSON.parse(JSON.stringify(card));
      copy.id = generateUniqueID();
      copy.name = `${copy.name} (copy)`;
      delete copy.number;
      // The conversation is about the original card
      delete copy.comments;
      delete copy.journey;
      this._numberCard(copy);
      col.cards.push(copy);
      b.lastEdited = new Date();
    },
    /** Returns the card and its position, for `restoreCards`. */
    deleteCard(boardId: string, columnId: string, cardId: string): RemovedCard[] {
      const b = this.boardById(boardId);
      const col = b?.columns.find(c => c.id === columnId);
      if (!b || !col) return [];
      const index = col.cards.findIndex(c => c.id === cardId);
      const card = col.cards[index];
      if (!card) return [];

      col.cards.splice(index, 1);
      b.lastEdited = new Date();
      return [{ card, index }];
    },
    deleteAllColumnCards(boardId: string, columnId: string): RemovedCard[] {
      const b = this.boardById(boardId);
      const col = b?.columns.find(c => c.id === columnId);
      if (!b || !col) return [];

      const removed = col.cards.map((card, index) => ({ card, index }));
      col.cards = [];
      b.lastEdited = new Date();
      return removed;
    },
    /**
     * Puts cards back where they were, or in the first column when theirs is gone.
     * Returns false when there is nowhere to put them.
     */
    restoreCards(boardId: string, columnId: string, removed: RemovedCard[]): boolean {
      const b = this.boardById(boardId);
      const col = b?.columns.find(c => c.id === columnId) ?? b?.columns[0];
      if (!b || !col) return false;

      for (const { card, index } of removed) col.cards.splice(index, 0, card);
      b.lastEdited = new Date();
      return true;
    },
    mutateCard(boardId: string, columnId: string, cardId: string, mut: (c: Card) => void) {
      const b = this.boardById(boardId);
      if (!b) return;
      const col = b.columns.find(c => c.id === columnId);
      if (!col) return;
      const card = col.cards.find(c => c.id === cardId);
      if (!card) return;
      const wasFinished = hasFinished(card, col, b);
      mut(card);
      updateFinishedAt(card, col, b, wasFinished);
      this._numberCard(card); // a divider renamed into a card
      b.lastEdited = new Date();
    },
    // Comments: kept apart from mutateCard so agents and the card editor share one path
    /** Adds a comment at the end, as the newest, and returns it. */
    addComment(
      boardId: string,
      columnId: string,
      cardId: string,
      { author, agentName, text }: Pick<CardComment, "author" | "agentName" | "text">,
    ): CardComment | null {
      const comment: CardComment = { id: generateUniqueID(), author, ...(agentName ? { agentName } : {}), text, createdAt: new Date() };
      let added = false;
      this.mutateCard(boardId, columnId, cardId, (card) => {
        card.comments = [...(card.comments ?? []), comment];
        added = true;
      });
      return added ? comment : null;
    },
    editComment(boardId: string, columnId: string, cardId: string, commentId: string, text: string) {
      this.mutateCard(boardId, columnId, cardId, (card) => {
        const comment = card.comments?.find(c => c.id === commentId);
        if (!comment) return;
        comment.text = text;
        comment.editedAt = new Date();
      });
    },
    deleteComment(boardId: string, columnId: string, cardId: string, commentId: string) {
      this.mutateCard(boardId, columnId, cardId, (card) => {
        card.comments = (card.comments ?? []).filter(c => c.id !== commentId);
      });
    },
    /** Sets or clears (null) a card's links. Throws a CardLinkError, changing nothing, if they break a link rule. */
    setCardLinks(boardId: string, columnId: string, cardId: string, links: CardLinks) {
      const b = this.boardById(boardId);
      const card = b?.columns.find(c => c.id === columnId)?.cards.find(c => c.id === cardId);
      if (!b || !card) return;
      const problem = linkProblem(this.boards, card, links);
      if (problem) throw new CardLinkError(problem);

      if (links.blockedBy !== undefined) {
        if (links.blockedBy === null || links.blockedBy.length === 0) delete card.blockedBy;
        else card.blockedBy = [...links.blockedBy];
      }
      if (links.parent !== undefined) {
        if (links.parent === null) delete card.parent;
        else card.parent = links.parent;
      }
      b.lastEdited = new Date();
    },
    /** Changes a card's journey. A field set to undefined goes back to automatic. */
    changeJourney(boardId: string, columnId: string, cardId: string, changes: Partial<CardJourney>) {
      this.mutateCard(boardId, columnId, cardId, (card) => {
        card.journey = { ...card.journey, ...changes };
      });
    },
    /** Undoes a change: puts back what the card's journey was, except its place, without dating the card. */
    restoreJourney(cardNumber: number, journey: CardJourney | undefined) {
      const found = this.cardByNumber(cardNumber);
      if (!found) return;
      const position = found.card.journey?.position;
      const { position: _, ...rest } = journey ?? {};
      found.card.journey = { ...rest, ...(position === undefined ? {} : { position }) };
      found.board.lastEdited = new Date();
    },
    /** Records that a card was deployed to an environment (now, unless `at` says when), does not need it, or was not deployed there after all. */
    setDeployment(boardId: string, columnId: string, cardId: string, environmentId: string, change: DeploymentChange, at?: Date) {
      const b = this.boardById(boardId);
      if (!b) return;
      this.mutateCard(boardId, columnId, cardId, (card) => {
        card.journey = withDeployment(card, environmentId, change, b, at);
      });
    },
    /**
     * Gives the board its own journey, with the step of each column by column ID, or goes back to the built-in one (null).
     * Cards that this makes finished stay undated: it does not say when they were finished.
     */
    setBoardJourney(boardId: string, journey: BoardJourney | null, columnSteps: ColumnSteps) {
      const b = this.boardById(boardId);
      if (!b) return;
      if (journey) b.journey = journey;
      else delete b.journey;
      for (const column of b.columns) {
        const step = columnSteps[column.id];
        if (step === undefined) delete column.journeyStep;
        else column.journeyStep = step;
      }
      b.lastEdited = new Date();
    },
    /**
     * Puts the cards ahead on the journey in this order, given by card number.
     * The boards don't count as edited: their own content stays the same.
     */
    setJourneyOrder(numbers: number[]) {
      const positions = new Map(numbers.map((number, index) => [number, index]));
      for (const card of this.boards.flatMap(b => b.columns.flatMap(c => c.cards))) {
        const position = positions.get(card.number ?? 0);
        if (position === undefined || card.journey?.position === position) continue;
        card.journey = { ...card.journey, position };
      }
    },
    reorderCards(boardId: string, columnId: string, nextCards: Card[]) {
      const b = this.boardById(boardId);
      if (!b) return;
      const col = b.columns.find(c => c.id === columnId);
      if (!col) return;
      const before = new Set(col.cards.map(c => c.id));
      const after = new Set(nextCards.map(c => c.id));
      for (const card of col.cards) if (!after.has(card.id)) hadFinished.set(toRaw(card), hasFinished(card, col, b));
      col.cards = nextCards;
      // Dragging a card to another column arrives here, not in moveCard: one call for each column, from left to
      // right, so the card may have left its column already or still be in it
      for (const card of col.cards) {
        if (before.has(card.id)) continue;
        const source = b.columns.find(c => c !== col && c.cards.some(({ id }) => id === card.id));
        const wasFinished = source ? hasFinished(card, source, b) : hadFinished.get(toRaw(card));
        updateFinishedAt(card, col, b, wasFinished ?? false);
      }
      b.lastEdited = new Date();
    },
    /** Moves a card to the end of the target column, or to `index` in it (its position once moved). */
    moveCard(sourceBoardId: string, targetBoardId: string, sourceColumnId: string, targetColumnId: string, cardId: string, index?: number) {
      if (sourceBoardId === targetBoardId && sourceColumnId === targetColumnId && index === undefined) return;

      const sourceBoard = this.boardById(sourceBoardId);
      const targetBoard = this.boardById(targetBoardId);
      if (!sourceBoard || !targetBoard) return;

      const sourceCol = sourceBoard.columns.find(c => c.id === sourceColumnId);
      const targetCol = targetBoard.columns.find(c => c.id === targetColumnId);
      if (!sourceCol || !targetCol) return;

      const cardIndex = sourceCol.cards.findIndex(c => c.id === cardId);
      if (cardIndex === -1) return;

      const [card] = sourceCol.cards.splice(cardIndex, 1);
      if (card === undefined) return;
      if (index === undefined) targetCol.cards.push(card);
      else targetCol.cards.splice(index, 0, card);
      if (sourceCol !== targetCol) updateFinishedAt(card, targetCol, targetBoard, hasFinished(card, sourceCol, sourceBoard));
      targetBoard.lastEdited = new Date();
      sourceBoard.lastEdited = new Date();
    },

    /**
     * Resolves once the next save of the boards has been written to disk, and
     * rejects if that save fails. Changes made close together share one save.
     */
    whenSaved(): Promise<void> {
      const autoSave = autoSaves.get(toRaw(this));
      if (!autoSave) return Promise.reject(new Error("Boards are not loaded yet"));
      return autoSave.next();
    },

    // Debounced auto-save of board properties
    _setupAutoSave() {
      let timeout: ReturnType<typeof setTimeout> | null = null;
      // Callers waiting on the save that the pending timer will start
      let waiting: { resolve: () => void; reject: (error: unknown) => void }[] = [];

      const schedule = () => {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(() => {
          timeout = null;
          const batch = waiting;
          waiting = [];
          console.log("Auto-saving boards...");
          this.save().then(
            () => batch.forEach(w => w.resolve()),
            (err) => {
              console.error("Auto-save failed:", err);
              batch.forEach(w => w.reject(err));
            },
          );
        }, 100);
      };

      autoSaves.set(toRaw(this), {
        next: () => new Promise<void>((resolve, reject) => {
          waiting.push({ resolve, reject });
          // Store subscriptions fire after the current tick, so schedule here too
          // to also cover a call made right after a change, or with no change.
          schedule();
        }),
      });
      this.$subscribe(schedule, { detached: true, deep: true});
    },
  },
});