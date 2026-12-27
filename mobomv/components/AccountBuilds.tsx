"use client";

import { useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import ReviewOrder from "./ReviewOrder";
import { deleteBuild, getSavedBuilds, renameBuild, type SavedBuild } from "@/lib/builds";
import { cancelOrder, getMyOrders, type Order } from "@/lib/orders";
import { CATS, get, mvr, toSel, total, type Cat, type Sel } from "@/lib/parts";

import { useParts } from "@/lib/partsStore";
import ChipLoader from "./ChipLoader";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });
const STEPS = ["Submitted", "Reviewing", "Ordered", "Delivered"];
const cats = Object.keys(CATS) as Cat[];

function View3D({ sel }: { sel: Sel }) {
  return <div className="hero-3d account-3d"><Scene sel={sel} /></div>;
}

function Row({ open, onToggle, title, sub, children }: { open: boolean; onToggle: () => void; title: string; sub: string; children: ReactNode }) {
  return (
    <div className="acc-item">
      <button type="button" className="acc-head" aria-expanded={open} onClick={onToggle}>
        <span><b>{title}</b><small>{sub}</small></span><span className="acc-view">{open ? "Close" : "View"}</span>
      </button>
      {open && <div className="acc-body">{children}</div>}
    </div>
  );
}

export default function AccountBuilds() {
  useParts(); // draw again when the parts list has loaded
  const [section, setSection] = useState<"saved" | "sent" | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [builds, setBuilds] = useState<SavedBuild[] | null>(null);
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [message, setMessage] = useState("");

  const loadBuilds = () => getSavedBuilds().then(setBuilds).catch(() => setMessage("Could not load your saved builds."));
  const loadOrders = () => getMyOrders().then(setOrders).catch(() => setMessage("Could not load your sent builds."));
  useEffect(() => { loadBuilds(); loadOrders(); }, []);

  const toggle = (id: string) => setOpenId(openId === id ? null : id);
  const openSection = (next: "saved" | "sent") => {
    setSection(section === next ? null : next);
    setOpenId(null);
    setMessage("");
  };

  async function act(action: () => Promise<void>, done: string) {
    try {
      await action();
      await Promise.all([loadBuilds(), loadOrders()]);
      setMessage(done);
    } catch {
      setMessage("That did not work. Please try again.");
    }
  }

  return (
    <>
      <button type="button" className="acc-section" aria-expanded={section === "saved"} onClick={() => openSection("saved")}>
        My saved builds{builds ? ` (${builds.length})` : ""}
      </button>
      {section === "saved" && (
        <div>
          {!builds && <p>Loading…</p>}
          {builds?.length === 0 && <p>No saved builds yet. <Link href="/builder">Build your first PC</Link>.</p>}
          {builds?.map((build) => {
            const sel = toSel(build.selections);
            return (
              <Row key={build.id} open={openId === build.id} onToggle={() => toggle(build.id)} title={build.name} sub={mvr(total(sel))}>
                <View3D sel={sel} />
                {cats.map((c) => <p className="acc-part" key={c}><span><small>{CATS[c].t}</small>{get(sel, c).n}{get(sel, c).shop && <small className="from-shop">From {get(sel, c).shop}</small>}</span><b>{mvr(get(sel, c).p)}</b></p>)}
                <div className="acc-actions">
                  <Link className="btn" href={`/builder?build=${build.id}`}>Edit</Link>
                  <button type="button" className="btn" onClick={() => {
                    const name = window.prompt("New name for this build", build.name)?.trim().slice(0, 60);
                    if (name) act(() => renameBuild(build.id, name), "Renamed.");
                  }}>Rename</button>
                  <button type="button" className="btn" onClick={() => {
                    if (window.confirm(`Delete "${build.name}"? This cannot be undone.`)) act(() => deleteBuild(build.id), "Build deleted.");
                  }}>Delete</button>
                </div>
                <ReviewOrder sel={sel} signedIn onSent={loadOrders} />
              </Row>
            );
          })}
        </div>
      )}

      <button type="button" className="acc-section" aria-expanded={section === "sent"} onClick={() => openSection("sent")}>
        Sent to shop{orders ? ` (${orders.length})` : ""}
      </button>
      {section === "sent" && (
        <div>
          {!orders && <p>Loading…</p>}
          {orders?.length === 0 && <p>You haven’t sent a build yet.</p>}
          {orders?.map((order) => {
            const sum = order.items.reduce((s, i) => s + (order.supply?.[i.cat]?.price ?? i.price), 0);
            const step = STEPS.indexOf(order.status);
            const date = order.createdAt?.toDate().toLocaleDateString() ?? "";
            return (
              <Row key={order.id} open={openId === order.id} onToggle={() => toggle(order.id)} title={`Ordered ${date}`} sub={`${order.status} · ${mvr(sum)}${order.paid ? " · Paid" : ""}`}>
                {order.status === "Cancelled" ? <p><b>This order was cancelled.</b></p> : (
                  <ol className="track">{STEPS.map((s, i) => <li key={s} className={i <= step ? "done" : ""} aria-current={i === step ? "step" : undefined}>{s}</li>)}</ol>
                )}
                <View3D sel={toSel(order.selections)} />
                {order.items.map((item) => {
                  const s = order.supply?.[item.cat];
                  return (
                    <p className="acc-part" key={item.cat}>
                      <span><small>{CATS[item.cat]?.t}</small>{item.name}<small>Shop: {s?.shop || item.shop || "not chosen yet"} · Delivery: {s?.delivery || "to be confirmed"}</small></span>
                      <b>{mvr(s?.price ?? item.price)}{s?.price == null && <small>estimate</small>}</b>
                    </p>
                  );
                })}
                {order.paid ? <p><small>Paid orders can’t be cancelled.</small></p>
                  : step >= 0 && order.status !== "Delivered" && (
                    <button type="button" className="btn" onClick={() => {
                      if (window.confirm("Cancel this order?")) act(() => cancelOrder(order.id), "Order cancelled.");
                    }}>Cancel order</button>
                  )}
              </Row>
            );
          })}
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </>
  );
}
