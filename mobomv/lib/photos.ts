"use client";
import { deleteField, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { db } from "@/lib/firebase";
import { CATS, type Cat, type Sel } from "@/lib/parts";
import type { Photos } from "@/lib/pc3d/pc";
import type { PartPhoto } from "@/lib/pc3d/photo";
import type { CaseSide } from "@/lib/pc3d/wear";

// Real product photos for the 3D parts. You add them in Admin > Part photos.
export type PhotoCat = Cat | CaseSide; // every part can have one, and a case can have one for each side
export const CASE_SIDES: { cat: PhotoCat; name: string }[] = [{ cat: "case", name: "Front" }, { cat: "caseLeft", name: "Glass side and inside" }, { cat: "caseTop", name: "Top" }, { cat: "caseRight", name: "Other side" }, { cat: "caseBack", name: "Back" }];
const ALL = [...(Object.keys(CATS) as PhotoCat[]), "caseLeft", "caseRight", "caseTop", "caseBack"] as PhotoCat[];
/** The kind of part a photo is for. */
export const partOf = (cat: PhotoCat) => (cat.startsWith("case") ? "case" : cat) as Cat;
export const nameOf = (cat: PhotoCat, id: string) => `${partOf(cat)}-${id}${cat === partOf(cat) ? "" : "-" + cat.slice(4).toLowerCase()}`; // like "case-abc-top"
const LIST = "list"; // a small record with the names of the parts that have a photo
const seen = new Map<string, Promise<PartPhoto | null>>(); // each photo is loaded once per visit
let list: Promise<string[]> | null = null;

/** Names of the parts that have a photo, like "gpu-5090a". */
export function photoList(): Promise<string[]> {
  if (!db) return Promise.resolve([]);
  return (list ??= getDoc(doc(db, "partPhotos", LIST)).then((s) => Object.keys(s.data() ?? {})).catch(() => { list = null; return []; }));
}

/** No photo, or the rules are not published yet: the part keeps its MoboMV look. */
export async function getPhoto(cat: PhotoCat, id: string): Promise<PartPhoto | null> {
  const key = nameOf(cat, id);
  if (!db || !(await photoList()).includes(key)) return null;
  if (!seen.has(key)) seen.set(key, getDoc(doc(db, "partPhotos", key)).then((s) => (s.exists() ? (s.data() as PartPhoto) : null)).catch(() => { seen.delete(key); return null; }));
  return seen.get(key)!;
}

export async function savePhoto(cat: PhotoCat, id: string, photo: PartPhoto) {
  if (!db) throw new Error("Firebase is not configured");
  const { img, ratio, outline = [], fans = [], spots = {}, tones = {} } = photo, key = nameOf(cat, id), both = writeBatch(db);
  both.set(doc(db, "partPhotos", key), { img, ratio, outline, fans, spots, tones, updatedAt: serverTimestamp() });
  both.set(doc(db, "partPhotos", LIST), { [key]: true }, { merge: true });
  await both.commit();
  seen.set(key, Promise.resolve(photo)); list = null;
}
export async function removePhoto(cat: PhotoCat, id: string) {
  if (!db) throw new Error("Firebase is not configured");
  const key = nameOf(cat, id), both = writeBatch(db);
  both.delete(doc(db, "partPhotos", key));
  both.set(doc(db, "partPhotos", LIST), { [key]: deleteField() }, { merge: true });
  await both.commit();
  seen.delete(key); list = null;
}

/** The photos for the picked parts. */
export function usePhotos(sel: Sel, off = false): Photos {
  const [got, setGot] = useState<Partial<Record<PhotoCat, [string, PartPhoto | null]>>>({}), ids = ALL.map((c) => sel[partOf(c)]).join(" ");
  useEffect(() => {
    if (off) return;
    let open = true;
    const picked = ids.split(" ");
    Promise.all(ALL.map(async (c, i) => [c, [picked[i], await getPhoto(c, picked[i])]] as const)).then((all) => { if (open) setGot(Object.fromEntries(all)); });
    return () => { open = false; };
  }, [ids, off]);
  // while new photos load, a part never wears the photo of the part before it
  return useMemo(() => { const picked = ids.split(" "); return Object.fromEntries(ALL.map((c, i) => [c, got[c]?.[0] === picked[i] ? got[c]![1] : null])); }, [got, ids]);
}
