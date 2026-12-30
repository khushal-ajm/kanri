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

import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBoardsStore } from "./boards";

// The Tauri store plugin is the one external system here: an in-memory file
// whose `disk` holds what the last successful save wrote.
const tauriFile = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  disk: {} as Record<string, unknown>,
  saves: 0,
  failSaves: false,
  failReads: false,
  attempts: 0,
  onSave: undefined as ((attempt: number) => void) | undefined,
  reset(disk: Record<string, unknown> = {}) {
    this.disk = JSON.parse(JSON.stringify(disk));
    this.data = JSON.parse(JSON.stringify(disk));
    this.saves = 0;
    this.failSaves = false;
    this.failReads = false;
    this.attempts = 0;
    this.onSave = undefined;
  },
}));

vi.mock("@tauri-apps/plugin-store", () => ({
  LazyStore: class {
    async get(key: string) {
      if (tauriFile.failReads) throw new Error("unreadable file");
      return tauriFile.data[key];
    }
    async set(key: string, value: unknown) {
      tauriFile.data[key] = JSON.parse(JSON.stringify(value));
    }
    async save() {
      tauriFile.onSave?.(++tauriFile.attempts);
      if (tauriFile.failSaves) throw new Error("disk full");
      tauriFile.saves++;
      tauriFile.disk = JSON.parse(JSON.stringify(tauriFile.data));
    }
  },
}));

const savedBoards = () => tauriFile.disk.boards as { id: string; title: string; columns: { cards: { id?: string; name: string }[] }[] }[];

