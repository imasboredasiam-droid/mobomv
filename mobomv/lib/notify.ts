import { auth } from "@/lib/firebase";
import type { Kind } from "@/lib/alertText";

// Asks our server to send you a Telegram alert. It never holds up the customer, and never fails their order.
// An alert that did not go out is kept in the browser and tried again, now and on the next page they open.
type Job = { kind: Kind; id: string; uid: string; at: number; why?: string };
const KEY = "mobomv-alerts", KEEP = 60 * 60 * 1000;
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms));
const same = (a: Job, b: Job) => a.kind === b.kind && a.id === b.id;

function saved(): Job[] {
  try { return (JSON.parse(localStorage.getItem(KEY) || "[]") as Job[]).filter((j) => Date.now() - j.at < KEEP); } catch { return []; }
}
function save(list: Job[]) { try { if (list.length) localStorage.setItem(KEY, JSON.stringify(list.slice(-20))); else localStorage.removeItem(KEY); } catch {} }

/** true = it is done: sent, or the server says it never will be. */
async function send(job: Job): Promise<boolean> {
  const user = auth?.currentUser;
  if (!user || user.uid !== job.uid) return false;
  const got = await fetch("/api/notify", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify({ kind: job.kind, id: job.id }) });
  const body = await got.json().catch(() => ({})) as { ok?: boolean; why?: string; error?: string };
  if (body.ok || body.why === "old") return true;
  const why = body.why ?? body.error ?? `server ${got.status}`;
  console.warn(`Telegram alert "${job.kind}" was not sent:`, why);
  save(saved().map((j) => (same(j, job) ? { ...j, why } : j)));
  return false;
}
async function attempt(job: Job) {
  for (const pause of [0, 3000, 10000]) {
    await wait(pause);
    if (await send(job).catch(() => false)) return save(saved().filter((j) => !same(j, job)));
  }
}
export function notify(kind: Kind, id: string) {
  const uid = auth?.currentUser?.uid;
  if (!uid) return;
  const job = { kind, id, uid, at: Date.now() };
  save([...saved().filter((j) => !same(j, job)), job]); // kept until it is sent, even if they close the page now
  void attempt(job);
}
/** Admin: alerts from this browser that did not go out, and the reason in plain words. */
export const failedAlerts = () => saved().filter((j) => j.why).map((j) => ({ kind: j.kind, why:
  j.why!.startsWith("database") ? "the database did not let the site read it. Publish the newest firestore.rules in Firebase"
  : j.why === "setup" ? "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing on Vercel. Add it, then redeploy"
  : j.why!.startsWith("telegram") ? "Telegram refused it. Open your bot, press Start, and check TELEGRAM_CHAT_ID on Vercel"
  : `it could not be sent (${j.why})` }));
/** Sends what is left over from an earlier page. */
export function sendLeftAlerts() { for (const job of saved()) if (job.uid === auth?.currentUser?.uid) void attempt(job); }
