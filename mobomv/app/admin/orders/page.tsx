"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { getAllBuilds, getAllOrders, saveOrder, STATUSES, type CustomerBuild, type Order, type Supply } from "@/lib/orders";
import { useParts } from "@/lib/partsStore";
import { CATS, mvr, partPrice, type Cat } from "@/lib/parts";

const blank: Supply = { shop: "", price: null, delivery: "" };

function OrderEditor({ order }: { order: Order }) {
  const [status, setStatus] = useState(order.status);
  const [supply, setSupply] = useState(order.supply ?? {});
  const [message, setMessage] = useState("");
  const [paid, setPaid] = useState(!!order.paid);
  const [loaded, setLoaded] = useState(order.status);
  const set = (cat: Cat, change: Partial<Supply>) => {
    setSupply((all) => ({ ...all, [cat]: { ...blank, ...all[cat], ...change } }));
    setMessage("Unsaved changes");
  };

  async function save() {
    setMessage("Saving…");
    try { await saveOrder(order.id, status, supply, paid, loaded); setLoaded(status); setMessage("Saved."); }
    catch { setMessage("Could not save. The customer may have cancelled: reload the page."); }
  }

  return (
    <details>
      <summary>{order.name} · {order.createdAt?.toDate().toLocaleDateString()} · {status} · {mvr(order.total)}</summary>
      <p>Phone: <a href={`tel:${order.phone}`}>{order.phone}</a><br />Email: {order.email}{order.note && <><br />Note: {order.note}</>}<br /><b>Case colour: {order.selections?.color === "white" ? "White" : "Black"}</b></p>
      {order.items.map((item) => {
        if (item.cat === "fee") return <p key="fee"><b>{item.name}: {mvr(item.price)}</b></p>;
        const cat = item.cat;
        const listed = CATS[cat]?.o.find((o) => o.n === item.name)?.p;
        const s = supply[cat] ?? blank;
        return (
          <fieldset key={cat} style={{ marginBottom: 10 }}>
            <legend>{CATS[cat]?.t}: {item.name} ({partPrice(item.name, item.price)}){item.shop && `, from ${item.shop}`}</legend>
            {listed !== item.price && <p>Check this price. Current list price: {listed === undefined ? "not listed" : partPrice(item.name, listed)}</p>}
            <label>Bought from<input value={s.shop} placeholder={item.shop} maxLength={60} onChange={(e) => set(cat, { shop: e.target.value })} /></label>
            <label>Price (MVR)<input type="number" min={0} value={s.price ?? ""} onChange={(e) => set(cat, { price: e.target.value === "" ? null : Number(e.target.value) })} /></label>
            <label>Delivery date<input type="date" value={s.delivery} onChange={(e) => set(cat, { delivery: e.target.value })} /></label>
          </fieldset>
        );
      })}
      <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setMessage("Unsaved changes"); }}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label style={{ display: "block", margin: "8px 0" }}><input type="checkbox" checked={paid} onChange={(e) => { setPaid(e.target.checked); setMessage("Unsaved changes"); }} /> Customer has paid</label>
      <button className="btn primary" type="button" onClick={save}>Save order</button>
      <span role="status"> {message}</span>
    </details>
  );
}

export default function AdminOrdersPage() {
  useParts(); // draw again when the parts list has loaded
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [builds, setBuilds] = useState<CustomerBuild[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!auth) return setAllowed(false);
    return onAuthStateChanged(auth, async (user) => {
      const ok = user ? await isAdmin(user.uid).catch(() => false) : false;
      setAllowed(ok);
      if (!ok) return;
      const fail = () => setError("Could not load. Check that the new Firestore rules are published.");
      getAllOrders().then(setOrders).catch(fail);
      getAllBuilds().then(setBuilds).catch(fail);
    });
  }, []);

  return (
    <>
    <SiteHeader />
    <main>
      <section className="card wide">
        <h1>Orders</h1>
        <p><Link href="/admin" className="back-link">← Back to admin</Link></p>
        {allowed === null && <p>Checking access…</p>}
        {allowed === false && <p>Sign in with an admin account.</p>}
        {error && <p role="alert">{error}</p>}
        {allowed && (
          <>
            <div className="subcard">
              <h2>Sent for review ({orders.length})</h2>
              {!orders.length && <p>No orders yet.</p>}
              {orders.map((order) => <OrderEditor key={order.id} order={order} />)}
            </div>
            <div className="subcard">
              <h2>Saved builds ({builds.length})</h2>
              {builds.map((build) => (
                <details key={build.id}>
                  <summary>{build.email} · {build.name} · {mvr(build.totalMvr)}</summary>
                  {(Object.keys(CATS) as Cat[]).map((c) => <p key={c}>{CATS[c].t}: {CATS[c].o.find((o) => o.id === build.selections?.[c])?.n ?? "Not listed"}</p>)}
                  <p>Case colour: {build.selections?.color === "white" ? "White" : "Black"}</p>
                </details>
              ))}
            </div>
          </>
        )}
      </section>
    </main>
    </>
  );
}
