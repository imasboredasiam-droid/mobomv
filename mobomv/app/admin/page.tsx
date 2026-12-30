"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import AlertTest from "@/components/AlertTest";
import ComingSoonSwitch from "@/components/ComingSoonSwitch";
import SiteHeader from "@/components/SiteHeader";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { imageLink } from "@/lib/images";
import { addAd, getAds, isAdmin, removeAd, updateAd, type Ad } from "@/lib/ads";

const empty = { shop: "", message: "", url: "", image: "", logo: "", sponsored: true, seconds: 5 };

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [ads, setAds] = useState<Ad[]>([]);
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (next) => {
      setUser(next);
      const ok = next ? await isAdmin(next.uid).catch(() => false) : false;
      setAllowed(ok);
      if (ok) getAds().then(setAds).catch(() => setStatus("Could not load ads."));
    });
  }, []);

  async function run(action: () => Promise<void>, done: string) {
    setStatus("Working…");
    try {
      await action();
      setAds(await getAds());
      setStatus(done);
    } catch {
      setStatus("That did not work. Check that the new Firestore rules are published.");
    }
  }

  function startEditing(ad: Ad) {
    setEditing(ad.id);
    setForm({ shop: ad.shop, message: ad.message, url: ad.url, image: ad.image ?? "", logo: ad.logo ?? "", sponsored: ad.sponsored !== false, seconds: ad.seconds ?? 5 });
    setStatus("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function stopEditing() {
    setEditing(null);
    setForm(empty);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.url.startsWith("https://")) return setStatus("The link must start with https://");
    const ad = { ...form, image: imageLink(form.image), logo: imageLink(form.logo) };
    run(async () => {
      if (editing) await updateAd(editing, ad);
      else await addAd(ad);
      stopEditing();
    }, editing ? "Changes saved. Refresh to see them." : "Ad added. Refresh to see it in the strip.");
  }

  return (
    <>
    <SiteHeader />
    <main>
      <section className="card">
        <h1>Admin</h1>
        {allowed === null && <p>Checking access…</p>}
        {allowed === false && !user && <p><Link href="/account">Sign in</Link> with an admin account.</p>}
        {allowed === false && user && <p>This account is not an admin. Your user ID: <b>{user.uid}</b></p>}
        {allowed && (
          <>
            <div className="row-actions">
              <Link href="/admin/improve" className="btn">Improve my PC</Link>
              <Link href="/admin/rankings" className="btn">Rankings</Link>
              <Link href="/admin/shop" className="btn">Manage shop</Link>
              <Link href="/admin/orders" className="btn">Orders and saved builds</Link>
              <Link href="/admin/messages" className="btn">Homepage messages</Link>
              <Link href="/admin/paste" className="btn">Paste a build</Link>
              <Link href="/admin/builds" className="btn">Ready-made builds</Link>
              <Link href="/admin/parts" className="btn">Parts and prices</Link>
              <Link href="/admin/photos" className="btn">Part photos</Link>
              <Link href="/admin/partners" className="btn">Partner logos</Link>
            </div>
            <ComingSoonSwitch />
            <AlertTest />
            <h2>Shop ads</h2>
            <form className="subcard" onSubmit={submit}>
              <label>Shop name<input required maxLength={40} value={form.shop} onChange={(e) => setForm({ ...form, shop: e.target.value })} /></label>
              <label>Short message<input required maxLength={80} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></label>
              <label>Link<input required type="url" placeholder="https://" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} /></label>
              <label>Shop logo (optional)<input placeholder="https://i.imgur.com/abc1234.png" pattern="(https://|/ads/).+" title="Start with https:// or /ads/" value={form.logo} onChange={(e) => setForm({ ...form, logo: e.target.value })} /></label>
              <label>Ad image (optional)<input placeholder="https://i.imgur.com/abc1234.png" pattern="(https://|/ads/).+" title="Start with https:// or /ads/" value={form.image} onChange={(e) => setForm({ ...form, image: e.target.value })} /></label>
              <label>Seconds to show in the top strip<input type="number" required min={2} max={60} value={form.seconds || ""} onChange={(e) => setForm({ ...form, seconds: Number(e.target.value) })} /></label>
              <label style={{ display: "block", marginBottom: 14 }}><input type="checkbox" checked={form.sponsored} onChange={(e) => setForm({ ...form, sponsored: e.target.checked })} /> Show “Sponsored” label</label>
              <button className="btn primary" type="submit">{editing ? "Save changes" : "Add ad"}</button>
              {editing && <> <button className="btn" type="button" onClick={stopEditing}>Cancel</button></>}
            </form>
            <div className="subcard">
              <h2>Live ads</h2>
              {!ads.length && <p>No ads yet.</p>}
              {ads.map((ad) => (
                <p key={ad.id}>
                  {ad.shop}: {ad.message} ({ad.seconds ?? 5}s){" "}
                  <button type="button" onClick={() => startEditing(ad)}>Edit</button>{" "}
                  <button type="button" onClick={() => { if (window.confirm(`Remove the ad for ${ad.shop}?`)) run(async () => { await removeAd(ad.id); if (editing === ad.id) stopEditing(); }, "Ad removed."); }}>Remove</button>
                </p>
              ))}
            </div>
          </>
        )}
        <p role="status">{status}</p>
      </section>
    </main>
    </>
  );
}
