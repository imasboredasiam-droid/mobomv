import assert from "node:assert/strict";
import test from "node:test";
import { clearColor, edgeColor, logoSize, seenBox } from "../lib/logoSize.ts";

// A 6x5 picture of one colour with a black dot in it.
const picture = (back: number[]) => { const d = new Uint8ClampedArray(6 * 5 * 4); for (let i = 0; i < 30; i++) d.set(i === 2 * 6 + 3 ? [0, 0, 0, 255] : back, i * 4); return d; };

test("wide and square logos get a similar size", () => {
  const area = (r: number) => { const { w, h } = logoSize(r); return w * h; };
  assert.ok(Math.abs(area(3) - area(7)) < 0.05);
  assert.ok(logoSize(0.5).h <= 1.2 && logoSize(1).h <= 1.2);
  assert.ok(logoSize(NaN).w > 0);
});
test("a white background is found and removed, the logo stays", () => {
  const d = picture([255, 255, 255, 255]), back = edgeColor(d, 6, 5);
  assert.deepEqual(back, [255, 255, 255]);
  clearColor(d, back!);
  assert.equal(d[3], 0);
  assert.deepEqual([...d.slice(15 * 4, 15 * 4 + 4)], [0, 0, 0, 255]);
  assert.deepEqual(seenBox(d, 6, 5), [3, 2, 1, 1]);
});
test("a see-through logo is left alone", () => {
  assert.equal(edgeColor(picture([0, 0, 0, 0]), 6, 5), null);
});
