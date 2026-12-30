"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { keepBuild, SIGN_IN } from "@/lib/keep";
import { submitOrder } from "@/lib/orders";
import { useParts } from "@/lib/partsStore";
import { CATS, check, fee, feeName, get, mvr, partPrice, total, type Cat, type Sel } from "@/lib/parts";


export default function ReviewOrder({ sel, signedIn, onSent }: { sel: Sel; signedIn: boolean; onSent?: () => void }) {
  const [open, setOpen] = useState(false);
  const [contact, setContact] = useState({ name: "", phone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { state } = useParts(), loading = state === "loading"; // never send a build with old prices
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
    <section>
      {!open ? (
        <button type="button" className="btn primary wide" style={{ width: "100%" }} disabled={problems > 0 || loading} onClick={() => { setOpen(true); setMessage(""); }}>
          {problems ? "Fix the problems above to continue" : "Review and send to shop"}
        </button>
      ) : (
        <div className="review">
          <h3>Review your build</h3>
          {(Object.keys(CATS) as Cat[]).map((c) => (
            <p key={c}><span>{get(sel, c).n}{get(sel, c).shop && <small className="from-shop">From {get(sel, c).shop}</small>}</span><b>{partPrice(get(sel, c).n, get(sel, c).p)}</b></p>
          ))}
          {fee(sel) !== 0 && <p><span>{feeName(fee(sel))}</span><b>{mvr(fee(sel))}</b></p>}
          <p><b>Estimated total</b><b>{mvr(total(sel))}</b></p>
          <small>Nothing is charged here. Final prices are confirmed with you.</small>
          {signedIn ? (
            <form onSubmit={submit}>
              <label>Your name<input required maxLength={60} value={contact.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} /></label>
              <label>Phone number<input required type="tel" minLength={7} maxLength={20} value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} /></label>
              <label>Note (optional)<textarea maxLength={300} value={contact.note} onChange={(e) => setContact({ ...contact, note: e.target.value })} /></label>
              <button className="btn primary" type="submit" disabled={busy || problems > 0 || loading}>{busy ? "Sending…" : "Send for review"}</button>
            </form>
          ) : <p><span><Link href={SIGN_IN} onClick={() => keepBuild(sel)}>Sign in</Link> to send this build. You come straight back to it.</span></p>}
          <button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => setOpen(false)}>Back</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
