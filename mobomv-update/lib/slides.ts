import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type Slide = { id: string; title: string; text: string; seconds: number; createdAt?: { toMillis(): number } };
type Input = Pick<Slide, "title" | "text" | "seconds">;

function need() {
  if (!db) throw new Error("Firebase is not configured");
  return db;
}

export async function getSlides(): Promise<Slide[]> {
  if (!db) return [];
  const snap = await getDocs(collection(db, "slides"));
  return snap.docs
    .map((d) => ({ ...(d.data() as Omit<Slide, "id">), id: d.id }))
    .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
}

export const addSlide = async (s: Input) => { await addDoc(collection(need(), "slides"), { ...s, createdAt: serverTimestamp() }); };
export const updateSlide = (id: string, s: Input) => updateDoc(doc(need(), "slides", id), { ...s });
export const removeSlide = (id: string) => deleteDoc(doc(need(), "slides", id));
