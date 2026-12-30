"use client";
import { deleteField, doc, FieldPath, getDocFromServer, setDoc, updateDoc } from "firebase/firestore";
import { useEffect, useSyncExternalStore } from "react";
import { db } from "@/lib/firebase";
import { applyParts, partKey } from "@/lib/partForm";
import type { Cat, Part } from "@/lib/parts";

// Parts you add or change in Admin > Parts. They are all kept in one record (catalog/parts),
// so opening the site costs one read, however many parts there are.
type Store = { state: "loading" | "ready" | "failed"; version: number };
const FIRST: Store = { state: db ? "loading" : "ready", version: 0 };
let store = FIRST, saved: Record<string, unknown> = {}, trying: Record<string, unknown> = {}, loading: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function show(state: Store["state"]) {
  applyParts({ ...saved, ...trying });
  store = { state, version: store.version + 1 };
  listeners.forEach((f) => f());
}
const record = () => { if (!db) throw new Error("Firebase is not configured"); return doc(db, "catalog", "parts"); };

/** Loads your parts once per visit. If that fails, the site goes on with the parts from lib/parts.ts. */
export function loadParts(): Promise<boolean> {
  if (!db) return Promise.resolve(true);
  return (loading ??= getDocFromServer(record())
    .then((s) => { saved = s.data() ?? {}; show("ready"); return true; })
    .catch(() => { loading = null; if (store.state === "loading") show("failed"); return false; }));
}

/** Draws the component again when the parts list changes. */
export function useParts(): Store {
  const now = useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, () => store, () => FIRST);
  useEffect(() => { loadParts(); }, []);
  return now;
}

type Own = { cat: Cat; part: Part };
const byKey = (list: Own[]): Record<string, unknown> =>
  Object.fromEntries(list.map(({ cat, part }) => [partKey(cat, part.id), Object.fromEntries(Object.entries(part).filter(([, v]) => v !== undefined))])); // Firestore refuses empty values

/** Saves parts in one go, so either all of them are saved or none. */
export async function saveParts(list: Own[]) {
  const all = byKey(list), keys = Object.keys(all);
  if (!keys.length) return;
  await setDoc(record(), all, { mergeFields: keys.map((k) => new FieldPath(k)) }); // only touches these parts
  saved = { ...saved, ...all }; show("ready");
}
export const savePart = (cat: Cat, part: Part) => saveParts([{ cat, part }]);
/** Shows parts that are not saved yet, only in this browser. Admin > Paste a build uses it for its 3D view. Call it empty to take them away. */
export function tryParts(list: Own[] = []) { trying = byKey(list); show(store.state); }
/** Built-in parts only: back to the version in lib/parts.ts. */
export async function resetPart(cat: Cat, id: string) {
  const key = partKey(cat, id);
  await updateDoc(record(), new FieldPath(key), deleteField());
  saved = { ...saved }; delete saved[key]; show("ready");
}
export const isChanged = (cat: Cat, id: string) => partKey(cat, id) in saved;
