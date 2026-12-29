"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import ChipLoader from "@/components/ChipLoader";
import SiteHeader from "@/components/SiteHeader";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { CATS, partPrice, startSel, type Cat, type Part } from "@/lib/parts";
import { autoLine, emptyForm, FIELDS, isBuiltIn, toForm, toPart, type Field, type Form } from "@/lib/partForm";
import { isChanged, resetPart, savePart, useParts } from "@/lib/partsStore";
const Scene = dynamic(() => import("@/components/Scene"), { ssr: false, loading: () => <ChipLoader /> });

const cats = Object.keys(CATS) as Cat[];
const LINE: Record<Cat, string> = {
  cpu: "e.g. AM5, 8 cores, 120W", cooler: "", board: "", ram: "e.g. 2x16GB DDR5-6000", gpu: "", ssd: "e.g. 1TB NVMe M.2, PCIe 4.0", psu: "e.g. 850W Gold, ATX size", case: "",
};
const newId = () => "p" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join("");

function Ask({ x, form, set }: { x: Field; form: Form; set: (key: string, value: string) => void }) {
  const v = form[x.key] ?? "", help = x.help && <small className="field-help">{x.help}</small>;
  if (x.kind === "many") {
    const on = v.split(",").filter(Boolean);
    return (
      <fieldset className="pick-many"><legend>{x.label}</legend>
        {x.options.map(([o, name]) => <label key={o} className="check-line"><input type="checkbox" checked={on.includes(o)} onChange={(e) => set(x.key, x.options.map(([y]) => y).filter((y) => (y === o ? e.target.checked : on.includes(y))).join(","))} />{name}</label>)}
        {help}
      </fieldset>
    );
  }
  return (
    <label>{x.label}{x.kind === "number" && ` (${x.unit})`}{x.optional && " (optional)"}
      {x.kind === "choice" ? <select value={v} onChange={(e) => set(x.key, e.target.value)}>{x.options.map(([o, name]) => <option key={o} value={o}>{name}</option>)}</select>
        : <input value={v} inputMode={x.kind === "number" ? "decimal" : undefined} list={x.kind === "text" ? `list-${x.key}` : undefined} placeholder={x.kind === "text" ? `e.g. ${x.list[0]}` : undefined} onChange={(e) => set(x.key, e.target.value)} />}
      {x.kind === "text" && <datalist id={`list-${x.key}`}>{x.list.map((o) => <option key={o} value={o} />)}</datalist>}
      {help}
    </label>
  );
}

