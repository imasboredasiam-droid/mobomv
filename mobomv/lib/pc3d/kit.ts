import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { lit } from "./light";

// Tools for drawing PC parts in code. Every size here is in millimetres.
// Each shape carries its own colour, so a whole part is only a few meshes. That keeps phones fast.

export type V3 = [number, number, number];
export type P2 = [number, number];
type Finish = "matte" | "satin" | "metal" | "chrome" | "glow";
/** A finished part. tick() spins its fans, dispose() frees the graphics memory. */
export type Piece = { group: THREE.Group; tick?: (dt: number) => void; dispose: () => void };

export const RED = "#e20613", WHITE = "#ffffff", FLAG = "#ffd84d"; // a part that does not fit glows yellow
export const STEEL = "#c4c6ca";

const std = (metalness: number, roughness: number) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, metalness, roughness }), "case");
export const MATS: Record<Finish, THREE.Material> = {
  matte: lit(new THREE.MeshLambertMaterial({ vertexColors: true }), "case"), // the cheapest one to draw
  satin: std(0.3, 0.5),
  metal: std(0.55, 0.4),
  chrome: std(1, 0.16),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }),
};
/** Parts that do not fit turn yellow. */
const flagged = lit(new THREE.MeshStandardMaterial({ vertexColors: true, emissive: "#ffb300", emissiveIntensity: 0.16, roughness: 0.55 }), "problem");

/** A box with cut edges, so the edges catch the light like real metal and plastic. */
export function chamferBox(w: number, h: number, d: number, cut: number) {
  const c = Math.min(cut, w / 2.01, h / 2.01, d / 2.01), half = [w / 2, h / 2, d / 2], pos: number[] = [], nor: number[] = [];
  const pt = (s: V3, axis: number) => s.map((v, i) => v * (half[i] - (i === axis ? 0 : c))) as V3;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), e = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = (p: V3, q: V3, r: V3) => {
    a.set(...p); b.set(...q); e.set(...r);
    n.crossVectors(b.clone().sub(a), e.clone().sub(a)).normalize();
    const out = n.dot(a) + n.dot(b) + n.dot(e) >= 0;
    if (!out) n.negate();
    pos.push(...p, ...(out ? q : r), ...(out ? r : q));
    for (let i = 0; i < 3; i++) nor.push(n.x, n.y, n.z);
  };
  const quad = (p: V3, q: V3, r: V3, s: V3) => { tri(p, q, r); tri(p, r, s); };
  const S = [-1, 1];
  for (const axis of [0, 1, 2]) {
    const u = (axis + 1) % 3, v = (axis + 2) % 3;
    const at = (o: number, i: number, j: number) => { const s: V3 = [0, 0, 0]; s[axis] = o; s[u] = i; s[v] = j; return s; };
    for (const o of S) quad(pt(at(o, -1, -1), axis), pt(at(o, 1, -1), axis), pt(at(o, 1, 1), axis), pt(at(o, -1, 1), axis));
    if (c > 0.01) for (const i of S) for (const j of S) quad(pt(at(-1, i, j), u), pt(at(1, i, j), u), pt(at(1, i, j), v), pt(at(-1, i, j), v));
  }
  if (c > 0.01) for (const x of S) for (const y of S) for (const z of S) tri(pt([x, y, z], 0), pt([x, y, z], 1), pt([x, y, z], 2));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

/** Outline of a rectangle with its corners cut off. cuts = [top left, top right, bottom right, bottom left]. */
export function cutRect(x0: number, y0: number, x1: number, y1: number, cuts: [number, number, number, number]): P2[] {
  const [a, b, c, d] = cuts, out: P2[] = [];
  out.push([x0, y1 - a]); if (a) out.push([x0 + a, y1]);
  out.push([x1 - b, y1]); if (b) out.push([x1, y1 - b]);
  out.push([x1, y0 + c]); if (c) out.push([x1 - c, y0]);
  out.push([x0 + d, y0]); if (d) out.push([x0, y0 + d]);
  return out;
}
export function roundRect(w: number, h: number, r: number, seg = 5, cx = 0, cy = 0): P2[] {
  const out: P2[] = [];
  for (const [sx, sy, from] of [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]] as const)
    for (let i = 0; i <= seg; i++) {
      const t = ((from + (90 * i) / seg) * Math.PI) / 180;
      out.push([cx + sx * (w / 2 - r) + Math.cos(t) * r, cy + sy * (h / 2 - r) + Math.sin(t) * r]);
    }
  return out;
}

