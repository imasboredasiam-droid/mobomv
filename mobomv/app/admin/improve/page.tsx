"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import ImproveReply from "@/components/ImproveReply";
import SiteHeader from "@/components/SiteHeader";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { getAllPcs, getPhoto, removePc, sendReply, type Improve, type Reply } from "@/lib/improve";
import { CASE_COLORS, CATS, check, mvr, onSale, startSel, toSel, upgrades, type Cat, type Sel } from "@/lib/parts";
import { phone } from "@/lib/phone";

function Pick({ sel, onPick }: { sel: Sel; onPick: (key: Cat | "color", id: string) => void }) {
  return (
    <>
      {(Object.keys(CATS) as Cat[]).map((c) => (
        <label key={c}>{CATS[c].t}
          <select value={sel[c]} onChange={(e) => onPick(c, e.target.value)}>
            {onSale(c, sel[c]).map((o) => <option key={o.id} value={o.id}>{o.n}, {mvr(o.p)}</option>)}
          </select>
        </label>
      ))}
      <label>Case colour
        <select value={sel.color ?? "black"} onChange={(e) => onPick("color", e.target.value)}>
          {CASE_COLORS.map((k) => <option key={k.id} value={k.id}>{k.n}</option>)}
        </select>
      </label>
    </>
  );
}

function Editor({ pc, onSend }: { pc: Improve; onSend: (r: Reply) => Promise<void> }) {
  const [r, setR] = useState<Reply>(() => {
    const now = pc.now ? toSel(pc.now) : startSel();
    return { first: pc.first ?? "", next: pc.next ?? "", keep: pc.keep ?? "", now, after: pc.after ? toSel(pc.after) : now };
  });
  const [look, setLook] = useState(false);
  const items = upgrades(r.now, r.after), sum = items.reduce((t, i) => t + i.price, 0);
  const problems = check(r.after).list.filter((x) => !x.ok);
  const words = (k: "first" | "next" | "keep") => ({ maxLength: 300, value: r[k], onChange: (e: { target: { value: string } }) => setR({ ...r, [k]: e.target.value }) });
  // Changing a part they have now also changes it in "after", unless you already picked an upgrade for it.
  const pickNow = (k: Cat | "color", id: string) => setR({ ...r, now: { ...r.now, [k]: id }, after: r.after[k] === r.now[k] ? { ...r.after, [k]: id } : r.after });
  const pickAfter = (k: Cat | "color", id: string) => setR({ ...r, after: { ...r.after, [k]: id } });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (problems.length && !window.confirm("These parts may not fit together. Send the reply anyway?")) return;
    onSend(r);
  }
  return (
    <form onSubmit={submit}>
      <label>Buy first<textarea required {...words("first")} placeholder="The one upgrade that helps most, and why" /></label>
      <label>Buy next (optional)<textarea {...words("next")} /></label>
      <label>Keep (optional)<textarea {...words("keep")} placeholder="Parts that are still fine" /></label>
      <div className="two-picks">
        <fieldset><legend>Their PC now</legend><p className="field-help">Not on the list? Pick the closest one. This is only for the 3D picture.</p><Pick sel={r.now} onPick={pickNow} /></fieldset>
        <fieldset><legend>After the upgrade</legend><p className="field-help">Change only the parts they should buy. Those are the ones with a price.</p><Pick sel={r.after} onPick={pickAfter} /></fieldset>
      </div>
      <p><b>{items.length ? `They will see: ${items.map((i) => i.name).join(", ")}. Total ${mvr(sum)}` : "No parts picked to buy yet, so they will only see your words."}</b></p>
      {sum > pc.budget && <p className="warn">This is {mvr(sum - pc.budget)} over their budget of {mvr(pc.budget)}.</p>}
      {problems.length > 0 && <p className="warn" role="alert"><b>These may not fit together:</b> {problems.map((p) => p.text).join(". ")}.</p>}
      <div className="row-actions">
        <button className="btn primary" type="submit">{pc.status === "Waiting" ? "Send reply" : "Send the new reply"}</button>
        <button className="btn" type="button" onClick={() => setLook(!look)}>{look ? "Hide preview" : "See what they get"}</button>
      </div>
      {look && <ImproveReply preview pc={{ ...pc, ...r, items, status: "Answered" }} />}
    </form>
  );
}