export default function PartsAdmin() {
  const { state } = useParts();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [cat, setCat] = useState<Cat>("cpu");
  const [form, setForm] = useState<Form>(emptyForm("cpu"));
  const [editing, setEditing] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ text: string; bad?: boolean; photo?: string }>({ text: "" });
  const top = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => setAllowed(user ? await isAdmin(user.uid).catch(() => false) : false));
  }, []);

  const parts = CATS[cat].o.filter((o) => o.id !== "none"), live = parts.filter((o) => !o.hidden), off = parts.filter((o) => o.hidden);
  const old = parts.find((o) => o.id === editing), now = toPart(cat, "new", { ...form, n: "x", p: "1", s: "" }).part;

  function open(c: Cat, part?: Part) {
    setCat(c); setEditing(part?.id ?? null); setForm(part ? toForm(c, part) : emptyForm(c)); setPreview(null); setStatus({ text: "" });
    if (part) top.current?.scrollIntoView({ block: "start" });
  }
  async function run(action: () => Promise<void>, text: string, photo?: string) {
    setBusy(true); setStatus({ text: "Working…" });
    try { await action(); setStatus({ text, photo }); return true; }
    catch { setStatus({ text: "That did not save. Check your internet, and that the new Firestore rules are published.", bad: true }); return false; }
    finally { setBusy(false); }
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    const id = editing ?? newId(), made = toPart(cat, id, form);
    if (!made.part) return setStatus({ text: made.error, bad: true });
    if (parts.some((o) => o.id !== id && o.n.toLowerCase() === made.part.n.toLowerCase())) return setStatus({ text: "There is already a part with this name. Edit that one instead.", bad: true });
    const part = old?.hidden ? { ...made.part, hidden: true } : made.part;
    if (await run(() => savePart(cat, part), `${part.n} ${editing ? "is saved." : "is now in the builder."}`, `${cat}:${id}`)) { setEditing(null); setForm({ ...emptyForm(cat), shop: editing ? "" : (form.shop ?? "") }); setPreview(id); } // the next part is often from the same shop
  }
  function takeOff(part: Part) {
    if (live.length < 2) return setStatus({ text: `The builder needs at least one part here. Add another ${CATS[cat].t.toLowerCase()} first.`, bad: true });
    if (window.confirm(`Take ${part.n} off the list? People can't pick it any more. You can put it back later.`)) run(() => savePart(cat, { ...part, hidden: true }), `${part.n} is off the list.`);
  }

  const shops = [...new Set(cats.flatMap((c) => CATS[c].o.map((o) => o.shop)).filter((s): s is string => !!s))].sort();

  const row = (part: Part) => (
    <li key={part.id} className="part-row">
      <span><b>{part.n}</b><small>{part.s}{part.shop && ` · From ${part.shop}`}</small></span>
      <b className="mono">{partPrice(part.n, part.p)}</b>
      <div className="row-actions">
        <button type="button" className="btn" disabled={busy} onClick={() => open(cat, part)}>Edit</button>
        <Link className="btn" href={`/admin/photos?part=${cat}:${part.id}`}>Photo</Link>
        <button type="button" className="btn" disabled={busy} aria-pressed={preview === part.id} onClick={() => setPreview(preview === part.id ? null : part.id)}>3D</button>
        {part.hidden ? <button type="button" className="btn" disabled={busy} onClick={() => run(() => savePart(cat, { ...part, hidden: undefined }), `${part.n} is back on the list.`)}>Put back</button>
          : <button type="button" className="btn" disabled={busy} onClick={() => takeOff(part)}>Remove</button>}
        {isBuiltIn(cat, part.id) && isChanged(cat, part.id) && <button type="button" className="btn" disabled={busy} onClick={() => { if (window.confirm(`Undo all your changes to ${part.n}?`)) run(() => resetPart(cat, part.id), `${part.n} is back to how it was.`); }}>Undo changes</button>}
      </div>
      {preview === part.id && <div className="hero-3d part-3d"><Scene sel={{ ...startSel(), [cat]: part.id }} /></div>}
    </li>
  );

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card wide">
          <h1>Parts and prices</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && state === "loading" && <p>Loading parts…</p>}
          {allowed && state === "failed" && <p className="warn" role="alert"><b>Your saved parts could not be loaded.</b> Publish the new Firestore rules, then reload this page.</p>}
          {allowed && state === "ready" && (
            <>
              <p>Add parts, change prices, or take parts off the list. Changes show in the builder the next time someone opens the site.</p>
              <div className="tabs" role="group" aria-label="Kind of part">
                {cats.map((c) => <button key={c} type="button" className="btn" aria-pressed={cat === c} onClick={() => open(c)}>{CATS[c].t}</button>)}
              </div>

              <form className="subcard" onSubmit={submit} ref={top}>
                <h2>{old ? `Edit ${old.n}` : `Add: ${CATS[cat].t.toLowerCase()}`}</h2>
                <div className="pick-grid">
                  <label>Name<input maxLength={60} value={form.n} onChange={(e) => setForm({ ...form, n: e.target.value })} placeholder="Brand and model" /></label>
                  <label>Price (MVR)<input inputMode="numeric" value={form.p} onChange={(e) => setForm({ ...form, p: e.target.value })} /><small className="field-help">Type 0 if it comes with another part. People then see &quot;Included&quot;.</small></label>
                  <label>Shop it comes from (optional)
                    <input maxLength={40} list="list-shops" value={form.shop ?? ""} onChange={(e) => setForm({ ...form, shop: e.target.value })} placeholder="Customers see this" />
                    <datalist id="list-shops">{shops.map((s) => <option key={s} value={s} />)}</datalist>
                  </label>
                  {FIELDS[cat].filter((x) => !x.when || x.when(form)).map((x) => <Ask key={x.key} x={x} form={form} set={(k, v) => setForm((f) => ({ ...f, [k]: v }))} />)}
                </div>
                <label>Short line under the name (optional)
                  <input maxLength={80} value={form.s} onChange={(e) => setForm({ ...form, s: e.target.value })} placeholder={LINE[cat] || (now ? `Empty = ${autoLine(cat, now)}` : "Empty = made from the specs")} />
                </label>
                <div className="row-actions">
                  <button className="btn primary" type="submit" disabled={busy}>{old ? "Save changes" : "Add part"}</button>
                  {old && <button className="btn" type="button" disabled={busy} onClick={() => open(cat)}>Cancel</button>}
                </div>
                {status.text && <p role="status" className={status.bad ? "warn" : undefined}>{status.text} {status.photo && <Link href={`/admin/photos?part=${status.photo}`}>Add its photo →</Link>}</p>}
              </form>

              <h2>{CATS[cat].t}: {live.length} on the list</h2>
              <ul className="part-rows">{live.map(row)}</ul>
              {off.length > 0 && <details><summary>Off the list ({off.length})</summary><ul className="part-rows">{off.map(row)}</ul></details>}
            </>
          )}
        </section>
      </main>
    </>
  );
}