/** An outline pushed out along z, from z = 0 to z = depth. Holes are circles [x, y, radius] or outlines. */
export function slab(outline: P2[], depth: number, bevel = 0.8, holes: (V3 | P2[])[] = [], seg = 40) {
  const edge = outline.map(([x, y]) => new THREE.Vector2(x, y)), cw = THREE.ShapeUtils.isClockWise(edge);
  const shape = new THREE.Shape(edge);
  // Holes must run the other way round than the outline, or their walls face the wrong way and can't be seen.
  for (const h of holes) {
    const path = new THREE.Path();
    if (typeof h[0] === "number") { const [x, y, r] = h as V3; path.absarc(x, y, r, 0, Math.PI * 2, !cw); }
    else { const p = (h as P2[]).map(([x, y]) => new THREE.Vector2(x, y)); path.setFromPoints(THREE.ShapeUtils.isClockWise(p) === cw ? p.reverse() : p); }
    shape.holes.push(path);
  }
  const b = Math.min(bevel, depth / 2.01);
  const g = new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * b, bevelEnabled: b > 0.01, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: seg });
  return g.translate(0, 0, b);
}

export function rod(r: number, len: number, seg = 20, r2 = r) {
  return new THREE.CylinderGeometry(r2, r, len, seg).rotateX(Math.PI / 2); // points along z
}
/** Makes a thin shape visible from both sides. */
export function bothSides(g: THREE.BufferGeometry) {
  const a = g.index ? g.toNonIndexed() : g, b = a.clone(), p = b.attributes.position, n = b.attributes.normal;
  for (let i = 0; i < p.count; i += 3) for (const v of [p, n]) { const x = v.getX(i), y = v.getY(i), z = v.getZ(i); v.setXYZ(i, v.getX(i + 1), v.getY(i + 1), v.getZ(i + 1)); v.setXYZ(i + 1, x, y, z); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return mergeGeometries([a, b])!;
}
export function tube(points: V3[], r: number, seg = 40, sides = 10) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal"), seg, r, sides);
}

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
export const matrix = (at: V3, turn: V3 = [0, 0, 0]) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), one);

// ---- Soft shadows: dark patches with blurred edges, laid under and behind parts ----
let softMat: THREE.MeshBasicMaterial | null = null;
function soft() {
  if (softMat) return softMat;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!, fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (let i = 0; i <= 10; i++) { const t = i / 10; fade.addColorStop(t, `rgba(0,0,0,${(1 - t * t * (3 - 2 * t)).toFixed(3)})`); }
  g.fillStyle = fade; g.fillRect(0, 0, 64, 64);
  softMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, vertexColors: true, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
  return softMat;
}
function softPatch(w: number, h: number, blur: number, dark: number, m: THREE.Matrix4) {
  const X = [-w / 2 - blur, -w / 2 + blur, w / 2 - blur, w / 2 + blur], Y = [-h / 2 - blur, -h / 2 + blur, h / 2 - blur, h / 2 + blur], U = [0, 0.5, 0.5, 1];
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], v = new THREE.Vector3();
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    v.set(X[i], Y[j], 0).applyMatrix4(m); pos.push(v.x, v.y, v.z); uv.push(U[i], U[j]); col.push(0, 0, 0, dark);
    if (i < 3 && j < 3) { const n = j * 4 + i; idx.push(n, n + 1, n + 5, n, n + 5, n + 4); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  return g;
}

type Label = { w: number; h: number; draw: (g: CanvasRenderingContext2D, w: number, h: number) => void; at: V3; turn: V3 };

/** Collects shapes and labels, then joins them into one part. */
export class Kit {
  private shapes: Partial<Record<Finish, THREE.BufferGeometry[]>> = {};
  private labels: Label[] = [];
  private shadows: THREE.BufferGeometry[] = [];
  /** Optional: darkens colours by position, for places light can't reach. */
  deep: ((x: number, y: number, z: number) => number) | null = null;
  constructor(private bad = false) {}

