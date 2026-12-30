import { addDoc, collection, collectionGroup, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import { loadParts } from "@/lib/partsStore";
import { CATS, fee, feeName, get, total, type Cat, type Sel } from "@/lib/parts";

export const STATUSES = ["Submitted", "Reviewing", "Ordered", "Delivered", "Cancelled"] as const;
export type Item = { cat: Cat | "fee"; name: string; price: number; shop?: string }; // "fee" = building and testing
export type Supply = { shop: string; price: number | null; delivery: string };
export type Order = {
  id: string; userId: string; email: string; name: string; phone: string; note: string;
  items: Item[]; total: number; status: string;
  selections?: Record<string, string>; paid?: boolean;
  supply?: Partial<Record<Item["cat"], Supply>>;
  createdAt?: { toDate(): Date };
};
export type CustomerBuild = { id: string; email: string; name: string; selections: Record<string, string>; totalMvr: number };

function need() {
  if (!db || !auth?.currentUser) throw new Error("Please sign in first.");
  return { db, user: auth.currentUser };
}

const newestFirst = (a: Order, b: Order) => (b.createdAt?.toDate().getTime() ?? 0) - (a.createdAt?.toDate().getTime() ?? 0);

export async function submitOrder(sel: Sel, contact: { name: string; phone: string; note: string }) {
  const { db, user } = need();
  const items: Item[] = (Object.keys(CATS) as Cat[]).map((cat) => { const { n, p, shop } = get(sel, cat); return { cat, name: n, price: p, ...(shop && { shop }) }; });
  const extra = fee(sel);
  if (extra) items.push({ cat: "fee", name: feeName(extra), price: extra });
  const sent = await addDoc(collection(db, "orders"), {
    userId: user.uid, email: user.email, ...contact, selections: sel, items,
    total: total(sel), status: "Submitted", createdAt: serverTimestamp(),
  });
  notify("order", sent.id);
}

async function fetchOrders(mine: boolean) {
  const { db, user } = need();
  await loadParts(); // so parts you added are known
  const ref = collection(db, "orders");
  const snap = await getDocs(mine ? query(ref, where("userId", "==", user.uid)) : ref);
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Order, "id">), id: d.id })).sort(newestFirst);
}
export const getMyOrders = () => fetchOrders(true);
export const getAllOrders = () => fetchOrders(false);

export async function cancelOrder(id: string) {
  const { db } = need();
  await updateDoc(doc(db, "orders", id), { status: "Cancelled", updatedAt: serverTimestamp() });
  notify("orderCancel", id);
}

export async function saveOrder(id: string, status: string, supply: Order["supply"], paid: boolean, loadedStatus: string) {
  const { db } = need();
  const current = (await getDoc(doc(db, "orders", id))).data()?.status;
  if (current !== loadedStatus) throw new Error("changed");
  await updateDoc(doc(db, "orders", id), { status, supply: supply ?? {}, paid, updatedAt: serverTimestamp() });
}

// Admin only: every customer's saved builds, with their email.
export async function getAllBuilds(): Promise<CustomerBuild[]> {
  const { db } = need();
  const [builds, users] = await Promise.all([getDocs(collectionGroup(db, "builds")), getDocs(collection(db, "users"))]);
  const emails = new Map(users.docs.map((u) => [u.id, String(u.data().email ?? "")]));
  return builds.docs.map((b) => ({
    ...(b.data() as Omit<CustomerBuild, "id" | "email">),
    id: b.ref.path,
    email: emails.get(b.ref.parent.parent?.id ?? "") || "Unknown user",
  }));
}