describe("boards store", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("creates a board and returns its ID", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", [{ id: "c1", title: "Todo", cards: [] }]);

    expect(store.boardById(id)).toMatchObject({ id, title: "Trip" });
    expect(store.boardById(id)?.columns).toHaveLength(1);
    expect(store.boardById(id)?.createdAt).toBeInstanceOf(Date);
  });

  it("saves, replaces, removes and restores filters", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", []);
    const names = () => store.boardById(id)?.savedFilters?.map(({ name }) => name);
    const conditions = [{ field: "type" as const, not: false, values: ["bug"], match: "any" as const }];

    store.saveFilter(id, " Bugs ", { text: "", conditions });
    store.saveFilter(id, "Later", { text: "later", conditions: [] });
    conditions[0]!.values.push("task");
    expect(store.boardById(id)?.savedFilters?.[0]?.conditions[0]?.values).toEqual(["bug"]);

    store.saveFilter(id, "Bugs", { text: "crash", conditions });
    expect(names()).toEqual(["Bugs", "Later"]);
    expect(store.boardById(id)?.savedFilters?.[0]?.text).toBe("crash");

    const removed = store.removeSavedFilter(id, store.boardById(id)!.savedFilters![0]!.id)!;
    expect(names()).toEqual(["Later"]);
    store.restoreSavedFilter(id, removed);
    expect(names()).toEqual(["Bugs", "Later"]);
    expect(store.removeSavedFilter(id, "unknown")).toBeNull();
  });

  it("marks the boards as failed when they cannot be read", async () => {
    tauriFile.reset();
    tauriFile.failReads = true;
    const store = useBoardsStore();
    await expect(store.init()).rejects.toThrow();
    expect(store.loadFailed).toBe(true);
    expect(store.initialized).toBe(false);
  });

  it("lists recent boards newest first, without pinned ones", () => {
    const store = useBoardsStore();
    store.boards = [
      { id: "old", title: "Old", columns: [], lastEdited: "2026-01-01T00:00:00Z" },
      { id: "new", title: "New", columns: [], lastEdited: new Date("2026-03-01") },
      { id: "pin", title: "Pin", columns: [], lastEdited: "2026-04-01T00:00:00Z" },
      { id: "none", title: "No date", columns: [] },
    ];
    store.pins = [{ id: "pin", title: "Pin" }];

    expect(store.recentBoards.map((b) => b.id)).toEqual(["new", "old", "none"]);
  });

  it("lists at most five recent boards", () => {
    const store = useBoardsStore();
    for (let i = 0; i < 7; i++) store.createBoard(`Board ${i}`, []);
    expect(store.recentBoards).toHaveLength(5);
  });

  it("pins and unpins a board", () => {
    const store = useBoardsStore();
    const id = store.createBoard("Trip", []);
    store.togglePin(id);
    expect(store.pins).toEqual([{ id, title: "Trip" }]);
    store.togglePin(id);
    expect(store.pins).toEqual([]);
  });

  it("removes a pin whose board no longer exists, but does not add one", () => {
    const store = useBoardsStore();
    store.pins = [{ id: "gone", title: "Gone" }];
    store.togglePin("gone");
    expect(store.pins).toEqual([]);
    store.togglePin("gone");
    expect(store.pins).toEqual([]);
  });

  describe("deleting and undo", () => {
    const setup = () => {
      const store = useBoardsStore();
      const card = (name: string) => ({ id: name, name });
      const id = store.createBoard("Trip", [
        { id: "todo", title: "Todo", cards: ["a", "b", "c"].map(card) },
        { id: "done", title: "Done", cards: ["d"].map(card) },
      ]);
      const names = (column: string) =>
        store.boardById(id)!.columns.find((c) => c.id === column)?.cards.map((c) => c.name);
      return { store, id, names };
    };

    it("puts a deleted card back in the same place", () => {
      const { store, id, names } = setup();
      const removed = store.deleteCard(id, "todo", "b");
      expect(names("todo")).toEqual(["a", "c"]);
      expect(store.restoreCards(id, "todo", removed)).toBe(true);
      expect(names("todo")).toEqual(["a", "b", "c"]);
    });

    it("puts all deleted cards back in order, next to newer ones", () => {
      const { store, id, names } = setup();
      const removed = store.deleteAllColumnCards(id, "todo");
      store.createCard(id, "todo", { id: "new", name: "new" });
      store.restoreCards(id, "todo", removed);
      expect(names("todo")).toEqual(["a", "b", "c", "new"]);
    });

    it("uses the first column when the card's column is gone", () => {
      const { store, id, names } = setup();
      const removed = store.deleteCard(id, "todo", "b");
      store.removeColumn(id, "todo");
      expect(store.restoreCards(id, "todo", removed)).toBe(true);
      expect(names("done")).toEqual(["d", "b"]);
    });

    it("says so when there is nowhere to put the card", () => {
      const { store, id } = setup();
      const removed = store.deleteCard(id, "todo", "b");
      store.removeColumn(id, "todo");
      store.removeColumn(id, "done");
      expect(store.restoreCards(id, "todo", removed)).toBe(false);
      store.removeBoard(id);
      expect(store.restoreCards(id, "todo", removed)).toBe(false);
    });

    it("puts a deleted column back with its cards", () => {
      const { store, id, names } = setup();
      const removed = store.removeColumn(id, "todo")!;
      expect(store.restoreColumn(id, removed)).toBe(true);
      expect(store.boardById(id)!.columns.map((c) => c.id)).toEqual(["todo", "done"]);
      expect(names("todo")).toEqual(["a", "b", "c"]);
    });

    it("ignores cards and columns that do not exist", () => {
      const { store, id, names } = setup();
      expect(store.deleteCard(id, "todo", "nope")).toEqual([]);
      expect(store.removeColumn(id, "nope")).toBeNull();
      store.moveCard(id, id, "todo", "done", "nope");
      expect(names("todo")).toEqual(["a", "b", "c"]);
      expect(names("done")).toEqual(["d"]);
    });

    it("duplicates a card without sharing its tasks", () => {
      const { store, id } = setup();
      store.mutateCard(id, "todo", "a", (c) => (c.tasks = [{ name: "x", finished: false }]));
      store.duplicateCard(id, "todo", "a");
      const cards = store.boardById(id)!.columns[0]!.cards;
      cards[3]!.tasks![0]!.finished = true;
      expect(cards[0]!.tasks![0]!.finished).toBe(false);
      expect(cards[3]!.id).not.toBe("a");
    });
  });

  describe("saving", () => {
    const loaded = async () => {
      tauriFile.reset({ boards: [{ id: "b1", title: "Trip", columns: [{ id: "todo", title: "Todo", cards: [] }] }] });
      const store = useBoardsStore();
      await store.init();
      return store;
    };

    it("waits until a change has been written to disk", async () => {
      const store = await loaded();
      store.renameBoard("b1", "Holiday");
      await store.whenSaved();
      expect(savedBoards()[0]!.title).toBe("Holiday");
    });

    it("fails when the change could not be written", async () => {
      const store = await loaded();
      tauriFile.failSaves = true;
      store.renameBoard("b1", "Holiday");
      await expect(store.whenSaved()).rejects.toThrow("disk full");
      expect(savedBoards()[0]!.title).toBe("Trip");
    });

    it("lets several changes made close together wait on one save", async () => {
      const store = await loaded();
      store.renameBoard("b1", "Holiday");
      const first = store.whenSaved();
      store.addColumn("b1", "Done");
      const second = store.whenSaved();
      await Promise.all([first, second]);
      expect(tauriFile.saves).toBe(1);
      expect(savedBoards()[0]).toMatchObject({ title: "Holiday" });
      expect(savedBoards()[0]!.columns).toHaveLength(2);
    });

    it("still saves changes nobody waits for", async () => {
      const store = await loaded();
      store.renameBoard("b1", "Holiday");
      await vi.waitFor(() => expect(savedBoards()[0]!.title).toBe("Holiday"));
    });

    it("cannot be waited on before the boards have loaded", async () => {
      const store = useBoardsStore();
      await expect(store.whenSaved()).rejects.toThrow("not loaded");
    });
  });

  describe("loading", () => {
    it("gives every card an ID, on every board, keeping existing IDs", async () => {
      tauriFile.reset({
        boards: [
          { id: "b1", title: "Opened", columns: [{ id: "c1", title: "Todo", cards: [{ id: "keep", name: "a" }, { name: "b" }] }] },
          { id: "b2", title: "Never opened", columns: [
            { id: "c2", title: "Todo", cards: [{ name: "c" }, { name: "---" }] },
            { id: "c3", title: "Done", cards: [{ id: "", name: "d" }] },
          ] },
        ],
      });
      const store = useBoardsStore();
      await store.init();

      const cards = store.boards.flatMap((b) => b.columns.flatMap((c) => c.cards));
      const ids = cards.map((c) => c.id);
      expect(ids[0]).toBe("keep");
      for (const id of ids.slice(1)) expect(id).toMatch(/^[a-z0-9]{10,}$/);
      expect(new Set(ids).size).toBe(5);
    });

    it("saves the IDs it gives out", async () => {
      tauriFile.reset({ boards: [{ id: "b1", title: "Trip", columns: [{ id: "c1", title: "Todo", cards: [{ name: "a" }] }] }] });
      const store = useBoardsStore();
      await store.init();
      await store.whenSaved();
      const id = store.boards[0]!.columns[0]!.cards[0]!.id;
      expect(id).toBeTruthy();
      expect(savedBoards()[0]!.columns[0]!.cards[0]!.id).toBe(id);
    });

    // Duplicating a board used to keep the original's card IDs
    it("gives a card a new ID when an earlier one on any board has the same, and saves it", async () => {
      const cards = (...names: string[]) => names.map((name) => ({ id: name[0], name }));
      tauriFile.reset({
        boards: [
          { id: "b1", title: "Trip", columns: [{ id: "c1", title: "Todo", cards: cards("a1", "b1") }] },
          { id: "b2", title: "Trip (duplicate)", columns: [
            { id: "c1", title: "Todo", cards: cards("a2", "c2") },
            { id: "c2", title: "Done", cards: cards("a3") },
          ] },
        ],
      });
      const store = useBoardsStore();
      await store.init();
      await store.whenSaved();

      const all = savedBoards().flatMap((b) => b.columns.flatMap((c) => c.cards));
      const idOf = (name: string) => all.find((card) => card.name === name)!.id;
      expect(["a1", "b1", "c2"].map(idOf)).toEqual(["a", "b", "c"]);
      expect(all.every(({ id }) => id)).toBe(true);
      expect(new Set(all.map(({ id }) => id)).size).toBe(5);
    });
  });

  describe("card numbers", () => {
    // A save still pending would land in the next test's fake file
    afterEach(() => useBoardsStore().whenSaved().catch(() => {}));
    type Saved = { id: string; columns: { cards: { name: string; number?: number }[] }[] }[];
    const numbersOnDisk = () =>
      (tauriFile.disk.boards as Saved).map((b) => b.columns.map((c) => c.cards.map((card) => card.number)));
    const numbers = (store: ReturnType<typeof useBoardsStore>) =>
      store.boards.map((b) => b.columns.map((c) => c.cards.map((card) => card.number)));

    it("numbers existing cards by board age, then column, then position, and saves them at load", async () => {
      tauriFile.reset({
        boards: [
          { id: "young", title: "Young", createdAt: "2026-05-01T00:00:00Z", columns: [
            { id: "y1", title: "Todo", cards: [{ name: "e" }] },
          ] },
          { id: "old", title: "Old", createdAt: "2025-01-01T00:00:00Z", columns: [
            { id: "o1", title: "Todo", cards: [{ name: "a" }, { name: "---" }, { name: "b" }] },
            { id: "o2", title: "Done", cards: [{ name: "c" }, { name: "d" }] },
          ] },
        ],
      });
      const store = useBoardsStore();
      await store.init();

      expect(numbers(store)).toEqual([[[5]], [[1, undefined, 2], [3, 4]]]);
      expect(store.lastCardNumber).toBe(5);
      await vi.waitFor(() => expect(numbersOnDisk()).toEqual([[[5]], [[1, undefined, 2], [3, 4]]]));
      expect(tauriFile.disk.lastCardNumber).toBe(5);
    });

    it("keeps existing numbers and continues after the saved counter", async () => {
      tauriFile.reset({
        lastCardNumber: 10,
        boards: [{ id: "b", title: "B", columns: [
          { id: "c", title: "Todo", cards: [{ name: "a", number: 7 }, { name: "b" }] },
        ] }],
      });
      const store = useBoardsStore();
      await store.init();
      expect(numbers(store)).toEqual([[[7, 11]]]);
      expect(store.lastCardNumber).toBe(11);
      await store.whenSaved();
    });

    it("never hands out a number lower than one already on a card", async () => {
      tauriFile.reset({
        lastCardNumber: 2,
        boards: [{ id: "b", title: "B", columns: [
          { id: "c", title: "Todo", cards: [{ name: "a", number: 9 }, { name: "b" }] },
        ] }],
      });
      const store = useBoardsStore();
      await store.init();
      expect(numbers(store)).toEqual([[[9, 10]]]);
      await store.whenSaved();
    });

    it("does not save at load when nothing needed a number or an ID", async () => {
      tauriFile.reset({
        lastCardNumber: 1,
        boards: [{ id: "b", title: "B", createdAt: "2025-01-01T00:00:00Z", columns: [
          { id: "c", title: "Todo", cards: [{ id: "x", name: "a", number: 1 }] },
        ] }],
      });
      const store = useBoardsStore();
      await store.init();
      await new Promise((r) => setTimeout(r, 150));
      expect(tauriFile.saves).toBe(0);
    });

    const loadedWith = async (lastCardNumber: number) => {
      tauriFile.reset({
        lastCardNumber,
        boards: [
          { id: "b1", title: "One", createdAt: "2025-01-01T00:00:00Z", columns: [
            { id: "todo", title: "Todo", cards: [{ id: "a", name: "a", number: 1 }] },
            { id: "done", title: "Done", cards: [] },
          ] },
          { id: "b2", title: "Two", createdAt: "2025-02-01T00:00:00Z", columns: [
            { id: "inbox", title: "Inbox", cards: [] },
          ] },
        ],
      });
      const store = useBoardsStore();
      await store.init();
      return store;
    };
    const cardsOf = (store: ReturnType<typeof useBoardsStore>, board: string, column: string) =>
      store.boardById(board)!.columns.find((c) => c.id === column)!.cards;

    it("gives a new card the next number, but not a divider", async () => {
      const store = await loadedWith(5);
      store.createCard("b1", "todo", { id: "n", name: "new" });
      store.createCard("b1", "todo", { id: "d", name: "---" });
      store.createCard("b1", "todo", { id: "t", name: "top" }, true);
      expect(cardsOf(store, "b1", "todo").map((c) => [c.name, c.number])).toEqual([
        ["top", 7], ["a", 1], ["new", 6], ["---", undefined],
      ]);
      await store.whenSaved();
      expect(tauriFile.disk.lastCardNumber).toBe(7);
    });

    it("gives a duplicated card a new number", async () => {
      const store = await loadedWith(5);
      store.duplicateCard("b1", "todo", "a");
      expect(cardsOf(store, "b1", "todo").map((c) => c.number)).toEqual([1, 6]);
    });

    it("numbers the cards of a new board, and renumbers a duplicated board", async () => {
      const store = await loadedWith(5);
      const id = store.createBoard("New", [{ id: "c", title: "Todo", cards: [{ id: "x", name: "x" }, { id: "y", name: "---" }] }]);
      expect(cardsOf(store, id, "c").map((c) => c.number)).toEqual([6, undefined]);

      store.duplicateBoard("b1");
      const copy = store.boards.at(-1)!;
      expect(copy.columns[0]!.cards.map((c) => c.number)).toEqual([7]);
      expect(cardsOf(store, "b1", "todo").map((c) => c.number)).toEqual([1]);
    });

    it("gives every card of a duplicated board a new ID", async () => {
      const store = await loadedWith(5);
      store.createCard("b1", "todo", { id: "d", name: "---" });
      store.duplicateBoard("b1");
      const ids = [...cardsOf(store, "b1", "todo"), ...store.boards.at(-1)!.columns[0]!.cards].map((c) => c.id);
      expect(ids.slice(0, 2)).toEqual(["a", "d"]);
      expect(ids.every((id) => id)).toBe(true);
      expect(new Set(ids).size).toBe(4);
    });

    it("numbers a divider that is turned into a card", async () => {
      const store = await loadedWith(5);
      store.createCard("b1", "todo", { id: "d", name: "---" });
      store.mutateCard("b1", "todo", "d", (c) => (c.name = "real work"));
      expect(cardsOf(store, "b1", "todo").find((c) => c.id === "d")!.number).toBe(6);
    });

    it("keeps a card's number when it moves to another board", async () => {
      const store = await loadedWith(5);
      store.moveCard("b1", "b2", "todo", "inbox", "a");
      expect(cardsOf(store, "b2", "inbox").map((c) => c.number)).toEqual([1]);
    });

    it("never reuses the number of a deleted card", async () => {
      const store = await loadedWith(1);
      store.createCard("b1", "todo", { id: "n", name: "new" });
      store.deleteCard("b1", "todo", "n");
      store.createCard("b1", "todo", { id: "m", name: "next" });
      expect(cardsOf(store, "b1", "todo").map((c) => c.number)).toEqual([1, 3]);
      await store.whenSaved();
    });

    it("finds a card by its number, on any board", async () => {
      const store = await loadedWith(1);
      store.moveCard("b1", "b2", "todo", "inbox", "a");
      const found = store.cardByNumber(1)!;
      expect([found.board.id, found.column.id, found.card.id]).toEqual(["b2", "inbox", "a"]);
      expect(store.cardByNumber(99)).toBeNull();
    });
  });

  describe("card comments", () => {
    const withCard = () => {
      const store = useBoardsStore();
      const id = store.createBoard("B", [{ id: "todo", title: "Todo", cards: [{ id: "c", name: "Card" }] }]);
      const board = store.boardById(id)!;
      board.lastEdited = new Date(0);
      return { store, id, board, card: () => board.columns[0]!.cards[0]! };
    };

    it("adds comments oldest first, with their author, and marks the board edited", () => {
      const { store, id, board, card } = withCard();
      const first = store.addComment(id, "todo", "c", { author: "user", text: "Why?" })!;
      const second = store.addComment(id, "todo", "c", { author: "agent", agentName: "claude-code", text: "Because" })!;

      expect(card().comments).toEqual([
        { id: first.id, author: "user", text: "Why?", createdAt: expect.any(Date) },
        { id: second.id, author: "agent", agentName: "claude-code", text: "Because", createdAt: expect.any(Date) },
      ]);
      expect(first.id).not.toBe(second.id);
      expect(new Date(board.lastEdited!).getTime()).toBeGreaterThan(0);
    });

    it("edits a comment's text, recording when", () => {
      const { store, id, board, card } = withCard();
      const comment = store.addComment(id, "todo", "c", { author: "user", text: "Tpyo" })!;
      board.lastEdited = new Date(0);

      store.editComment(id, "todo", "c", comment.id, "Typo");

      expect(card().comments![0]).toMatchObject({ id: comment.id, text: "Typo", editedAt: expect.any(Date) });
      expect(new Date(board.lastEdited!).getTime()).toBeGreaterThan(0);
    });

    it("deletes one comment", () => {
      const { store, id, card } = withCard();
      const keep = store.addComment(id, "todo", "c", { author: "user", text: "Keep" })!;
      const drop = store.addComment(id, "todo", "c", { author: "user", text: "Drop" })!;

      store.deleteComment(id, "todo", "c", drop.id);

      expect(card().comments!.map((c) => c.id)).toEqual([keep.id]);
    });

    it("leaves a duplicated card without the original's comments", () => {
      const { store, id, board } = withCard();
      store.addComment(id, "todo", "c", { author: "user", text: "About this card only" });
      store.duplicateCard(id, "todo", "c");
      expect(board.columns[0]!.cards[1]!.comments ?? []).toEqual([]);
    });
  });
});