  add(finish: Finish, colour: string | ((x: number, y: number, z: number, c: THREE.Color) => void), geo: THREE.BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const name of Object.keys(g.attributes)) if (name !== "position" && name !== "normal") g.deleteAttribute(name);
    const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    if (typeof colour === "string") c.set(colour);
    for (let i = 0; i < p.count; i++) {
      if (typeof colour !== "string") colour(p.getX(i), p.getY(i), p.getZ(i), c);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(m4.compose(new THREE.Vector3(...at), q.setFromEuler(eu.set(...turn)), one));
    if (this.deep) for (let i = 0; i < p.count; i++) { const k = this.deep(p.getX(i), p.getY(i), p.getZ(i)); col[i * 3] *= k; col[i * 3 + 1] *= k; col[i * 3 + 2] *= k; }
    (this.shapes[finish] ??= []).push(g);
    return this;
  }
  /** A box given by its centre. */
  box(finish: Finish, colour: string, size: V3, at: V3, cut = 0.6, turn?: V3) { return this.add(finish, colour, chamferBox(...size, cut), at, turn); }
  /** A box given by two opposite corners. */
  span(finish: Finish, colour: string, a: V3, b: V3, cut = 0.6) {
    return this.box(finish, colour, [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])], [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], cut);
  }
  /** Only the top of a very flat box, for the hundreds of tiny parts on a board. z is the height of the top. */
  top(finish: Finish, colour: string, w: number, h: number, at: V3) { return this.add(finish, colour, new THREE.PlaneGeometry(w, h), at); }
  /** A flat drawing laid on the surface. Faces +z unless turned. */
  label(w: number, h: number, draw: Label["draw"], at: V3, turn: V3 = [0, 0, 0]) { if (!this.bad) this.labels.push({ w, h, draw, at, turn }); return this; }
  text(words: string, h: number, colour: string, at: V3, turn?: V3, spacing = 0.06, align: "left" | "center" | "right" = "center") {
    const w = textWidth(words, h, spacing) + h * 0.3;
    const move = new THREE.Vector3(align === "center" ? 0 : align === "left" ? w / 2 : -w / 2, 0, 0).applyEuler(new THREE.Euler(...(turn ?? [0, 0, 0])));
    return this.label(w, h * 1.35, (g, W, H) => drawText(g, words, W, H, H / 1.35, colour, spacing), [at[0] + move.x, at[1] + move.y, at[2] + move.z], turn);
  }

  /** A blurred dark patch, w by h, fading out over blur. */
  shadow(w: number, h: number, blur: number, dark: number, at: V3, turn: V3 = [0, 0, 0]) { this.shadows.push(softPatch(w, h, Math.min(blur, w / 2, h / 2), dark, matrix(at, turn))); return this; }

  piece(tick?: Piece["tick"], extra: THREE.Object3D[] = []): Piece {
    const group = new THREE.Group(), drop: { dispose(): void }[] = [];
    for (const [finish, list] of Object.entries(this.shapes) as [Finish, THREE.BufferGeometry[]][]) {
      const geo = mergeGeometries(list)!;
      list.forEach((g) => g.dispose());
      const mesh = new THREE.Mesh(geo, this.bad ? flagged : MATS[finish]);
      mesh.castShadow = finish !== "glow"; mesh.receiveShadow = finish !== "glow";
      group.add(mesh); drop.push(geo);
    }
    if (this.shadows.length) { const geo = mergeGeometries(this.shadows)!; const mesh = new THREE.Mesh(geo, soft()); mesh.renderOrder = -1; group.add(mesh); drop.push(geo); }
    if (this.labels.length) { const sheet = labelSheet(this.labels); group.add(sheet.mesh); drop.push(sheet); }
    extra.forEach((o) => group.add(o));
    return { group, tick, dispose: () => drop.forEach((d) => d.dispose()) };
  }
}

// ---- Labels: all the writing on one part shares one picture ----
export const FONT = '"Chakra Petch", "Arial Narrow", sans-serif';
let ruler: CanvasRenderingContext2D | null = null;
function textWidth(words: string, capHeight: number, spacing: number) {
  ruler ??= document.createElement("canvas").getContext("2d")!;
  ruler.font = `700 100px ${FONT}`;
  return ((ruler.measureText(words).width + words.length * spacing * 100) / 100) * (capHeight / 0.69);
}
export function drawText(g: CanvasRenderingContext2D, words: string, W: number, H: number, cap: number, colour: string, spacing = 0.06) {
  const px = cap / 0.69;
  g.font = `700 ${px}px ${FONT}`;
  g.fillStyle = colour; g.textBaseline = "alphabetic"; g.textAlign = "left";
  let total = 0;
  for (const ch of words) total += g.measureText(ch).width + spacing * px;
  let x = (W - total + spacing * px) / 2;
  for (const ch of words) { g.fillText(ch, x, H / 2 + cap / 2); x += g.measureText(ch).width + spacing * px; }
}

