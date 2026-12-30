import * as THREE from "three";
import { FLAG, Kit, WHITE, chamferBox, cutRect, slab, type P2, type Piece, type V3 } from "./kit";
import { cardPlug } from "./gpu";
import { boardShape } from "./layout.ts";
import { lit } from "./light";

// Parts that wear a real product photo. The photo is made in Admin > Part photos.

export type PartPhoto = {
  img: string;                        // the straightened photo (JPEG, saved as text)
  ratio: number;                      // width / height of the photo
  outline?: number[];                 // its edge as x,y,x,y... from 0 to 1, from the top left
  fans?: number[];                    // graphics card and cooler: x,y,size of each fan, as parts of the photo's width (y too)
  spots?: Record<string, number[]>;   // motherboard: raised areas as left,top,right,bottom from 0 to 1
  tones?: Record<string, string>;     // colours for the sides
};

/** Raised areas of a motherboard photo, with their height in mm. cpu and ram only move the cooler and memory. */
export const RAISED: Record<string, { name: string; high: number }> = {
  ports: { name: "Back ports cover", high: 27 }, top: { name: "Top heatsink", high: 20 }, cpu: { name: "Processor", high: 0 },
  ram: { name: "Memory slots", high: 0 }, chip: { name: "Chipset cover", high: 9 }, m2: { name: "SSD and card slot covers", high: 8 },
};
/** A first guess for each area. People drag them to the right place in the photo. */
export function firstSpots(ff: string): Record<string, number[]> {
  const b = boardShape(ff), f = (l: number, t: number, r: number, d: number) => [l / b.w, t / b.h, r / b.w, d / b.h].map((v) => Math.min(1, Math.max(0, +v.toFixed(4))));
  const [u, v] = b.socket, r = b.ram, low = b.slots[0].v;
  const out: Record<string, number[]> = { ports: f(0, b.io.top, b.io.u2 - 4, b.io.bottom - 20), top: f(b.topFins[0] - 4, 2, b.topFins[2], b.topFins[3] + 4), cpu: f(u - 24, v - 24, u + 24, v + 24), ram: f(r.u - r.pitch / 2, r.top, r.u + (r.n - 0.5) * r.pitch, r.bottom) };
  if (b.chip) out.chip = f(...b.chip);
  out.m2 = b.plates.length ? f(50, low - 4, 153, b.plates[b.plates.length - 1].at[3] + 2) : f(b.m2[0], b.m2[1], b.m2[2], b.m2[3]);
  return out;
}

export function photoSkin(img: string, bad?: boolean) {
  const tex = new THREE.TextureLoader().load(img); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = lit(new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: bad ? FLAG : "#ffffff", emissiveIntensity: bad ? 0.8 : 0.34, color: bad ? "#d8a520" : "#a6a6a6", roughness: 0.6, metalness: 0 }));
  return { mat, dispose() { tex.dispose(); mat.dispose(); } };
}
/** Flat shape cut out of the photo. w and h are the size of the whole photo in mm, with its top left at x = 0, y = 0. */
export function cutPhoto(geo: THREE.BufferGeometry, w: number, h: number) {
  const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w; uv[i * 2 + 1] = 1 + p.getY(i) / h; }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

export type PhotoCardOptions = { len: number; slots: number; name: string; stand: number; free?: number; photo: PartPhoto; bad?: boolean };
export const photoCardHeight = (len: number, ratio: number) => Math.min(172, Math.max(96, len / ratio));

