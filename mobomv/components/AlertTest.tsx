"use client";
import { useEffect, useState } from "react";
import { auth } from "@/lib/firebase";
import { failedAlerts } from "@/lib/notify";

type Answer = { step?: string; chats?: { id: string; name: string }[]; error?: string };
const HELP: Record<string, string> = {
  done: "Sent. Check Telegram on your phone.",
  token: "Not set up yet. Make a bot with @BotFather in Telegram, then add its token on Vercel as TELEGRAM_BOT_TOKEN and redeploy.",
  badToken: "Telegram does not know this bot token. Copy it again from @BotFather, change TELEGRAM_BOT_TOKEN on Vercel and redeploy.",
  badChat: "Telegram could not send to this chat. Open your bot, press Start, and check TELEGRAM_CHAT_ID on Vercel.",
};

/** Tests the Telegram alerts, and walks you through what is still missing. */
export default function AlertTest() {
  const [answer, setAnswer] = useState<Answer | null>(null), [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<ReturnType<typeof failedAlerts>>([]);
  useEffect(() => { const look = () => setFailed(failedAlerts()); look(); const again = setInterval(look, 3000); return () => clearInterval(again); }, []);
  async function run() {
    setBusy(true); setAnswer(null);
    try {
      const token = await auth?.currentUser?.getIdToken();
      const r = await fetch("/api/notify", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind: "test" }) });
      setAnswer(await r.json());
    } catch { setAnswer({ error: "That did not work. Try again." }); }
    finally { setBusy(false); }
  }
  return (
    <div className="subcard">
      <h2>Alerts on your phone</h2>
      <p>You get a Telegram message for new accounts, members, submitted builds, PCs to improve, orders, cancelled orders, items to sell and saved builds. The test sends one message that lists them all.</p>
      <button type="button" className="btn" disabled={busy} onClick={run}>{busy ? "Sending…" : "Send a test alert"}</button>
      {failed.map((f, i) => <p key={i} className="warn">An alert from this browser (<b>{f.kind}</b>) did not go out: {f.why}. It is tried again by itself.</p>)}
      <div role="status">
        {answer?.error && <p>{answer.error}</p>}
        {answer?.step && HELP[answer.step] && <p>{HELP[answer.step]}</p>}
        {answer?.step === "chat" && (answer.chats?.length
          ? <><p>Almost done. Add your chat ID on Vercel as <b>TELEGRAM_CHAT_ID</b>, then redeploy:</p>{answer.chats.map((c) => <p key={c.id}>{c.name}: <b className="mono">{c.id}</b></p>)}</>
          : <p>The bot works. Now open it in Telegram, press Start, send it any message, and press this button again.</p>)}
      </div>
    </div>
  );
}
