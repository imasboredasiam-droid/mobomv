import assert from "node:assert/strict";
import { test } from "node:test";
import { CATS, DEFAULT_SEL, check, get, toSel, total, type Sel } from "../lib/parts.ts";

const small: Sel = { cpu: "9800x3d", cooler: "aio240", board: "b650i", ram: "32", gpu: "5090", ssd: "sn7100", psu: "sf1000", case: "mini" };
const failed = (change: Partial<Sel>, base = DEFAULT_SEL) => check({ ...base, ...change }).list.filter((x) => !x.ok).map((x) => x.title);

test("good builds pass", () => {
  assert.deepEqual(failed({}), []);
  assert.deepEqual(failed({}, small), []);
});
test("full-size power supply does not fit the small case", () => assert.deepEqual(failed({ psu: "1200" }, small), ["Power supply size"]));
test("thick card does not fit the small case", () => assert.ok(failed({ gpu: "5090a" }, small).includes("Graphics card thickness")));
test("tall coolers are caught", () => {
  assert.deepEqual(failed({ cooler: "d15g2" }), ["Cooling"]);
  assert.deepEqual(failed({ cooler: "pa120" }, small), ["Cooling"]);
});
test("a front radiator shortens the room for the card", () => {
  assert.deepEqual(failed({ case: "mid", gpu: "5090" }), ["Graphics card length"]);
  assert.deepEqual(failed({ case: "mid", gpu: "5090", cooler: "aio240" }), []);
});
test("socket, memory and power", () => {
  assert.deepEqual(failed({ cpu: "285k" }), ["Socket"]);
  assert.deepEqual(failed({ ram: "32d4" }), ["Memory type"]);
  assert.deepEqual(failed({ psu: "850" }), ["Power"]);
});
test("old saved builds keep their price", () => {
  const old = toSel({ cpu: "9950x", board: "x870e", ram: "64", gpu: "5090a", psu: "1200", case: "large" });
  assert.equal(total(old), 8500 + 10800 + 6000 + 66700 + 4200 + 3800);
});
test("part ids are unique and defaults exist", () => {
  for (const [cat, { o }] of Object.entries(CATS)) {
    assert.equal(new Set(o.map((p) => p.id)).size, o.length, cat);
    assert.equal(get(DEFAULT_SEL, cat as keyof Sel).id, DEFAULT_SEL[cat as keyof Sel]);
  }
});
