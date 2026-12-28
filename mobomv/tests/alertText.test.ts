import assert from "node:assert/strict";
import { test } from "node:test";
import { alertText, isKind, KINDS, plainAll } from "../lib/alertText.ts";
const S = "https://x.test";

test("a new build shows the parts and the shops, but no contact details", () => {
  const d = plainAll({ name: { stringValue: "Ali" }, phone: { stringValue: "7771234" }, total: { integerValue: "9000" }, note: { stringValue: "Fast\nplease" },
    items: { arrayValue: { values: [{ mapValue: { fields: { name: { stringValue: "RTX 5070 Ti" }, price: { integerValue: "9000" }, shop: { stringValue: "Shop A" } } } }, { mapValue: { fields: { name: { stringValue: "No cooler" }, price: { doubleValue: 0 } } } }] } } });
  const t = alertText("order", d, S);
  assert.equal(t, "🖥️ New PC build to review\nAli, MVR 9,000\n• RTX 5070 Ti: MVR 9,000 (Shop A)\n• No cooler: MVR 0\nNote: Fast please\n\nhttps://x.test/admin/orders");
  for (const k of Object.values(KINDS)) assert.ok(!k.fields.some((f) => /phone|email|photo/i.test(f)));
});
test("odd records never break an alert", () => {
  for (const k of ["order", "shopOrder", "listing", "build", "improve", "improveYes"] as const) { assert.ok(alertText(k, {}, S).includes(S)); assert.ok(alertText(k, { items: [null, 3], name: "x".repeat(9999), note: "y".repeat(9999) }, S).length <= 3900); }
  assert.ok(!isKind("toString") && !isKind(null) && isKind("build"));
});
test("a PC to improve shows the specs, the use and the budget", () => {
  const t = alertText("improve", { specs: "GTX 1650\ni5", use: "Gaming", budget: 3000, rank: true }, S);
  assert.equal(t, "🔧 Someone wants their PC improved\nGaming, budget MVR 3,000\nGTX 1650 i5\nWants to be on the rankings\n\nhttps://x.test/admin/improve");
});
