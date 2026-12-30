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
import type { Attachment, Board, BoardJourney, Column, Card, CardComment, CardJourney, SavedFilter, Tag } from "@/types/kanban-types";
import { useTauriStore } from "@/stores/tauriStore";
import { getContrast } from "@/utils/colorUtils";
import { generateUniqueID } from "@/utils/idGenerator";
import type { BoardFilter } from "@/utils/cardFilter";
import { isDivider } from "@/utils/cardValues";
import { hasFinished, updateFinishedAt, withDeployment, type DeploymentChange } from "@/utils/journey";
import type { ColumnSteps } from "@/utils/journeySetup";
import { CardLinkError, linkProblem, numberImportedCards, type CardLinks } from "@/utils/cardLinks";
import { fileKind } from "@/utils/attachments";
import type { StoredFile } from "@/utils/attachmentFiles";

type Pin = { id: string; title: string; pinIcon?: string; pinIconText?: string };

export interface ImportOptions {
  /** The imported boards replace the current ones instead of following them. */
  replace?: boolean;
  /** Replaces the pins; left as they are when not given. */
  pins?: Pin[] | null;
  /** Gives the imported cards numbers after `after` and every number handed out here. */
  numbering?: { after: number; keepOtherLinks: boolean };
}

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

/** An attachment about to be added: a file already stored, or a link. */
export type NewAttachment =
  | ({ kind: "file"; name?: string; sha256?: string } & StoredFile)
  | { kind: "link"; name?: string; url: string };

type AddedBy = Pick<Attachment, "addedBy" | "agentName" | "commentId"> & {
  /** When it was added, if not now. */
  createdAt?: Date;
};

export interface RemovedAttachment {
  attachment: Attachment;
  index: number;
  wasCover: boolean;
}

export interface RemovedComment {
  comment: CardComment;
  index: number;
  attachments: RemovedAttachment[];
}

const toAttachment = (item: NewAttachment, { addedBy, agentName, commentId, createdAt = new Date() }: AddedBy): Attachment => {
  const fallback = item.kind === "file" ? item.fileName : item.url;
  return {
    ...item,
    id: generateUniqueID(),
    name: item.name?.trim() || fallback,
    addedBy,
    ...(agentName ? { agentName } : {}),
    ...(commentId ? { commentId } : {}),
    createdAt,
  };
};

/** Takes the attachments that match off a card, remembering how to put them back. */
const takeAttachments = (card: Card, matches: (attachment: Attachment) => boolean): RemovedAttachment[] => {
  const removed = (card.attachments ?? []).flatMap((attachment, index) =>
    matches(attachment) ? [{ attachment, index, wasCover: card.coverId === attachment.id }] : [],
  );
  card.attachments = (card.attachments ?? []).filter((attachment) => !matches(attachment));
  if (removed.some(({ wasCover }) => wasCover)) delete card.coverId;
  return removed;
};

