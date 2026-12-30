import assert from "node:assert/strict";
import { test } from "node:test";
import { CATS, DEFAULT_SEL, check, get, type Cat, type Sel } from "../lib/parts.ts";
import { airReach, boardShape, filled, layout } from "../lib/pc3d/layout.ts";

const build = (change: Partial<Sel>): Sel => ({ ...DEFAULT_SEL, ...change });
const every = function* () { // all combinations that change the 3D layout
  for (const c of CATS.case.o) for (const b of CATS.board.o) for (const g of CATS.gpu.o) for (const l of CATS.cooler.o) for (const u of CATS.psu.o)
    yield build({ case: c.id, board: b.id, gpu: g.id, cooler: l.id, psu: u.id });
};
const numbers = (v: unknown): number[] => (typeof v === "number" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(numbers) : []);

test("the starting PC matches the MoboMV video", () => {
  const l = layout(DEFAULT_SEL);
  assert.equal(l.kind, "show");
  assert.deepEqual([l.fans.side.length, l.fans.floor.length, l.fans.rear.length, l.rad.side], [3, 3, 1, "top"]);
  assert.deepEqual([Math.round(l.x1 * 2), Math.round(l.y1 * 2), Math.round(l.glass * 2)], [468, 497, 284]);
});
test("every combination gives real positions", () => {
  let n = 0;
  for (const sel of every()) { n++; assert.ok(numbers(layout(sel)).every(Number.isFinite), JSON.stringify(sel)); }
  assert.ok(n > 500);
});
test("a card that fits stays behind the glass and inside the case", () => {
  for (const sel of every()) {
    const { bad } = check(sel); if (bad.gpu || bad.case) continue;
    const l = layout(sel), g = get(sel, "gpu"), thick = Math.max(36, g.sl! * 20);
    assert.ok(l.card[0] + g.len! - 7 <= l.x1, `too long: ${JSON.stringify(sel)}`);
    assert.ok(l.card[2] + thick <= l.glass, `through the glass: ${JSON.stringify(sel)}`);
    assert.ok(l.card[1] - 72 >= l.floor, `through the floor: ${JSON.stringify(sel)}`);
  }
});
test("a board that fits stays inside the case", () => {
  for (const sel of every()) {
    if (check(sel).bad.board) continue;
    const l = layout(sel);
    assert.ok(l.board[0] + l.boardSize[0] <= l.x1 && l.board[1] - l.boardSize[1] >= l.floor, JSON.stringify(sel));
  }
});
test("the graphics card stays out of a tall cooler, also on a small board in a small tower", () => {
  const timber = { ...get(build({ case: "mid" }), "case"), id: "timber", h: 3.849, ffs: ["mATX", "ITX"], deep: 370, wide: 220, max: 320, coolMax: 175 };
  CATS.case.o.push(timber);
  try {
    for (const c of ["mid", "large", "timber"]) for (const b of ["x870e", "b650m"]) for (const cooler of ["pa120", "d15g2"]) for (const cardH of [146, 116]) {
      if (c === "timber" && b === "x870e") continue; // too big for this case
      const sel = build({ case: c, board: b, cooler }), l = layout(sel, undefined, undefined, cardH), { half } = airReach(get(sel, "cooler").tall!);
      assert.ok(l.card[1] + cardH / 2 <= l.cpu[1] - half + 10, `${c} ${b} ${cooler} ${cardH}`);
      assert.ok(l.card[1] - cardH / 2 >= (l.kind === "tower" ? l.shroud : l.floor + 25) && l.board[1] <= l.lid - 28 && l.board[1] - l.boardSize[1] >= l.shroud, `${c} ${b} ${cooler} ${cardH}`);
    }
  } finally { CATS.case.o.pop(); }
});
test("memory sticks go in the right slots", () => {
  assert.deepEqual([filled(4), filled(4, 4), filled(4, 2), filled(4, 1), filled(2, 1), filled(2, 2), filled(2, 4)], [[0, 1, 2, 3], [0, 1, 2, 3], [1, 3], [1], [1], [0, 1], [0, 1]]);
});
test("a board photo moves the cooler and the memory", () => {
  const spots = { cpu: [0.4, 0.2, 0.6, 0.4], ram: [0.7, 0.1, 0.8, 0.5] }, b = boardShape("ATX", spots);
  assert.deepEqual(b.socket.map(Math.round), [122, 92]);
  assert.equal(Math.round(b.ram.pitch * 10), 61);
  assert.notDeepEqual(layout(DEFAULT_SEL, spots).cpu, layout(DEFAULT_SEL).cpu);
  assert.deepEqual(boardShape("ATX").socket, [108, 85.5]);
});
test("part ids in the photo records are safe names", () => {
  for (const c of Object.keys(CATS) as Cat[]) for (const p of CATS[c].o) assert.match(`${c}-${p.id}`, /^[a-z]+-[a-z0-9]+$/i);
});
test("a photo of a case's open side sets the inside of the 3D case", () => {
  const side = { inside: [0.035, 0.048, 0.861, 0.742], cover: [0.035, 0.744, 0.861, 0.923], pane: [0, 0, 0.916, 0.952] };
  for (const b of CATS.board.o) {
    const l = layout(build({ case: "mid", board: b.id }), undefined, side);
    assert.ok(l.open && numbers(l).every(Number.isFinite));
    assert.ok(l.board[1] - l.boardSize[1] >= l.shroud && l.board[1] <= l.lid && l.board[0] + l.boardSize[0] <= l.open.x1, b.id);
  }
  assert.equal(layout(build({ case: "large" }), undefined, side).open, undefined); // only for towers
});
