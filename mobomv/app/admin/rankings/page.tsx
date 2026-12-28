"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import AppIcon from "@/components/AppIcon";
import ChipLoader from "@/components/ChipLoader";
import RankBoards from "@/components/RankBoards";
import MemberFee from "@/components/MemberFee";
import PartPicks from "@/components/PartPicks";
import SiteHeader from "@/components/SiteHeader";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { getAllPcs, type Improve } from "@/lib/improve";
import { check, mvr, startSel, toSel, type Sel } from "@/lib/parts";
import { oneLine, type Board, type Ranked } from "@/lib/rankBoard";
import { addRanked, editRanked, getBoards, getRanked, newId, rankingsOpen, removeRanked, saveBoards, setRankingsOpen, type RankedInput } from "@/lib/rankings";
import { rankShot } from "@/lib/rankShot";
import { payCode } from "@/lib/memberFee";
import { confirmMember, getMembers, removeMember, saveFee, type Member } from "@/lib/members";
import { phone } from "@/lib/phone";
import { allowBuild, getPhotos, getWaiting, refuseBuild, startBuilding, type Submission } from "@/lib/submissions";
const Scene = dynamic(() => import("@/components/Scene"), { ssr: false, loading: () => <ChipLoader /> });

type Form = { id: string; isNew: boolean; name: string; parts: string; score: string; price: string; founding: boolean; verified: boolean; cats: string[]; sel: Sel; sent?: boolean; payer?: Member; phone?: string };
const number = (s: string) => { const n = Math.round(Number(s.replace(/[^\d.]/g, ""))); return s.trim() && n > 0 ? n : null; };

