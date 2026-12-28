import { doc, getDoc, runTransaction, serverTimestamp, type DocumentData } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { allSlides, LOGO_IDS } from "@/lib/slides";
import { clearColor, edgeColor, seenBox } from "@/lib/logoSize";

// The moving logos on the homepage: "Partners" and "Trusted by". You manage them in Admin > Partner logos.
// They are saved in the slides collection (everyone reads, admins write), so the database rules stay the same.
export type Which = keyof typeof LOGO_IDS;
export type LogoItem = {
  id: string;
  name: string;
  url: string;   // the shop's page (optional)
  img: string;   // the logo, saved as text
  ratio: number; // width / height
  dark: string;  // in dark mode: "" = same logo, "white" = turned white, anything else = another logo
  darkRatio: number;
  on: boolean;   // only shown once the shop said yes
};
export type Strip = { show: boolean; logos: LogoItem[] };

// Partners is on from the start. Trusted by stays off until you turn it on.
const toStrip = (which: Which, d?: DocumentData): Strip => ({
  show: typeof d?.show === "boolean" ? d.show : which === "partners",
  logos: Array.isArray(d?.logos) ? d.logos : [],
});

/** Both strips for the homepage, with only the logos that are switched on. */
export async function shownLogos(): Promise<Record<Which, LogoItem[]>> {
  if (!db) return { partners: [], trusted: [] };
  const docs = (await allSlides()).docs;
  const on = (which: Which) => {
    const strip = toStrip(which, docs.find((d) => d.id === LOGO_IDS[which])?.data());
    return strip.show ? strip.logos.filter((l) => l.on && l.img) : [];
  };
  return { partners: on("partners"), trusted: on("trusted") };
}

export async function getStrip(which: Which): Promise<Strip> {
  if (!db) throw new Error("Firebase is not configured");
  return toStrip(which, (await getDoc(doc(db, "slides", LOGO_IDS[which]))).data());
}

export const FULL = "full";
/** Changes one strip, starting from what is saved right now, and returns the new one. */
export async function changeStrip(which: Which, change: (s: Strip) => Strip): Promise<Strip> {
  if (!db) throw new Error("Firebase is not configured");
  const ref = doc(db, "slides", LOGO_IDS[which]);
  return runTransaction(db, async (t) => {
    const next = change(toStrip(which, (await t.get(ref)).data()));
    if (JSON.stringify(next).length > 900000) throw new Error(FULL); // one database record holds 1 MB
    t.set(ref, { title: "Homepage logos", text: "", seconds: 0, ...next, createdAt: serverTimestamp() });
    return next;
  });
}

const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

/** Reads a logo file, takes away a plain background if asked, cuts off the empty edges and makes it small. */
export async function readLogo(file: File, clear: boolean): Promise<{ img: string; ratio: number; plain: boolean }> {
  const link = URL.createObjectURL(file);
  try {
    const pic = new Image(); pic.src = link; await pic.decode();
    const pw = pic.naturalWidth || 600, ph = pic.naturalHeight || 300;
    const k = (file.type === "image/svg+xml" ? 1200 : Math.min(1200, Math.max(pw, ph))) / Math.max(pw, ph);
    const big = sheet(pw * k, ph * k), g = big.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(pic, 0, 0, big.width, big.height);
    const dots = g.getImageData(0, 0, big.width, big.height), back = edgeColor(dots.data, big.width, big.height);
    if (clear && back) { clearColor(dots.data, back); g.putImageData(dots, 0, 0); }
    const box = seenBox(dots.data, big.width, big.height);
    if (!box) throw new Error("empty");
    const [x, y, w, h] = box, s = Math.min(1, 620 / w, 170 / h), small = sheet(w * s, h * s), p = small.getContext("2d")!;
    p.imageSmoothingQuality = "high";
    p.drawImage(big, x, y, w, h, 0, 0, small.width, small.height);
    return { img: small.toDataURL("image/webp", 0.9), ratio: +(w / h).toFixed(3), plain: !!back };
  } finally { URL.revokeObjectURL(link); }
}
