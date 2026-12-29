"use client";
import { useState } from "react";
import { CATS, mvr, partPrice, toSel } from "@/lib/parts";
import { wantUpgrades, type Improve } from "@/lib/improve";
import BeforeAfter from "./BeforeAfter";

/** One PC that someone sent, with the reply when there is one. */
export default function ImproveReply({ pc, onChange, preview = false }: { pc: Improve; onChange?: () => void; preview?: boolean }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const items = pc.items ?? [], sum = items.reduce((t, i) => t + i.price, 0);
  const sent = pc.createdAt?.toDate().toLocaleDateString("en-GB", { day: "numeric", month: "long" });

  async function yes() {
    setBusy(true); setMsg("");
    try { await wantUpgrades(pc.id); onChange?.(); }
    catch { setMsg("That did not work. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  if (pc.status === "Waiting") return (
    <article className="subcard">
      <h3>{sent ? `Sent on ${sent}` : "Sent"}</h3>
      <p>The MoboMV team is looking at your PC. Your reply will show up here.</p>
    </article>
  );
  return (
    <article className="subcard reply">
      <h3>{sent ? `Your reply, for the PC you sent on ${sent}` : "Your reply"}</h3>
      {pc.now && pc.after && <BeforeAfter now={toSel(pc.now)} after={toSel(pc.after)} />}
      <p className="fine">The 3D shows the closest match to your PC, so it may not look exactly the same.</p>
      <dl className="advice">
        {pc.first && <div><dt>Buy first</dt><dd>{pc.first}</dd></div>}
        {pc.next && <div><dt>Buy next</dt><dd>{pc.next}</dd></div>}
        {pc.keep && <div className="keep"><dt>Keep</dt><dd>{pc.keep}</dd></div>}
      </dl>
      {items.length > 0 && (
        <>
          <ul className="upgrades">
            {items.map((i) => (
              <li key={i.cat}><span><small>{CATS[i.cat]?.t}</small><b>{i.name}</b>{i.shop && <span className="from-shop">From {i.shop}</span>}</span><b className="mono">{partPrice(i.name, i.price)}</b></li>
            ))}
            <li className="sum"><b>All upgrades</b><b className="mono">{mvr(sum)}</b></li>
          </ul>
          <p className="fine">Prices are from the day we replied. We confirm them with you before you pay.</p>
          {pc.status === "Wanted"
            ? <p role="status"><b>Got it.</b> MoboMV will contact you about these upgrades.</p>
            : <button type="button" className="btn primary solid big" disabled={busy || preview} onClick={yes}>{busy ? "Sending…" : "I want these upgrades"}</button>}
        </>
      )}
      {msg && <p role="alert" className="warn">{msg}</p>}
    </article>
  );
}