describe("card journeys", () => {
  const start = () => {
    setActivePinia(createPinia());
    const store = useBoardsStore();
    store.boards = [
      {
        id: "b",
        title: "B",
        columns: [
          { id: "doing", title: "In progress", cards: [{ id: "a", name: "A", number: 1 }, { id: "c", name: "C", number: 2 }] },
          { id: "done", title: "Done", cards: [{ id: "old", name: "Old", number: 3 }] },
        ],
      },
    ];
    return { store, journey: (number: number) => store.cardByNumber(number)!.card.journey };
  };

  it("dates a card when it is moved to Done, and forgets the date when it is moved back", () => {
    const { store, journey } = start();
    store.moveCard("b", "b", "doing", "done", "a");
    expect(journey(1)?.finishedAt).toBeInstanceOf(Date);
    store.moveCard("b", "b", "done", "doing", "a");
    expect(journey(1)).toEqual({});
  });

  it("dates a card that is dragged to Done", () => {
    const { store, journey } = start();
    const [dragged, stays] = store.boards[0]!.columns[0]!.cards;
    store.reorderCards("b", "doing", [stays!]);
    store.reorderCards("b", "done", [...store.boards[0]!.columns[1]!.cards, dragged!]);
    expect(journey(1)?.finishedAt).toBeInstanceOf(Date);
    expect(journey(3)).toBeUndefined();
  });

  it("does not date an old finished card when something on its journey changes", () => {
    const { store, journey } = start();
    store.changeJourney("b", "done", "old", { points: [] });
    expect(journey(3)).toEqual({ points: [] });
  });

  it("sets the order of the cards ahead", () => {
    const { store, journey } = start();
    store.setJourneyOrder([2, 1]);
    expect([journey(1)?.position, journey(2)?.position]).toEqual([1, 0]);
  });

  it("customises a board's journey and goes back to the built-in one, without dating its cards", () => {
    const { store, journey } = start();
    const setup = { steps: [{ id: "s1", name: "Draft" }], environments: [{ id: "dev", name: "Dev" }] };
    store.setBoardJourney("b", setup, { doing: "finished", done: "s1" });
    expect(store.boards[0]!.journey).toEqual(setup);
    expect(store.boards[0]!.columns.map((c) => c.journeyStep)).toEqual(["finished", "s1"]);
    expect(journey(1)).toBeUndefined();

    store.setBoardJourney("b", null, {});
    expect("journey" in store.boards[0]!).toBe(false);
    expect(store.boards[0]!.columns.some((c) => "journeyStep" in c)).toBe(false);
  });

  it("dates a card that is moved to a column set to finished", () => {
    const { store, journey } = start();
    store.boards[0]!.columns.push({ id: "fertig", title: "Fertig", cards: [], journeyStep: "finished" });
    store.boards[0]!.journey = { steps: [{ id: "s1", name: "Draft" }], environments: [] };
    store.moveCard("b", "b", "doing", "fertig", "a");
    expect(journey(1)?.finishedAt).toBeInstanceOf(Date);
  });

  it("keeps a finish date the user set until the card is opened again", () => {
    const { store, journey } = start();
    const finishedAt = new Date("2026-03-04T10:00:00.000Z");
    store.changeJourney("b", "done", "old", { finishedAt });
    store.mutateCard("b", "done", "old", (card) => (card.name = "Renamed"));
    expect(journey(3)?.finishedAt).toEqual(finishedAt);
    store.moveCard("b", "b", "done", "doing", "old");
    store.moveCard("b", "b", "doing", "done", "old");
    expect(new Date(journey(3)!.finishedAt!).getTime()).toBeGreaterThan(finishedAt.getTime());
  });

  it("puts back a card's journey as it was, with its old finish date, wherever the card is now", () => {
    const { store, journey } = start();
    const before = { steps: { build: "done" as const }, finishedAt: "2026-03-04T10:00:00.000Z" };
    store.cardByNumber(3)!.card.journey = { ...before, position: 4 };
    store.changeJourney("b", "done", "old", { steps: { build: "todo" } });
    expect(journey(3)?.finishedAt).toBeUndefined();
    store.restoreJourney(3, before);
    expect(journey(3)).toEqual({ ...before, position: 4 });
    store.restoreJourney(3, undefined);
    expect(journey(3)).toEqual({ position: 4 });
  });

  it("records where a card was deployed", () => {
    const { store, journey } = start();
    store.setDeployment("b", "doing", "a", "dev", "deployed");
    expect(journey(1)).toMatchObject({ steps: { dev: "done" }, releases: { dev: expect.any(Date) } });
  });

  it("keeps a board's steps and environments when it is duplicated", () => {
    const { store } = start();
    const setup = { steps: [{ id: "s1", name: "Draft" }], environments: [] };
    store.setBoardJourney("b", setup, { doing: "s1" });
    store.duplicateBoard("b");
    expect([store.boards[1]!.journey, store.boards[1]!.columns[0]!.journeyStep]).toEqual([setup, "s1"]);
  });

  it("does not count a new order as an edit of the boards", () => {
    const { store } = start();
    const lastEdited = new Date("2026-01-01T00:00:00.000Z");
    store.boards[0]!.lastEdited = lastEdited;
    store.setJourneyOrder([2, 1]);
    expect(store.boards[0]!.lastEdited).toEqual(lastEdited);
  });

  it("dates a card that is created in Done", () => {
    const { store } = start();
    store.createCard("b", "done", { id: "new", name: "New" });
    expect(store.boards[0]!.columns[1]!.cards.at(-1)!.journey?.finishedAt).toBeInstanceOf(Date);
  });

  const allButProd = { decide: "done", build: "done", commit: "done", polish: "done", merge: "done", dev: "done", qa: "done", stage: "done", confirm: "done" } as const;

  it("dates a card when a tag finishes its last step, and forgets the date when the tag goes", () => {
    const { store, journey } = start();
    store.changeJourney("b", "doing", "a", { steps: allButProd });
    store.mutateCard("b", "doing", "a", (card) => (card.tags = [{ id: "t", text: "on prod" }]));
    expect(journey(1)?.finishedAt).toBeInstanceOf(Date);
    store.removeGlobalTag("b", "t");
    expect(journey(1)?.finishedAt).toBeUndefined();
  });

  it("dates a card when a board tag is renamed to one that finishes its last step", () => {
    const { store, journey } = start();
    store.boards[0]!.globalTags = [{ id: "t", text: "live" }];
    store.mutateCard("b", "doing", "a", (card) => (card.tags = [{ id: "t", text: "live" }]));
    store.changeJourney("b", "doing", "a", { steps: allButProd });
    store.updateGlobalTagName("b", "t", "on prod");
    expect(journey(1)?.finishedAt).toBeInstanceOf(Date);
  });

  // Columns hear about a drop from left to right, so the card leaves its column first or joins the new one first
  for (const leavesFirst of [true, false]) {
    const drag = (store: ReturnType<typeof useBoardsStore>, from: string, to: string, id: string) => {
      const column = (name: string) => store.boards[0]!.columns.find((c) => c.id === name)!;
      const card = column(from).cards.find((c) => c.id === id)!;
      const leave = () => store.reorderCards("b", from, column(from).cards.filter((c) => c.id !== id));
      const join = () => store.reorderCards("b", to, [...column(to).cards, card]);
      for (const step of leavesFirst ? [leave, join] : [join, leave]) step();
    };

    describe(leavesFirst ? "dragged to the right" : "dragged to the left", () => {
      it("leaves an old finished card undated between two finished columns", () => {
        const { store, journey } = start();
        store.boards[0]!.columns.push({ id: "released", title: "Released", cards: [] });
        drag(store, "done", "released", "old");
        expect(journey(3)?.finishedAt).toBeUndefined();
      });

      it("replaces a date left over from before the card was opened again", () => {
        const { store, journey } = start();
        store.cardByNumber(1)!.card.journey = { finishedAt: "2020-01-01T00:00:00.000Z" };
        drag(store, "doing", "done", "a");
        expect(new Date(journey(1)!.finishedAt!).getFullYear()).toBeGreaterThan(2020);
      });
    });
  }

  it("leaves the journey off the cards of a duplicated board", () => {
    const { store } = start();
    store.changeJourney("b", "doing", "a", { isOn: true, points: [] });
    store.duplicateBoard("b");
    expect(store.boards[1]!.columns.flatMap((column) => column.cards.map((card) => card.journey))).toEqual([undefined, undefined, undefined]);
    expect(store.cardByNumber(1)!.card.journey?.isOn).toBe(true);
  });

  it("leaves the journey off a copy", () => {
    const { store } = start();
    store.changeJourney("b", "doing", "a", { isOn: true });
    store.duplicateCard("b", "doing", "a");
    expect(store.boards[0]!.columns[0]!.cards.at(-1)!.journey).toBeUndefined();
  });
});

