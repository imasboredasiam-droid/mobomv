"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { addSlide, getChecksIntro, getSlides, removeSlide, saveChecksIntro, updateSlide, type Slide } from "@/lib/slides";

const empty = { title: "", text: "", seconds: 6 };

export default function MessagesPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [slides, setSlides] = useState<Slide[]>([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [intro, setIntro] = useState("");

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) { getSlides().then(setSlides).catch(() => setStatus("Could not load. Publish the new Firestore rules.")); getChecksIntro().then(setIntro).catch(() => {}); }
    });
  }, []);

  function reset() { setEditing(null); setForm(empty); }

  async function run(action: () => Promise<void>, done: string) {
    setStatus("Working…");
    try {
      await action();
      setSlides(await getSlides());
      setStatus(done);
    } catch {
      setStatus("That did not work. Check that the new Firestore rules are published.");
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    run(async () => {
      if (editing) await updateSlide(editing, form);
      else await addSlide(form);
      reset();
    }, "Saved. Refresh the homepage to see it.");
  }

  return (
    <>
    <SiteHeader />
    <main>
      <section className="card">
        <h1>Homepage messages</h1>
        <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
        {allowed === null && <p>Checking access…</p>}
        {allowed === false && <p>Sign in with an admin account.</p>}
        {allowed && (
          <>
            <form onSubmit={submit} className="subcard">
              <label>Big line<input required maxLength={60} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></label>
              <label>Small text<textarea required maxLength={200} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} /></label>
              <label>Seconds to show<input type="number" required min={3} max={60} value={form.seconds || ""} onChange={(e) => setForm({ ...form, seconds: Number(e.target.value) })} /></label>
              <button className="btn primary" type="submit">{editing ? "Save changes" : "Add message"}</button>
              {editing && <> <button className="btn" type="button" onClick={reset}>Cancel</button></>}
            </form>
            <div className="subcard">
              <h2>Messages</h2>
              {!slides.length && <p>None yet, so the homepage shows the original headline.</p>}
              {slides.map((s) => (
                <p key={s.id}>
                  {s.title} ({s.seconds}s){" "}
                  <button type="button" onClick={() => { setEditing(s.id); setForm({ title: s.title, text: s.text, seconds: s.seconds }); window.scrollTo({ top: 0 }); }}>Edit</button>{" "}
                  <button type="button" onClick={() => { if (window.confirm("Delete this message?")) run(async () => { await removeSlide(s.id); if (editing === s.id) reset(); }, "Deleted."); }}>Delete</button>
                </p>
              ))}
            </div>
            <form className="subcard" onSubmit={(e) => { e.preventDefault(); run(() => saveChecksIntro(intro.trim()), "Saved. Refresh the homepage to see it."); }}>
              <h2>Text under &ldquo;What it checks for you&rdquo;</h2>
              <label>Text<textarea maxLength={500} value={intro} onChange={(e) => setIntro(e.target.value)} placeholder="Leave empty to show nothing" /></label>
              <button className="btn primary" type="submit">Save text</button>
            </form>
          </>
        )}
        <p role="status">{status}</p>
      </section>
    </main>
    </>
  );
}
