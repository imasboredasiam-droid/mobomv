import * as THREE from "three";
import { MATS, MARK_RATIO, RED, bothSides, chamferBox, drawMark, matrix, rod, roundRect, slab, whenFontReady, type Piece, type V3 } from "./kit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit } from "./light";

// Fans. Each one faces +z: the blades and the red ring are at z = 0 and the body goes back to z = -25.

const paint = (g: THREE.BufferGeometry, colour: string | ((x: number, y: number, z: number, c: THREE.Color) => void)) => {
  const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, out = new Float32Array(p.count * 3), c = new THREE.Color();
  for (const n of Object.keys(flat.attributes)) if (n !== "position" && n !== "normal") flat.deleteAttribute(n);
  if (typeof colour === "string") c.set(colour);
  for (let i = 0; i < p.count; i++) { if (typeof colour !== "string") colour(p.getX(i), p.getY(i), p.getZ(i), c); out.set([c.r, c.g, c.b], i * 3); }
  flat.setAttribute("color", new THREE.BufferAttribute(out, 3));
  return flat;
};

type Blades = { count: number; r0: number; r1: number; front: number; back: number; sweep: number; cover: number; shade: (t: number, s: number, c: THREE.Color) => void; edge?: string };
/** Curved blades. t runs from the hub to the tip, s from the back edge to the front edge. */
function bladeShape({ count, r0, r1, front, back, sweep, cover, shade, edge }: Blades) {
  const NR = 7, NC = 4, main: THREE.BufferGeometry[] = [], rims: THREE.BufferGeometry[] = [], step = (Math.PI * 2) / count, c = new THREE.Color();
  const point = (b: number, t: number, s: number): V3 => {
    const r = r0 + (r1 - r0) * t, a = b * step + sweep * Math.pow(t, 1.25) + (s - 0.5) * step * (cover + 0.06 * t);
    const low = back + (front - back) * 0.3 * t;
    return [Math.cos(a) * r, Math.sin(a) * r, low + (front - low) * (0.18 * s + 0.82 * s * s * (1.6 - 0.6 * s)) + Math.sin(Math.PI * s) * 0.8];
  };
  for (let b = 0; b < count; b++) {
    const pos: number[] = [], col: number[] = [], idx: number[] = [];
    for (let i = 0; i <= NR; i++) for (let j = 0; j <= NC; j++) {
      pos.push(...point(b, i / NR, j / NC)); shade(i / NR, j / NC, c); col.push(c.r, c.g, c.b);
      if (i < NR && j < NC) { const n = i * (NC + 1) + j; idx.push(n, n + NC + 1, n + NC + 2, n, n + NC + 2, n + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    main.push(g);
    if (edge) { // a thin red wall under the front edge, seen from below
      const p: number[] = [], k: number[] = [];
      for (let i = 0; i <= NR; i++) { const a = point(b, i / NR, 1); p.push(a[0], a[1], a[2], a[0], a[1], a[2] - 1.9); if (i < NR) { const n = i * 2; k.push(n, n + 2, n + 3, n, n + 3, n + 1); } }
      const e = new THREE.BufferGeometry(); e.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); e.setIndex(k); e.computeVertexNormals(); rims.push(paint(e, edge));
    }
  }
  return { main: mergeGeometries(main)!, rims: rims.length ? mergeGeometries(rims)! : null };
}

const bladeMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0, side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.1 }));
const greyMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.3, side: THREE.DoubleSide }));
const flagMat = lit(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: "#ffb300", emissiveIntensity: 0.16, roughness: 0.55, side: THREE.DoubleSide }), "problem");

let hubMat: THREE.MeshBasicMaterial | null = null;
function hubLabel() {
  if (hubMat) return hubMat;
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  whenFontReady(() => {
    g.clearRect(0, 0, 256, 256); g.strokeStyle = "#e9e9e9"; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.stroke();
    const w = 132; drawMark(g, 128 - w / 2, 128 - w / MARK_RATIO / 2, w); tex.needsUpdate = true;
  });
  return (hubMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 }));
}

type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; spins?: boolean; soft?: boolean };
const caseFan: Record<string, Part[]> = {};
const cardFans = new Map<number, Part[]>();

