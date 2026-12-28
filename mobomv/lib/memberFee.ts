// What membership costs. You set it in Admin > Rankings. People pay once and stay a member for good.
export type Fee = {
  on: boolean;      // the switch. Off = membership is free
  amount: number;   // MVR
  from: string;     // the first day it costs money, like 2027-01-01, in Maldives time
  how: string;      // how to pay. Anyone can read this
  whatsapp: string; // where people send the slip
};
export const FEE_ID = "member-fee"; // the record in the slides collection
export const FREE: Fee = { on: false, amount: 100, from: "2027-01-01", how: "", whatsapp: "" };
export const startOf = (day: string) => Date.parse(`${day}T00:00:00+05:00`);

export function readFee(d: unknown): Fee {
  const f = (d ?? {}) as Record<string, unknown>;
  const fee: Fee = {
    on: f.on === true, amount: typeof f.amount === "number" && f.amount > 0 ? f.amount : FREE.amount,
    from: /^\d{4}-\d{2}-\d{2}$/.test(String(f.from)) ? String(f.from) : FREE.from, how: String(f.how ?? ""), whatsapp: String(f.whatsapp ?? ""),
  };
  return fee.on && !(fee.how.trim() && fee.whatsapp.trim()) ? { ...fee, on: false } : fee; // nobody can pay without these two
}
/** What someone pays if they join now. */
export const feeNow = (f: Fee, now: number) => (f.on && now >= startOf(f.from) ? f.amount : 0);
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "31 December", the last free day. */
export function lastFreeDay(f: Fee) { const d = new Date(Date.parse(`${f.from}T00:00:00Z`) - 864e5); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; }
const mvr = (n: number) => `MVR ${n.toLocaleString("en-US")}`;
export const feeLine = (f: Fee, now: number) =>
  !f.on ? "Membership is free." : feeNow(f, now) ? `Membership is ${mvr(f.amount)}. You pay once and stay a member for good.` : `Become a member for free until ${lastFreeDay(f)}. After that it's ${mvr(f.amount)}.`;
/** "3 days left" while it is still free, or nothing. */
export function daysLeft(f: Fee, now: number) {
  const left = f.on ? (startOf(f.from) - now) / 864e5 : 0;
  return left <= 0 || left > 31 ? "" : left < 1 ? "Last free day" : left < 2 ? "1 day left" : `${Math.floor(left)} days left`;
}

/** The code someone writes as the remark of their transfer, like MV-7K2QX9. It is made from their account,
 *  so it is always the same for one person, and nobody can pick another one. */
export function payCode(uid: string): string {
  const LETTERS = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0, O, 1 or I, which look alike
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (const ch of uid) { a = Math.imul(a ^ ch.charCodeAt(0), 0x01000193); b = Math.imul(b ^ ch.charCodeAt(0), 0x85ebca6b) ^ (b >>> 13); }
  a = Math.imul(a ^ (a >>> 15), 0xc2b2ae35) >>> 0; b = Math.imul(b ^ (b >>> 16), 0x27d4eb2f) >>> 0;
  let out = "";
  for (let i = 0; i < 3; i++) out += LETTERS[(a >>> (i * 9)) & 31] + LETTERS[(b >>> (i * 9)) & 31];
  return `MV-${out}`;
}
