"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { addItem, approve, editItem, getItems, getListings, getShopOrders, reject, removeItem, setOrderStatus, setSold, shrink, type Item, type Listing, type ShopOrder } from "@/lib/shop";

type Fields = { name: string; price: number; note: string; photo: string };

function Editor({ start, label, onSave }: { start?: Fields; label: string; onSave: (f: Fields) => void }) {
  const [photo, setPhoto] = useState(start?.photo ?? "");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    onSave({ name: String(d.get("name")), price: Number(d.get("price")), note: String(d.get("note")), photo });
    if (!start) { e.currentTarget.reset(); setPhoto(""); }
  }
  return (
    <form onSubmit={submit}>
      {photo && <img src={photo} alt="" width={120} />}
      <input name="name" placeholder="Name" defaultValue={start?.name} required maxLength={60} />
      <input name="price" type="number" min={1} placeholder="Price (MVR)" defaultValue={start?.price} required />
      <textarea name="note" placeholder="Details" defaultValue={start?.note} maxLength={300} />
      <input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f).catch(() => photo)); }} />
      <button className="btn primary">{label}</button>
    </form>
  );
}

export default function AdminShop() {
  const [user, setUser] = useState<User | null>(null);
  const [ok, setOk] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [subs, setSubs] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [msg, setMsg] = useState("");
  const load = async () => {
    const [i, s, o] = await Promise.all([getItems(), getListings(), getShopOrders()]);
    setItems(i); setSubs(s); setOrders(o);
  };
  useEffect(() => {
    if (auth) return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      const a = u ? await isAdmin(u.uid).catch(() => false) : false;
      setOk(a);
      if (a) load().catch(() => setMsg("Could not load. Publish the new Firestore rules."));
    });
  }, []);
  const run = async (f: () => Promise<unknown>) => {
    setMsg("Working…");
    try { await f(); await load(); setMsg("Done."); } catch { setMsg("That did not work. Publish the new Firestore rules."); }
  };
  return (
    <>
    <SiteHeader />
    <main>
      <section className="card">
        <h1>Shop admin</h1>
        <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
        <p role="status">{msg}</p>
        {!ok ? <p>Sign in with an admin account.</p> : (
          <>
            <h2>Waiting for approval</h2>
            {!subs.some((s) => s.status === "Pending") && <p className="fine">Nothing waiting.</p>}
            {subs.filter((s) => s.status === "Pending").map((s) => (
              <div key={s.id} className="subcard">
                <p>{s.email}, {s.phone}</p>
                <Editor start={s} label="Approve and publish" onSave={(f) => run(() => approve(s, f))} />
                <button className="btn" onClick={() => run(() => reject(s.id))}>Reject</button>
              </div>
            ))}
            <h2>Add an item</h2>
            <div className="subcard"><Editor label="Add to shop" onSave={(f) => run(() => addItem(user!.uid, f))} /></div>
            <h2>Live items</h2>
            {!items.length && <p className="fine">No items yet.</p>}
            {items.map((i) => (
              <details key={i.id}>
                <summary>{i.name} (MVR {i.price}){i.sold && " · Sold"}</summary>
                <Editor start={i} label="Save changes" onSave={(f) => run(() => editItem(i.id, f))} />
                <div className="row-actions">
                  <button className="btn" onClick={() => run(() => setSold(i.id, !i.sold))}>{i.sold ? "Put back on sale" : "Mark as sold"}</button>
                  <button className="btn" onClick={() => { if (window.confirm(`Remove ${i.name} from the shop?`)) run(() => removeItem(i.id)); }}>Remove from shop</button>
                </div>
              </details>
            ))}
            <h2>Shop orders</h2>
            {!orders.length && <p className="fine">No orders yet.</p>}
            {orders.map((o) => (
              <div key={o.id} className="subcard">
                {o.name}, {o.phone}: {o.items.map((i) => `${i.name} (MVR ${i.price})`).join(", ")}. Total MVR {o.total}{" "}
                <select value={o.status} onChange={(e) => run(() => setOrderStatus(o.id, e.target.value))}>
                  {["Submitted", "Contacted", "Completed", "Cancelled"].map((s) => <option key={s}>{s}</option>)}
                </select>
              </div>
            ))}
          </>
        )}
      </section>
    </main>
    </>
  );
}
