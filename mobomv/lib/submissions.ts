import { collection, doc, getDoc, getDocs, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import { toSel, type Sel } from "@/lib/parts";
import { loadParts } from "@/lib/partsStore";
import type { RankedInput } from "@/lib/rankings";

// Submit my build: people send their PC for the rankings, and you allow it in Admin > Rankings.
export type Submission = {
  id: string; userId: string; email: string; phone: string; name: string; parts: string; sel: Sel; price: number | null;
  hasPhoto: boolean;
  status: "Waiting" | "Allowed" | "Refused"; why?: string;
  createdAt?: { toDate(): Date };
};
type Input = Pick<Submission, "phone" | "name" | "parts" | "sel" | "price">;

function need() {
  if (!db || !auth?.currentUser) throw new Error("Please sign in first.");
  return { db, user: auth.currentUser };
}

export async function sendBuild(d: Input, photo: string) {
  const { db, user } = need(), ref = doc(collection(db, "submissions")), batch = writeBatch(db);
  batch.set(ref, { ...d, userId: user.uid, email: user.email, hasPhoto: !!photo, status: "Waiting", createdAt: serverTimestamp() });
  if (photo) batch.set(doc(db, "submissionPhotos", ref.id), { userId: user.uid, photo });
  await batch.commit();
  notify("submission", ref.id);
}
async function list(mine: boolean) {
  const { db, user } = need();
  await loadParts(); // so parts you added are known
  const all = collection(db, "submissions"), got = await getDocs(mine ? query(all, where("userId", "==", user.uid)) : query(all, where("status", "==", "Waiting")));
  const time = (s: Submission) => s.createdAt?.toDate().getTime() ?? Date.now();
  return got.docs.map((d) => { const s = d.data() as Omit<Submission, "id">; return { ...s, id: d.id, sel: toSel(s.sel) }; }).sort((a, b) => time(b) - time(a));
}
export const getMyBuildsSent = () => list(true);
export const getWaiting = () => list(false); // admins only

/** The photo of their PC. It is deleted when you allow or refuse the build. */
export async function getPhoto(id: string) {
  return String((await getDoc(doc(need().db, "submissionPhotos", id))).data()?.photo ?? "");
}
/** Puts the build on the rankings. payer: also makes this person a member, when you were still waiting for the money. */
export async function allowBuild(id: string, d: RankedInput, payer?: string) {
  const { db } = need(), batch = writeBatch(db);
  batch.set(doc(db, "rankings", id), { ...d, votes: 0, createdAt: serverTimestamp() });
  batch.update(doc(db, "submissions", id), { status: "Allowed" });
  if (payer) batch.update(doc(db, "members", payer), { status: "Active" });
  batch.delete(doc(db, "submissionPhotos", id));
  await batch.commit();
}
export async function refuseBuild(id: string, why: string) {
  const { db } = need(), batch = writeBatch(db);
  batch.update(doc(db, "submissions", id), { status: "Refused", why });
  batch.delete(doc(db, "submissionPhotos", id));
  await batch.commit();
}
