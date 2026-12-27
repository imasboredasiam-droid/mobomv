import { addDoc, collection, deleteDoc, doc, getDocs, increment, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase";
import { notify } from "./notify";

export type Item = { id: string; ownerId: string; name: string; price: number; note: string; photo: string; clicks: number; carts: number; sold?: boolean };
export type Listing = { id: string; userId: string; email: string; phone: string; name: string; price: number; note: string; photo: string; status: string };
export type ShopOrder = { id: string; email: string; name: string; phone: string; items: { id: string; name: string; price: number }[]; total: number; status: string };

async function list<T>(name: string, field?: string, value?: string) {
  const c = collection(db!, name);
  const s = await getDocs(field ? query(c, where(field, "==", value)) : c);
  return s.docs.map((d) => ({ id: d.id, ...d.data() })) as T[];
}
export const getItems = () => list<Item>("shop");
export const getMyItems = (uid: string) => list<Item>("shop", "ownerId", uid);
export const getListings = (uid?: string) => (uid ? list<Listing>("listings", "userId", uid) : list<Listing>("listings"));
export const getShopOrders = (uid?: string) => (uid ? list<ShopOrder>("shopOrders", "userId", uid) : list<ShopOrder>("shopOrders"));

export const submitListing = (l: Omit<Listing, "id" | "status">) => addDoc(collection(db!, "listings"), { ...l, status: "Pending", createdAt: serverTimestamp() }).then((r) => notify("listing", r.id));
export const placeOrder = (o: object) => addDoc(collection(db!, "shopOrders"), { ...o, status: "Submitted", createdAt: serverTimestamp() }).then((r) => notify("shopOrder", r.id));
// Counts each signed-in person once per item. The rules refuse a second count.
export async function bump(id: string, key: "clicks" | "carts", uid?: string) {
  if (!db || !uid) return;
  const b = writeBatch(db);
  b.set(doc(db, "shop", id, key, uid), { at: serverTimestamp() });
  b.update(doc(db, "shop", id), { [key]: increment(1) });
  await b.commit().catch(() => {});
}
export const MAX_CART = 8; // the database rules check up to 8 prices per order

type Fields = { name: string; price: number; note: string; photo: string };
export const addItem = (ownerId: string, f: Fields) => addDoc(collection(db!, "shop"), { ...f, ownerId, clicks: 0, carts: 0 });
export const editItem = (id: string, f: Fields) => updateDoc(doc(db!, "shop", id), f);
export const setSold = (id: string, sold: boolean) => updateDoc(doc(db!, "shop", id), { sold });
export const removeItem = (id: string) => deleteDoc(doc(db!, "shop", id));
export async function approve(l: Listing, f: Fields) {
  const b = writeBatch(db!);
  b.set(doc(db!, "shop", l.id), { ...f, ownerId: l.userId, clicks: 0, carts: 0 });
  b.update(doc(db!, "listings", l.id), { status: "Approved" });
  await b.commit();
}
export const reject = (id: string) => updateDoc(doc(db!, "listings", id), { status: "Rejected" });
export const setOrderStatus = (id: string, status: string) => updateDoc(doc(db!, "shopOrders", id), { status });

// Shrinks a photo so it fits inside a database record (no paid file storage needed).
export async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 700 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * k; c.height = img.height * k;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}
