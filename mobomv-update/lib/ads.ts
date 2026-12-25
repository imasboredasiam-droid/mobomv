import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type Ad = { id: string; shop: string; message: string; url: string; image?: string; sponsored?: boolean; logo?: string; seconds?: number };

export async function getAds(): Promise<Ad[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, "ads"));
  return snap.docs.map((d) => ({ ...(d.data() as Omit<Ad, "id">), id: d.id }));
}

export async function addAd(ad: Omit<Ad, "id">) {
  if (!db) throw new Error("Firebase is not configured");
  await addDoc(collection(db, "ads"), { ...ad, createdAt: serverTimestamp() });
}

export async function updateAd(id: string, ad: Omit<Ad, "id">) {
  if (!db) throw new Error("Firebase is not configured");
  await updateDoc(doc(db, "ads", id), { ...ad });
}

export async function removeAd(id: string) {
  if (!db) throw new Error("Firebase is not configured");
  await deleteDoc(doc(db, "ads", id));
}

export async function isAdmin(uid: string) {
  if (!db) return false;
  return (await getDoc(doc(db, "admins", uid))).exists();
}
