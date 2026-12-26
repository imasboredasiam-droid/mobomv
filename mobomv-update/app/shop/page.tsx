"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { onAuthStateChanged, type User } from "firebase/auth";
import SiteHeader from "@/components/SiteHeader";
import { auth } from "@/lib/firebase";
import { mvr } from "@/lib/parts";
import { bump, getItems, getListings, getMyItems, getShopOrders, MAX_CART, placeOrder, shrink, submitListing, type Item, type Listing, type ShopOrder } from "@/lib/shop";

export default function ShopPage() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState("Shop");
  useEffect(() => { if (new URLSearchParams(window.location.search).get("tab") === "sell") setTab("Sell"); }, []);
  const [items, setItems] = useState<Item[]>([]);
  const [mine, setMine] = useState<Item[]>([]);
  const [subs, setSubs] = useState<Listing[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [cart, setCart] = useState<string[]>([]);
  const [open, setOpen] = useState("");
  const [photo, setPhoto] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem("cart") || "[]")); } catch {}
    getItems().then(setItems).catch(() => setMsg("The shop could not load."));
    if (auth) return onAuthStateChanged(auth, setUser);
  }, []);
  useEffect(() => {
    if (!user) { setMine([]); setSubs([]); setOrders([]); return; }
    getMyItems(user.uid).then(setMine).catch(() => {});
    getListings(user.uid).then(setSubs).catch(() => {});
    getShopOrders(user.uid).then(setOrders).catch(() => {});
  }, [user, tab]);

  const save = (c: string[]) => { setCart(c); try { localStorage.setItem("cart", JSON.stringify(c)); } catch {} };
  const inCart = items.filter((i) => cart.includes(i.id) && !i.sold);
  const total = inCart.reduce((t, i) => t + i.price, 0);

  async function send(e: FormEvent<HTMLFormElement>, sell: boolean) {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
    if (sell && !photo) return setMsg("Add a photo first.");
    setMsg("Sending…");
    try {
      const who = { userId: user!.uid, email: user!.email!, phone: d.phone };
      if (sell) await submitListing({ ...who, name: d.name, price: Number(d.price), note: d.note, photo });
      else { await placeOrder({ ...who, name: d.name, items: inCart.map(({ id, name, price }) => ({ id, name, price })), total }); save([]); }
      form.reset(); setPhoto("");
      setMsg(sell ? "Sent. MoboMV will check it before it appears in the shop." : "Order sent. MoboMV will contact you.");
      if (sell) setSubs(await getListings(user!.uid));
      else setOrders(await getShopOrders(user!.uid));
    } catch {
      setMsg("That did not work. A price may have changed or an item may have sold. Check your cart and try again.");
      getItems().then(setItems).catch(() => {});
    }
  }
  const signIn = <p><Link href="/account">Sign in</Link> to continue.</p>;

  return (
    <div>
      <SiteHeader />
      <main className="card wide">
        <h1>Shop</h1>
        <div className="tabs">{["Shop", "Cart", "Sell", ...(orders.length ? ["My orders"] : []), ...(subs.length || mine.length ? ["My shop"] : [])].map((t) => <button key={t} className="btn" aria-pressed={tab === t} onClick={() => { setTab(t); setMsg(""); }}>{t}{t === "Cart" && ` (${inCart.length})`}</button>)}</div>
        <p role="status">{msg}</p>
        {tab === "Shop" && (
          <div className="shopgrid">
            {!items.length && !msg && <p>No items yet.</p>}
            {items.map((i) => (
              <article key={i.id}>
                <img src={i.photo || "/chip.svg"} alt={i.name} />
                <h3>{i.name}</h3>
                <p className="price">{mvr(i.price)}</p>
                {open === i.id && <p>{i.note}</p>}
                <div className="row-actions">
                <button className="btn" onClick={() => { if (open !== i.id) bump(i.id, "clicks", user?.uid); setOpen(open === i.id ? "" : i.id); }}>Details</button>
                <button className="btn primary" disabled={i.sold || cart.includes(i.id) || inCart.length >= MAX_CART} onClick={() => { save([...inCart.map((c) => c.id), i.id]); bump(i.id, "carts", user?.uid); }}>{i.sold ? "Sold" : cart.includes(i.id) ? "In cart" : inCart.length >= MAX_CART ? "Cart full" : "Add to cart"}</button>
                </div>
              </article>
            ))}
          </div>
        )}
        {tab === "Cart" && (
          <>
            {inCart.map((i) => <p key={i.id}>{i.name}: {mvr(i.price)} <button className="btn" onClick={() => save(cart.filter((c) => c !== i.id))}>Remove</button></p>)}
            {!inCart.length ? <p>Your cart is empty.</p> : !user ? signIn : (
              <form onSubmit={(e) => send(e, false)}>
                <p><b>Total: {mvr(total)}</b></p>
                <input name="name" placeholder="Your name" required maxLength={60} />
                <input name="phone" type="tel" placeholder="Phone number" required maxLength={20} />
                <button className="btn primary">Send order</button>
              </form>
            )}
          </>
        )}
        {tab === "Sell" && (!user ? signIn : (
          <form onSubmit={(e) => send(e, true)}>
            <input name="name" placeholder="Item name" required maxLength={60} />
            <input name="price" type="number" min={1} placeholder="Price (MVR)" required />
            <textarea name="note" placeholder="Condition and details" required maxLength={300} />
            <input name="phone" type="tel" placeholder="Phone number (only MoboMV sees it)" required maxLength={20} />
            <label>Photo<input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f).catch(() => "")); }} /></label>
            <button className="btn primary">Submit for approval</button>
          </form>
        ))}
        {tab === "My orders" && orders.map((o) => (
          <p key={o.id}><b>{o.status}</b>: {o.items.map((i) => i.name).join(", ")}. Total {mvr(o.total)}</p>
        ))}
        {tab === "My shop" && (!user ? signIn : (
          <>
            {!subs.length && !mine.length && <p>You have not submitted anything yet.</p>}
            {mine.map((i) => <p key={i.id}><b>{i.name}</b> ({mvr(i.price)}{i.sold ? ", sold" : ""}): {i.clicks} clicks, {i.carts} add to carts</p>)}
            {subs.filter((s) => !mine.some((i) => i.id === s.id)).map((s) => <p key={s.id}>{s.name}: {s.status === "Approved" ? "Removed from shop" : s.status}</p>)}
          </>
        ))}
      </main>
    </div>
  );
}
