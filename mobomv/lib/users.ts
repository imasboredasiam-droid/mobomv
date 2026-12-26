import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import type { User } from "firebase/auth";
import { db } from "@/lib/firebase";

// Creates or refreshes the signed-in user's own profile at users/{uid}.
export async function saveUserProfile(user: User) {
  if (!db) return;
  await setDoc(
    doc(db, "users", user.uid),
    {
      email: user.email,
      createdAt: user.metadata.creationTime ?? null,
      lastSeenAt: serverTimestamp(),
    },
    { merge: true },
  );
}