describe("saving imported boards", () => {
  const board = (id: string, title = id) => ({ id, title, columns: [{ id: `${id}-col`, title: "Todo", cards: [{ id: `${id}-card`, name: "Card" }] }] });
  const titles = () => savedBoards().map((b) => b.title);

  const start = async () => {
    setActivePinia(createPinia());
    tauriFile.reset({ boards: [board("old")], pins: [{ id: "old", title: "old" }], lastCardNumber: 7 });
    const store = useBoardsStore();
    await store.init();
    await store.whenSaved();
    return store;
  };

  it("keeps a board changed while the files were copied, and numbers after it", async () => {
    const store = await start();
    const saving = store.applyImport([board("new")], { numbering: { after: 3, keepOtherLinks: false } });
    // Still waiting for pending saves: an agent adds a board now
    store.createBoard("Meanwhile", [{ id: "m", title: "Todo", cards: [{ id: "mc", name: "Card" }] }]);
    await saving;

    expect(titles()).toEqual(["old", "Meanwhile", "new"]);
    const numbers = store.boards.flatMap((b) => b.columns[0]!.cards.map((c) => c.number));
    expect(new Set(numbers).size).toBe(3);
    expect(tauriFile.disk.lastCardNumber).toBe(Math.max(...(numbers as number[])));
  });

  it("is not undone by a change made before the reload", async () => {
    const store = await start();
    await store.applyImport([board("new")], { replace: true, pins: [{ id: "new", title: "new" }] });
    expect(titles()).toEqual(["new"]);

    store.createBoard("Later", []);
    await store.whenSaved();
    expect(titles()).toEqual(["new", "Later"]);
    expect(tauriFile.disk.pins).toEqual([{ id: "new", title: "new" }]);
  });

  it("leaves the pins and cards alone when not given any", async () => {
    const store = await start();
    await store.applyImport([board("new")], { replace: true });
    expect(tauriFile.disk.pins).toEqual([{ id: "old", title: "old" }]);
    expect(savedBoards()[0]!.columns[0]!.cards[0]).not.toHaveProperty("number");
    await store.applyImport([], { replace: true, pins: null });
    expect(tauriFile.disk.pins).toEqual([]);
  });

  it("gives a board whose ID has been taken meanwhile a new one", async () => {
    const store = await start();
    await store.applyImport([board("old", "copy"), board("x"), board("x")]);
    const ids = savedBoards().map((b) => b.id);
    expect(ids[0]).toBe("old");
    expect(ids[2]).toBe("x");
    expect(new Set(ids).size).toBe(4);
  });

  it("gives imported cards new IDs when a card already here has the same ones, without a reload", async () => {
    const store = await start();
    await store.applyImport([board("old", "copy"), board("new")]);
    const ids = savedBoards().map((b) => b.columns[0]!.cards[0]!.id);
    expect(ids[0]).toBe("old-card");
    expect(ids[1]).toBeTruthy();
    expect(ids[1]).not.toBe("old-card");
    expect(ids[2]).toBe("new-card");
  });

  it("changes nothing when the pending changes can't be saved, or the boards never loaded", async () => {
    const store = await start();
    tauriFile.failSaves = true;
    await expect(store.applyImport([board("new")])).rejects.toThrow("disk full");
    expect(store.boards.map((b) => b.id)).toEqual(["old"]);

    setActivePinia(createPinia());
    await expect(useBoardsStore().applyImport([board("new")])).rejects.toThrow("not loaded");
  });

  describe("when the save of an import fails", () => {
    /** The save of pending changes works, and the one holding the import fails. */
    const failSecondSave = (meanwhile?: () => void) => {
      tauriFile.attempts = 0;
      tauriFile.onSave = (attempt) => {
        if (attempt !== 2) return;
        meanwhile?.();
        throw new Error("disk full");
      };
    };
    const inMemory = () => (tauriFile.data.boards as { title: string }[]).map((b) => b.title);

    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => {});
    });
    afterEach(() => vi.restoreAllMocks());

    it("takes the added boards out again, and keeps a change made meanwhile", async () => {
      const store = await start();
      failSecondSave(() => store.createBoard("Meanwhile", [{ id: "m", title: "Todo", cards: [{ id: "mc", name: "Card" }] }]));
      await expect(store.applyImport([board("new")], { numbering: { after: 20, keepOtherLinks: false } })).rejects.toThrow("disk full");

      expect(store.boards.map((b) => b.title)).toEqual(["old", "Meanwhile"]);
      expect(store.lastCardNumber).toBeGreaterThan(20); // skipped numbers are harmless, reused ones are not
      await vi.waitFor(() => expect(inMemory()).toEqual(["old", "Meanwhile"]));
      await store.whenSaved();
      expect(titles()).toEqual(["old", "Meanwhile"]);
    });

    it("puts the replaced boards and pins back", async () => {
      const store = await start();
      failSecondSave();
      const replacing = store.applyImport([board("new")], { replace: true, pins: [{ id: "new", title: "new" }], numbering: { after: 20, keepOtherLinks: true } });
      await expect(replacing).rejects.toThrow("disk full");

      expect(store.boards.map((b) => b.title)).toEqual(["old"]);
      expect(store.pins).toEqual([{ id: "old", title: "old" }]);
      expect(store.lastCardNumber).toBe(21);
      // Undoing saves by itself, so the plugin does not keep the import either
      await vi.waitFor(() => expect(inMemory()).toEqual(["old"]));
      await store.whenSaved();
      expect(titles()).toEqual(["old"]);
      expect(tauriFile.disk.pins).toEqual([{ id: "old", title: "old" }]);
    });

    it("handles the undo's own save failing", async () => {
      const store = await start();
      tauriFile.attempts = 0;
      tauriFile.onSave = (attempt) => {
        if (attempt > 1) throw new Error("disk full");
      };
      await expect(store.applyImport([board("new")])).rejects.toThrow("disk full");
      await vi.waitFor(() => expect(tauriFile.attempts).toBe(3));
      expect(store.boards.map((b) => b.title)).toEqual(["old"]);
    });
  });
});
