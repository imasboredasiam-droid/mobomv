import { auth } from "@/lib/firebase";
import type { Kind } from "@/lib/alertText";

/** Asks our server to send you a Telegram alert. It never holds up the customer, and never fails their order. */
export function notify(kind: Kind, id: string) {
  auth?.currentUser?.getIdToken()
    .then((token) => fetch("/api/notify", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ kind, id }) }))
    .catch(() => {});
}
