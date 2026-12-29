import * as THREE from "three";
import type { Cat, Part } from "../parts.ts";
import { Kit, slab, type P2, type Piece, type V3 } from "./kit";
import { boardShape, type BoardSpots, type Layout } from "./layout.ts";
import { cutPhoto, photoSkin, type PartPhoto } from "./photo";

// Photos on the smaller parts: processor, cooler, memory, storage, power supply and case.
// The photo is laid on a flat plate, and pcJobs in pc.ts puts that plate on the part.

export type PlateOptions = { w: number; h: number; deep: number; at: V3; turn?: V3; photo: PartPhoto; bad?: boolean };

/** A plate cut to the shape in the photo, with the photo on its front. at is the middle of its back. */
export function makePlate({ w, h, deep, at, turn = [0, 0, 0], photo, bad }: PlateOptions): Piece {
  const kit = new Kit(bad), skin = photoSkin(photo.img, bad), o = photo.outline?.length ? photo.outline : [0, 0, 1, 0, 1, 1, 0, 1], edge: P2[] = [];
  for (let i = 0; i < o.length; i += 2) edge.push([o[i] * w, -o[i + 1] * h]);
  const x = -w / 2, y = h / 2, extra: THREE.Object3D[] = [], drop: { dispose(): void }[] = [skin], blades: THREE.Mesh[] = [];
  kit.add("satin", photo.tones?.side ?? "#232325", slab(edge, deep, 0), [x, y, 0]);
  const front = cutPhoto(new THREE.ShapeGeometry(new THREE.Shape(edge.map(([a, b]) => new THREE.Vector2(a, b)))), w, h), face = new THREE.Mesh(front, skin.mat);
  face.position.set(x, y, deep + 0.08); face.receiveShadow = true; extra.push(face); drop.push(front);
  for (let i = 0; photo.fans && i + 2 < photo.fans.length; i += 3) { // cut each fan out of the photo and let it turn
    const [fx, fy, fr] = photo.fans.slice(i, i + 3).map((v) => v * w), g = cutPhoto(new THREE.CircleGeometry(fr, 56).translate(fx, -fy, 0), w, h).translate(-fx, fy, 0), m = new THREE.Mesh(g, skin.mat);
    m.position.set(x + fx, y - fy, deep + 0.35); blades.push(m); extra.push(m); drop.push(g);
  }
  const piece = kit.piece((dt) => blades.forEach((m) => { m.rotation.z += dt * 5; }), extra);
  piece.group.position.set(...at); piece.group.rotation.set(...turn);
  const group = new THREE.Group(); group.add(piece.group); // the 3D view moves the outer group
  return { group, tick: piece.tick, dispose() { piece.dispose(); drop.forEach((d) => d.dispose()); } };
}

/** The biggest size with the photo's shape that fits in w by h. */
export const fitIn = (w: number, h: number, ratio: number) => { const k = Math.min(w, h * ratio); return { w: k, h: k / ratio }; };
export const isStick = (ratio: number) => ratio > 2.4; // a long thin drive is an M.2 stick, the others are 2.5 inch drives

export type Place = { w: number; h: number; deep: number; at: V3; turn?: V3 };
/** Where the photo goes in this PC. Nothing if that side of the part can't be seen. */
export function placeFor(cat: Cat, part: Part, photo: PartPhoto, l: Layout, spots?: BoardSpots): Place | null {
  const [cx, cy, cz] = l.cpu, r = photo.ratio;
  if (cat === "cpu") return { ...fitIn(40, 40, r), deep: 2.4, at: [cx, cy, cz + 6.4] };
  if (cat === "cooler") {
    if (part.rad) return { ...fitIn(70, 70, r), deep: 2, at: [cx, cy, cz + 52.4] };
    const tall = part.tall ?? 0; if (!tall) return null;
    const low = tall < 80, size = low ? 104 : tall > 160 ? 146 : 128, from = low ? Math.min(12, tall / 2) : 40;
    return { ...fitIn(size, size, r), deep: tall - from, at: [cx, cy, cz + from] };
  }
  if (cat === "ssd") {
    if (isStick(r)) { const [a, t, c, d] = boardShape(l.ff, spots).m2, s = fitIn(Math.min(80, c - a - 6), d - t + 4, r); return { ...s, deep: 1.6, at: [l.board[0] + (a + c) / 2, l.board[1] - (t + d) / 2, l.board[2] + 8.4] }; }
    if (l.kind !== "tower") return null;
    const x0 = l.x0 + 202, x1 = l.x1 - 25; if (x1 - x0 < 45) return null; // on the cover over the power supply, next to its window
    return { ...fitIn(Math.min(100, x1 - x0), l.shroud - l.floor - 14, r), deep: 3.4, at: [(x0 + x1) / 2, (l.floor + l.shroud) / 2, l.glass - 5] };
  }
  if (cat === "psu") {
    const [a, b, c] = part.ff === "SFX" ? [125, 100, 63.5] : [150, 140, 86], [x, y, z] = l.psu.at;
    if (l.psu.visible) return { ...fitIn(a - 4, b - 4, r), deep: 0.8, at: [x, y, z + c / 2 + 0.6] };
    if (l.kind === "tower") return { ...fitIn(168, l.shroud - l.floor - 42, r), deep: 0.5, at: [l.x0 + 109, l.floor + 22 + (l.shroud - l.floor - 40) / 2, l.glass - 4.4] };
    return null;
  }
  if (cat === "case") return { w: l.glass - l.back + 2, h: l.y1 - l.y0, deep: 4, at: [l.x1 + 0.3, (l.y0 + l.y1) / 2, (l.glass + l.back) / 2], turn: [0, Math.PI / 2, 0] };
  return null;
}

/** What holds a photo cooler up: the block on the processor. */
export function makeCoolerFoot({ cpu: [x, y, z], high, bad }: { cpu: V3; high: number; bad?: boolean }): Piece {
  const kit = new Kit(bad); kit.box("metal", "#a9aaae", [46, 46, Math.max(4, high - 4)], [x, y, z + 4 + Math.max(4, high - 4) / 2], 1.5);
  return kit.piece();
}

/** Memory sticks with the photo on their side. */
export function makePhotoMemory({ ff, lights, spots, photo, bad }: { ff: string; lights: boolean; spots?: BoardSpots; photo: PartPhoto; bad?: boolean }): Piece {
  const { u, pitch, n, top, bottom } = boardShape(ff, spots).ram, len = bottom - top, mid = -(top + bottom) / 2, high = Math.min(52, Math.max(24, len / photo.ratio)), low = 6, thick = Math.min(6, pitch * 0.62);
  const group = new THREE.Group(), all: Piece[] = [], bars = new Kit(bad);
  for (let i = 0; i < n; i++) {
    const x = u + i * pitch, p = makePlate({ w: len, h: high, deep: thick, at: [x - thick / 2, mid, low + high / 2], turn: [0, Math.PI / 2, Math.PI / 2], photo, bad });
    all.push(p); group.add(p.group);
    if (lights) bars.box("glow", i % 2 ? "#e20613" : "#ffffff", [thick, len - 2, 2.4], [x, mid, low + high + 1.1], 0.6);
  }
  if (lights) { const b = bars.piece(); all.push(b); group.add(b.group); }
  return { group, dispose: () => all.forEach((p) => p.dispose()) };
}
