import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { CATS, DEFAULT_SEL, check, get, onSale, partPrice, powerNeed, startSel, total, type Cat, type Part, type Sel } from "../lib/parts.ts";
import { applyParts, emptyForm, FIELDS, readPart, toForm, toPart } from "../lib/partForm.ts";
import { layout } from "../lib/pc3d/layout.ts";

const cats = Object.keys(CATS) as Cat[];
const sorted = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort().map(([k, x]) => [k, sorted(x)])) : v);
const make = (c: Cat, f: Record<string, string>, id = "pnew1") => { const r = toPart(c, id, { ...emptyForm(c), n: "Test", p: "100", ...f }); assert.ok(r.part, r.error); return r.part; };
afterEach(() => applyParts({}));

test("editing a built-in part without changes keeps it the same", () => {
  for (const c of cats) for (const o of CATS[c].o) {
    if (o.id === "none") continue;
    const p = toPart(c, o.id, toForm(c, o)).part!, { k: _k, ...want } = o;
    if (c === "gpu") want.fans ??= 3;
    if (c === "case") assert.ok(Math.abs(p.h! - want.h!) < 0.01);
    assert.deepEqual(sorted({ ...p, h: 0 }), sorted({ ...want, h: 0 }));
  }
});
test("your own parts show up and are checked", () => {
  const board = make("board", { n: "ASUS TUF B550M", p: "2,500", sock: "am4", ram: "DDR4", ff: "mATX" }), psu = make("psu", { n: "MSI A750", w: "750", ff: "ATX", shop: " Shop A " });
  assert.deepEqual([board.sock, board.p, board.s], ["AM4", 2500, "AM4, DDR4, mATX"]); assert.equal(psu.shop, "Shop A"); assert.ok(!("shop" in board));
  applyParts({ "board-pnew1": board, "psu-pnew1": psu });
  assert.equal(CATS.psu.o.find((o) => o.id === "pnew1")!.shop, "Shop A");
  const sel: Sel = { ...DEFAULT_SEL, board: "pnew1", psu: "pnew1" };
  assert.equal(get(sel, "board").n, "ASUS TUF B550M");
  assert.deepEqual(check(sel).list.filter((x) => !x.ok).map((x) => x.title), ["Socket", "Memory type", "Power"]);
  assert.equal(total(sel), total(DEFAULT_SEL) - 10800 - 4200 + 2500 + 100);
  assert.equal(CATS.cooler.o.at(-1)!.id, "none");
});
test("a changed price replaces the built-in one, and can be undone", () => {
  applyParts({ "gpu-5080": { ...CATS.gpu.o.find((o) => o.id === "5080")!, p: 14000 } });
  assert.equal(CATS.gpu.o.find((o) => o.id === "5080")!.p, 14000); assert.equal(CATS.gpu.o.length, 3);
  applyParts({}); assert.equal(CATS.gpu.o.find((o) => o.id === "5080")!.p, 15400);
});
test("parts off the list can't be picked or sent, but old builds still show them", () => {
  applyParts({ "cpu-9950x": { ...CATS.cpu.o[0], hidden: true } });
  assert.ok(!onSale("cpu").some((o) => o.id === "9950x")); assert.ok(onSale("cpu", "9950x").some((o) => o.id === "9950x"));
  assert.equal(get(DEFAULT_SEL, "cpu").n, "AMD Ryzen 9 9950X"); assert.equal(check(DEFAULT_SEL).problems, 1);
  assert.equal(startSel().cpu, "9800x3d"); assert.equal(check(startSel()).problems, 0);
});
test("a part that can't be found is never sold as another part", () => {
  const sel = { ...DEFAULT_SEL, gpu: "gone" };
  assert.equal(get(sel, "gpu").p, 0); assert.equal(get(sel, "gpu").n, "Part not found"); assert.equal(check(sel).problems, 1);
});
test("a part can cost 0, and is then shown as included", () => {
  const free = make("cooler", { n: "AMD Wraith Stealth", p: "0", kind: "air", tall: "54" });
  assert.equal(free.p, 0); assert.deepEqual(readPart("cooler-pnew1", free)!.part, free);
  assert.equal(partPrice(free.n, free.p), "Included"); assert.equal(partPrice("No cooler", 0), "MVR 0"); assert.equal(partPrice("Part not found", 0), "MVR 0"); assert.equal(partPrice("x", 2900), "MVR 2,900");
  assert.ok(toPart("cooler", "x1", { ...emptyForm("cooler"), n: "Test", p: "-5" }).error);
});
test("the power supply the card maker recommends can be left empty", () => {
  const card = { n: "Colorful RTX 4060", len: "249", sl: "2", w: "115", fans: "2" }, empty = make("gpu", { ...card, minPsu: "" }), sel: Sel = { ...DEFAULT_SEL, gpu: "pnew1" };
  assert.ok(!("minPsu" in empty)); assert.deepEqual(readPart("gpu-pnew1", empty)!.part, empty);
  applyParts({ "gpu-pnew1": empty }); assert.equal(powerNeed(sel), 500); assert.equal(check(sel).problems, 0);
  applyParts({ "gpu-pnew1": make("gpu", { ...card, minPsu: "750" }) }); assert.equal(powerNeed(sel), 750);
  assert.ok(toPart("gpu", "x1", { ...emptyForm("gpu"), p: "100", ...card, minPsu: "50" }).error);
});
test("wrong answers and broken records are refused", () => {
  const bad = (c: Cat, f: Record<string, string>) => assert.ok(toPart(c, "x1", { ...emptyForm(c), n: "Test", p: "100", ...f }).error, JSON.stringify(f));
  bad("cpu", { sock: "AM5", w: "" }); bad("cpu", { sock: "", w: "65" }); bad("cpu", { sock: "AM5", w: "65", p: "" }); bad("cpu", { sock: "AM5", w: "65", n: " " });
  bad("gpu", { len: "30", sl: "2", w: "200", minPsu: "600" }); bad("case", { look: "small", mm: "300", max: "300", slots: "3", coolMax: "70" });
  for (const [k, v] of [["cpu-x", null], ["cpu-x", { n: 4 }], ["zzz-x", {}], ["cooler-none", CATS.cooler.o[0]], ["cpu", CATS.cpu.o[0]], ["__proto__", {}]] as [string, unknown][]) assert.equal(readPart(k, v), null, k);
  applyParts({ "case-x": { n: "Broken", p: 5 } }); assert.equal(CATS.case.o.length, 3);
});
test("any allowed case, card, board and cooler is drawn inside the case", () => {
  const cases: Record<string, Part> = {}, gpus: Record<string, Part> = {}, coolers: Record<string, Part> = {}; let i = 0, n = 0;
  for (const look of ["show", "tower", "small"]) for (const ffs of look === "small" ? ["ITX"] : ["ITX", "mATX,ITX", "ATX,mATX,ITX"]) for (const mm of ["200", "400", "700"]) for (const max of ["150", "330", "600"]) for (const coolMax of ["40", "200"])
    cases[`case-c${i++}`] = make("case", { look, ffs, mm, max, coolMax, slots: "10", rad120: max, rad240: max, rad280: max, rad360: max }, `c${i}`);
  for (const len of ["120", "250", "330", "450"]) for (const sl of ["1", "4.5"]) gpus[`gpu-g${i++}`] = make("gpu", { len, sl, w: "200", minPsu: "500" }, `g${i}`);
  for (const tall of ["25", "79", "80", "190"]) coolers[`cooler-a${i++}`] = make("cooler", { kind: "air", tall }, `a${i}`);
  applyParts({ ...cases, ...gpus, ...coolers });
  for (const c of CATS.case.o) for (const b of CATS.board.o) for (const g of CATS.gpu.o) for (const l of CATS.cooler.o) {
    const sel = { ...DEFAULT_SEL, case: c.id, board: b.id, gpu: g.id, cooler: l.id }, { bad } = check(sel); if (bad.case || bad.gpu || bad.cooler) continue;
    n++; const y = layout(sel), why = JSON.stringify([c, b.id, g.len, l.id]);
    assert.ok(y.board[0] + y.boardSize[0] <= y.x1 && y.board[1] - y.boardSize[1] >= y.floor, `board: ${why}`);
    assert.ok(y.card[0] + g.len! - 7 <= y.x1 + 3 && y.card[2] + Math.max(36, g.sl! * 20) <= y.glass && y.card[1] - 72 >= y.floor && y.card[1] + 73 <= y.lid, `card: ${why}`);
    if (l.tall) assert.ok(y.board[2] + l.tall + 4 <= y.glass, `cooler: ${why}`);
    for (const f of y.fans.side) assert.ok(f.at[1] - 60 >= y.floor, `fan: ${why}`);
    for (const f of y.fans.front) assert.ok(f.at[1] - 60 >= y.floor, `front fan: ${why}`);
  }
  assert.ok(n > 1000, String(n));
});
test("every question has a sensible start", () => { for (const c of cats) for (const x of FIELDS[c]) assert.ok(x.key in emptyForm(c)); });

