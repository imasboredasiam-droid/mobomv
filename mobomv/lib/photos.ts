"use client";
import { deleteField, doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import type { Sel } from "@/lib/parts";
import type { Photos } from "@/lib/pc3d/pc";
import type { PartPhoto } from "@/lib/pc3d/photo";

// Real product photos for the 3D parts. You add them in Admin > Part photos.
export type PhotoCat = "gpu" | "board";
const nameOf = (cat: PhotoCat, id: string) => `${cat}-${id}`;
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

/** The photos for the picked graphics card and motherboard. */
export function usePhotos(sel: Sel, off = false): Photos {
  const { gpu, board } = sel, [got, setGot] = useState<{ gpu: [string, PartPhoto | null]; board: [string, PartPhoto | null] } | null>(null);
  useEffect(() => {
    if (off) return;
    let open = true;
    Promise.all([getPhoto("gpu", gpu), getPhoto("board", board)]).then(([g, b]) => { if (open) setGot({ gpu: [gpu, g], board: [board, b] }); });
    return () => { open = false; };
  }, [gpu, board, off]);
  const same = <T,>(p: [string, T] | undefined, id: string) => (p && p[0] === id ? p[1] : null);
  return { gpu: same(got?.gpu, gpu), board: same(got?.board, board) };
}
