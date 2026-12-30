"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import SiteHeader from "@/components/SiteHeader";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { CASE_COLORS, CATS, check, mvr, onSale, partPrice, startSel, total, type Cat, type Sel } from "@/lib/parts";
import { useParts } from "@/lib/partsStore";
import { addPrebuilt, getPrebuilts, removePrebuilt, shownPrice, updatePrebuilt, type Prebuilt } from "@/lib/prebuilts";

type Form = { name: string; label: string; note: string; price: string; order: string; sel: Sel };
const empty = (): Form => ({ name: "", label: "", note: "", price: "", order: "1", sel: startSel() });

export default function ReadyBuildsAdmin() {
  const { state } = useParts();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [builds, setBuilds] = useState<Prebuilt[]>([]);
  const [form, setForm] = useState<Form>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) getPrebuilts().then(setBuilds).catch(() => setStatus("Could not load. Publish the new Firestore rules."));
    });
  }, []);

  // Start with parts that are still sold, once the list has loaded.
  useEffect(() => { if (state === "ready") setForm((f) => (f.name ? f : empty())); }, [state]);

  const set = (k: keyof Omit<Form, "sel">) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const problems = check(form.sel).list.filter((x) => !x.ok);
  const autoTotal = total(form.sel);
  const typed = Math.round(Number(form.price)) || 0;
  const profit = (price: number, parts: number) => (price < parts ? `you lose ${mvr(parts - price)}` : `you keep ${mvr(price - parts)}`);

  function edit(b: Prebuilt) {
    setEditing(b.id);
    setForm({ name: b.name, label: b.label, note: b.note, price: b.price == null ? "" : String(b.price), order: String(b.order), sel: b.selections });
    setStatus(`Editing ${b.name}.`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function reset() { setEditing(null); setForm(empty()); }

  async function run(action: () => Promise<unknown>, done: string) {
    setStatus("Working…");
    try { await action(); setBuilds(await getPrebuilts()); setStatus(done); }
    catch { setStatus("That did not work. Check that the new Firestore rules are published."); }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) return setStatus("Give the build a name.");
    const price = form.price.trim() === "" ? null : Math.round(Number(form.price));
    if (price !== null && (!Number.isFinite(price) || price <= 0)) return setStatus("Price must be a number, or leave it empty.");
    const input = { name, label: form.label.trim(), note: form.note.trim(), price, order: Math.round(Number(form.order) || 0), selections: form.sel };
    run(() => editing ? updatePrebuilt(editing, input) : addPrebuilt(input), editing ? "Build saved." : "Build added to the homepage.").then(reset);
  }

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card wide">
          <h1>Ready-made builds</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && (
            <>
              <p className="fine">These show on the homepage under &ldquo;Your builds in action&rdquo;. &ldquo;View build&rdquo; opens them in the builder.</p>
              <p><Link href="/admin/paste" className="btn primary">Paste a whole build</Link></p>
              <form className="subcard" onSubmit={submit}>
                <h2>{editing ? "Edit build" : "Add a build"}</h2>
                <label>Name<input maxLength={60} value={form.name} onChange={set("name")} placeholder="e.g. Budget 1080p gamer" /></label>
                <label>Price group tag<input maxLength={30} value={form.label} onChange={set("label")} placeholder="e.g. Under MVR 12k" /></label>
                <label>Short note (optional)<input maxLength={120} value={form.note} onChange={set("note")} placeholder="e.g. Great for Valorant and Fortnite" /></label>
                <div className="pick-grid">
                  {(Object.keys(CATS) as Cat[]).map((c) => (
                    <label key={c}>{CATS[c].t}
                      <select value={form.sel[c]} onChange={(e) => setForm({ ...form, sel: { ...form.sel, [c]: e.target.value } })}>
                        {onSale(c, form.sel[c]).map((o) => <option key={o.id} value={o.id}>{o.n} — {partPrice(o.n, o.p)}</option>)}
                      </select>
                    </label>
                  ))}
                  <label>Case colour
                    <select value={form.sel.color ?? "black"} onChange={(e) => setForm({ ...form, sel: { ...form.sel, color: e.target.value } })}>
                      {CASE_COLORS.map((k) => <option key={k.id} value={k.id}>{k.n}</option>)}
                    </select>
                  </label>
                </div>
                {problems.length > 0 && (
                  <p className="warn" role="alert"><b>Problems with these parts:</b> {problems.map((p) => p.title).join(", ")}. Fix it before you save.</p>
                )}
                <label>Your price in MVR (optional)
                  <input inputMode="numeric" value={form.price} onChange={set("price")} placeholder={`Empty = parts added up (${mvr(autoTotal)})`} />
                  {typed > 0 && <small className="field-help">The parts add up to {mvr(autoTotal)}, so {profit(typed, autoTotal)}.</small>}
                </label>
                <label>Order on the homepage (1 shows first)<input inputMode="numeric" value={form.order} onChange={set("order")} /></label>
                <div className="row-actions">
                  <button className="btn primary" type="submit" disabled={problems.length > 0}>{editing ? "Save changes" : "Add build"}</button>
                  {editing && <button className="btn" type="button" onClick={reset}>Cancel</button>}
                </div>
              </form>
              {status && <p role="status">{status}</p>}

              <h2>On the homepage</h2>
              {!builds.length && <p className="fine">No builds yet.</p>}
              {builds.map((b) => (
                <div key={b.id} className="subcard">
                  <b>{b.name}</b> {b.label && <span className="ready-tag">{b.label}</span>}
                  <p>{mvr(shownPrice(b))} {b.price == null ? "(parts added up)" : `(your price; parts add up to ${mvr(total(b.selections))}, so ${profit(b.price, total(b.selections))})`}</p>
                  <div className="row-actions">
                    <button className="btn" type="button" onClick={() => edit(b)}>Edit</button>
                    <Link className="btn" href={`/admin/photos?build=${encodeURIComponent(b.id)}`}>Pictures</Link>
                    <Link className="btn" href={`/builder?ready=${encodeURIComponent(b.id)}`}>View in builder</Link>
                    <button className="btn" type="button" onClick={() => { if (window.confirm(`Remove ${b.name} from the homepage?`)) run(() => removePrebuilt(b.id), "Build removed."); }}>Remove</button>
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