function Shot({ id }: { id: string }) {
  const [img, setImg] = useState(""), [msg, setMsg] = useState("");
  const open = () => { setMsg("Loading…"); getPhoto(id).then((i) => { setImg(i); setMsg(i ? "" : "No picture found."); }).catch(() => setMsg("The picture could not load.")); };
  if (img) return <img className="shot full" src={img} alt="Their screenshot" />;
  return <p><button type="button" className="btn" onClick={open}>Show their picture</button> {msg}</p>;
}

const TITLES = { Wanted: "Said yes to the upgrades", Waiting: "Waiting for your reply", Answered: "Answered" } as const;

export default function AdminImprove() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [pcs, setPcs] = useState<Improve[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => setPcs(await getAllPcs());
  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) load().catch(() => setMsg("Could not load. Publish the new Firestore rules."));
    });
  }, []);
  async function run(action: () => Promise<unknown>, done: string) {
    setMsg("Working…");
    try { await action(); await load(); setMsg(done); }
    catch { setMsg("That did not work. Check that the new Firestore rules are published."); }
  }
  const message = (pc: Improve) => encodeURIComponent(pc.status === "Waiting"
    ? "Hi! This is MoboMV, about the PC you sent us."
    : `Hi! This is MoboMV. Your PC upgrade advice is ready: ${window.location.origin}/improve`);

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card extra-wide">
          <h1>Improve my PC</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          <p role="status">{msg}</p>
          {allowed && (Object.keys(TITLES) as (keyof typeof TITLES)[]).map((status) => {
            const some = pcs.filter((p) => p.status === status);
            return (
              <div key={status}>
                <h2>{TITLES[status]} ({some.length})</h2>
                {some.map((pc) => (
                  <div key={`${pc.id}${status}`} className="subcard">
                    <p><b>{pc.use}, budget {mvr(pc.budget)}</b>{pc.rank && <> <span className="ready-tag">Wants to be on the rankings</span></>}</p>
                    <p>{pc.email}, {pc.phone}</p>
                    {pc.specs && <p className="their-words">{pc.specs}</p>}
                    {pc.hasPhoto && <Shot id={pc.id} />}
                    {status === "Wanted" && !!pc.items?.length && <p>Wants: {pc.items.map((i) => `${i.name} (${mvr(i.price)}${i.shop ? `, ${i.shop}` : ""})`).join(", ")}</p>}
                    <div className="row-actions">
                      <a className="btn" href={`https://wa.me/${phone(pc.phone)}?text=${message(pc)}`} target="_blank" rel="noopener noreferrer">{status === "Answered" ? "Tell them on WhatsApp" : "WhatsApp"}</a>
                      <a className="btn" href={`viber://chat?number=%2B${phone(pc.phone)}`}>Viber</a>
                      <button type="button" className="btn" onClick={() => { if (window.confirm(`Delete the PC from ${pc.email}? This cannot be undone.`)) run(() => removePc(pc.id), "Deleted."); }}>Delete</button>
                    </div>
                    <details open={status === "Waiting" && some.length === 1}>
                      <summary>{status === "Waiting" ? "Write the reply" : "See or change the reply"}</summary>
                      <Editor pc={pc} onSend={(r) => run(() => sendReply(pc.id, r), "Reply sent. It is under Answered now. Tell them on WhatsApp or Viber, because the site does not message them by itself.")} />
                    </details>
                  </div>
                ))}
              </div>
            );
          })}
        </section>
      </main>
    </>
  );
}