/** In the order they were taken, so each index is right again when its turn comes. */
const putAttachmentsBack = (card: Card, removed: RemovedAttachment[]) => {
  const attachments = [...(card.attachments ?? [])];
  for (const { attachment, index, wasCover } of removed) {
    if (attachments.some(({ id }) => id === attachment.id)) continue;
    attachments.splice(index, 0, attachment);
    if (wasCover && !card.coverId) card.coverId = attachment.id;
  }
  card.attachments = attachments;
};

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
    /**
     * Adds imported boards, or puts them in place of the current ones, and saves.
     * The store holds them from then on, so a later save cannot bring back the
     * boards from before. If it rejects, the import is not in the store: only
     * numbers it used stay used.
     */
    async applyImport(imported: Board[], { replace = false, pins, numbering }: ImportOptions = {}) {
      await this.whenSaved();

      // Nothing may be awaited from here until the boards are replaced, or a change made meanwhile is lost
      const before = { boards: this.boards, pins: this.pins };
      const current = replace ? [] : this.boards;
      if (!replace) {
        const taken = new Set(current.map(b => b.id));
        for (const board of imported) {
          while (taken.has(board.id)) board.id = generateUniqueID();
          taken.add(board.id);
        }
      }
      if (numbering) {
        const after = Math.max(this.lastCardNumber, numbering.after);
        this.lastCardNumber = numberImportedCards(imported, after, numbering);
      }
      this.boards = [...current, ...imported];
      this._backfillCardIds(); // a board imported twice has the same card IDs
      if (pins !== undefined) this.pins = pins ?? [];

      try {
        await this.whenSaved();
      } catch (error) {
        // Else the next save that works would write an import the user was told had failed
        if (replace) {
          this.boards = before.boards;
          if (pins !== undefined) this.pins = before.pins;
        } else {
          const added = new Set(imported.map(b => b.id));
          this.boards = this.boards.filter(b => !added.has(b.id));
        }
        this.whenSaved().catch(() => {}); // the save logs its own failure
        throw error;
      }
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
      // The copies are new cards, so they must not share the originals' IDs and numbers
      for (const column of copy.columns) {
        for (const card of column.cards) {
          card.id = generateUniqueID();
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
    /**
     * Gives every card and subtask an ID, and a card a new one when an earlier card on any board
     * has the same, as duplicated boards used to. Returns whether any got one.
     */
    _backfillCardIds(): boolean {
      let changed = false;
      const taken = new Set<string>();
      for (const board of this.boards) {
        for (const column of board.columns) {
          for (const card of column.cards) {
            if (!card.id || taken.has(card.id)) {
              card.id = generateUniqueID();
              changed = true;
            }
            taken.add(card.id);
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

    // Saved filters
    /** Saves a filter under a name. One that has the name already is replaced. */
    saveFilter(boardId: string, name: string, { text, conditions }: BoardFilter) {
      const b = this.boardById(boardId);
      if (!b || !name.trim()) return;
      const saved = b.savedFilters ?? [];
      const known = saved.find(f => f.name === name.trim());
      // A copy, so changing the filter later does not change the saved one
      const filter: SavedFilter = JSON.parse(JSON.stringify({ id: known?.id ?? generateUniqueID(), name: name.trim(), text, conditions }));
      b.savedFilters = known ? saved.map(f => (f === known ? filter : f)) : [...saved, filter];
      b.lastEdited = new Date();
    },
    /** Returns the filter and its position, for `restoreSavedFilter`. */
    removeSavedFilter(boardId: string, filterId: string): { filter: SavedFilter; index: number } | null {
      const b = this.boardById(boardId);
      const index = b?.savedFilters?.findIndex(f => f.id === filterId) ?? -1;
      if (!b?.savedFilters || index === -1) return null;
      const [filter] = b.savedFilters.splice(index, 1);
      b.lastEdited = new Date();
      return { filter: filter!, index };
    },
    restoreSavedFilter(boardId: string, { filter, index }: { filter: SavedFilter; index: number }) {
      const b = this.boardById(boardId);
      if (!b) return;
      b.savedFilters = (b.savedFilters ?? []).toSpliced(index, 0, filter);
      b.lastEdited = new Date();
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
      // Its own files are copied, those of its comments are not
      if (copy.attachments) takeAttachments(copy, a => !!a.commentId);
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
    _cardOnBoard(boardId: string, cardId: string): Card | undefined {
      return this.boardById(boardId)?.columns.flatMap(c => c.cards).find(c => c.id === cardId);
    },
    /** Changes a card wherever it is on the board. Returns false when it is gone. */
    _mutateCardOnBoard(boardId: string, cardId: string, mut: (c: Card) => void): boolean {
      const column = this.boardById(boardId)?.columns.find(c => c.cards.some(card => card.id === cardId));
      if (!column) return false;
      this.mutateCard(boardId, column.id, cardId, mut);
      return true;
    },
    // Comments: kept apart from mutateCard so agents and the card editor share one path
    /** Adds a comment at the end, as the newest, with its files, and returns it. */
    addComment(
      boardId: string,
      columnId: string,
      cardId: string,
      { author, agentName, text, attachments = [] }: Pick<CardComment, "author" | "agentName" | "text"> & { attachments?: NewAttachment[] },
    ): CardComment | null {
      const comment: CardComment = { id: generateUniqueID(), author, ...(agentName ? { agentName } : {}), text, createdAt: new Date() };
      let added = false;
      this.mutateCard(boardId, columnId, cardId, (card) => {
        card.comments = [...(card.comments ?? []), comment];
        if (attachments.length > 0) {
          const by = { addedBy: author, agentName, commentId: comment.id };
          card.attachments = [...(card.attachments ?? []), ...attachments.map(item => toAttachment(item, by))];
        }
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
    /** Returns the comment and its files, for `restoreComment`. */
    deleteComment(boardId: string, columnId: string, cardId: string, commentId: string): RemovedComment | null {
      let removed: RemovedComment | null = null;
      this.mutateCard(boardId, columnId, cardId, (card) => {
        const index = card.comments?.findIndex(c => c.id === commentId) ?? -1;
        const comment = card.comments?.[index];
        if (!comment) return;
        card.comments = card.comments!.filter(c => c.id !== commentId);
        removed = { comment, index, attachments: takeAttachments(card, a => a.commentId === commentId) };
      });
      return removed;
    },
    /** Returns false when the card no longer exists. */
    restoreComment(boardId: string, cardId: string, { comment, index, attachments }: RemovedComment): boolean {
      const current = this._cardOnBoard(boardId, cardId);
      if (!current) return false;
      if (current.comments?.some(({ id }) => id === comment.id)) return true; // already back: change nothing
      return this._mutateCardOnBoard(boardId, cardId, (card) => {
        const comments = [...(card.comments ?? [])];
        comments.splice(index, 0, comment);
        card.comments = comments;
        if (attachments.length > 0) putAttachmentsBack(card, attachments);
      });
    },

    // Attachments. Their files are never deleted here: startup cleaning does that, so every Undo works.
    addAttachments(boardId: string, cardId: string, items: NewAttachment[], by: Omit<AddedBy, "commentId">): Attachment[] {
      const added = items.map(item => toAttachment(item, by));
      const found = this._mutateCardOnBoard(boardId, cardId, (card) => {
        card.attachments = [...(card.attachments ?? []), ...added];
      });
      return found ? added : [];
    },
    renameAttachment(boardId: string, cardId: string, attachmentId: string, name: string) {
      if (!name.trim()) return;
      this._mutateCardOnBoard(boardId, cardId, (card) => {
        const attachment = card.attachments?.find(a => a.id === attachmentId);
        if (attachment) attachment.name = name.trim();
      });
    },
    /** Gives an attachment whose file went missing a new copy. Returns false when the attachment no longer exists. */
    replaceAttachmentFile(boardId: string, cardId: string, attachmentId: string, file: StoredFile): boolean {
      let replaced = false;
      this._mutateCardOnBoard(boardId, cardId, (card) => {
        const attachment = card.attachments?.find(a => a.id === attachmentId);
        if (!attachment) return;
        Object.assign(attachment, file);
        delete attachment.sha256;
        // A cover must stay an image
        if (card.coverId === attachmentId && fileKind(attachment) !== "image") delete card.coverId;
        replaced = true;
      });
      return replaced;
    },
    /** Returns the attachment and its place, for `restoreAttachment`. */
    removeAttachment(boardId: string, cardId: string, attachmentId: string): RemovedAttachment | null {
      let removed: RemovedAttachment | null = null;
      this._mutateCardOnBoard(boardId, cardId, (card) => {
        removed = takeAttachments(card, a => a.id === attachmentId)[0] ?? null;
      });
      return removed;
    },
    /** Returns false when the card no longer exists. */
    restoreAttachment(boardId: string, cardId: string, removed: RemovedAttachment): boolean {
      const current = this._cardOnBoard(boardId, cardId);
      if (!current) return false;
      if (current.attachments?.some(({ id }) => id === removed.attachment.id)) return true; // already back
      return this._mutateCardOnBoard(boardId, cardId, (card) => {
        // Its comment may have been deleted since: then it becomes the card's own
        const { commentId, ...own } = removed.attachment;
        const hasComment = !commentId || card.comments?.some(c => c.id === commentId);
        putAttachmentsBack(card, [hasComment ? removed : { ...removed, attachment: own }]);
      });
    },
    /** Covers the card with an image attached to it, or clears the cover (null). Anything else changes nothing. */
    setCover(boardId: string, cardId: string, attachmentId: string | null) {
      if (attachmentId !== null) {
        const attachment = this._cardOnBoard(boardId, cardId)?.attachments?.find(a => a.id === attachmentId);
        if (!attachment || fileKind(attachment) !== "image") return;
      }
      this._mutateCardOnBoard(boardId, cardId, (card) => {
        if (attachmentId === null) delete card.coverId;
        else card.coverId = attachmentId;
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