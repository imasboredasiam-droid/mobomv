import * as THREE from "three";
import { boardShape, filled, type BoardShape, type BoardSpots, type Rect } from "./layout.ts";
import { Kit, MARK_RATIO, RED, STEEL, WHITE, chamferBox, cutRect, drawMark, drawText, rod, slab, tube, whenFontReady, type P2, type Piece, type V3 } from "./kit";
import { lit } from "./light";

// Draws the motherboard, the memory and the power cables.
const rnd = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const inside = (r: Rect, u: number, v: number, pad: number) => u > r[0] - pad && u < r[2] + pad && v > r[1] - pad && v < r[3] + pad;

/** The areas that parts cover, used for shadows and to keep tiny components out of the way. */
export function covers(b: BoardShape): Rect[] {
  const list: Rect[] = [[-6, b.io.top, b.io.u2, b.io.bottom], b.topFins, [b.socket[0] - 33, b.socket[1] - 33, b.socket[0] + 33, b.socket[1] + 33],
    [b.ram.u - 5, b.ram.top - 5, b.ram.u + (b.ram.n - 1) * b.ram.pitch + 5, b.ram.bottom + 6], b.m2, b.power, b.cpuPower];
  if (b.sideFins) list.push(b.sideFins);
  if (b.chip) list.push(b.chip);
  b.slots.forEach((s) => list.push([s.u, s.v, s.u + 97, s.v + 11])); b.plates.forEach((p) => list.push(p.at)); b.sata.forEach(([u, v]) => list.push([u, v, u + 17.5, v + 15]));
  return list;
}

