"use client";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import ChipLoader from "@/components/ChipLoader";
import RankBoards from "@/components/RankBoards";
import PartPicks from "@/components/PartPicks";
import SiteHeader from "@/components/SiteHeader";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { getAllPcs, type Improve } from "@/lib/improve";
import { check, mvr, startSel, toSel, type Sel } from "@/lib/parts";
import { oneLine, type Board, type Ranked } from "@/lib/rankBoard";
import { addRanked, editRanked, getBoards, getRanked, newId, rankingsOpen, removeRanked, saveBoards, setRankingsOpen, type RankedInput } from "@/lib/rankings";
import { rankShot } from "@/lib/rankShot";
const Scene = dynamic(() => import("@/components/Scene"), { ssr: false, loading: () => <ChipLoader /> });

type Form = { id: string; isNew: boolean; name: string; parts: string; score: string; price: string; founding: boolean; cats: string[]; sel: Sel };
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
    await onSave(f, { name: f.name.trim(), parts: f.parts.trim(), score: number(f.score), price: number(f.price), founding: f.founding, cats: f.cats, sel: f.sel, img });
  }
  return (
    <form className="subcard" onSubmit={submit}>
      <h2>{start.isNew ? "Add a PC" : `Change ${start.name}`}</h2>
      <div className="photo-tool">
        <div>
          <label>Username (everyone sees this)<input required maxLength={24} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
          <label>Their real parts, one on each line<textarea required maxLength={300} rows={5} value={f.parts} onChange={(e) => setF({ ...f, parts: e.target.value })} placeholder={"Ryzen 5 5600\nRTX 4060\n16 GB memory"} /></label>
          <label>Benchmark points (empty until they send proof)<input inputMode="numeric" value={f.score} onChange={(e) => setF({ ...f, score: e.target.value })} /></label>
          <label>What the PC costs in MVR (optional)<input inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
          {limits.length > 0 && <p className="field-help">Price limits: {limits.map((b) => `${b.name} up to ${mvr(b.max!)}`).join(", ")}.</p>}
          <label className="check-line"><input type="checkbox" checked={f.founding} onChange={(e) => setF({ ...f, founding: e.target.checked })} /> Founding builder badge</label>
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
      <div className="row-actions"><button type="submit" className="btn primary" disabled={problems.length > 0}>{start.isNew ? "Add to the rankings" : "Save changes"}</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

export default function AdminRankings() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [on, setOn] = useState<boolean | null>(null);
  const [pcs, setPcs] = useState<Ranked[]>([]), [asked, setAsked] = useState<Improve[]>([]);
  const [boards, setBoards] = useState<Board[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [msg, setMsg] = useState("");
  const top = useRef<HTMLDivElement>(null);
  const load = async () => { const [r, a, b] = await Promise.all([getRanked(), getAllPcs(), getBoards()]); setPcs(r); setAsked(a); setBoards(b); };
  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) { load().catch(() => setMsg("Could not load. Publish the new Firestore rules.")); rankingsOpen().then(setOn).catch(() => setMsg("Could not load the switch. Refresh this page.")); }
    });
  }, []);
  async function run(action: () => Promise<unknown>, done: string) {
    setMsg("Working…");
    try { await action(); await load(); setMsg(done); return true; }
    catch { setMsg("That did not work. Check that the new Firestore rules are published."); return false; }
  }
  const edit = (f: Form) => { setForm(f); setMsg(""); top.current?.scrollIntoView({ behavior: "smooth" }); };
  const blank = { isNew: true, cats: [] as string[], score: "", price: "", founding: pcs.length < 50 };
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
              {boards.length > 0 && <RankBoards boards={boards} pcs={pcs} onSave={(b, done) => run(() => saveBoards(b), done)} />}
              <div ref={top} />
              <p role="status">{msg}</p>
              {form
                ? <Editor key={form.id} start={form} boards={boards} onCancel={() => setForm(null)} onSave={async (f, d) => { if (await run(() => (f.isNew ? addRanked(f.id, d) : editRanked(f.id, d)), `${d.name} is on the rankings.`)) setForm(null); }} />
                : <button type="button" className="btn primary" onClick={() => edit({ ...blank, id: newId(), name: "", parts: "", sel: startSel() })}>Add a PC yourself</button>}

              <h2>Want to join ({waiting.length})</h2>
              {!waiting.length && <p>Nobody is waiting. People tick a box on Improve my PC to join.</p>}
              {waiting.map((a) => (
                <div key={a.id} className="subcard">
                  <p><b>{a.username || "No username"}</b>, {a.email}, {a.phone}</p>
                  {a.specs && <p className="their-words">{a.specs}</p>}
                  {a.hasPhoto && <p>They sent a picture. See it in <Link href="/admin/improve">Improve my PC</Link>.</p>}
                  <button type="button" className="btn" onClick={() => edit({ ...blank, id: a.id, name: a.username ?? "", parts: a.specs, sel: a.now ? toSel(a.now) : startSel() })}>Add to the rankings</button>
                </div>
              ))}

              <h2>On the rankings ({pcs.length})</h2>
              {pcs.map((p) => (
                <div key={p.id} className="subcard rank-row">
                  <img src={p.img} alt="" width={800} height={600} />
                  <div><b>{p.name}</b><span>{oneLine(p.parts)}</span><span>{[`${p.votes} votes`, p.score !== null && `${p.score} points`, p.price !== null && mvr(p.price)].filter(Boolean).join(", ")}</span></div>
                  <div className="row-actions">
                    <button type="button" className="btn" onClick={() => edit({ id: p.id, isNew: false, name: p.name, parts: p.parts, score: p.score === null ? "" : String(p.score), price: p.price === null ? "" : String(p.price), founding: p.founding, cats: p.cats, sel: p.sel })}>Change</button>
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
