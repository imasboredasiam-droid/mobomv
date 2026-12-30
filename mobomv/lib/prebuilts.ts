import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { loadParts } from "@/lib/partsStore";
import { total, toSel, type Sel } from "@/lib/parts";

// Ready-made builds that you add in Admin → Ready-made builds and show on the homepage.
export type Prebuilt = {
  id: string;
  name: string;        // e.g. "Budget 1080p gamer"
  label: string;       // e.g. "Under MVR 12k"
  note: string;        // one short line about the build (optional)
  price: number | null; // your own price; empty means the parts are added up
  order: number;       // lower shows first
  selections: Sel;
};
export type PrebuiltInput = Omit<Prebuilt, "id">;

function need() {
  if (!db) throw new Error("Firebase is not configured");
  return db;
}

const fix = (id: string, d: Record<string, unknown>): Prebuilt => ({
  id,
  name: String(d.name ?? ""),
  label: String(d.label ?? ""),
  note: String(d.note ?? ""),
  price: typeof d.price === "number" ? d.price : null,
  order: typeof d.order === "number" ? d.order : 0,
  selections: toSel((d.selections ?? {}) as Partial<Sel>),
});

export async function getPrebuilts(): Promise<Prebuilt[]> {
  if (!db) return [];
  await loadParts(); // so parts you added are known
  const snap = await getDocs(collection(db, "prebuilts"));
  return snap.docs.map((d) => fix(d.id, d.data())).sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export async function getPrebuilt(id: string): Promise<Prebuilt | null> {
  if (!db) return null;
  await loadParts();
  const snap = await getDoc(doc(db, "prebuilts", id));
  return snap.exists() ? fix(snap.id, snap.data()) : null;
}

/** The price people see: yours if you typed one, otherwise the parts added up. */
export const shownPrice = (b: Prebuilt) => b.price ?? total(b.selections);

/** Gives back the id of the new build. */
export const addPrebuilt = (b: PrebuiltInput): Promise<string> =>
  addDoc(collection(need(), "prebuilts"), { ...b, updatedAt: serverTimestamp() }).then((d) => d.id);
export const updatePrebuilt = (id: string, b: PrebuiltInput) =>
  updateDoc(doc(need(), "prebuilts", id), { ...b, updatedAt: serverTimestamp() });
export const removePrebuilt = (id: string) => deleteDoc(doc(need(), "prebuilts", id));
