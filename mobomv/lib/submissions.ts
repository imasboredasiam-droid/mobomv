import { collection, doc, getDoc, getDocs, query, serverTimestamp, updateDoc, where, writeBatch } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import type { RankedInput } from "@/lib/rankings";

// Submit my build: verified members send photos of their PC. You build it in 3D and allow it in Admin > Rankings.
export type Submission = {
  id: string; userId: string; email: string; phone: string; name: string; parts: string; price: number | null;
  hasPhoto: boolean;
  status: "Waiting" | "Building" | "Allowed" | "Refused"; why?: string;
  createdAt?: { toDate(): Date };
};
type Input = Pick<Submission, "phone" | "name" | "parts" | "price">;

function need() {
  if (!db || !auth?.currentUser) throw new Error("Please sign in first.");
  return { db, user: auth.currentUser };
}

export async function sendBuild(d: Input, photo: string, inside: string) {
  const { db, user } = need(), ref = doc(collection(db, "submissions")), batch = writeBatch(db);
  batch.set(ref, { ...d, userId: user.uid, email: user.email, hasPhoto: true, status: "Waiting", createdAt: serverTimestamp() });
  batch.set(doc(db, "submissionPhotos", ref.id), { userId: user.uid, photo, inside });
  await batch.commit();
  notify("submission", ref.id);
}
async function list(mine: boolean) {
  const { db, user } = need();
  const all = collection(db, "submissions"), got = await getDocs(mine ? query(all, where("userId", "==", user.uid)) : query(all, where("status", "in", ["Waiting", "Building"])));
  const time = (s: Submission) => s.createdAt?.toDate().getTime() ?? Date.now();
  return got.docs.map((d) => ({ ...(d.data() as Omit<Submission, "id">), id: d.id })).sort((a, b) => time(b) - time(a));
}
export const getMyBuildsSent = () => list(true);
export const getWaiting = () => list(false); // admins only

/** The photos of their PC. They are deleted when you allow or refuse the build. */
export async function getPhotos(id: string) {
  const d = (await getDoc(doc(need().db, "submissionPhotos", id))).data();
  return [d?.photo, d?.inside].filter((p): p is string => typeof p === "string" && p !== "");
}
/** They see "Being built in 3D" in their profile. */
export const startBuilding = (id: string) => updateDoc(doc(need().db, "submissions", id), { status: "Building" });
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
