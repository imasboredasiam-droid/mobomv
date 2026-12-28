import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SEL } from "../lib/parts.ts";
import { board, BUDGET_CAP, oneLine, openBoards, places, type Ranked } from "../lib/rankBoard.ts";

const pc = (id: string, d: Partial<Ranked> = {}): Ranked => ({ id, name: id, parts: "", sel: DEFAULT_SEL, score: null, price: null, founding: false, votes: 0, img: "", at: 1, ...d });
const ids = (l: Ranked[]) => l.map((p) => p.id).join("");

test("looks go by votes, and the earlier PC wins a tie", () => assert.equal(ids(board("cool", [pc("a", { votes: 1 }), pc("b", { votes: 5, at: 9 }), pc("c", { votes: 5, at: 2 })])), "cba"));
test("only PCs with points are on Fastest", () => assert.equal(ids(board("fast", [pc("a"), pc("b", { score: 10 }), pc("c", { score: 30 })])), "cb"));
test("Best budget stops at the price limit, and PCs without points come last", () =>
  assert.equal(ids(board("budget", [pc("a", { price: BUDGET_CAP + 1, score: 99 }), pc("b", { price: 9000, votes: 50 }), pc("c", { price: BUDGET_CAP, score: 5 }), pc("d")])), "cb"));
test("empty boards stay hidden, and places are found", () => {
  assert.deepEqual(openBoards([]).map((b) => b.id), ["cool"]);
  assert.deepEqual(places("b", [pc("a", { votes: 3 }), pc("b", { score: 4 })]), [{ name: "Fastest", place: 1 }, { name: "Coolest looking", place: 2 }]);
});
test("parts fit on one line", () => assert.equal(oneLine("RTX 4060\n\n i5 "), "RTX 4060, i5"));
