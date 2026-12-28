"use client";
import { useEffect, useState, type FormEvent } from "react";
import { feeLine, feeNow, type Fee } from "@/lib/memberFee";
import { getFee } from "@/lib/members";
import { getContact } from "@/lib/slides";

/** Admin > Rankings: the "People pay to join" switch, the price, the day it starts, and how to pay. */
export default function MemberFee({ onSave }: { onSave: (f: Fee, done: string) => Promise<boolean> }) {
  const [fee, setFee] = useState<Fee | null>(null), [f, setF] = useState({ amount: "", from: "", how: "", whatsapp: "" }), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const show = (x: Fee) => { setFee(x); setF({ amount: String(x.amount), from: x.from, how: x.how, whatsapp: x.whatsapp }); };
  useEffect(() => {
    getFee().then(async (x) => show(x.whatsapp ? x : { ...x, whatsapp: (await getContact().catch(() => null))?.whatsapp ?? "" })).catch(() => {});
  }, []);
  async function save(x: Fee, done: string) {
    setBusy(true);
    try { if (await onSave(x, done)) show(x); } finally { setBusy(false); }
  }
  if (!fee) return null;
  const now = Date.now(), ready = !!fee.how.trim() && !!fee.whatsapp.trim();
  function submit(e: FormEvent) {
    e.preventDefault();
    const amount = Math.round(Number(f.amount.replace(/[^\d.]/g, "")));
    if (!/\d{5,}/.test(f.how.replace(/[\s-]/g, ""))) return setMsg("Add your account number to How to pay. Without it, nobody can pay you.");
    setMsg("");
    if (amount > 0) save({ on: fee!.on, amount, from: f.from, how: f.how.trim(), whatsapp: f.whatsapp.trim() }, "The payment details are saved.");
  }
  return (
    <div className="subcard">
      <h2>People pay to join</h2>
      <button type="button" role="switch" className="switch" aria-checked={fee.on} aria-label="People pay to join" disabled={busy || (!fee.on && !ready)}
        onClick={() => save({ ...fee, on: !fee.on }, fee.on ? "Membership is free now." : feeNow({ ...fee, on: true }, now) ? "New members have to pay now." : "Saved. It stays free until the day you picked.")}><i aria-hidden="true" />{fee.on ? "On" : "Off"}</button>
      <p>{!ready && !fee.on ? "Fill in how to pay and save it first. Then you can turn this on." : <>Visitors read: &ldquo;{feeLine(fee, now)}&rdquo;</>}</p>
      {fee.on && feeNow(fee, now) > 0 && <p className="warn"><b>New people have to pay now.</b> If it should still be free, change the first day below.</p>}
      {fee.on && !/\d{5,}/.test(fee.how.replace(/[\s-]/g, "")) && <p className="warn"><b>How to pay has no account number.</b> Add it below, or nobody can pay you.</p>}
      <details open={!ready}>
        <summary>Price and how to pay</summary>
        <form onSubmit={submit}>
          <div className="pick-grid">
            <label>Price in MVR, paid once<input required inputMode="numeric" maxLength={6} pattern=".*[1-9].*" title="Type a number, like 100" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
            <label>First day it costs money<input required type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></label>
            <label>WhatsApp number for slips<input required type="tel" maxLength={20} value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: e.target.value })} placeholder="7771234" /></label>
          </div>
          <label>How to pay<textarea required maxLength={400} rows={3} value={f.how} onChange={(e) => setF({ ...f, how: e.target.value })} placeholder="BML transfer to (account name and number)" /></label>
          <p className="field-help">Anyone can read this, so only use an account you are fine with showing. Everyone gets their own payment code for the remark by themselves.</p>
          {msg && <p role="alert" className="warn">{msg}</p>}
          <button type="submit" className="btn primary" disabled={busy}>Save</button>
        </form>
      </details>
    </div>
  );
}
