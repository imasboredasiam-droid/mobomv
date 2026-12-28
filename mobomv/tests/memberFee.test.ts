import assert from "node:assert/strict";
import { test } from "node:test";
import { daysLeft, feeLine, feeNow, FREE, payCode, readFee, type Fee } from "../lib/memberFee.ts";
const fee: Fee = { on: true, amount: 100, from: "2027-01-01", how: "Transfer", whatsapp: "7771234" };
const at = (t: string) => Date.parse(`${t}+05:00`), before = at("2026-12-31T23:59:59"), after = at("2027-01-01T00:00:00");

test("it starts to cost money at midnight in the Maldives, and only while the switch is on", () => {
  assert.equal(feeNow(fee, before), 0); assert.equal(feeNow(fee, after), 100); assert.equal(feeNow({ ...fee, on: false }, after), 0);
});
test("visitors read the right line", () => {
  assert.equal(feeLine(fee, before), "Become a member for free until 31 December. After that it's MVR 100.");
  assert.equal(feeLine(fee, after), "Membership is MVR 100. You pay once and stay a member for good.");
  assert.equal(feeLine({ ...fee, on: false }, after), "Membership is free.");
});
test("the days count down, and stop", () =>
  assert.deepEqual([at("2026-10-01T00:00:00"), at("2026-12-28T21:30:00"), at("2026-12-30T10:00:00"), before, after].map((t) => daysLeft(fee, t)), ["", "3 days left", "1 day left", "Last free day", ""]));
test("it can't be on without a way to pay", () => {
  assert.deepEqual(readFee(undefined), FREE); assert.deepEqual(readFee(fee), fee);
  for (const d of [{ ...fee, how: " " }, { ...fee, whatsapp: "" }]) assert.equal(readFee(d).on, false);
  assert.equal(readFee({ ...fee, from: "soon", amount: -4 }).from, FREE.from);
});
test("everyone has their own payment code, and it never changes", () => {
  const uid = (n: number) => `Xk${n}aBcDeFgHiJkLmNoPqRsT${n * 7}`, all = new Set(Array.from({ length: 20000 }, (_, i) => payCode(uid(i))));
  assert.match(payCode(uid(1)), /^MV-[2-9A-HJ-NP-Z]{6}$/); assert.equal(payCode(uid(1)), payCode(uid(1)));
  assert.ok(all.size >= 19998, `${20000 - all.size} codes are the same`);
});
