"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { submitOrder } from "@/lib/orders";
import { CATS, check, get, mvr, total, type Cat, type Sel } from "@/lib/parts";

const field = { display: "block", width: "100%", padding: 10, margin: "6px 0 12px", font: "inherit" } as const;

export default function ReviewOrder({ sel, signedIn, onSent }: { sel: Sel; signedIn: boolean; onSent?: () => void }) {
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState({ name: "", phone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const problems = check(sel).problems;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      await submitOrder(sel, contact);
      setOpen(false);
      onSent?.();
      setMessage("Sent! Follow it on your Account page.");
    } catch {
      setMessage("Could not send your build. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="group">
      {!open ? (
        <button type="button" className="opt on" disabled={problems > 0} onClick={() => { setOpen(true); setMessage(""); }}>
          {problems ? "Fix the problems above to continue" : "Review and send to shop"}
        </button>
      ) : (
        <div className="review">
          <h3>Review your build</h3>
          {(Object.keys(CATS) as Cat[]).map((c) => (
            <p key={c}><span>{get(sel, c).n}</span><b>{mvr(get(sel, c).p)}</b></p>
          ))}
          <p><b>Estimated total</b><b>{mvr(total(sel))}</b></p>
          <small>Nothing is charged here. Final prices are confirmed with you.</small>
          {signedIn ? (
            <form onSubmit={submit}>
              <label>Your name<input required maxLength={60} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} style={field} /></label>
              <label>Phone number<input required type="tel" minLength={7} maxLength={20} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} style={field} /></label>
              <label>Note (optional)<textarea maxLength={300} value={contact.note} onChange={(e) => setContact({ ...contact, note: e.target.value })} style={field} /></label>
              <button className="btn" type="submit" disabled={busy || problems > 0}>{busy ? "Sending…" : "Send for review"}</button>
            </form>
          ) : <p><Link href="/account">Sign in</Link> to send this build.</p>}
          <button type="button" onClick={() => setOpen(false)}>Back</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
