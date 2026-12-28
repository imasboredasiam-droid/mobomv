import assert from "node:assert/strict";
import { test } from "node:test";
import { alertText, isKind, KINDS, plainAll, sampleText, type Kind } from "../lib/alertText.ts";
const S = "https://x.test";

test("a new build shows the parts and the shops, but no contact details", () => {
  const d = plainAll({ name: { stringValue: "Ali" }, phone: { stringValue: "7771234" }, total: { integerValue: "9000" }, note: { stringValue: "Fast\nplease" },
    items: { arrayValue: { values: [{ mapValue: { fields: { name: { stringValue: "RTX 5070 Ti" }, price: { integerValue: "9000" }, shop: { stringValue: "Shop A" } } } }, { mapValue: { fields: { name: { stringValue: "No cooler" }, price: { doubleValue: 0 } } } }] } } });
  const t = alertText("order", d, S);
  assert.equal(t, "🖥️ New PC build to review\nAli, MVR 9,000\n• RTX 5070 Ti: MVR 9,000 (Shop A)\n• No cooler: MVR 0\nNote: Fast please\n\nhttps://x.test/admin/orders");
  for (const k of Object.values(KINDS)) assert.ok(!k.fields.some((f) => /phone|email|photo/i.test(f)));
});
test("odd records never break an alert", () => {
  for (const k of Object.keys(KINDS) as Kind[]) { assert.ok(alertText(k, {}, S).includes(S)); assert.ok(alertText(k, { items: [null, 3], name: "x".repeat(9999), note: "y".repeat(9999) }, S).length <= 3900); }
  assert.ok(!isKind("toString") && !isKind(null) && isKind("build"));
});
test("a PC to improve shows the specs, the use and the budget", () => {
  const t = alertText("improve", { specs: "GTX 1650\ni5", use: "Gaming", budget: 3000, rank: true }, S);
  assert.equal(t, "🔧 Someone wants their PC improved\nGaming, budget MVR 3,000\nGTX 1650 i5\nWants to be on the rankings\n\nhttps://x.test/admin/improve");
});
test("a submitted build and a new member have their own words", () => {
  assert.equal(alertText("submission", { name: "reef_rig", parts: "RTX 4060\nRyzen 5", price: 11500 }, S), "🏆 Someone sent photos of their PC for the rankings\nreef_rig\nRTX 4060 Ryzen 5\nCost them MVR 11,500\n\nhttps://x.test/admin/rankings");
  assert.match(alertText("member", { name: "reef_rig", fee: 100 }, S), /become a member\nreef_rig, MVR 100\n.*slip/);
});
test("free members and the test message", () => {
  assert.match(alertText("member", { name: "reef_rig", fee: 0 }, S), /joined for free\nreef_rig/);
  assert.equal(sampleText(S).split("\n\n").length, Object.keys(KINDS).length + 2);
});
