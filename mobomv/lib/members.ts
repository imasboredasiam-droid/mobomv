import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { FEE_ID, FREE, feeNow, readFee, startOf, type Fee } from "@/lib/memberFee";
import { notify } from "@/lib/notify";

// Members can put their PCs on the rankings. You manage them in Admin > Rankings.
export type Member = {
  id: string; name: string; email: string; phone: string;
  status: "Waiting" | "Active"; // Waiting = you have not seen the payment yet
  fee: number;                  // what they had to pay when they joined. 0 = joined for free
  sentSlip?: boolean;           // they pressed "Send your slip"
  createdAt?: { toDate(): Date };
};

function need() {
  if (!db || !auth?.currentUser) throw new Error("Please sign in first.");
  return { db, user: auth.currentUser };
}

export async function getFee(): Promise<Fee> {
  return db ? readFee((await getDoc(doc(db, "slides", FEE_ID))).data()) : FREE;
}
// "start" is the same day as a real time, for the database rules.
export const saveFee = (f: Fee) => setDoc(doc(need().db, "slides", FEE_ID), { title: "Membership fee", text: "", seconds: 0, ...f, start: new Date(startOf(f.from)) });

export async function getMe(fee: Fee): Promise<Member | null> {
  const { db, user } = need(), ref = doc(db, "members", user.uid), got = await getDoc(ref);
  if (!got.exists()) return null;
  const me = { ...(got.data() as Omit<Member, "id">), id: user.uid };
  if (me.status === "Waiting" && !feeNow(fee, Date.now())) { // you made it free while they were waiting
    try { await updateDoc(ref, { status: "Active" }); return { ...me, status: "Active" }; } catch {}
  }
  return me;
}
export async function join(name: string, phone: string, fee: number) {
  const { db, user } = need();
  await setDoc(doc(db, "members", user.uid), { name, phone, email: user.email, status: fee ? "Waiting" : "Active", fee, createdAt: serverTimestamp() });
  notify("member", user.uid);
}

/** They pressed "Send your slip": you get a Telegram message to look for the money. */
export async function slipSent() {
  const { db, user } = need();
  await updateDoc(doc(db, "members", user.uid), { sentSlip: true });
  notify("slip", user.uid);
}

// Admin only
export async function getMembers(): Promise<Member[]> {
  const got = await getDocs(collection(need().db, "members")), time = (m: Member) => m.createdAt?.toDate().getTime() ?? Date.now();
  return got.docs.map((d) => ({ ...(d.data() as Omit<Member, "id">), id: d.id })).sort((a, b) => time(b) - time(a));
}
export const confirmMember = (id: string) => updateDoc(doc(need().db, "members", id), { status: "Active" });
/** Also takes the check mark off their PCs on the rankings. */
export async function removeMember(id: string) {
  const { db } = need(), theirs = await getDocs(query(collection(db, "submissions"), where("userId", "==", id)));
  await Promise.all(theirs.docs.filter((d) => d.data().status === "Allowed").map((d) => updateDoc(doc(db, "rankings", d.id), { verified: false }).catch(() => {})));
  await deleteDoc(doc(db, "members", id));
}
