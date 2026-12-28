"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { LogoImage } from "@/components/LogoStream";
import SiteHeader from "@/components/SiteHeader";
import { isAdmin } from "@/lib/ads";
import { auth } from "@/lib/firebase";
import { changeStrip, FULL, getStrip, readLogo, type LogoItem, type Strip, type Which } from "@/lib/logos";

const NAMES: Record<Which, string> = { partners: "Partners", trusted: "Trusted by" };
const empty = (): LogoItem => ({ id: "", name: "", url: "", img: "", ratio: 1, dark: "", darkRatio: 1, on: false });

export default function PartnersAdmin() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [which, setWhich] = useState<Which>("partners");
  const [strip, setStrip] = useState<Strip | null>(null);
  const [form, setForm] = useState<LogoItem>(empty);
  const [darkMode, setDarkMode] = useState<"" | "white" | "other">("");
  const [files, setFiles] = useState<{ img?: File; dark?: File }>({});
  const [clear, setClear] = useState(true);
  const [plain, setPlain] = useState(false); // the chosen file has a plain background that can be removed
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [round, setRound] = useState(0); // empties the file boxes after saving
  const reading = useRef(0);

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => setAllowed(user ? await isAdmin(user.uid).catch(() => false) : false));
  }, []);
  useEffect(() => {
    if (!allowed) return;
    let open = true;
    setStrip(null);
    getStrip(which).then((s) => { if (open) setStrip(s); }).catch(() => { if (open) setStatus("Could not load the logos. Refresh this page."); });
    return () => { open = false; };
  }, [allowed, which]);

  function reset() { reading.current++; setForm(empty()); setDarkMode(""); setFiles({}); setClear(true); setPlain(false); setRound((r) => r + 1); }
  function open(next: Which) { if (next !== which) { reset(); setStatus(""); setWhich(next); } }
  function edit(l: LogoItem) {
    reset(); setForm(l); setDarkMode(l.dark === "" || l.dark === "white" ? l.dark : "other");
    setStatus(`Editing ${l.name}.`); window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function read(next: { img?: File; dark?: File }, wipe: boolean) {
    const turn = ++reading.current;
    setFiles(next); setClear(wipe); setBusy(true); setStatus("");
    try {
      const [a, b] = await Promise.all([next.img && readLogo(next.img, wipe), next.dark && readLogo(next.dark, wipe)]);
      if (turn !== reading.current) return;
      setPlain(!!a?.plain || !!b?.plain);
      setForm((f) => ({ ...f, ...(a && { img: a.img, ratio: a.ratio }), ...(b && { dark: b.img, darkRatio: b.ratio }) }));
    } catch { if (turn === reading.current) setStatus("That file could not be read. Try a PNG, SVG, JPG or WebP."); }
    finally { if (turn === reading.current) setBusy(false); }
  }
  function pickDark(mode: typeof darkMode) {
    setDarkMode(mode); setFiles((f) => ({ img: f.img }));
    setForm((f) => ({ ...f, dark: mode === "white" ? "white" : "" }));
  }

  async function run(change: (s: Strip) => Strip, done: string) {
    setBusy(true); setStatus("Working…");
    try { setStrip(await changeStrip(which, change)); setStatus(done); return true; }
    catch (e) {
      setStatus(e instanceof Error && e.message === FULL ? "There is no room for more logos. Remove one you don't use first." : "That did not work. Refresh this page and try again.");
      return false;
    } finally { setBusy(false); }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const name = form.name.trim(), url = form.url.trim();
    if (!name) return setStatus("Type the name first.");
    if (!form.img) return setStatus("Choose a logo file first.");
    if (url && !url.startsWith("https://")) return setStatus("The link must start with https://, or leave it empty.");
    if (darkMode === "other" && !form.dark) return setStatus("Choose the dark mode logo, or pick another option.");
    const id = form.id || crypto.randomUUID(), saved = { ...form, id, name, url };
    const ok = await run(
      (s) => ({ ...s, logos: s.logos.some((l) => l.id === id) ? s.logos.map((l) => (l.id === id ? saved : l)) : [...s.logos, saved] }),
      saved.on ? `${name} is saved and switched on.` : `${name} is saved but not shown yet. Switch it on when they say yes.`,
    );
    if (ok) reset();
  }

  return (
    <>
      <SiteHeader />
      <main>
        <section className="card wide">
          <h1>Partner logos</h1>
          <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
          {allowed === null && <p>Checking your account…</p>}
          {allowed === false && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
          {allowed && (
            <>
              <div className="tabs">
                {(Object.keys(NAMES) as Which[]).map((w) => <button key={w} type="button" className="btn" aria-pressed={w === which} disabled={busy} onClick={() => open(w)}>{NAMES[w]}</button>)}
              </div>
              <p>{which === "partners" ? "Shops that agreed to work with MoboMV. Their logos move across the homepage." : "Real customers who said you can show their logo. Keep this off until you have some."}</p>

              {!strip ? <p>{status || "Loading…"}</p> : (
                <>
                  <button type="button" role="switch" className="switch" aria-checked={strip.show} disabled={busy}
                    onClick={() => run((s) => ({ ...s, show: !strip.show }), strip.show ? `${NAMES[which]} is now hidden.` : `${NAMES[which]} is on. It shows once a logo below is switched on.`)}>
                    <i aria-hidden="true" />Show &ldquo;{NAMES[which]}&rdquo; on the homepage
                  </button>

                  <form className="subcard" onSubmit={submit}>
                    <h2>{form.id ? "Edit logo" : "Add a logo"}</h2>
                    <label>Name<input maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
                    <label>Link to their page (optional)<input type="url" placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
                    <label>{form.id ? "Change the logo (optional)" : "Logo"}<input key={`a${round}`} type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) read({ ...files, img: f }, clear); }} /></label>
                    <label>In dark mode
                      <select value={darkMode} onChange={(e) => pickDark(e.target.value as typeof darkMode)}>
                        <option value="">Use the same logo</option>
                        <option value="white">Turn it all white (good for black logos)</option>
                        <option value="other">Use another logo</option>
                      </select>
                    </label>
                    {darkMode === "other" && <label>Dark mode logo<input key={`b${round}`} type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) read({ ...files, dark: f }, clear); }} /></label>}
                    {plain && <label className="tick"><input type="checkbox" checked={clear} onChange={(e) => read(files, e.target.checked)} /> Remove the plain background around the logo</label>}
                    {form.img && (
                      <div className="logo-look" aria-label="How it will look">
                        <div data-look="light"><LogoImage logo={form} alt="In light mode" /></div>
                        <div data-look="dark"><LogoImage logo={form} alt="In dark mode" /></div>
                      </div>
                    )}
                    <label className="tick"><input type="checkbox" checked={form.on} onChange={(e) => setForm({ ...form, on: e.target.checked })} /> They said yes, show it on the homepage</label>
                    <div className="row-actions">
                      <button className="btn primary" type="submit" disabled={busy}>{form.id ? "Save changes" : "Add logo"}</button>
                      {form.id && <button className="btn" type="button" onClick={() => { reset(); setStatus(""); }}>Cancel</button>}
                    </div>
                  </form>
                  <p role="status">{status}</p>

                  <h2>{NAMES[which]}</h2>
                  {!strip.logos.length && <p>No logos yet. The section stays hidden until you add one and switch it on.</p>}
                  {strip.logos.map((l) => (
                    <div key={l.id} className="subcard logo-row">
                      <div className="logo-thumb"><LogoImage logo={l} alt="" /></div>
                      <b>{l.name}</b>
                      <div className="row-actions">
                        <button type="button" role="switch" className="switch" aria-checked={l.on} aria-label={`Show ${l.name}`} disabled={busy}
                          onClick={() => run((s) => ({ ...s, logos: s.logos.map((x) => (x.id === l.id ? { ...x, on: !l.on } : x)) }), l.on ? `${l.name} is hidden.` : `${l.name} is switched on.`)}>
                          <i aria-hidden="true" />{l.on ? "On" : "Off"}
                        </button>
                        <button type="button" className="btn" disabled={busy} onClick={() => edit(l)}>Edit</button>
                        <button type="button" className="btn" disabled={busy} onClick={() => { if (window.confirm(`Remove ${l.name}?`)) run((s) => ({ ...s, logos: s.logos.filter((x) => x.id !== l.id) }), `${l.name} removed.`).then((ok) => { if (ok && form.id === l.id) reset(); }); }}>Remove</button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}
