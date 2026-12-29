"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import PhotoEditor from "@/components/PhotoEditor";
import SiteHeader from "@/components/SiteHeader";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { CATS, type Cat } from "@/lib/parts";
import type { PartPhoto } from "@/lib/pc3d/photo";
import { useParts } from "@/lib/partsStore";
import type { Photos } from "@/lib/pc3d/pc";
import { CASE_SIDES, getPhoto, nameOf, partOf, photoList, removePhoto, savePhoto, type PhotoCat } from "@/lib/photos";

const KINDS = Object.keys(CATS) as Cat[];

export default function PhotosAdmin() {
  const { state } = useParts(), loaded = state !== "loading";
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [cat, setCat] = useState<PhotoCat>("gpu");
  const [id, setId] = useState(CATS.gpu.o[0].id);
  const [done, setDone] = useState<string[]>([]);
  const [saved, setSaved] = useState<PartPhoto | null>(null);
  const [others, setOthers] = useState<Photos>();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) photoList().then(setDone);
    });
  }, []);
  // Opened from "Add photo" in Admin > Parts.
  useEffect(() => {
    if (!loaded) return;
    const [c, i] = (new URLSearchParams(window.location.search).get("part") ?? "").split(":"), kind = KINDS.find((k) => k === c);
    if (kind && i !== "none" && CATS[kind].o.some((o) => o.id === i)) { setCat(kind); setId(i); }
  }, [loaded]);
  useEffect(() => {
    if (!allowed || !loaded) return;
    let open = true;
    setReady(false);
    const sides = partOf(cat) === "case" ? CASE_SIDES.map((s) => s.cat) : [cat];
    Promise.all(sides.map((c) => getPhoto(c, id))).then((all) => {
      if (!open) return;
      setSaved(all[sides.indexOf(cat)]); setOthers(sides.length > 1 ? Object.fromEntries(sides.map((c, i) => [c, all[i]])) : undefined); setReady(true);
    });
    return () => { open = false; };
  }, [allowed, loaded, cat, id]);

  const kind = partOf(cat), part = CATS[kind].o.find((o) => o.id === id)!;
  function choose(value: string) { const [c, i] = value.split(":"); setCat(c as PhotoCat); setId(i); setStatus(""); }
  async function run(action: () => Promise<void>, photo: PartPhoto | null, text: string) {
    setBusy(true); setStatus("Working…");
    try { await action(); setSaved(photo); setDone(await photoList()); setStatus(text); }
    catch { setStatus("That did not work. Check that the new Firestore rules are published."); }
    finally { setBusy(false); }
  }

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card extra-wide">
          <h1>Part photos</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && !loaded && <p>Loading parts…</p>}
          {allowed && loaded && (
            <>
              <p>Is the part not in the list? <Link href="/admin/parts">Add it in Parts</Link> first.</p>
              <p>Put the real product photo on any part in the 3D PC. Parts without a photo keep the MoboMV look.</p>
              <label>Part
                <select value={`${kind}:${id}`} onChange={(e) => choose(e.target.value)}>
                  {KINDS.map((k) => <optgroup key={k} label={CATS[k].t}>{CATS[k].o.filter((o) => o.id !== "none").map((o) => <option key={o.id} value={`${k}:${o.id}`}>{o.n}{o.hidden ? " (off the list)" : ""}{done.includes(`${k}-${o.id}`) ? " ✓ has a photo" : ""}</option>)}</optgroup>)}
                </select>
              </label>
              {kind === "case" && <>
                <p>A case can have a photo on every side. Pick a side:</p>
                <div className="row-actions">{CASE_SIDES.map((s) => <button key={s.cat} type="button" className="btn" disabled={busy} aria-pressed={cat === s.cat} onClick={() => { setCat(s.cat); setStatus(""); }}>{s.name}{done.includes(nameOf(s.cat, id)) ? " ✓" : ""}</button>)}</div>
              </>}
              {status && <p role="status">{status}</p>}
              {ready ? <PhotoEditor key={`${cat}:${id}`} cat={cat} part={part} saved={saved} others={others} busy={busy}
                onSave={(p) => run(() => savePhoto(cat, id, p), p, `Saved. ${part.n} now shows its photo in the builder.`)}
                onRemove={() => { if (window.confirm(`Remove the photo of ${part.n}?`)) run(() => removePhoto(cat, id), null, "Photo removed."); }} /> : <p>Loading…</p>}
            </>
          )}
        </section>
      </main>
    </>
  );
}
