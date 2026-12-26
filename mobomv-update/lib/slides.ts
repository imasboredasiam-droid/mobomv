import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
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
    .filter((d) => d.id !== INTRO_ID)
    .map((d) => ({ ...(d.data() as Omit<Slide, "id">), id: d.id }))
    .sort((a, b) => (a.createdAt?.toMillis() ?? 0) - (b.createdAt?.toMillis() ?? 0));
}

// The text under "What it checks for you" on the homepage. It lives in the slides
// collection (admins can already write there) under a fixed id, and is left out of the hero.
const INTRO_ID = "checks-intro";
export async function getChecksIntro(): Promise<string> {
  if (!db) return "";
  const snap = await getDoc(doc(db, "slides", INTRO_ID));
  return snap.exists() ? String(snap.data().text ?? "") : "";
}
export const saveChecksIntro = (text: string) =>
  setDoc(doc(need(), "slides", INTRO_ID), { title: "What it checks intro", text, seconds: 0, createdAt: serverTimestamp() });

export const addSlide = async (s: Input) => { await addDoc(collection(need(), "slides"), { ...s, createdAt: serverTimestamp() }); };
export const updateSlide = (id: string, s: Input) => updateDoc(doc(need(), "slides", id), { ...s });
export const removeSlide = (id: string) => deleteDoc(doc(need(), "slides", id));
