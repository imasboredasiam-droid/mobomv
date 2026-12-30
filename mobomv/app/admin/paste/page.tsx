"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import Ask from "@/components/Ask";
import ChipLoader from "@/components/ChipLoader";
import SiteHeader from "@/components/SiteHeader";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { autoLine, FIELDS } from "@/lib/partForm";
import { CASE_COLORS, CATS, check, mvr, partPrice, startSel, total, type Cat } from "@/lib/parts";
import { saveParts, tryParts, useParts } from "@/lib/partsStore";
import { changes, made, missing, partProblem, problems, readBuild, selOf, toSave, toText, yourPrice, type Pasted } from "@/lib/pasteBuild";
import { addPrebuilt, getPrebuilts, updatePrebuilt, type Prebuilt } from "@/lib/prebuilts";
const Scene = dynamic(() => import("@/components/Scene"), { ssr: false, loading: () => <ChipLoader /> });

const cats = Object.keys(CATS) as Cat[];
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function PasteAdmin() {
  const { state } = useParts();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [builds, setBuilds] = useState<Prebuilt[]>([]);
  const [text, setText] = useState("");
  const [now, setNow] = useState<Pasted | null>(null); // what the text says, with the changes you make below it
  const [open, setOpen] = useState<Cat[]>([]);         // parts whose answers are shown
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [done, setDone] = useState<{ id: string; name: string } | null>(null);

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) getPrebuilts().then(setBuilds).catch(() => setStatus({ text: "Your builds could not be loaded. Reload this page before you add one.", bad: true }));
    });
  }, []);
  useEffect(() => () => tryParts(), []); // parts that were not saved leave together with this page

  function show(next: Pasted | null) { tryParts(next ? toSave(next) : []); setNow(next); }
  function read(value: string) {
    tryParts(); // so the text is compared with your saved parts only
    const next = readBuild(value);
    setText(value); setDone(null); setStatus({ text: "" });
    setOpen(cats.filter((c) => next.parts[c] && missing(next.parts[c]).length > 0)); // these stay open while you type
    show(Object.keys(next.parts).length ? next : null);
  }
  function change(c: Cat, key: string, value: string) {
    const x = now!.parts[c]!;
    show({ ...now!, parts: { ...now!.parts, [c]: { ...x, form: { ...x.form, [key]: value }, guessed: x.guessed.filter((g) => g !== key) } } });
  }
  async function copy() {
    try { await navigator.clipboard.writeText(toText(now ?? undefined)); setStatus({ text: "Copied. Send it to Claude together with your parts, then paste the answer here." }); }
    catch { setStatus({ text: "This browser did not let the site copy. Try another browser.", bad: true }); }
  }

  const old = now && builds.find((b) => same(b.name, now.name)), todo = now ? problems(now) : [];
  const sel = now && selOf(now, startSel()), sum = sel ? total(sel) : 0, list = sel ? check(sel).list : [], bad = list.filter((x) => !x.ok), typed = (now && yourPrice(now)) || 0;
  const whole = !!now && cats.every((c) => !partProblem(now, c)); // before that, the 3D view and the sum would show parts that are not yours

  async function add() {
    if (!now || !sel || busy) return;
    const input = { name: now.name.trim(), label: now.label.trim(), note: now.note.trim(), price: typed || null, order: Math.round(Number(now.order)) || 0, selections: sel };
    setBusy(true); setStatus({ text: "Working…" });
    try {
      await saveParts(toSave(now));
      const id = old ? await updatePrebuilt(old.id, input).then(() => old.id) : await addPrebuilt(input);
      setBuilds([...builds.filter((b) => b.id !== id), { id, ...input }]);
      show(null); setText(""); setStatus({ text: "" }); setDone({ id, name: input.name });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch { setStatus({ text: "That did not save. Check your internet, then press the button again. Nothing is added twice.", bad: true }); }
    finally { setBusy(false); }
  }

  const row = (c: Cat) => {
    const x = now!.parts[c];
    if (!x) return null;
    const none = x.id === "none", { part } = none ? {} : made(x), gaps = missing(x), diff = changes(x), shown = !none && open.includes(c);
    const set = (key: string, value: string) => change(c, key, value);
    return (
      <li key={c} className="part-row">
        <span><b>{x.form.n || CATS[c].t}</b><small>{CATS[c].t}{part && ` · ${part.s}`}{part?.shop && ` · From ${part.shop}`}</small></span>
        <b className="mono">{none ? "" : part ? partPrice(part.n, part.p) : "Not ready"}</b>
        <div className="row-actions">{!none && <button type="button" className="btn" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((k) => k !== c) : [...open, c])}>{shown ? "Close" : "Change"}</button>}</div>
        {gaps.length > 0 && <p className="warn">The text does not say: {gaps.join(", ")}.</p>}
        {x.old && <p className="field-help">You already have this part, so it is not added again.{diff.length > 0 && ` This will change it in every build: ${diff.join(". ")}.`}</p>}
        {shown && (
          <div className="pick-grid">
            <label>Price (MVR)<input inputMode="numeric" value={x.form.p} onChange={(e) => set("p", e.target.value)} /></label>
            <label>Shop it comes from (optional)<input maxLength={40} value={x.form.shop ?? ""} onChange={(e) => set("shop", e.target.value)} placeholder="Customers see this" /></label>
            <label>Short line (optional)<input maxLength={80} value={x.form.s} onChange={(e) => set("s", e.target.value)} placeholder={part ? `Empty = ${autoLine(c, part)}` : ""} /></label>
            {FIELDS[c].filter((q) => !q.when || q.when(x.form)).map((q) => <Ask key={q.key} x={q} form={x.form} set={set} />)}
          </div>
        )}
      </li>
    );
  };
  const field = (key: "name" | "label" | "note" | "price" | "order", label: string, max: number, hint: string) => (
    <label>{label}<input maxLength={max} inputMode={key === "price" || key === "order" ? "numeric" : undefined} value={now![key]} placeholder={hint} onChange={(e) => show({ ...now!, [key]: e.target.value })} /></label>
  );

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card extra-wide">
          <h1>Paste a build</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && state === "loading" && <p>Loading parts…</p>}
          {allowed && state === "failed" && <p className="warn" role="alert"><b>Your saved parts could not be loaded.</b> Reload this page.</p>}
          {allowed && state === "ready" && (
            <>
              {done && (
                <div className="subcard" role="status">
                  <h2>{done.name} is on the homepage</h2>
                  <p>Only the pictures are left. A part shows the MoboMV look until it has one.</p>
                  <div className="row-actions">
                    <Link className="btn primary" href={`/admin/photos?build=${encodeURIComponent(done.id)}`}>Add the pictures</Link>
                    <Link className="btn" href={`/builder?ready=${encodeURIComponent(done.id)}`}>See it in the builder</Link>
                  </div>
                </div>
              )}
              <p>Paste the text of a whole PC. The site fills in every part with its price and sizes, and checks that it all fits. No text yet? Copy the form and send it to Claude with your parts.</p>
              <div className="row-actions"><button type="button" className="btn" onClick={copy}>{now && todo.length ? "Copy what is missing for Claude" : "Copy the form for Claude"}</button></div>
              <label className="paste-label">Paste it here
                <textarea className="paste-text" value={text} onChange={(e) => read(e.target.value)} spellCheck={false} placeholder={"BUILD\nName: …\nYour price: …\n\nCPU: …\nPrice: …"} />
              </label>
              {text.trim() && !now && <p className="warn" role="alert">No parts found in this text. Each part starts with a line like &ldquo;CPU: AMD Ryzen 5 7500F&rdquo;.</p>}
              {status.text && <p role="status" className={status.bad ? "warn" : undefined}>{status.text}</p>}

              {now && sel && (
                <div className="photo-tool">
                  <div className="photo-steps">
                    <h2>The build</h2>
                    <div className="pick-grid">
                      {field("name", "Name", 60, "e.g. Budget 1080p gamer")}
                      {field("label", "Price group tag", 30, "e.g. Under MVR 30k")}
                      {field("note", "Short note (optional)", 120, "e.g. Great for Valorant and Fortnite")}
                      {field("price", "Your price in MVR (optional)", 9, whole ? `Empty = ${mvr(sum)}` : "Empty = parts added up")}
                      {field("order", "Order on the homepage (1 shows first)", 4, "1")}
                      <label>Case colour<select value={now.color} onChange={(e) => show({ ...now, color: e.target.value })}>{CASE_COLORS.map((k) => <option key={k.id} value={k.id}>{k.n}</option>)}</select></label>
                    </div>
                    <h2>The parts</h2>
                    <ul className="part-rows">{cats.map(row)}</ul>
                    {now.skipped.length > 0 && <details><summary>Lines that were not used ({now.skipped.length})</summary><ul>{now.skipped.map((s, i) => <li key={i}>{s}</li>)}</ul></details>}
                  </div>
                  <div className="photo-side">
                    {whole && <div className="hero-3d frame"><Scene sel={sel} /></div>}
                    {todo.length > 0 ? (
                      <div className="warn" role="alert"><b>Before you can add it:</b><ul>{todo.map((t) => <li key={t}>{t}</li>)}</ul></div>
                    ) : (
                      <>
                        {bad.length > 0 ? <div className="warn" role="alert"><b>These parts don&rsquo;t fit together:</b><ul>{bad.map((x) => <li key={x.title}>{x.text}</li>)}</ul></div>
                          : <details open><summary>Everything fits</summary><ul>{list.map((x) => <li key={x.title}>{x.text}</li>)}</ul></details>}
                        <p>The parts add up to <b>{mvr(sum)}</b>{typed > 0 && <>, so {typed < sum ? <>you lose <b>{mvr(sum - typed)}</b></> : <>you keep <b>{mvr(typed - sum)}</b></>}</>}.</p>
                        {old && <p>You already have a build called {old.name}. This replaces it.</p>}
                      </>
                    )}
                    <div className="row-actions"><button type="button" className="btn primary big" disabled={busy || todo.length > 0 || bad.length > 0} onClick={add}>{busy ? "Working…" : old ? "Update the build" : "Add the build"}</button></div>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