function Editor({ start, boards, onSave, onCancel }: { start: Form; boards: Board[]; onSave: (f: Form, d: RankedInput) => Promise<void>; onCancel: () => void }) {
  const [f, setF] = useState(start), [msg, setMsg] = useState("");
  const shot = useRef<(() => HTMLCanvasElement) | null>(null);
  const ready = useCallback((take: () => HTMLCanvasElement) => { shot.current = take; }, []);
  const problems = check(f.sel).list.filter((x) => !x.ok);
  const limits = boards.filter((b) => b.max !== null), picks = boards.filter((b) => b.pick);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!shot.current) return setMsg("Wait until the 3D PC has loaded, then save.");
    const img = rankShot(shot.current());
    await onSave(f, { name: f.name.trim(), parts: f.parts.trim(), score: number(f.score), price: number(f.price), founding: f.founding, verified: f.verified, cats: f.cats, sel: f.sel, img });
  }
  return (
    <form className="subcard" onSubmit={submit}>
      <h2>{start.sent ? `Build ${start.name} in 3D` : start.isNew ? "Add a PC" : `Change ${start.name}`}</h2>
      {start.payer && <p className="warn"><b>You have not confirmed their {mvr(start.payer.fee)} yet.</b> Look for the money in your bank app first, because a slip can be faked. Allowing this build also makes them a member.</p>}
      {start.sent && <><p>Check the paper in the first photo: it should have their username and a recent date.</p><Photos id={start.id} now /></>}
      <div className="photo-tool">
        <div>
          <label>Username (everyone sees this)<input required maxLength={24} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Their real parts, one on each line<textarea required maxLength={300} rows={5} value={f.parts} onChange={(e) => setF({ ...f, parts: e.target.value })} placeholder={"Ryzen 5 5600\nRTX 4060\n16 GB memory"} /></label>
          <label>Benchmark points (empty until they send proof)<input inputMode="numeric" value={f.score} onChange={(e) => setF({ ...f, score: e.target.value })} /></label>
          <label>What the PC costs in MVR (optional)<input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
          {limits.length > 0 && <p className="field-help">Price limits: {limits.map((b) => `${b.name} up to ${mvr(b.max!)}`).join(", ")}.</p>}
          <label className="check-line"><input type="checkbox" checked={f.founding} onChange={(e) => setF({ ...f, founding: e.target.checked })} /> Founding builder badge</label>
          <label className="check-line"><input type="checkbox" checked={f.verified} onChange={(e) => setF({ ...f, verified: e.target.checked })} /> Verified member check mark</label>
          {picks.length > 0 && (
            <fieldset><legend>Also put it in</legend>
              {picks.map((b) => <label key={b.id} className="check-line"><input type="checkbox" checked={f.cats.includes(b.id)} onChange={(e) => setF({ ...f, cats: e.target.checked ? [...f.cats, b.id] : f.cats.filter((c) => c !== b.id) })} /> {b.name}</label>)}
            </fieldset>
          )}
        </div>
        <div className="photo-side">
          <div className="hero-3d frame"><Scene sel={f.sel} page onReady={ready} /></div>
          <p className="field-help" style={{ marginTop: 8 }}>Turn the PC the way you like. The picture for the list is taken when you save.</p>
        </div>
      </div>
      <h3>The closest parts for the 3D</h3>
      <div className="pick-grid"><PartPicks sel={f.sel} onPick={(k, id) => setF({ ...f, sel: { ...f.sel, [k]: id } })} /></div>
      {problems.length > 0 && <p role="alert" className="warn"><b>These don&apos;t fit together:</b> {problems.map((p) => p.text).join(". ")}. They turn yellow in 3D, so pick others before you save.</p>}
      {msg && <p role="alert" className="warn">{msg}</p>}
      <div className="row-actions"><button type="submit" className="btn primary" disabled={problems.length > 0}>{start.sent ? "Put it on the ranks" : start.isNew ? "Add to the rankings" : "Save changes"}</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

/** The two photos they sent. now: load them straight away. */
function Photos({ id, now = false }: { id: string; now?: boolean }) {
  const [imgs, setImgs] = useState<string[]>([]), [msg, setMsg] = useState("");
  const open = useCallback(() => { setMsg("Loading…"); getPhotos(id).then((p) => { setImgs(p); setMsg(p.length ? "" : "No photos found."); }).catch(() => setMsg("The photos could not load.")); }, [id]);
  useEffect(() => { if (now) open(); }, [now, open]);
  if (imgs.length) return <div className="pictures">{imgs.map((src, i) => <a key={i} href={src} target="_blank" rel="noopener noreferrer" onClick={(e) => { e.preventDefault(); const w = window.open(); if (w) { const big = w.document.createElement("img"); big.src = src; w.document.body.append(big); } }}><img src={src} alt={i ? "The inside of their PC" : "Their whole PC with the paper"} /></a>)}</div>;
  return <p>{!now && <button type="button" className="btn" onClick={open}>Show their photos</button>} {msg}</p>;
}

export default function AdminRankings() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [on, setOn] = useState<boolean | null>(null);
  const [pcs, setPcs] = useState<Ranked[]>([]), [asked, setAsked] = useState<Improve[]>([]);
  const [boards, setBoards] = useState<Board[]>([]), [subs, setSubs] = useState<Submission[]>([]), [members, setMembers] = useState<Member[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [msg, setMsg] = useState(""), [tell, setTell] = useState<{ phone: string; text: string } | null>(null); // a message to send them, after you decide
  const top = useRef<HTMLDivElement>(null);
  const load = async () => { const [r, a, b, s, m] = await Promise.all([getRanked(), getAllPcs(), getBoards(), getWaiting(), getMembers()]); setMembers(m); setPcs(r); setAsked(a); setBoards(b); setSubs(s); };
  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) { load().catch(() => setMsg("Could not load. Publish the new Firestore rules.")); rankingsOpen().then(setOn).catch(() => setMsg("Could not load the switch. Refresh this page.")); }
    });
  }, []);
  async function run(action: () => Promise<unknown>, done: string) {
    setMsg("Working…"); setTell(null);
    try { await action(); await load(); setMsg(done); return true; }
    catch { setMsg("That did not work. Check that the new Firestore rules are published."); return false; }
  }
  const edit = (f: Form) => { setForm(f); setMsg(""); top.current?.scrollIntoView({ behavior: "smooth" }); };
  const blank = { isNew: true, verified: false, cats: [] as string[], score: "", price: "", founding: pcs.length < 50 };
  const unpaidList = members.filter((m) => m.status === "Waiting"), unpaid = (uid: string) => unpaidList.find((m) => m.id === uid);
  const waiting = asked.filter((a) => a.rank && !pcs.some((p) => p.id === a.id));

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card extra-wide">
          <h1>Rankings</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && (
            <>
              <div className="subcard">
                <h2>Show the rankings on the site</h2>
                <p>While this is off, only admins can open the page. Turning it on adds Rankings to the menu and the top three PCs to the homepage.</p>
                <button type="button" role="switch" className="switch" aria-checked={!!on} aria-label="Show the rankings on the site" disabled={on === null} onClick={() => run(async () => { await setRankingsOpen(!on); setOn(!on); }, on ? "The rankings are hidden." : "The rankings are open to everyone.")}><i aria-hidden="true" />{on === null ? "Loading…" : on ? "On" : "Off"}</button>
                <p><a href="/rankings" target="_blank" rel="noopener">Open the rankings page</a></p>
              </div>
              <div ref={top} />
              <div role="status" className={msg ? "note-bar" : undefined}>{msg}
                {tell && <span className="tell"><a className="btn" href={`https://wa.me/${phone(tell.phone)}?text=${encodeURIComponent(tell.text)}`} target="_blank" rel="noopener noreferrer"><AppIcon app="whatsapp" />Tell them on WhatsApp</a><a className="btn" href={`viber://chat?number=%2B${phone(tell.phone)}`}><AppIcon app="viber" />Viber</a></span>}
              </div>
              {form
                ? <Editor key={form.id} start={form} boards={boards} onCancel={() => setForm(null)} onSave={async (f, d) => { if (await run(() => (f.sent ? allowBuild(f.id, d, f.payer?.id) : f.isNew ? addRanked(f.id, d) : editRanked(f.id, d)), `${d.name} is on the rankings.`)) { setForm(null); if (f.phone) setTell({ phone: f.phone, text: `Hi ${d.name}! We built your PC in 3D, and it is on the Maldives rankings: ${window.location.origin}/rankings?pc=${f.id}` }); } }} />
                : <button type="button" className="btn primary" onClick={() => edit({ ...blank, id: newId(), name: "", parts: "", sel: startSel() })}>Add a PC yourself</button>}

              <h2>Builds waiting for you ({subs.length})</h2>
              {!subs.length && <p>No new builds. When a member sends photos of their PC, they show up here and you get a Telegram alert.</p>}
              {subs.map((s) => (
                <div key={s.id} className="subcard">
                  <p><b>{s.name}</b>{s.price !== null && `, cost ${mvr(s.price)}`}{s.status === "Building" && <> <span className="ready-tag">Being built in 3D</span></>}{unpaid(s.userId) && <> <span className="ready-tag">Not paid yet</span></>}</p>
                  <p>{s.email}, {s.phone}</p>
                  <p className="their-words">{s.parts}</p>
                  {s.hasPhoto && <Photos id={s.id} />}
                  <div className="row-actions">
                    <button type="button" className="btn primary" onClick={() => { edit({ ...blank, id: s.id, name: s.name, parts: s.parts, price: s.price === null ? "" : String(s.price), sel: startSel(), verified: true, sent: true, payer: unpaid(s.userId), phone: s.phone }); if (s.status === "Waiting") startBuilding(s.id).then(load).catch(() => {}); }}>Build it in 3D</button>
                    <button type="button" className="btn" onClick={() => { const why = window.prompt(`Why can't ${s.name} be added? They will read this.`); if (why !== null) run(() => refuseBuild(s.id, why.trim().slice(0, 200)), `${s.name} was not added.`).then((ok) => { if (ok && form?.id === s.id) setForm(null); }); }}>Don&apos;t allow</button>
                    <a className="btn" href={`https://wa.me/${phone(s.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <a className="btn" href={`viber://chat?number=%2B${phone(s.phone)}`}>Viber</a>
                  </div>
                </div>
              ))}

              <h2>Members ({members.length - unpaidList.length})</h2>
              {unpaidList.length > 0 && <p><b>{unpaidList.length} waiting for you to confirm the payment.</b> Find their code in the remarks in your BML app. Confirm only when the code and the money are there, because a slip can be faked.</p>}
              {unpaidList.map((m) => (
                <div key={m.id} className="subcard">
                  <p><b>{m.name}</b> <span className="ready-tag">{mvr(m.fee)}</span>{m.sentSlip && <> <span className="ready-tag">Pressed send slip</span></>}</p>
                  <p>Look for this code: <b className="mono pay-find">{payCode(m.id)}</b></p>
                  <p>{m.email}, {m.phone}</p>
                  <div className="row-actions">
                    <button type="button" className="btn primary" onClick={() => { if (window.confirm(`Did you see ${mvr(m.fee)} with the code ${payCode(m.id)} in your BML app?`)) run(() => confirmMember(m.id), `${m.name} is a verified member now.`).then((ok) => { if (ok) setTell({ phone: m.phone, text: `Hi ${m.name}! We got your payment. You are a verified MoboMV member now. Send us photos of your PC here: ${window.location.origin}/rankings/submit` }); }); }}>I see the money, verify them</button>
                    <a className="btn" href={`https://wa.me/${phone(m.phone)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <button type="button" className="btn" onClick={() => { if (window.confirm(`Remove ${m.name}? They can join again later.`)) run(() => removeMember(m.id), `${m.name} is removed.`); }}>Remove</button>
                  </div>
                </div>
              ))}
              {members.length > unpaidList.length && (
                <details><summary>See all members</summary>
                  {members.filter((m) => m.status === "Active").map((m) => (
                    <div key={m.id} className="board-row"><div><b>{m.name}</b><span>{m.email}, {m.phone}. {m.fee ? `Paid ${mvr(m.fee)}` : "Joined for free"}</span></div>
                      <div className="row-actions"><button type="button" className="btn" onClick={() => { if (window.confirm(`Remove ${m.name} as a member? Their PCs stay on the rankings.`)) run(() => removeMember(m.id), `${m.name} is removed.`); }}>Remove</button></div></div>
                  ))}
                </details>
              )}

              {waiting.length > 0 && <h2>Ticked the box on Improve my PC ({waiting.length})</h2>}
              {waiting.map((a) => (
                <div key={a.id} className="subcard">
                  <p><b>{a.username || "No username"}</b>, {a.email}, {a.phone}</p>
                  {a.specs && <p className="their-words">{a.specs}</p>}
                  {a.hasPhoto && <p>They sent a picture. See it in <Link href="/admin/improve">Improve my PC</Link>.</p>}
                  <button type="button" className="btn" onClick={() => edit({ ...blank, id: a.id, name: a.username ?? "", parts: a.specs, sel: a.now ? toSel(a.now) : startSel() })}>Add to the rankings</button>
                </div>
              ))}

              {boards.length > 0 && <RankBoards boards={boards} pcs={pcs} onSave={(b, done) => run(() => saveBoards(b), done)} />}
              <MemberFee onSave={(f, done) => run(() => saveFee(f), done)} />
              <h2>On the rankings ({pcs.length})</h2>
              {pcs.map((p) => (
                <div key={p.id} className="subcard rank-row">
                  <img src={p.img} alt="" width={800} height={600} />
                  <div><b>{p.name}</b><span>{oneLine(p.parts)}</span><span>{[`${p.votes} votes`, p.score !== null && `${p.score} points`, p.price !== null && mvr(p.price)].filter(Boolean).join(", ")}</span></div>
                  <div className="row-actions">
                    <button type="button" className="btn" onClick={() => edit({ id: p.id, isNew: false, name: p.name, parts: p.parts, score: p.score === null ? "" : String(p.score), price: p.price === null ? "" : String(p.price), founding: p.founding, verified: p.verified, cats: p.cats, sel: p.sel })}>Change</button>
                    <button type="button" className="btn" onClick={() => { if (window.confirm(`Take ${p.name} off the rankings? Their votes are deleted too.`)) run(() => removeRanked(p.id), "Taken off the rankings."); }}>Remove</button>
                  </div>
                </div>
              ))}
            </>
          )}
        </section>
      </main>
    </>
  );
}