test("the look of a cooler and memory is kept, and the standard look is not saved", () => {
  const air = make("cooler", { kind: "air", tall: "148", towers: "1", fanLook: "plain" }), aio = make("cooler", { kind: "liquid", rad: "240", towers: "1", fanLook: "black" }), kit = make("ram", { type: "DDR5", lights: "no", sticks: "2" });
  assert.deepEqual([air.towers, air.fanLook, aio.towers, aio.fanLook, kit.sticks, kit.lights], [1, "plain", undefined, "black", 2, false]);
  for (const [c, p] of [["cooler", air], ["cooler", aio], ["ram", kit]] as [Cat, Part][]) { assert.deepEqual(toPart(c, p.id, toForm(c, p)).part, p); assert.deepEqual(readPart(`${c}-${p.id}`, p)!.part, p); }
  for (const p of [make("cooler", { kind: "air", tall: "148" }), make("ram", { type: "DDR5" })]) for (const k of ["towers", "fanLook", "sticks"]) assert.ok(!(k in p), k);
});
test("a case keeps its real size and fans, and old cases stay the same", () => {
  const f = { ...emptyForm("case"), n: "Tower", p: "1585", look: "tower", mm: "480", deep: "410", wide: "210", inFans: "1", fanLook: "black", edge: "black", max: "315", slots: "7", coolMax: "163" };
  const { part } = toPart("case", "z", f);
  assert.deepEqual([part!.deep, part!.wide, part!.inFans, part!.fanLook, part!.edge], [410, 210, 1, "black", "black"]);
  assert.deepEqual(toPart("case", "z", toForm("case", part!)).part, part);
  const plain = toPart("case", "z", { ...f, deep: "", wide: "", inFans: "auto", fanLook: "mobo", edge: "thin" }).part!;
  for (const k of ["deep", "wide", "inFans", "fanLook", "edge"]) assert.ok(!(k in plain), k);
});
