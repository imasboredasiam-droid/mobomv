import assert from "node:assert/strict";
import { test } from "node:test";
import { atPrice, CATS, DEFAULT_SEL, check, fee, get, toSel, total, upgrades, type Cat, type Sel } from "../lib/parts.ts";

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
test("a ready-made build costs your price, and the fee stays when a part is swapped", () => {
  const parts = total(DEFAULT_SEL), ready = atPrice(DEFAULT_SEL, parts + 1250);
  assert.deepEqual([fee(ready), total(ready)], [1250, parts + 1250]);
  assert.equal(total({ ...ready, gpu: "5080" }), total({ ...DEFAULT_SEL, gpu: "5080" }) + 1250);
  assert.equal(total(toSel(JSON.parse(JSON.stringify(ready)))), parts + 1250); // saved, then opened again
  assert.equal(total(atPrice(ready, parts + 900)), parts + 900); // never added twice
  assert.equal(total(atPrice(DEFAULT_SEL, parts - 500)), parts - 500); // a deal below the parts
  assert.equal(atPrice(DEFAULT_SEL, null), DEFAULT_SEL);
  assert.equal(fee(atPrice({ ...DEFAULT_SEL, gpu: "gone" }, 20000)), 0); // the parts could not load
  assert.equal(fee({ ...DEFAULT_SEL, fee: "abc" }), 0);
});
test("part ids are unique and defaults exist", () => {
  for (const [cat, { o }] of Object.entries(CATS)) {
    assert.equal(new Set(o.map((p) => p.id)).size, o.length, cat);
    assert.equal(get(DEFAULT_SEL, cat as Cat).id, DEFAULT_SEL[cat as Cat]);
  }
});
test("upgrades lists only the parts that change, and never a missing part", () => {
  assert.deepEqual(upgrades(DEFAULT_SEL, DEFAULT_SEL), []);
  assert.deepEqual(upgrades(small, { ...small, gpu: "5080", ssd: "none", color: "white" }).map((u) => [u.cat, u.price]), [["gpu", get({ ...small, gpu: "5080" }, "gpu").p]]);
});
