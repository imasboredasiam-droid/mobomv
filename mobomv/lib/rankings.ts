"use client";
import { collection, deleteDoc, doc, getDoc, getDocs, increment, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";
import { SWITCH_ID } from "@/lib/comingSoon";
import { auth, db } from "@/lib/firebase";
import { toSel, type Sel } from "@/lib/parts";
import { loadParts } from "@/lib/partsStore";
import { BOARDS_ID, readBoards, type Board, type Ranked } from "@/lib/rankBoard";

// Maldives PC rankings. You add and change PCs in Admin > Rankings. Visitors can only vote.
export type RankedInput = Omit<Ranked, "id" | "votes" | "at">;

function need() { if (!db) throw new Error("Firebase is not configured"); return db; }
const num = (v: unknown) => (typeof v === "number" ? v : null);
const fix = (id: string, d: Record<string, unknown>): Ranked => ({
  id, name: String(d.name ?? ""), parts: String(d.parts ?? ""), sel: toSel((d.sel ?? {}) as Partial<Sel>),
  score: num(d.score), price: num(d.price), founding: d.founding === true, verified: d.verified === true, votes: num(d.votes) ?? 0, cats: Array.isArray(d.cats) ? d.cats.map(String) : [], img: String(d.img ?? ""),
  at: (d.createdAt as { toDate(): Date } | null)?.toDate().getTime() ?? Date.now(),
});

export async function getRanked(top?: number): Promise<Ranked[]> {
  if (!db) return [];
  await loadParts(); // so parts you added are known
  const got = await getDocs(query(collection(db, "rankings"), orderBy("votes", "desc"), limit(top ?? 200)));
  return got.docs.map((d) => fix(d.id, d.data()));
}
export async function getRankedOne(id: string): Promise<Ranked | null> {
  if (!db) return null;
  await loadParts();
  const got = await getDoc(doc(db, "rankings", id));
  return got.exists() ? fix(got.id, got.data()) : null;
}

/** The categories, in the order they show. They are kept in the slides collection, so they need no rules of their own. */
export async function getBoards(): Promise<Board[]> {
  return readBoards(db ? (await getDoc(doc(db, "slides", BOARDS_ID))).data()?.boards : null);
}
export const saveBoards = (boards: Board[]) => setDoc(doc(need(), "slides", BOARDS_ID), { title: "Ranking categories", text: "", seconds: 0, boards });

/** The PCs this person voted for. */
export async function getMyVotes(): Promise<string[]> {
  const uid = auth?.currentUser?.uid;
  return uid ? (await getDocs(collection(need(), "users", uid, "votes"))).docs.map((d) => d.id) : [];
}
/** Adds or takes back one vote. The database rules refuse a second vote from the same person. */
export async function vote(id: string, yes: boolean) {
  const uid = auth?.currentUser?.uid, db = need(), batch = writeBatch(db);
  if (!uid) throw new Error("Please sign in first.");
  const mark = doc(db, "users", uid, "votes", id);
  if (yes) batch.set(mark, { at: serverTimestamp() }); else batch.delete(mark);
  batch.update(doc(db, "rankings", id), { votes: increment(yes ? 1 : -1) });
  await batch.commit();
}

// Admin only
export const newId = () => doc(collection(need(), "rankings")).id;
export const addRanked = (id: string, d: RankedInput) => setDoc(doc(need(), "rankings", id), { ...d, votes: 0, createdAt: serverTimestamp() });
export const editRanked = (id: string, d: RankedInput) => updateDoc(doc(need(), "rankings", id), { ...d });
export const removeRanked = (id: string) => deleteDoc(doc(need(), "rankings", id));

// The switch in Admin > Rankings. It is kept in the same record as the Coming soon switch.
let asking: Promise<boolean> | null = null;
export const rankingsOpen = () => (asking ??= (async () => (db ? (await getDoc(doc(db, "slides", SWITCH_ID))).data()?.rankings === true : false))().catch((e) => { asking = null; throw e; }));
export async function setRankingsOpen(on: boolean) {
  await setDoc(doc(need(), "slides", SWITCH_ID), { rankings: on }, { merge: true });
  asking = Promise.resolve(on);
}
/** null = not known yet. It remembers the last answer, so the menu doesn't jump. */
export function useRankingsOpen(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let here = true;
    try { if (localStorage.getItem("mobomv-rankings") === "1") setOn(true); } catch {}
    rankingsOpen().then((v) => { if (here) setOn(v); try { localStorage.setItem("mobomv-rankings", v ? "1" : "0"); } catch {} }).catch(() => { if (here) setOn((v) => v ?? false); });
    return () => { here = false; };
  }, []);
  return on;
}
