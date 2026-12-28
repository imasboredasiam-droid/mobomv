// What the Telegram alerts say. Plain code, so tests/alertText.test.ts can test it.
// Phone numbers and emails are left out on purpose: they stay in the admin panel.

export type Kind = "order" | "shopOrder" | "listing" | "build" | "improve" | "improveYes" | "submission" | "member" | "account" | "orderCancel" | "slip";
type Data = Record<string, unknown>;
type Value = { stringValue?: string; integerValue?: string; doubleValue?: number; booleanValue?: boolean; arrayValue?: { values?: Value[] }; mapValue?: { fields?: Record<string, Value> } };

/** Where each kind is saved, and the only fields the alert needs. */
export const KINDS: Record<Kind, { path: (uid: string) => string; fields: string[]; page: string }> = {
  order: { path: () => "orders", fields: ["name", "note", "items", "total"], page: "/admin/orders" },
  shopOrder: { path: () => "shopOrders", fields: ["name", "items", "total"], page: "/admin/shop" },
  listing: { path: () => "listings", fields: ["name", "price", "note"], page: "/admin/shop" },
  build: { path: (uid) => `users/${uid}/builds`, fields: ["name", "totalMvr"], page: "/admin/orders" },
  improve: { path: () => "improve", fields: ["specs", "use", "budget", "rank"], page: "/admin/improve" },
  submission: { path: () => "submissions", fields: ["name", "parts", "price"], page: "/admin/rankings" },
  slip: { path: () => "members", fields: ["name", "fee", "status"], page: "/admin/rankings" },
  account: { path: () => "users", fields: ["createdAt"], page: "/admin" },
  orderCancel: { path: () => "orders", fields: ["name", "total", "status"], page: "/admin/orders" },
  member: { path: () => "members", fields: ["name", "fee"], page: "/admin/rankings" },
  improveYes: { path: () => "improve", fields: ["status", "items"], page: "/admin/improve" },
};
/** Alerts about a change to an older record, and what its status has to be. */
export const CHANGED: Partial<Record<Kind, string>> = { improveYes: "Wanted", orderCancel: "Cancelled", slip: "Waiting" };
export const isKind = (k: unknown): k is Kind => typeof k === "string" && Object.hasOwn(KINDS, k);

/** Turns a record from the Firestore web address into normal values. */
export const plain = (v: Value): unknown =>
  v.mapValue ? plainAll(v.mapValue.fields) : v.arrayValue ? (v.arrayValue.values ?? []).map(plain) : v.integerValue !== undefined ? Number(v.integerValue) : v.stringValue ?? v.doubleValue ?? v.booleanValue ?? null;
export const plainAll = (fields: Record<string, Value> = {}): Data => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, plain(v)]));

const words = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const money = (v: unknown) => `MVR ${(Number(v) || 0).toLocaleString("en-US")}`;

export function alertText(kind: Kind, d: Data, site: string): string {
  const items = (Array.isArray(d.items) ? d.items : []).slice(0, 12) as Data[], name = words(d.name, 60), note = words(d.note, 300);
  const list = items.map((i) => `• ${words(i?.name, 80)}: ${money(i?.price)}${i?.shop ? ` (${words(i.shop, 40)})` : ""}`);
  const lines = {
    order: ["🖥️ New PC build to review", `${name}, ${money(d.total)}`, ...list, note && `Note: ${note}`],
    shopOrder: ["🛒 New shop order", `${name}, ${money(d.total)}`, ...list],
    listing: ["🏷️ Someone wants to sell an item", `${name}, ${money(d.price)}`, note],
    build: ["💾 Someone saved a build", `${name}, ${money(d.totalMvr)}`],
    improve: ["🔧 Someone wants their PC improved", `${words(d.use, 40)}, budget ${money(d.budget)}`, words(d.specs, 300), d.rank === true && "Wants to be on the rankings"],
    submission: ["🏆 Someone sent photos of their PC for the rankings", name, words(d.parts, 300), Number(d.price) > 0 && `Cost them ${money(d.price)}`],
    member: Number(d.fee) > 0
      ? ["💳 Someone wants to become a member", `${name}, ${money(d.fee)}`, "You get another message when they send the slip"]
      : ["🎉 New member, joined for free", name],
    slip: ["🧾 Someone is sending you a payment slip", `${name}, ${money(d.fee)}`, "Look for their payment code in your BML app, then confirm it in Admin"],
    account: ["👤 Someone made a MoboMV account"],
    orderCancel: ["❌ Someone cancelled their PC build order", `${name}, ${money(d.total)}`],
    improveYes: ["✅ Someone wants the upgrades you picked", ...list],
  }[kind];
  return [...lines.filter(Boolean), "", site + KINDS[kind].page].join("\n").slice(0, 3900);
}

/** One message that shows every alert, for "Send a test alert" in Admin. */
export function sampleText(site: string): string {
  const items = [{ name: "Example part", price: 1000 }], d = { name: "Example", specs: "Example specs", parts: "Example parts", use: "Gaming", budget: 1000, price: 1000, total: 1000, totalMvr: 1000, fee: 100, items };
  return ["✅ MoboMV alerts are working. You get one of these each time:", ...(Object.keys(KINDS) as Kind[]).map((k) => alertText(k, d, site).split("\n").slice(0, 1).join("")), site + "/admin"].join("\n\n");
}
