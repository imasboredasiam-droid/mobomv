import { alertText, CHANGED, isKind, KINDS, plainAll, sampleText } from "@/lib/alertText";

// Sends you a Telegram message when a customer sends or saves something.
// The browser only says which record is new. This reads the record itself, with the customer's own sign-in,
// so nobody can send you made-up alerts: the database refuses records that aren't theirs.
export const dynamic = "force-dynamic";
const SITE = "https://mobomv.vercel.app", FRESH = 60 * 60 * 1000; // the browser keeps trying for an hour (lib/notify.ts)
const sent = new Map<string, number>(); // records that already had an alert

const reply = (body: object, status = 200) => Response.json(body, { status });
const read = (path: string, token: string, fields: string[] = []) =>
  fetch(`https://firestore.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID}/databases/(default)/documents/${path}${fields.length ? "?" + fields.map((f) => `mask.fieldPaths=${f}`).join("&") : ""}`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
const telegram = (method: string, body: object) =>
  fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN?.trim()}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
const send = (text: string) => telegram("sendMessage", { chat_id: process.env.TELEGRAM_CHAT_ID?.trim(), text, link_preview_options: { is_disabled: true } });

/** The user ID inside a sign-in token. It is only used to pick the record: the database checks the token itself. */
function uidOf(token: string): string | null {
  try { const uid = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).user_id; return /^[\w-]{1,128}$/.test(uid) ? uid : null; } catch { return null; }
}

export async function POST(request: Request) {
  const token = /^Bearer ([\w.-]+)$/.exec(request.headers.get("authorization") ?? "")?.[1], uid = token && uidOf(token);
  if (!token || !uid) return reply({ error: "Sign in first." }, 401);
  const { kind, id } = await request.json().catch(() => ({})) as { kind?: unknown; id?: unknown };
  try {
    if (kind === "test") return await test(token, uid);
    if (!isKind(kind) || typeof id !== "string" || !/^[A-Za-z0-9]{10,40}$/.test(id)) return reply({ error: "Unknown alert." }, 400);
    if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) { console.error("Alerts are off: TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is missing on Vercel."); return reply({ ok: false, why: "setup" }); }

    const now = Date.now(), key = `${kind}/${id}`;
    for (const [k, at] of sent) if (now - at > FRESH) sent.delete(k);
    if (sent.has(key)) return reply({ ok: true });
    const got = await read(`${KINDS[kind].path(uid)}/${id}`, token, KINDS[kind].fields);
    if (!got.ok) { console.error(`Alert "${kind}": the database answered ${got.status}. Are the newest firestore.rules published?`); return reply({ ok: false, why: `database ${got.status}` }, 404); }
    const record = await got.json();
    const status = CHANGED[kind]; // set when the alert is about a change to an older record
    if (now - Date.parse(status ? record.updateTime : record.createTime) > FRESH) return reply({ ok: false, why: "old" }); // only new records
    if (status && record.fields?.status?.stringValue !== status) return reply({ ok: false, why: "old" });
    sent.set(key, now);
    const done = await send(alertText(kind, plainAll(record.fields), SITE));
    if (!done.ok) { sent.delete(key); console.error("Telegram refused the alert:", done.status); }
    return reply(done.ok ? { ok: true } : { ok: false, why: `telegram ${done.status}` });
  } catch { console.error("The alert could not be sent."); return reply({ ok: false, why: "connection" }, 502); } // never log the error itself: it can hold the bot token
}

/** The "Send a test alert" button in Admin. It also finds your chat ID the first time. */
async function test(token: string, uid: string) {
  if (!(await read(`admins/${uid}`, token)).ok) return reply({ error: "Only admins can do this." }, 403);
  if (!process.env.TELEGRAM_BOT_TOKEN) return reply({ step: "token" });
  if (!process.env.TELEGRAM_CHAT_ID) {
    const got = await telegram("getUpdates", { limit: 50 });
    if (!got.ok) return reply({ step: "badToken" });
    const { result = [] } = await got.json() as { result?: { message?: { chat?: { id: number; first_name?: string; title?: string } } }[] };
    const chats = new Map(result.flatMap((u) => (u.message?.chat ? [[u.message.chat.id, u.message.chat.first_name ?? u.message.chat.title ?? ""] as const] : [])));
    return reply({ step: "chat", chats: [...chats].map(([id, name]) => ({ id: String(id), name })) });
  }
  const done = await send(sampleText(SITE));
  return reply({ step: done.ok ? "done" : done.status === 401 || done.status === 404 ? "badToken" : "badChat" });
}