/** The MoboMV mark. The same shapes as components/Logo.tsx, without the black square. */
const MARK: [number, number, number, number, 0 | 1][] = [
  [397, 436, 606, 74, 1], [397, 436, 74, 172, 1], [929, 436, 74, 172, 1], [1077, 436, 458, 74, 0], [1077, 436, 74, 172, 0], [1461, 436, 74, 172, 0],
  [397, 658, 606, 74, 0], [397, 1190, 606, 74, 0], [397, 658, 74, 606, 0], [929, 658, 74, 606, 0], [663, 732, 74, 421, 0], [514, 770, 25, 383, 1], [1077, 658, 458, 74, 1], [1461, 658, 74, 606, 1],
];
export const MARK_RATIO = 1138 / 828;
export function drawMark(g: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const k = w / 1138;
  for (const [a, b, c, d, red] of MARK) { g.fillStyle = red ? "#f0202c" : "#ffffff"; g.fillRect(x + (a - 397) * k, y + (b - 436) * k, c * k, d * k); }
}

const redraw = new Set<() => void>();
let waiting = false;
const fontIsHere = () => [...document.fonts].some((f) => f.family.replace(/["']/g, "") === "Chakra Petch" && f.weight === "700" && f.status === "loaded");
/** Draws now, and once more when the site's font has loaded, in case the 3D view was quicker. */
export function whenFontReady(draw: () => void) {
  draw();
  if (!document.fonts || fontIsHere()) return () => {};
  redraw.add(draw);
  if (!waiting) {
    waiting = true;
    const done = () => { if (!fontIsHere()) return; document.fonts.removeEventListener("loadingdone", done); waiting = false; redraw.forEach((d) => d()); redraw.clear(); };
    document.fonts.addEventListener("loadingdone", done);
  }
  document.fonts.load('700 20px "Chakra Petch"').catch(() => {});
  return () => { redraw.delete(draw); };
}

function labelSheet(labels: Label[]) {
  // Sharper for small parts, never more than 1024 px wide.
  const area = labels.reduce((s, l) => s + (l.w + 1) * (l.h + 1), 0), widest = Math.max(...labels.map((l) => l.w));
  const k = Math.min(12, 1000 / widest, Math.sqrt((1024 * 640) / area)), pad = 3;
  const order = labels.map((l, i) => ({ l, i })).sort((a, b) => b.l.h - a.l.h), spots: { x: number; y: number }[] = [];
  let x = pad, y = pad, row = 0;
  for (const { l, i } of order) {
    const w = Math.ceil(l.w * k), h = Math.ceil(l.h * k);
    if (x + w + pad > 1024) { x = pad; y += row + pad; row = 0; }
    spots[i] = { x, y }; x += w + pad; row = Math.max(row, h);
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1024; canvas.height = Math.max(64, Math.ceil((y + row + pad) / 4) * 4);
  const g = canvas.getContext("2d")!, tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const stop = whenFontReady(() => {
    g.clearRect(0, 0, canvas.width, canvas.height);
    labels.forEach((l, i) => {
      g.save(); g.translate(spots[i].x, spots[i].y); g.beginPath(); g.rect(0, 0, l.w * k, l.h * k); g.clip();
      l.draw(g, l.w * k, l.h * k); g.restore();
    });
    tex.needsUpdate = true;
  });
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], v = new THREE.Vector3();
  labels.forEach((l, i) => {
    const m = matrix(l.at, l.turn), { x: sx, y: sy } = spots[i], n = i * 4;
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      v.set((a - 0.5) * l.w, (b - 0.5) * l.h, 0).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      uv.push((sx + a * l.w * k) / canvas.width, 1 - (sy + (1 - b) * l.h * k) / canvas.height);
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4 });
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, dispose() { stop(); geo.dispose(); mat.dispose(); tex.dispose(); } };
}
