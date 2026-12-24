"use client";

import { useEffect, useState } from "react";
import { getMyOrders, type Order } from "@/lib/orders";
import { CATS, mvr } from "@/lib/parts";

export default function MyOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    getMyOrders().then(setOrders).catch(() => setFailed(true));
  }, []);

  if (failed) return <p role="alert">Could not load your orders.</p>;
  if (!orders) return <p>Loading your orders…</p>;
  if (!orders.length) return null;

  return (
    <>
      <h2>Your orders</h2>
      {orders.map((order) => {
        const now = order.items.reduce((sum, i) => sum + (order.supply?.[i.cat]?.price ?? i.price), 0);
        const confirmed = order.items.every((i) => order.supply?.[i.cat]?.price != null);
        return (
          <details key={order.id} style={{ padding: "10px 0" }}>
            <summary>{order.createdAt?.toDate().toLocaleDateString()} · {order.status} · {mvr(now)}{confirmed ? "" : " (estimate)"}</summary>
            {order.items.map((item) => {
              const s = order.supply?.[item.cat];
              return (
                <p key={item.cat}>
                  <small>{CATS[item.cat]?.t}</small><br />
                  <b>{item.name}</b><br />
                  {s?.price != null ? mvr(s.price) : `${mvr(item.price)} (estimate)`}<br />
                  Shop: {s?.shop || "not chosen yet"}<br />
                  Delivery: {s?.delivery || "to be confirmed"}
                </p>
              );
            })}
          </details>
        );
      })}
    </>
  );
}
