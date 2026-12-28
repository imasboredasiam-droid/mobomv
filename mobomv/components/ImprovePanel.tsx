"use client";
import { useEffect, useState, type FormEvent } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { getMyPcs, sendPc, shrinkShot, USES, type Improve } from "@/lib/improve";
import AuthPanel from "./AuthPanel";
import ImproveReply from "./ImproveReply";

/** The Improve my PC page: sign in, send your PC, and read the replies. */
export default function ImprovePanel() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!auth);
  const [pcs, setPcs] = useState<Improve[]>([]);
  const [use, setUse] = useState<string>(USES[0]);
  const [photo, setPhoto] = useState("");
  const [rank, setRank] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);

  const load = () => getMyPcs().then(setPcs).catch(() => setMsg("Your earlier PCs could not load. Refresh the page to try again."));
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (next) => { setUser(next); setReady(true); if (next) load(); else setPcs([]); });
  }, []);

  async function pick(file?: File) {
    setMsg(""); setPhoto("");
    if (!file) return;
    try { setPhoto(await shrinkShot(file)); }
    catch { setMsg("That picture could not be opened. Try a normal screenshot or a JPG photo."); }
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, d = new FormData(form), specs = String(d.get("specs")).trim();
    if (!photo && !specs) return setMsg("Add a screenshot, or type your parts.");
    const budget = Number(String(d.get("budget")).replace(/[^\d.]/g, ""));
    if (!(budget > 0 && budget <= 1_000_000)) return setMsg("Type your budget as a number, like 3000.");
    setBusy(true); setMsg("");
    try {
      await sendPc({ specs, use, budget: Math.round(budget), phone: String(d.get("phone")).trim(), rank, ...(rank && { username: String(d.get("username")).trim() }) }, photo);
      form.reset(); setPhoto(""); setUse(USES[0]); setRank(false); setSent(true);
      await load();
    } catch { setMsg("Your PC could not be sent. Check your connection and try again."); }
    finally { setBusy(false); }
  }

  return (
    <>
      {pcs.length > 0 && (
        <section className="card extra-wide">
          <h2 className="big-h">Your PCs</h2>
          {pcs.map((pc) => <ImproveReply key={pc.id} pc={pc} onChange={load} />)}
        </section>
      )}
      <div className="improve">
        <section className="card">
          <h1>Improve my PC</h1>
          <p className="improve-lead">Send us what you have. We&apos;ll check it ourselves and tell you what to upgrade first. It&apos;s free.</p>
          {!ready && <p role="status">Loading…</p>}
          {ready && !user && <><p><b>Sign in first, so we can send you the reply.</b></p><AuthPanel /></>}
          {user && sent && (
            <div className="sent" role="status">
              <h2>Got it!</h2>
              <p>Your PC is with the MoboMV team. The reply will show up on this page.</p>
              <button type="button" className="btn" onClick={() => setSent(false)}>Send another PC</button>
            </div>
          )}
          {user && !sent && (
            <form onSubmit={submit}>
              <label className="drop">Screenshot of your specs, or a photo of your PC
                <input type="file" accept="image/*" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {photo && <img className="shot" src={photo} alt="The picture you picked" />}
              <p className="field-help">On Windows, open Task Manager, then Performance, and take a screenshot. Check that it shows nothing private.</p>
              <label>Or type your parts<textarea name="specs" maxLength={500} placeholder="Processor, graphics card, memory, storage" /></label>
              <fieldset className="uses">
                <legend>What is it for?</legend>
                {USES.map((u) => <button key={u} type="button" className="btn" aria-pressed={use === u} onClick={() => setUse(u)}>{u}</button>)}
              </fieldset>
              <div className="pick-grid">
                <label>Upgrade budget (MVR)<input name="budget" inputMode="numeric" required maxLength={12} placeholder="3000" /></label>
                <label>WhatsApp or Viber number<input name="phone" type="tel" required maxLength={20} placeholder="Only MoboMV sees this" /></label>
              </div>
              <label className="rank-tick"><input type="checkbox" checked={rank} onChange={(e) => setRank(e.target.checked)} /><span><b>Put my PC on the Maldives rankings</b>We make a 3D version of your PC. People see your username, your parts and your results, never your number or email.</span></label>
              {rank && <label>Username for the rankings<input name="username" required maxLength={24} placeholder="Not your full name" /></label>}
              <button className="btn primary solid big" type="submit" disabled={busy}>{busy ? "Sending…" : "Send my PC"}</button>
            </form>
          )}
          {msg && <p role="alert" className="warn">{msg}</p>}
        </section>

        <aside className="card get-back">
          <img src="/improve.jpg" alt="A PC with a wood side panel, in 3D" width={1300} height={800} />
          <div>
            <h2>What you get back</h2>
            <p>An example reply:</p>
            <dl className="advice">
              <div><dt>Buy first</dt><dd>More memory. You have one 8 GB stick, so add a matching second one.</dd></div>
              <div><dt>Buy next</dt><dd>A newer graphics card, once you&apos;ve saved a bit more.</dd></div>
              <div className="keep"><dt>Keep</dt><dd>Your processor and case are still fine.</dd></div>
            </dl>
            <p>You also see your PC in 3D before and after the upgrade, with a price for each part.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