/** Draws the bare circuit board: black, with thin tracks, small writing and shadows around the parts. */
function pcbPicture(b: BoardShape, socket: string, ddr: string) {
  const k = 4, c = document.createElement("canvas"); c.width = b.w * k; c.height = b.h * k;
  const g = c.getContext("2d")!, tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const stop = whenFontReady(() => {
    const r = rnd(77);
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#111113"; g.fillRect(0, 0, b.w, b.h);
    g.lineWidth = 0.28;
    for (let i = 0; i < 230; i++) {
      let u = r() * b.w, v = r() * b.h; const across = r() > 0.5, n = 2 + Math.floor(r() * 5), len = 8 + r() * 46, bend = (r() - 0.5) * 24;
      g.strokeStyle = `rgba(255,255,255,${0.025 + r() * 0.05})`;
      for (let j = 0; j < n; j++) {
        g.beginPath(); g.moveTo(u, v);
        if (across) { g.lineTo(u + len, v); g.lineTo(u + len + Math.abs(bend), v + bend); g.lineTo(u + len * 1.6, v + bend); v += 1; }
        else { g.lineTo(u, v + len); g.lineTo(u + bend, v + len + Math.abs(bend)); g.lineTo(u + bend, v + len * 1.6); u += 1; }
        g.stroke();
      }
    }
    for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(200,200,205,${0.08 + r() * 0.2})`; g.fillRect(r() * b.w, r() * b.h, 0.5, 0.5); }
    const word = (t: string, u: number, v: number, h: number, tone = "#8b8b8f") => { g.save(); g.translate(u, v); drawText(g, t, h * t.length * 0.9, h * 1.4, h, tone, 0.02); g.restore(); };
    for (let i = 0; i < 90; i++) word("RCLQJ"[Math.floor(r() * 5)] + Math.floor(100 + r() * 890), r() * (b.w - 8), r() * (b.h - 4), 0.9 + r() * 0.5, "#6d6d72");
    word(`SOCKET ${socket}`, b.socket[0] - 14, b.socket[1] + 38, 2.1); word(`${ddr} MEMORY`, b.ram.u - 6, b.ram.bottom + 8, 1.7); word("M.2_1", b.m2[0], b.m2[3] + 2, 1.7); word("PCIEX16_1", b.slots[0].u, b.slots[0].v - 4, 1.7);
    g.setLineDash([1.6, 0.9]); g.lineWidth = 0.7; g.strokeStyle = "#8f8f93"; g.beginPath(); g.moveTo(49, b.io.bottom + 6); g.lineTo(49, b.h - 18); g.stroke(); g.setLineDash([]);
    // soft dark edges where parts sit on the board
    g.shadowColor = "rgba(0,0,0,.95)"; g.shadowBlur = 7 * k; g.fillStyle = "#08080a";
    for (const [x0, y0, x1, y1] of covers(b)) { g.fillRect(x0, y0, x1 - x0, y1 - y0); g.fillRect(x0, y0, x1 - x0, y1 - y0); }
    g.shadowBlur = 0; tex.needsUpdate = true;
  });
  return { tex, stop };
}

/** Tiny components, connectors and screws in the free spaces. */
function smallParts(kit: Kit, b: BoardShape) {
  const r = rnd(4242), busy = covers(b), free = (u: number, v: number, pad: number) => u > 4 && u < b.w - 4 && v > 4 && v < b.h - 5 && !busy.some((x) => inside(x, u, v, pad));
  const P = (u: number, v: number, z: number): V3 => [u, -v, z];
  let made = 0;
  for (let i = 0; i < 4200 && made < Math.round((b.w * b.h) / 150); i++) {
    const u = r() * b.w, v = r() * b.h; if (!free(u, v, 2.5)) continue;
    const t = r();
    if (t < 0.045 && free(u, v, 7)) { // a chip with little legs
      const s = 5 + r() * 6; kit.box("matte", "#232326", [s, s, 1.3], P(u, v, 0.9), 0);
      for (const d of [-1, 1]) { kit.top("metal", "#8d8d90", s * 0.86, 0.8, P(u, v + d * (s / 2 + 0.3), 0.45)); kit.top("metal", "#8d8d90", 0.8, s * 0.86, P(u + d * (s / 2 + 0.3), v, 0.45)); }
      busy.push([u - s / 2, v - s / 2, u + s / 2, v + s / 2]);
    } else if (t < 0.2) { // a neat row of the same thing
      const n = 3 + Math.floor(r() * 4), down = r() > 0.5;
      for (let j = 0; j < n; j++) kit.top("satin", "#b9b9bd", down ? 2.3 : 1.1, down ? 1.1 : 2.3, P(u + (down ? 0 : j * 1.7), v + (down ? j * 1.7 : 0), 0.95));
    } else {
      const colour = ["#cfcfd3", "#8f8f94", "#5a5a5f", "#a9a9ad"][Math.floor(r() * 4)], wide = r() > 0.5, long = 0.9 + r() * 1.4;
      kit.top("satin", colour, wide ? long : 0.8, wide ? 0.8 : long, P(u, v, 0.8));
    }
    made++;
  }
  // pin headers along the bottom edge
  const groups = b.w > 200 ? [15, 37, 53, 74, 94, 114] : [40, 60, 80, 104];
  for (const u of groups) for (let i = 0; i < 5; i++) for (const d of [0, 2.2]) kit.box("metal", "#bdbdc0", [0.8, 0.8, 5], P(u + i * 2.2, b.headers + d, 2.6), 0);
  if (b.w > 200) for (let i = 0; i < 10; i++) for (const d of [0, 2.2]) kit.box("metal", "#bdbdc0", [0.8, 0.8, 5], P(181 + i * 2.2, b.headers + d, 2.6), 0);
  for (const u of groups) kit.box("matte", "#0b0b0d", [12, 5.6, 1.6], P(u + 4.4, b.headers + 1.1, 0.9), 0);
  // screws
  const holes: [number, number][] = b.w > 200 ? [[9, 7], [237, 6.5], [9, b.h - 15], [163, b.h - 15], [237, b.h - 15]] : [[7, 163], [163, 7], [163, 163]];
  for (const [u, v] of holes) kit.add("metal", "#d7d7da", rod(3.3, 1.8, 18), P(u, v, 1.2));
  if (b.w > 200) { // start buttons, error code display, front connectors
    kit.box("matte", "#2a0608", [15, 9, 3.4], P(221, 22, 1.8), 0.3); kit.label(12, 6.4, (g, W, H) => drawText(g, "88", W, H, H * 0.86, "#ff2430", 0.12), P(221, 22, 3.6));
    for (const [v, on] of [[26.5, true], [38, false]] as const) { kit.box("satin", "#d4d4d7", [8, 8, 3.4], P(235.5, v, 1.8), 0.4); kit.add(on ? "glow" : "matte", on ? "#ff3b30" : "#17171a", rod(2.5, 1.6, 18), P(235.5, v, 4)); }
    kit.box("satin", "#d9d9dc", [11.5, 10, 7], P(236, 139, 3.5), 0.8); kit.box("matte", "#26262a", [9.5, 21, 9], P(234, 166, 4.5), 0.5);
  }
  if (b.caps) for (const [du, dv] of [[0, 0], [0, 9.2], [0, 18.4], [0, 27.6], [0, 36.8], [9.2, 4.6], [9.2, 13.8], [9.2, 23], [9.2, 32.2], [9.2, 41.4], [21, 0.5], [21, 9.7]]) {
    const at = P(b.caps[0] + du, b.caps[1] + dv, 0);
    kit.add("matte", "#1b1b1d", rod(3.1, 1.2, 14), [at[0], at[1], 0.6]); kit.add("chrome", "#d2cfd0", rod(2.9, 7.5, 16), [at[0], at[1], 4.8]); kit.box("matte", "#b8202a", [4.4, 2, 0.2], [at[0], at[1] + 1.1, 8.7], 0);
  }
  for (const [u, v] of b.sata) { kit.box("matte", "#29292c", [17.5, 14.4, 9], P(u + 8.75, v + 7.2, 4.5), 0.7); for (const d of [3.9, 10.5]) kit.box("matte", "#0a0a0b", [1, 4.2, 5], P(u + 17.3, v + d, 5), 0); }
}

const lines = (g: CanvasRenderingContext2D, W: number, H: number) => { for (let y = 0; y < H; y += 1.5) { g.fillStyle = `rgba(${y % 2 ? 255 : 0},${y % 2 ? 255 : 0},${y % 2 ? 255 : 0},${0.02 + ((y * 7919) % 11) / 220})`; g.fillRect(0, y, W, 1); } };

export type BoardOptions = { ff: string; socket: string; ram: string; cooler: boolean; ssd: string; bad?: boolean };

export function makeBoard({ ff, socket, ram, cooler, ssd, bad }: BoardOptions): Piece {
  const b = boardShape(ff), kit = new Kit(bad), P = (u: number, v: number, z: number): V3 => [u, -v, z];
  const box = (f: "matte" | "satin" | "metal", c: string, r: Rect, z0: number, z1: number, cut = 0.8) => kit.span(f, c, P(r[0], r[1], z0), P(r[2], r[3], z1), cut);
  kit.box("matte", "#0f0f11", [b.w, b.h, 1.6], P(b.w / 2, b.h / 2, -0.85), 0.2);
  kit.shadow(b.w + 6, b.h + 6, 14, 0.75, P(b.w / 2 + 3, b.h / 2 + 4, -5.6));

  const low = (z: number) => 0.4 + 0.6 * Math.min(1, Math.max(0, z / 24)) ** 1.5; // darker close to the board
  kit.deep = (_x, _y, z) => low(z);
  // cover over the back ports
  const { u1, u2, top, step, bottom } = b.io, cut = 13;
  const cover: P2[] = [[-6, -top], [u1 - cut + 1.5, -top], [u1 + 1, -(top + 15)], [u1 + 1, -step], [u2, -(step + 10)], [u2, -(bottom - 9)], [u2 - 10, -bottom], [-6, -bottom]];
  const face = new THREE.Color("#3a3a3d"), wall = new THREE.Color("#19191b"); kit.add("satin", (_x, _y, z, c) => { c.copy(z > 24 ? face : wall); }, slab(cover, 27, 2.6), [0, 0, 3]);
  const len = bottom - top, k = len / 161, vr = top + 0.506 * len, vl = top + 0.683 * len; // the slanted end of the grey plate
  const plate: P2[] = [[-2.5, -(top + 7.5)], [u1 - 23, -(top + 7.5)], [u1 - 13.5, -(top + 15)], [u1 - 13.5, -vr], [-2.5, -vl]];
  kit.add("metal", "#8d8f94", slab(plate, 1, 0.3), [0, 0, 29.6]);
  const base: P2[] = [[-2.5, -(vl + 6)], [u1 - 11, -(vr + 5)], [u1 - 11, -(step + 3)], [u1 + 3, -(step + 16)], [u1 + 3, -(bottom - 9)], [u1 - 3, -(bottom - 4)], [-2.5, -(bottom - 4)]];
  kit.add("satin", "#2f2f32", slab(base, 0.9, 0.4), [0, 0, 29.6]);
  kit.box("matte", "#e0202b", [Math.hypot(vl - vr, u1 - 10.5), 0.9, 0.7], [(u1 - 14) / 2, -((vr + vl) / 2 + 2.8), 30.2], 0, [0, 0, Math.atan2(vl - vr, u1 - 10.5)]);
  kit.text("MOBOMV", 10.5 * k, WHITE, P(u1 - 13 - 5.6 * k, top + 12 + 35 * k, 30.9), [0, 0, -Math.PI / 2]);
  const mark = 21.5 * Math.min(1, k * 1.1); kit.label(mark, mark / MARK_RATIO, (g, W) => drawMark(g, 0, 0, W), P(u1 * 0.415, bottom - 26.5 * k, 30.8));

  // cooling fins next to the processor
  if (b.sideFins) { const [a, v0, c, v1] = b.sideFins; box("satin", "#1d1d1f", [a, v0, c, v1], 0, 17); for (let i = 0; i < 5; i++) box("metal", i === 4 ? "#55565a" : "#3b3c3f", [a + 2 + i * 3.3, v0, a + (i === 4 ? 24 : 3.4 + i * 3.3), v1], 2, i === 4 ? 23 : 26, 0.4); }
  { const [a, v0, c, v1] = b.topFins; box("satin", "#1d1d1f", [a, v0, c, v1], 0, 14); const n = Math.round((v1 - v0) / 4.2); for (let i = 0; i < n; i++) box("metal", "#66686d", [a, v0 + (i * (v1 - v0)) / n, c, v0 + ((i + 0.55) * (v1 - v0)) / n], 4, 24 - i * 1.1, 0.5); }
  kit.deep = null;
  const [su, sv] = b.socket;
  for (let i = 0; i < 6; i++) { const u = b.topFins[0] + 8 + i * 13; if (u < b.topFins[2] - 4) { box("matte", "#202023", [u - 4.6, b.topFins[3] + 3, u + 4.6, b.topFins[3] + 12], 0, 6.5); box("satin", "#77777b", [u - 2, b.topFins[3] + 7, u + 2, b.topFins[3] + 7.8], 6.4, 6.7, 0); kit.add("chrome", STEEL, rod(2.7, 6, 14), P(u + 6.4, b.topFins[3] + 16.5, 3.2)); } }

  // processor and its holder
  kit.box("matte", "#101012", [66, 66, 3], P(su, sv, 1.5), 1);
  if (!cooler) {
    const s = 33;
    kit.add("metal", "#c2c3c6", slab(cutRect(-s, -s, s, s, [5, 5, 5, 5]), 2.2, 0.5, [cutRect(-20.5, -20.5, 20.5, 20.5, [2, 2, 2, 2])]), P(su, sv, 5));
    kit.box("metal", "#d3d4d7", [38, 38, 4], P(su, sv, 6.4), 1.2);
    for (const x of [-1, 1]) for (const y of [-1, 1]) kit.add("metal", "#dcdcde", rod(3.4, 5, 16), P(su + x * 29, sv + y * 29, 7));
    kit.text("MOBOMV", 4.6, "#3a3b3e", P(su, sv - 5, 8.5)); kit.text(socket, 3, "#3a3b3e", P(su, sv + 9, 8.5));
    kit.label(22, 6, (g, W, H) => { g.fillStyle = "#6a6b6e"; for (const y of [0.1, 0.45, 0.8]) g.fillRect(0, y * H, W, H * 0.09); }, P(su, sv + 2.6, 8.5));
  }

  // memory slots
  for (let i = 0; i < b.ram.n; i++) { const u = b.ram.u + i * b.ram.pitch; box("matte", "#19191b", [u - 3.3, b.ram.top - 4, u + 3.3, b.ram.bottom + 5], 0, 8, 0.5); for (const v of [b.ram.top - 4.5, b.ram.bottom + 5.5]) box("matte", "#232326", [u - 3, v - 3.4, u + 3, v + 3.4], 0, 14, 0.7); }

  // storage slot with its cover, and the slots for cards
  { const [a, v0, c, v1] = b.m2;
    if (ssd) {
      const o = cutRect(a, -v1, c, -v0, [10, 0, 0, 0]); kit.add("metal", "#6a6c70", slab(o, 7.5, 0.9), [0, 0, 0.5]);
      kit.label(c - a - 2, v1 - v0 - 2, lines, P((a + c) / 2, (v0 + v1) / 2, 8.15));
      kit.text("M.2", 7, "#2b2c2f", P(a + 7, (v0 + v1) / 2 + 1.5, 8.2), undefined, 0.04, "left");
      for (let i = 0; i < 4; i++) box("matte", "#2c2d30", [a + 30, v0 + 4.6 + i * 4.6, c - 3, v0 + 5.5 + i * 4.6], 7.6, 8.15, 0);
    } else { box("matte", "#1c1c1f", [a, v0 + 6, a + 6, v1 - 2], 0, 5); kit.add("metal", "#c9a24a", rod(2.2, 3, 14), P(a + 84, (v0 + v1) / 2 + 2, 1.5)); }
  }
  for (const s of b.slots) {
    if (s.dark) box("matte", "#17171a", [s.u, s.v, s.u + 96, s.v + 8], 0, 11);
    else { box("matte", "#101012", [s.u, s.v + 1, s.u + 92, s.v + 9.6], 0, 10); box("metal", "#8e8f93", [s.u, s.v, s.u + 92, s.v + 4], 0, 11.4); box("metal", "#8e8f93", [s.u, s.v + 6.6, s.u + 92, s.v + 10], 0, 11); }
    box("matte", "#252528", [s.u + 92, s.v, s.u + 103, s.v + 8.5], 0, 10.5);
  }
  for (const { at: [a, v0, c, v1], word } of b.plates) {
    const o: P2[] = word ? cutRect(a, -v1, c, -v0, [0, 0, 10, 0]) : cutRect(a, -v1, c, -v0, [7.5, 0, 0, 0]);
    kit.add("metal", "#66686c", slab(o, 9.6, 1), [0, 0, 0.4]); kit.label(c - a - 2.4, v1 - v0 - 2.4, lines, P((a + c) / 2, (v0 + v1) / 2, 10.15));
    kit.add("metal", "#c9cace", rod(2.3, 0.5, 16), P(c - 5.5, v0 + 4.6, 10.1));
    if (word) { kit.text("MOBOMV", 11.4, "#2b2c2f", P(a + 8, v0 + 12.6, 10.2), undefined, 0.05, "left"); kit.label(41, 14, (g, W, H) => { g.strokeStyle = "#2c2d30"; g.lineWidth = W * 0.036; for (let i = 0; i < 7; i++) { const x = W * (0.02 + i * 0.112); g.beginPath(); g.moveTo(x, H); g.lineTo(x + W * 0.32, 0); g.stroke(); } }, P(a + 28.5, v1 - 7.8, 10.1)); }
    else kit.box("glow", "#f0202c", [35, 1.3, 0.3], P(a + 25, v0 + 11, 10.1), 0);
  }
  if (b.chip) {
    const [a, v0, c, v1] = b.chip, cu = (a + c) / 2;
    kit.add("satin", "#19191d", slab(cutRect(a, -v1, c, -v0, [0, 14, 8, 0]), 11, 1.6), [0, 0, 0.4]);
    kit.label(39.5, 39.5 / MARK_RATIO, (g, W) => drawMark(g, 0, 0, W), P(a + 30, v0 + (v1 - v0) * 0.46, 11.6));
    kit.text("THE MOTHERBOARD OF THE MALDIVES", 1.7, "#c9c9cc", P(cu - 2, v1 - 4.6, 11.6), undefined, 0.05);
  }
  box("matte", "#1a1a1d", b.power, 0, 12, 0.5); box("matte", "#1a1a1d", b.cpuPower, 0, 12, 0.5);
  if (ram === "DDR5") kit.box("glow", RED, [16, 0.9, 0.3], P(b.w > 200 ? 204 : 146, b.h - 3, 0.3), 0);
  smallParts(kit, b);

  const { tex, stop } = pcbPicture(b, socket, ram), geo = new THREE.PlaneGeometry(b.w, b.h), mat = lit(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0.15 }));
  const sheet = new THREE.Mesh(geo, mat); sheet.position.set(b.w / 2, -b.h / 2, 0.02); sheet.receiveShadow = true;
  const piece = kit.piece(undefined, bad ? [] : [sheet]);
  return { group: piece.group, dispose() { piece.dispose(); stop(); geo.dispose(); mat.dispose(); tex.dispose(); } };
}

/** Memory sticks. Lights go white, red, white, red. */
export function makeMemory({ ff, lights, sticks, spots, bad }: { ff: string; lights: boolean; sticks?: number; spots?: BoardSpots; bad?: boolean }): Piece {
  const b = boardShape(ff, spots), kit = new Kit(bad); kit.deep = (_x, _y, z) => (z > 46 ? 1 : 0.35 + 0.65 * Math.max(0, z / 46));
  const { u, pitch, n, top, bottom } = b.ram, len = bottom - top, mid = -(top + bottom) / 2, used = filled(n, sticks);
  used.forEach((slot, i) => {
    const x = u + slot * pitch;
    kit.box("satin", "#2b2b2e", [6.6, len, 41], [x, mid, 27.5], 0.9); kit.box("satin", "#202022", [7.3, len, 3], [x, mid, 47.6], 0.8);
    const bar = roundBar(6.2, len, 6.5);
    if (lights) kit.add("glow", i % 2 ? RED : WHITE, bar, [x, mid, 48.5]); else kit.add("satin", "#3a3a3d", bar, [x, mid, 48.5]);
    // grey plates and the name on the side: [distance from the top, height above the board]
    const y = (d: number) => -(top + d);
    for (const o of [[[5, 44], [5, 13], [28, 13], [47, 44]], [[56, 44], [73, 13], [125, 13], [125, 44]]]) kit.add("metal", "#7d7f84", slab(o.map(([d, z]) => [-z, y(d)] as P2), 0.5, 0.15).rotateY(Math.PI / 2), [x + 3.3, 0, 0]);
    if (i === used.length - 1) kit.text("MOBOMV", 7.2, WHITE, [x + 4, y(94), 28], [0, Math.PI / 2, Math.PI / 2]);
  });
  return kit.piece();
}
function roundBar(w: number, len: number, d: number) { const g = chamferBox(w, len, d, 1.6); return g.translate(0, 0, d / 2 - 1); }

/** Coloured power cables: a path, and for each point of it the step from one strand to the next. */
export type CableRun = { path: V3[]; step: V3[]; colours: string; r: number; comb?: V3 };
export function makeCables(runs: CableRun[]): Piece {
  const kit = new Kit(), tone: Record<string, string> = { K: "#1b1718", W: "#f1e6e6", R: "#e2202b" };
  for (const { path, step, colours, r, comb } of runs) {
    [...colours].forEach((c, i) => {
      const n = i - (colours.length - 1) / 2;
      kit.add("satin", tone[c], tube(path.map((p, j) => p.map((v, k) => v + step[j][k] * n) as V3), r, 18, 6));
    });
    if (comb) { // white comb that keeps the strands apart
      const gap = Math.abs(step[0][1]), L = (colours.length - 1) * gap + 7, [x, y, z] = comb;
      kit.box("matte", "#f3f3f4", [4.4, L, 3.6], comb, 0.9);
      for (let i = 0; i <= colours.length; i++) kit.box("matte", "#f3f3f4", [4, 0.9, 3], [x + 3.6, y + (i - colours.length / 2) * gap, z - 0.6], 0.2);
    }
  }
  return kit.piece();
}
