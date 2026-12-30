import * as THREE from "three";
import type { Cat, Part } from "../parts.ts";
import { Kit, slab, type P2, type Piece, type V3 } from "./kit";
import { boardShape, filled, type BoardSpots, type Layout } from "./layout.ts";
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

/** The other sides of a case that can have a photo. Its front is just "case". */
export type CaseSide = "caseLeft" | "caseRight" | "caseTop" | "caseBack";
/** The areas in a photo of the open side, and a first guess for where they are. */
export const CASE_BOXES: Record<string, { name: string }> = { pane: { name: "Glass panel" }, inside: { name: "Inside wall" }, cover: { name: "Power supply cover" } }; // the biggest one first, so it lies under the others
export const firstCaseSpots = (): Record<string, number[]> => ({ inside: [0.035, 0.048, 0.861, 0.742], cover: [0.035, 0.744, 0.861, 0.923], pane: [0, 0.004, 0.916, 0.952] });

/** The open side of a case: the frame up front, the wall behind the motherboard at the back, and the cover over the power supply. */
export function makeCaseSide({ l, photo }: { l: Layout; photo: PartPhoto }): Piece {
  const { x0, x1, y0, y1, glass, tray } = l, W = x1 - x0, H = y1 - y0, s = { ...firstCaseSpots(), ...photo.spots }, skin = photoSkin(photo.img), group = new THREE.Group(), drop: { dispose(): void }[] = [skin];
  const lay = (geo: THREE.BufferGeometry, z: number) => { const m = new THREE.Mesh(cutPhoto(geo, W, H), skin.mat); m.position.set(x0, y1, z); m.receiveShadow = true; group.add(m); drop.push(geo); };
  const area = ([a, t, b, d]: number[]) => new THREE.PlaneGeometry((b - a) * W, (d - t) * H).translate(((a + b) / 2) * W, (-(t + d) / 2) * H, 0);
  const path = (a: number, t: number, b: number, d: number) => [[a, d], [b, d], [b, t], [a, t]].map(([x, y]) => new THREE.Vector2(x * W, -y * H)), frame = new THREE.Shape(path(0, 0, 1, 1));
  frame.holes.push(new THREE.Path(path(s.inside[0], s.inside[1], s.inside[2], s.cover[3]).reverse()));
  lay(new THREE.ShapeGeometry(frame), glass + 1.1);
  lay(area([s.inside[0], s.inside[1], s.inside[2], (y1 - l.shroud) / H]), tray - 0.25);
  lay(area(s.cover), glass - 4.8);
  const top = group.children[2]; top.scale.y = (l.shroud - l.floor) / ((s.cover[3] - s.cover[1]) * H); top.position.y = l.floor + s.cover[3] * H * top.scale.y; // the cover can be a touch lower, to make room for a big board
  return { group, dispose: () => drop.forEach((d) => d.dispose()) };
}

export type Place = { w: number; h: number; deep: number; at: V3; turn?: V3 };
/** Where the photo goes in this PC. Nothing if that side of the part can't be seen. */
export function placeFor(cat: Cat | CaseSide, part: Part, photo: PartPhoto, l: Layout, spots?: BoardSpots): Place | null {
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
    if (l.open) return { ...fitIn(96, 70, r), deep: 7, at: [l.open.x1 - 84, l.shroud + 0.4, l.tray + 118], turn: [-Math.PI / 2, 0, 0] }; // lies on the cover
    const x0 = l.x0 + 202, x1 = l.x1 - 25; if (x1 - x0 < 45) return null; // on the cover over the power supply, next to its window
    return { ...fitIn(Math.min(100, x1 - x0), l.shroud - l.floor - 14, r), deep: 3.4, at: [(x0 + x1) / 2, (l.floor + l.shroud) / 2, l.glass - 5] };
  }
  if (cat === "psu") {
    const [a, b, c] = part.ff === "SFX" ? [125, 100, 63.5] : [150, 140, 86], [x, y, z] = l.psu.at;
    if (l.psu.visible) return { ...fitIn(a - 4, b - 4, r), deep: 0.8, at: [x, y, z + c / 2 + 0.6] };
    if (l.kind === "tower" && !l.open) return { ...fitIn(168, l.shroud - l.floor - 42, r), deep: 0.5, at: [l.x0 + 109, l.floor + 22 + (l.shroud - l.floor - 40) / 2, l.glass - 4.4] };
    return null;
  }
  if (cat === "case") return { w: l.glass - l.back + 2, h: l.y1 - l.y0, deep: 4, at: [l.x1 + 0.3, (l.y0 + l.y1) / 2, (l.glass + l.back) / 2], turn: [0, Math.PI / 2, 0] };
  const mid: V3 = [(l.x0 + l.x1) / 2, (l.y0 + l.y1) / 2, (l.glass + l.back) / 2], deep = 0.6, w = l.x1 - l.x0, h = l.y1 - l.y0, thick = l.glass - l.back;
  if (cat === "caseRight") return { w, h, deep, at: [mid[0], mid[1], l.back - 1.2], turn: [0, Math.PI, 0] };
  if (cat === "caseTop") return { w: w + 2, h: thick + 2, deep, at: [mid[0], l.y1 + 0.1, mid[2]], turn: [-Math.PI / 2, 0, 0] };
  if (cat === "caseBack") return { w: thick, h, deep, at: [l.x0 - 1.2, mid[1], mid[2]], turn: [0, -Math.PI / 2, 0] };
  return null;
}

/** What holds a photo cooler up: the block on the processor. */
export function makeCoolerFoot({ cpu: [x, y, z], high, bad }: { cpu: V3; high: number; bad?: boolean }): Piece {
  const kit = new Kit(bad); kit.box("metal", "#a9aaae", [46, 46, Math.max(4, high - 4)], [x, y, z + 4 + Math.max(4, high - 4) / 2], 1.5);
  return kit.piece();
}

/** Memory sticks with the photo on their side. */
export function makePhotoMemory({ ff, lights, sticks, spots, photo, bad }: { ff: string; lights: boolean; sticks?: number; spots?: BoardSpots; photo: PartPhoto; bad?: boolean }): Piece {
  const { u, pitch, n, top, bottom } = boardShape(ff, spots).ram, len = bottom - top, mid = -(top + bottom) / 2, high = Math.min(52, Math.max(24, len / photo.ratio)), low = 6, thick = Math.min(6, pitch * 0.62);
  const group = new THREE.Group(), all: Piece[] = [], bars = new Kit(bad);
  filled(n, sticks).forEach((slot, i) => {
    const x = u + slot * pitch, p = makePlate({ w: len, h: high, deep: thick, at: [x - thick / 2, mid, low + high / 2], turn: [0, Math.PI / 2, Math.PI / 2], photo, bad });
    all.push(p); group.add(p.group);
    if (lights) bars.box("glow", i % 2 ? "#e20613" : "#ffffff", [thick, len - 2, 2.4], [x, mid, low + high + 1.1], 0.6);
  });
  if (lights) { const b = bars.piece(); all.push(b); group.add(b.group); }
  return { group, dispose: () => all.forEach((p) => p.dispose()) };
}
