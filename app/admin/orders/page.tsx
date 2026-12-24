"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isAdmin } from "@/lib/ads";
import { getAllBuilds, getAllOrders, saveOrder, STATUSES, type CustomerBuild, type Order, type Supply } from "@/lib/orders";
import { CATS, mvr, type Cat } from "@/lib/parts";

const field = { display: "block", width: "100%", padding: 8, margin: "4px 0", font: "inherit" } as const;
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
    <details style={{ padding: "10px 0", borderTop: "1px solid #ddd" }}>
      <summary>{order.name} · {order.createdAt?.toDate().toLocaleDateString()} · {status} · {mvr(order.total)}</summary>
      <p>Phone: <a href={`tel:${order.phone}`}>{order.phone}</a><br />Email: {order.email}{order.note && <><br />Note: {order.note}</>}</p>
      {order.items.map((item) => {
        const listed = CATS[item.cat]?.o.find((o) => o.n === item.name)?.p;
        const s = supply[item.cat] ?? blank;
        return (
          <fieldset key={item.cat} style={{ marginBottom: 10 }}>
            <legend>{CATS[item.cat]?.t}: {item.name} ({mvr(item.price)})</legend>
            {listed !== item.price && <p>Check this price. Current list price: {listed ? mvr(listed) : "not listed"}</p>}
            <label>Bought from<input value={s.shop} maxLength={60} onChange={(e) => set(item.cat, { shop: e.target.value })} style={field} /></label>
            <label>Price (MVR)<input type="number" min={0} value={s.price ?? ""} onChange={(e) => set(item.cat, { price: e.target.value === "" ? null : Number(e.target.value) })} style={field} /></label>
            <label>Delivery date<input type="date" value={s.delivery} onChange={(e) => set(item.cat, { delivery: e.target.value })} style={field} /></label>
          </fieldset>
        );
      })}
      <label>Status<select value={status} onChange={(e) => { setStatus(e.target.value); setMessage("Unsaved changes"); }} style={field}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label style={{ display: "block", margin: "8px 0" }}><input type="checkbox" checked={paid} onChange={(e) => { setPaid(e.target.checked); setMessage("Unsaved changes"); }} /> Customer has paid</label>
      <button className="btn" type="button" onClick={save}>Save order</button>
      <span role="status"> {message}</span>
    </details>
  );
}

export default function AdminOrdersPage() {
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
    <div className="dark-page">
      <section className="account-dark">
        <h1>Orders</h1>
        <p><Link href="/admin" style={{ color: "#fff" }}>Back to ads</Link></p>
        {allowed === null && <p>Checking access…</p>}
        {allowed === false && <p>Sign in with an admin account.</p>}
        {error && <p role="alert">{error}</p>}
        {allowed && (
          <>
            <div className="builds-panel">
              <h2>Sent for review ({orders.length})</h2>
              {!orders.length && <p>No orders yet.</p>}
              {orders.map((order) => <OrderEditor key={order.id} order={order} />)}
            </div>
            <div className="builds-panel">
              <h2>Saved builds ({builds.length})</h2>
              {builds.map((build) => (
                <details key={build.id} style={{ padding: "8px 0" }}>
                  <summary>{build.email} · {build.name} · {mvr(build.totalMvr)}</summary>
                  {(Object.keys(CATS) as Cat[]).map((c) => <p key={c}>{CATS[c].t}: {CATS[c].o.find((o) => o.id === build.selections?.[c])?.n ?? "Not listed"}</p>)}
                </details>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