export function makePhotoCard({ len, slots, name, stand, free, photo, bad }: PhotoCardOptions): Piece {
  const kit = new Kit(bad), L = len, H = photoCardHeight(len, photo.ratio), T = Math.max(36, slots * 20), side = photo.tones?.side ?? "#232325", skin = photoSkin(photo.img, bad), y0 = H / 2;
  const o = photo.outline?.length ? photo.outline : [0.01, 0, 0.99, 0, 1, 0.02, 1, 0.98, 0.99, 1, 0.01, 1, 0, 0.98, 0, 0.02], edge: P2[] = [];
  for (let i = 0; i < o.length; i += 2) edge.push([o[i] * L, -o[i + 1] * H]);
  kit.add("satin", side, slab(edge, T - 3, 0), [0, y0, 3]);
  kit.add("satin", "#2c2c2f", slab(cutRect(4, -H + 5, L - 8, -5, [6, 6, 6, 6]), 3, 0.6), [0, y0, 0]);
  kit.span("metal", "#c5c6ca", [-3, -H / 2 + 8, 0], [-1.6, H / 2 - 2, T - 4], 0.3);
  // thin lines along the top, like the fins of a cooler, and the card's name
  for (let z = 12; z < T - 24; z += 3.4) kit.span("matte", "#0c0c0d", [L * 0.05, y0 - 0.4, z], [L * 0.95, y0 + 0.12, z + 1.1], 0);
  const cap = Math.min(8, (L * 0.8) / (name.length * 0.95)); kit.text(name.toUpperCase(), cap, WHITE, [L * 0.04, y0 + 0.4, T - 13], [-Math.PI / 2, 0, 0], 0.06, "left");
  const plug = cardPlug({ len, slots, fans: 3, free }, H); kit.span("matte", "#1b1b1d", [plug[0] - 13, y0 - 6, plug[2] - 7], [plug[0] + 13, plug[1], plug[2] + 7], 0.8);
  if (72 + stand > H / 2 + 1) for (const x of [L * 0.07, L * 0.39]) kit.span("satin", "#1c1c1e", [x - 7, -72 - stand, 12], [x + 7, -H / 2 + 6, 17], 0.6);

  const extra: THREE.Object3D[] = [], drop: { dispose(): void }[] = [skin], blades: THREE.Mesh[] = [];
  const front = cutPhoto(new THREE.ShapeGeometry(new THREE.Shape(edge.map(([x, y]) => new THREE.Vector2(x, y)))), L, H), face = new THREE.Mesh(front, skin.mat);
  face.position.set(0, y0, T + 0.05); face.receiveShadow = true; extra.push(face); drop.push(front);
  // cut each fan out of the photo and let it turn
  for (let i = 0; photo.fans && i + 2 < photo.fans.length; i += 3) {
    const [fx, fy, fr] = photo.fans.slice(i, i + 3).map((v) => v * L), g = cutPhoto(new THREE.CircleGeometry(fr, 56).translate(fx, -fy, 0), L, H).translate(-fx, fy, 0), m = new THREE.Mesh(g, skin.mat);
    m.position.set(fx, y0 - fy, T + 0.35); m.receiveShadow = true; blades.push(m); extra.push(m); drop.push(g);
  }
  const piece = kit.piece((dt) => blades.forEach((m) => { m.rotation.z += dt * 5; }), extra);
  return { ...piece, dispose() { piece.dispose(); drop.forEach((d) => d.dispose()); } };
}

export type PhotoBoardOptions = { ff: string; photo: PartPhoto; bad?: boolean };
export function makePhotoBoard({ ff, photo, bad }: PhotoBoardOptions): Piece {
  const b = boardShape(ff), kit = new Kit(bad), skin = photoSkin(photo.img, bad), spots = { ...firstSpots(ff), ...photo.spots }, extra: THREE.Object3D[] = [], drop: { dispose(): void }[] = [skin];
  const lay = (geo: THREE.BufferGeometry, z: number) => { const m = new THREE.Mesh(cutPhoto(geo, b.w, b.h), skin.mat); m.position.z = z; m.receiveShadow = true; extra.push(m); drop.push(geo); };
  kit.box("matte", "#0f0f11", [b.w, b.h, 1.6], [b.w / 2, -b.h / 2, -0.85], 0.2); kit.shadow(b.w + 6, b.h + 6, 14, 0.75, [b.w / 2 + 3, -b.h / 2 - 4, -5.6]);
  lay(new THREE.PlaneGeometry(b.w, b.h).translate(b.w / 2, -b.h / 2, 0), 0.02);
  for (const [key, { high }] of Object.entries(RAISED)) {
    const s = spots[key]; if (!high || !s) continue;
    const [l, t, r, d] = [s[0] * b.w, s[1] * b.h, s[2] * b.w, s[3] * b.h], w = r - l, h = d - t; if (w < 4 || h < 4) continue;
    const tone = new THREE.Color(photo.tones?.[key] ?? "#2a2a2c"), at: V3 = [(l + r) / 2, -(t + d) / 2, high / 2];
    kit.add("satin", (_x, _y, z, c) => { c.copy(tone).multiplyScalar(0.35 + 0.4 * (z / high + 0.5)); }, chamferBox(w, h, high, 1), at);
    kit.shadow(w, h, 5, 0.55, [at[0], at[1], 0.1]);
    lay(new THREE.PlaneGeometry(w - 1.6, h - 1.6).translate(at[0], at[1], 0), high + 0.05);
  }
  const power = b.power; kit.span("matte", "#1a1a1d", [power[0], -power[1], 0], [power[2], -power[3], 12], 0.5); kit.span("matte", "#1a1a1d", [b.cpuPower[0], -b.cpuPower[1], 0], [b.cpuPower[2], -b.cpuPower[3], 12], 0.5);
  const piece = kit.piece(undefined, extra);
  return { ...piece, dispose() { piece.dispose(); drop.forEach((d) => d.dispose()); } };
}
