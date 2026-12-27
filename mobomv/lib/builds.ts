import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  updateDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  type DocumentData,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { notify } from "@/lib/notify";
import { loadParts } from "@/lib/partsStore";

export type SavedBuild = {
  id: string;
  name: string;
  selections: Record<string, string>;
  totalMvr: number;
  updatedAt?: unknown;
};

function userBuildsRef() {
  if (!auth?.currentUser || !db) {
    throw new Error("Sign in is required before saving a build.");
  }
  return collection(db, "users", auth.currentUser.uid, "builds");
}

export async function saveBuild(
  name: string,
  selections: Record<string, string>,
  totalMvr: number,
) {
  const ref = userBuildsRef();
  const result = await addDoc(ref, {
    name,
    selections,
    totalMvr,
    updatedAt: serverTimestamp(),
  });
  notify("build", result.id);
  return result.id;
}

export async function getSavedBuilds(): Promise<SavedBuild[]> {
  const ref = userBuildsRef();
  await loadParts(); // so parts you added are known
  const result = await getDocs(query(ref, orderBy("updatedAt", "desc")));
  return result.docs.map((item) => {
    const data = item.data() as DocumentData;
    return {
      id: item.id,
      name: String(data.name ?? "Untitled build"),
      selections: (data.selections ?? {}) as Record<string, string>,
      totalMvr: Number(data.totalMvr ?? 0),
      updatedAt: data.updatedAt,
    };
  });
}

export async function renameBuild(id: string, name: string) {
  await updateDoc(doc(userBuildsRef(), id), { name });
}

export async function updateBuild(id: string, selections: Record<string, string>, totalMvr: number) {
  await updateDoc(doc(userBuildsRef(), id), { selections, totalMvr, updatedAt: serverTimestamp() });
}

export async function deleteBuild(id: string) {
  await deleteDoc(doc(userBuildsRef(), id));
}