// The 120 mm fan used all around the case: white blades, black frame, red ring. Or black blades with a light ring ("black") or without any light ("plain"), like most fans that come with a case.
function caseFanParts(look = "mobo"): Part[] {
  if (caseFan[look]) return caseFan[look];
  const plain = look === "plain", black = look === "black" || plain;
  const body: THREE.BufferGeometry[] = [], metal: THREE.BufferGeometry[] = [], frame = "#212123";
  const plate = roundRect(119, 119, 7, 2);
  body.push(paint(slab(plate, 4, 0.7, [[0, 0, 56]], 40).translate(0, 0, -4), frame), paint(slab(plate, 4, 0, [[0, 0, 56]], 26).translate(0, 0, -25), frame));
  body.push(paint(bothSides(new THREE.CylinderGeometry(56.6, 56.6, 19, 34, 1, true).rotateX(Math.PI / 2).translate(0, 0, -12.5)), "#1a1a1c"));
  for (const x of [-1, 1]) for (const y of [-1, 1]) {
    body.push(paint(chamferBox(13.5, 13.5, 18, 1.4).translate(x * 52.5, y * 52.5, -12.5), "#1d1d1f"));
    body.push(paint(chamferBox(10.5, 10.5, 0.7, 0).translate(x * 52.5, y * 52.5, 0.15), "#151517"));
    metal.push(paint(rod(2.9, 1.2, 12).translate(x * 52.5, y * 52.5, 0.9), "#dcdcde"));
  }
  for (let i = 0; i < 4; i++) body.push(paint(chamferBox(38, 5, 3, 0).translate(37, 0, -22.5).rotateZ(0.5 + (i * Math.PI) / 2), "#1a1a1c"));
  body.push(paint(rod(21, 3, 18).translate(0, 0, -22.5), "#1a1a1c"));
  const ring = [paint(new THREE.RingGeometry(black ? 50.5 : 55.4, 57.9, 60).translate(0, 0, 0.12), plain ? "#19191b" : black ? "#dfe3ea" : RED), paint(new THREE.CylinderGeometry(55.5, 55.5, 2.2, 60, 1, true).rotateX(Math.PI / 2).translate(0, 0, -1), plain ? "#141416" : black ? "#c9ced8" : "#b3040f")];
  const white = new THREE.Color(black ? "#3a3a3e" : "#d9d9db"), dim = new THREE.Color(black ? "#111113" : "#8d8d92"), pink = new THREE.Color(black ? "#4b4c52" : "#f0b9bb");
  const blades = bladeShape({ count: black ? 9 : 11, r0: 18, r1: black ? 50 : 54.2, front: -3, back: -16, sweep: 0.72, cover: 0.99,
    shade: (t, s, c) => { c.copy(dim).lerp(white, Math.min(1, 0.25 + t * 1.5) * Math.min(1, 0.45 + s * 1.2)).lerp(pink, Math.max(0, t - 0.55) * 0.9 * (1 - s)); } });
  const hub = new THREE.LatheGeometry([[20, -17], [20, -3.2], [18.2, -1.6], [0.01, -1.6]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2);
  return (caseFan[look] = [
    { geo: mergeGeometries(body)!, mat: MATS.satin }, { geo: mergeGeometries(metal)!, mat: MATS.metal }, { geo: mergeGeometries(ring)!, mat: plain ? MATS.satin : MATS.glow, soft: true },
    { geo: blades.main, mat: black ? greyMat : bladeMat, spins: true }, { geo: paint(hub, "#202022"), mat: MATS.satin, spins: true },
    ...(black ? [] : [{ geo: new THREE.PlaneGeometry(33, 33).translate(0, 0, -1.45), mat: hubLabel(), spins: true, soft: true }]),
  ]);
}

// The darker fans on the graphics card. r is the size of the hole they sit in.
function cardFanParts(r: number): Part[] {
  const key = Math.round(r); const had = cardFans.get(key); if (had) return had;
  const k = r / 51, dark = new THREE.Color("#141416"), mid = new THREE.Color("#4b4c50"), rim = 47 * k;
  const blades = bladeShape({ count: 13, r0: 14 * k, r1: rim, front: -9, back: -20, sweep: 0.8, cover: 0.97, edge: "#d01420", shade: (_t, s, c) => { c.copy(dark).lerp(mid, Math.min(1, 0.15 + s * 0.95)); } });
  const hub = new THREE.LatheGeometry([[15.4 * k, -20], [15.4 * k, -7.6], [13.8 * k, -6], [0.01, -6]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2);
  const ringEdge = bothSides(new THREE.CylinderGeometry(rim, rim, 7, 52, 1, true).rotateX(Math.PI / 2).translate(0, 0, -12.5));
  const lip = new THREE.RingGeometry(rim - 0.9, rim + 0.3, 64).translate(0, 0, -9);
  const parts: Part[] = [
    { geo: blades.main, mat: greyMat, spins: true }, { geo: blades.rims!, mat: MATS.glow, spins: true, soft: true },
    { geo: mergeGeometries([paint(hub, "#1d1d1f"), paint(ringEdge, "#2b2b2e"), paint(lip, "#6b6b70")])!, mat: MATS.satin, spins: true },
    { geo: new THREE.PlaneGeometry(26.6 * k, 26.6 * k).translate(0, 0, -5.8), mat: hubLabel(), spins: true, soft: true },
  ];
  cardFans.set(key, parts);
  return parts;
}

export type FanSpot = { at: V3; turn?: V3 };
/** Many fans drawn together in a few steps. */
export function makeFans(spots: FanSpot[], bad = false, cardHole = 0, look?: string): Piece {
  const group = new THREE.Group(), n = spots.length, base = spots.map((s) => matrix(s.at, s.turn)), meshes: THREE.InstancedMesh[] = [];
  const parts = cardHole ? cardFanParts(cardHole) : caseFanParts(look);
  const still = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16), moving = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16);
  base.forEach((m, i) => m.toArray(still.array as Float32Array, i * 16));
  let angle = 0.4;
  const spin = new THREE.Matrix4(), out = new THREE.Matrix4();
  const place = () => { base.forEach((m, i) => out.copy(m).multiply(spin.makeRotationZ(angle + i * 1.9)).toArray(moving.array as Float32Array, i * 16)); moving.needsUpdate = true; };
  place();
  for (const p of parts) {
    if (bad && p.mat === hubMat) continue;
    const mesh = new THREE.InstancedMesh(p.geo, bad ? flagMat : p.mat, n);
    mesh.instanceMatrix = p.spins ? moving : still; mesh.frustumCulled = false;
    mesh.castShadow = !p.soft && !p.spins; mesh.receiveShadow = !p.soft;
    group.add(mesh); meshes.push(mesh);
  }
  return { group, tick: (dt) => { angle += dt * 5; place(); }, dispose: () => meshes.forEach((m) => m.dispose()) };
}
