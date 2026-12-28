import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc, updateDoc, type QuerySnapshot } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { SWITCH_ID } from "@/lib/comingSoon";
import { BOARDS_ID } from "@/lib/rankBoard";
import { FEE_ID } from "@/lib/memberFee";

export type Slide = { id: string; title: string; text: string; seconds: number; createdAt?: { toMillis(): number } };
/** Records in this collection that hold the moving logos (lib/logos.ts), not a hero message. */
export const LOGO_IDS = { partners: "logos-partners", trusted: "logos-trusted" } as const;
type Input = Pick<Slide, "title" | "text" | "seconds">;

function need() {
  if (!db) throw new Error("Firebase is not configured");
  return db;
}

// The hero messages and the moving logos ask at the same moment, so they share one download.
let asking: Promise<QuerySnapshot> | null = null;
export const allSlides = () => (asking ??= getDocs(collection(need(), "slides")).finally(() => { asking = null; }));

export async function getSlides(): Promise<Slide[]> {
  if (!db) return [];
  const snap = await allSlides(), other: string[] = [INTRO_ID, CONTACT_ID, SWITCH_ID, BOARDS_ID, FEE_ID, ...Object.values(LOGO_IDS)];
  return snap.docs
    .filter((d) => !other.includes(d.id))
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

// Contact links for the "Contact us" section, set in Admin → Homepage messages.
const CONTACT_ID = "contact";
export type Contact = { instagram: string; whatsapp: string; viber: string };
export async function getContact(): Promise<Contact> {
  const none = { instagram: "", whatsapp: "", viber: "" };
  if (!db) return none;
  const snap = await getDoc(doc(db, "slides", CONTACT_ID));
  const d = snap.exists() ? snap.data() : {};
  return { instagram: String(d.instagram ?? ""), whatsapp: String(d.whatsapp ?? ""), viber: String(d.viber ?? "") };
}
export const saveContact = (c: Contact) =>
  setDoc(doc(need(), "slides", CONTACT_ID), { title: "Contact links", text: "", seconds: 0, ...c, createdAt: serverTimestamp() });

// The "Coming soon" switch, for the admin page. It is saved in lib/comingSoonAction.ts.
export async function getComingSoon(): Promise<boolean> {
  return (await getDoc(doc(need(), "slides", SWITCH_ID))).data()?.comingSoon === true;
}

export const addSlide = async (s: Input) => { await addDoc(collection(need(), "slides"), { ...s, createdAt: serverTimestamp() }); };
export const updateSlide = (id: string, s: Input) => updateDoc(doc(need(), "slides", id), { ...s });
export const removeSlide = (id: string) => deleteDoc(doc(need(), "slides", id));
