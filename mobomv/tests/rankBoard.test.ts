import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SEL } from "../lib/parts.ts";
import { board, FIRST_BOARDS, oneLine, openBoards, places, readBoards, result, ruleText, type Board, type Ranked } from "../lib/rankBoard.ts";

const pc = (id: string, d: Partial<Ranked> = {}): Ranked => ({ id, name: id, parts: "", sel: DEFAULT_SEL, score: null, price: null, founding: false, verified: false, votes: 0, cats: [], img: "", at: 1, ...d });
const cat = (d: Partial<Board> = {}): Board => ({ id: "x", name: "X", by: "votes", max: null, pick: false, note: "", ...d });
const ids = (l: Ranked[]) => l.map((p) => p.id).join("");
const [fast, cool, budget] = FIRST_BOARDS;

test("votes decide, and the earlier PC wins a tie", () => assert.equal(ids(board(cool, [pc("a", { votes: 1 }), pc("b", { votes: 5, at: 9 }), pc("c", { votes: 5, at: 2 })])), "cba"));
test("only PCs with points are on Fastest", () => assert.equal(ids(board(fast, [pc("a"), pc("b", { score: 10 }), pc("c", { score: 30 })])), "cb"));
test("a price limit is kept, and PCs without points come last", () =>
  assert.equal(ids(board(budget, [pc("a", { price: 12001, score: 99 }), pc("b", { price: 9000, votes: 50 }), pc("c", { price: 12000, score: 5 }), pc("d")])), "cb"));
test("lowest price first, and unknown prices never win", () => {
  const all = [pc("a", { price: 9000 }), pc("b"), pc("c", { price: 4000 }), pc("d", { votes: 2 })];
  assert.equal(ids(board(cat({ by: "price" }), all)), "ca");
  assert.equal(ids(board(cat({ by: "price", pick: true }), all.map((p) => ({ ...p, cats: ["x"] })))), "cadb");
});
test("a picked category only has the PCs you put in it", () => assert.equal(ids(board(cat({ pick: true }), [pc("a", { votes: 9 }), pc("b", { cats: ["x"] }), pc("c", { cats: ["other"] })])), "b"));
test("empty categories stay hidden, and places are found", () => {
  assert.deepEqual(openBoards(FIRST_BOARDS, []).map((b) => b.id), ["fast"]);
  assert.deepEqual(openBoards(FIRST_BOARDS, [pc("a")]).map((b) => b.id), ["cool"]);
  assert.deepEqual(places("b", FIRST_BOARDS, [pc("a", { votes: 3 }), pc("b", { score: 4 })]).map((p) => `${p.place} ${p.name}`), ["1 Fastest", "2 Cleanest builds"]);
});
test("saved categories are checked", () => {
  assert.equal(readBoards(undefined), FIRST_BOARDS);
  assert.equal(readBoards([]), FIRST_BOARDS);
  assert.deepEqual(readBoards([null, 5, { id: "a" }, { id: "b", name: "B", by: "odd", max: -4 }]), [cat({ id: "b", name: "B", by: "points" })]);
});
test("the text and the number match the category", () => {
  assert.equal(ruleText(cat({ note: "Mine" })), "Mine");
  assert.match(ruleText(cat({ by: "price", max: 5000, pick: true })), /picked by MoboMV.*MVR 5,000 or less.*lowest price/);
  assert.equal(result(cat(), pc("a", { votes: 1 })), "1 vote");
  assert.equal(result(budget, pc("a", { price: 9000 })), "MVR 9,000");
});
test("parts fit on one line", () => assert.equal(oneLine("RTX 4060\n\n i5 "), "RTX 4060, i5"));
