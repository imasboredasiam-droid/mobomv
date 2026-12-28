import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import { upgrades, type Cat, type Sel } from "@/lib/parts";
import { loadParts } from "@/lib/partsStore";

// Improve my PC: people send their specs, and you reply in Admin > Improve my PC.
// If you change USES, change the same list in firestore.rules too.
export const USES = ["Gaming", "School or work", "Video editing", "Streaming"] as const;
export type Upgrade = { cat: Cat; name: string; price: number; shop?: string };
export type Reply = { first: string; next: string; keep: string; now: Sel; after: Sel };
export type Improve = {
  id: string; userId: string; email: string; phone: string; specs: string; use: string; budget: number;
  hasPhoto: boolean; rank: boolean; username?: string;
  status: "Waiting" | "Answered" | "Wanted"; // Wanted = they pressed "I want these upgrades"
  createdAt?: { toDate(): Date };
  items?: Upgrade[]; // the upgrades and their prices on the day you replied
} & Partial<Reply>;

function need() {
  if (!db || !auth?.currentUser) throw new Error("Please sign in first.");
  return { db, user: auth.currentUser };
}

export async function sendPc(d: { phone: string; specs: string; use: string; budget: number; rank: boolean; username?: string }, photo: string) {
  const { db, user } = need();
  const ref = doc(collection(db, "improve")), batch = writeBatch(db);
  batch.set(ref, { ...d, userId: user.uid, email: user.email, hasPhoto: !!photo, status: "Waiting", createdAt: serverTimestamp() });
  if (photo) batch.set(doc(db, "improvePhotos", ref.id), { userId: user.uid, img: photo });
  await batch.commit();
  notify("improve", ref.id);
}

async function list(mine: boolean) {
  const { db, user } = need();
  await loadParts(); // so parts you added are known
  const all = collection(db, "improve");
  const got = await getDocs(mine ? query(all, where("userId", "==", user.uid)) : all);
  const time = (r: Improve) => r.createdAt?.toDate().getTime() ?? Date.now();
  return got.docs.map((d) => ({ ...(d.data() as Omit<Improve, "id">), id: d.id })).sort((a, b) => time(b) - time(a));
}
export const getMyPcs = () => list(true);
export const getAllPcs = () => list(false); // admins only

export async function getPhoto(id: string): Promise<string> {
  const got = await getDoc(doc(need().db, "improvePhotos", id));
  return String(got.data()?.img ?? "");
}

export const sendReply = (id: string, r: Reply) =>
  updateDoc(doc(need().db, "improve", id), { ...r, items: upgrades(r.now, r.after), status: "Answered", updatedAt: serverTimestamp() });

export async function wantUpgrades(id: string) {
  await updateDoc(doc(need().db, "improve", id), { status: "Wanted", updatedAt: serverTimestamp() });
  notify("improveYes", id);
}

export async function removePc(id: string) {
  const { db } = need(), batch = writeBatch(db);
  batch.delete(doc(db, "improve", id)); batch.delete(doc(db, "improvePhotos", id));
  await batch.commit();
}

const MAX = 650_000; // letters. The database rules allow 700,000 here, and 450,000 for Submit my build

/** Makes a screenshot small enough for the database, but keeps it as big as possible so the text stays readable. */
export async function shrinkShot(file: File, max = MAX): Promise<string> {
  const img = await createImageBitmap(file), c = document.createElement("canvas"), g = c.getContext("2d")!;
  for (const [side, quality] of [[1800, 0.8], [1500, 0.75], [1200, 0.7], [900, 0.65], [700, 0.6]]) {
    const k = Math.min(1, side / Math.max(img.width, img.height));
    c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL("image/jpeg", quality);
    if (out.length <= max) return out;
  }
  throw new Error("too big");
}
