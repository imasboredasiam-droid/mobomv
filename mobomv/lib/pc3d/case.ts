import * as THREE from "three";
import { FLAG, Kit, WHITE, chamferBox, cutRect, slab, type Piece, type V3 } from "./kit";
import type { Layout } from "./layout";
import { lit } from "./light";

// Cases. "show" is the glass-corner case from the MoboMV video, "tower" has a slatted front, "small" is for mini-ITX.

const holes = (step: number, dot: (g: CanvasRenderingContext2D, x: number, y: number) => void, clip: (g: CanvasRenderingContext2D, w: number, h: number) => void, mm: number, base = "#0a0a0b") =>
  (g: CanvasRenderingContext2D, W: number, H: number) => {
    const k = W / mm; g.save(); clip(g, W, H); g.clip(); g.fillStyle = base;
    g.scale(k, k); let row = 0;
    for (let y = 0; y < H / k + step; y += step * 0.86, row++) for (let x = (row % 2) * step * 0.5; x < W / k + step; x += step) dot(g, x, y);
    g.restore();
  };
const circle = (g: CanvasRenderingContext2D, W: number, H: number) => { g.beginPath(); g.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); };
const pill = (r: number) => (g: CanvasRenderingContext2D, W: number, H: number) => { g.beginPath(); g.roundRect(0, 0, W, H, r); };
const slot = (kit: Kit, x0: number, y0: number, x1: number, y1: number, z: number, rim: string) => {
  kit.label(x1 - x0, y1 - y0, (g, W, H) => { const c = Math.min(W, H) * 0.36; g.beginPath(); g.moveTo(c, 0); g.lineTo(W - c, 0); g.lineTo(W, c); g.lineTo(W, H - c); g.lineTo(W - c, H); g.lineTo(c, H); g.lineTo(0, H - c); g.lineTo(0, c); g.closePath(); g.fillStyle = "#0b0b0c"; g.fill(); g.strokeStyle = rim; g.lineWidth = Math.min(W, H) * 0.09; g.stroke(); }, [(x0 + x1) / 2, (y0 + y1) / 2, z]);
};

export type CaseOptions = { l: Layout; white?: boolean; bad?: boolean; psu: { w: number; sfx: boolean; bad?: boolean; photo?: boolean }; // photo: its photo is shown in the window, instead of the words
  worn?: Partial<Record<"front" | "right" | "top" | "back", boolean>>; edge?: boolean }; // worn: sides with a photo. edge: wide black border on the glass

export function makeCase({ l, white, bad, psu, worn = {}, edge }: CaseOptions): Piece {
  const kit = new Kit(), dim = white ? 0.4 : 1, { x0, x1, y0, y1, lid, floor, tray, glass, back } = l, W = glass - back, D = x1 - x0, mz = (glass + back) / 2, my = (floor + lid) / 2;
  const out = white ? "#e3e4e7" : "#303033", inn = white ? "#cfd0d4" : "#18181a", deep = white ? "#c3c4c9" : "#18181a", ink = white ? "#141416" : WHITE, rim = white ? "#a9aab0" : "#4a4a4e";
  const show = l.kind === "show", tower = l.kind === "tower", open = l.open; // open: a photo shows the open side, its frame and the inside

  // lid with air holes, floor plate and feet
  kit.box("satin", out, [D + 2, y1 - lid, W + 2], [(x0 + x1) / 2, (lid + y1) / 2, mz], 1);
  const vx0 = x0 + 13, vx1 = x1 - 52, vz0 = Math.max(back + 10, tray + 23), vz1 = Math.min(glass - 10, tray + 149), up: V3 = [-Math.PI / 2, 0, 0];
  if (!worn.top) kit.label(vx1 - vx0, vz1 - vz0, holes(5, (g, x, y) => { g.beginPath(); g.roundRect(x, y * 1.4, 2.6, 5.2, 1.2); g.fill(); }, pill(20), vx1 - vx0, white ? "#4c4d52" : "#0b0a0b"), [(vx0 + vx1) / 2, y1 + 0.1, (vz0 + vz1) / 2], up);
  kit.box("satin", out, [D, floor - y0, W], [(x0 + x1) / 2, (y0 + floor) / 2, mz], 1);
  if (!open) for (const x of [x0 + 52, x1 - 52]) for (const z of [back + 34, glass - 34]) kit.box("matte", "#121214", [64, 9, 30], [x, y0 - 4, z], 1.5);
  if (!open) kit.text("MOBOMV", 7.6, ink, [(x0 + x1) / 2, (y0 + floor) / 2 + 0.2, glass + 0.15], undefined, 0.16);

  kit.span("satin", white ? "#c9cace" : "#1d1517", [x0 + 4, floor - 0.6, tray + 1], [x1 - 6, floor + 0.05, glass - 6], 0); // inside of the floor

  // back wall with its air hole and card slots
  kit.box("satin", inn, [3, lid - floor, W], [x0 + 1.5, my, mz], 0.4);
  if (open) { kit.span("satin", out, [x0, floor, glass - 12], [Math.max(open.x0, x0 + 3), lid, glass + 0.9], 0.3); kit.span("satin", out, [open.x1, floor, back], [x1, lid, glass + 0.9], 0.3); }
  else kit.span("satin", white ? "#f0f0f2" : "#4a4a4e", [x0, floor, glass - 4.5], [x0 + 5, lid, glass + 0.4], 0.8);
  const inward: V3 = [0, Math.PI / 2, 0];
  kit.label(108, 108, holes(4.4, (g, x, y) => { g.beginPath(); g.arc(x, y, 1.75, 0, 7); g.fill(); }, circle, 108), [x0 + 3.2, l.rear[1], l.rear[2]], inward);
  const covers = l.ff === "ATX" ? 7 : l.ff === "mATX" ? 4 : 2, first = l.board[1] - (l.ff === "ITX" ? 122 : l.ff === "mATX" ? 164 : 175);
  for (let i = 0; i < covers; i++) kit.box("metal", "#b4b4b8", [1, 15, 30], [x0 + 3.6, first - 7.5 - i * 20.3, tray + 42], 0.3);

  if (!worn.back) { // the same details on the outside of the case
    const o: V3 = [0, -Math.PI / 2, 0], px = x0 - 0.15;
    kit.label(108, 108, holes(4.4, (g, x, y) => { g.beginPath(); g.arc(x, y, 1.75, 0, 7); g.fill(); }, circle, 108), [px, l.rear[1], l.rear[2]], o);
    for (let i = 0; i < covers; i++) kit.box("metal", "#8f9094", [1.2, 13, 92], [x0 - 0.3, first - 7.5 - i * 20.3, tray + 62], 0.3);
    const io = l.board[1] - 88; kit.box("metal", "#55565b", [1.4, l.ff === "ITX" ? 112 : 158, 44], [x0 - 0.3, l.ff === "ITX" ? io + 22 : io, tray + 26], 0.5);
    for (let i = 0; i < (l.ff === "ITX" ? 5 : 8); i++) for (const z of [15, 34]) kit.box("matte", i % 3 === 1 && z === 15 ? "#a0141d" : "#0d0d0f", [1.2, 7.5, 13.5], [x0 - 0.8, l.board[1] - 26 - i * 17, tray + z], 0.3);
    if (!l.psu.visible) { const y = show ? floor + 58 : (floor + l.shroud) / 2, z = show ? back + 50 : tray + 92, [h, w] = show ? [100, 82] : [80, 146]; kit.box("matte", "#111113", [1.4, h, w], [x0 - 0.3, y, z], 0.6); kit.label(Math.min(h, w) - 8, Math.min(h, w) - 8, holes(4.6, (g, x, q) => { g.beginPath(); g.arc(x, q, 1.9, 0, 7); g.fill(); }, circle, Math.min(h, w) - 8, "#6b6c70"), [x0 - 1.2, y, z - (show ? 0 : 30)], o); if (!show) kit.box("matte", "#050506", [1, 22, 28], [x0 - 1.2, y, z + 48], 0.4); }
  }

  // wall behind the motherboard, with openings for cables
  kit.span("satin", inn, [x0 + 2, floor, tray - 3], [x1 - (tower ? 20.2 : 2), lid, tray - (open ? 0.6 : 0)], 0); // it stops behind the wooden front
  const bx = l.board[0], by = l.board[1], bw = l.boardSize[0], bh = l.boardSize[1];
  if (open) { /* the photo has its own openings */ }
  else if (by + 24 < lid) { const q = by + Math.min(23, lid - by - 18); slot(kit, bx + 7, q, bx + 121, q + 15, tray + 0.1, rim); }
  if (l.fans.side.length) {
    const f = l.fans.side, sx = f[0].at[0], top = f[0].at[1] + 69, low = f[f.length - 1].at[1] - 77;
    slot(kit, sx - 90, by - 113, sx - 80, by - 33, tray + 0.1, rim); slot(kit, sx - 90, by - 213, sx - 80, by - 123, tray + 0.1, rim);
    kit.span("satin", deep, [sx - 66, low, tray], [sx + 72, top, tray + 15], 1.4); kit.span("satin", inn, [sx - 72, low - 12, tray], [sx - 67.5, top + 12, tray + 20], 0.8);
    kit.shadow(138, top - low, 16, 0.75 * dim, [sx + 5, (top + low) / 2 - 3, tray + 0.2]); kit.shadow(120, f.length * 124, 9, 0.8 * dim, [sx, (top + low) / 2 + 4, tray + 15.2]);
    if (floor + 42 < by - bh - 20) slot(kit, bx + 106, floor + 25, bx + 258, floor + 42, tray + 0.1, rim);
  } else if (!l.psu.visible && !open) { slot(kit, bx + bw + 14, by - 116, bx + bw + 26, by - 30, tray + 0.1, rim); if (bh > 200) slot(kit, bx + bw + 14, by - 222, bx + bw + 26, by - 136, tray + 0.1, rim); }
  kit.shadow(D - 20, 60, 28, 0.6 * dim, [(x0 + x1) / 2, lid - 26, tray + 0.15]); kit.shadow(D - 10, 40, 20, 0.5 * dim, [(x0 + x1) / 2, floor + 14, tray + 0.15]);
  kit.shadow(lid - floor, 60, 28, 0.6 * dim, [x0 + 24, my, tray + 0.2], [0, 0, Math.PI / 2]); // darker corners
  kit.shadow(lid - floor, 60, 30, 0.6 * dim, [x0 + 3.1, my, tray + 22], [Math.PI / 2, Math.PI / 2, 0]); kit.shadow(W * 0.6, 70, 34, 0.6 * dim, [x0 + 3.15, lid - 30, (tray + glass) / 2], inward); kit.shadow(W * 0.6, 190, 60, 0.55 * dim, [x0 + 3.15, floor + 84, (tray + glass) / 2], inward);

  // floor: air holes and shadows under the fans
  for (const f of l.fans.floor) { kit.label(104, 104, holes(4.2, (g, x, y) => g.fillRect(x, y, 1.9, 3.1), circle, 104), [f.at[0], floor + 0.1, f.at[2]], up); kit.shadow(122, 122, 12, 0.6 * dim, [f.at[0], floor + 0.2, f.at[2]], up); }

  if (show) { // second chamber for the power supply and cables
    kit.box("satin", out, [D, lid - floor, 3], [(x0 + x1) / 2, my, back + 1.5], 0.8);
    kit.span("satin", white ? "#d9dade" : "#3d3d40", [x1 - 5, floor, tray + 1], [x1, lid, tray + 5], 0.6);
  } else if (tower) {
    kit.span("satin", out, [x0, floor, back], [x1 - 11.6, lid, back + 3], 0.8);
    const s = l.shroud; // cover over the power supply, with a window
    kit.span("satin", deep, [x0 + 3, floor, tray], [open ? open.x1 : x1 - 22, s, glass - 5], open ? 0.4 : 1.2);
    if (!open) {
    kit.span("satin", rim, [x0 + 22, floor + 20, glass - 5.4], [x0 + 196, s - 16, glass - 4.7], 0.3); kit.span("matte", "#101012", [x0 + 24, floor + 22, glass - 5], [x0 + 194, s - 18, glass - 4.4], 0.2);
    if (!psu.photo) kit.text("MOBOMV", 12, WHITE, [x0 + 36, (floor + s) / 2 + 1, glass - 4], undefined, 0.08, "left").text(`${psu.w} W`, 9, "#f0404a", [x0 + 182, (floor + s) / 2 + 1, glass - 4], undefined, 0.06, "right");
    }
    kit.shadow(D - 60, 80, 30, 0.5 * dim, [(x0 + x1) / 2, s + 0.2, tray + 46], up);
    if (open) { /* the front is part of the frame */ }
    else if (worn.front) kit.span("satin", out, [x1 - 20, floor, back], [x1, lid, glass], 0.6);
    else { // front: upright wooden bars with air gaps
    kit.span("matte", "#0d0d0e", [x1 - 20, floor, back + 3.4], [x1 - 9, lid, glass - 0.4], 0.3);
    for (const y of [floor + 3, lid - 3]) kit.span("satin", out, [x1 - 12, y - 3, back], [x1, y + 3, glass], 0.8);
    const n = Math.round((W - 8) / 15.5), gap = (W - 8) / n, wood = new THREE.Color(white ? "#b98d5f" : "#6f452a"), grain = new THREE.Color(white ? "#a87c50" : "#573420");
    for (let i = 0; i < n; i++) kit.add("matte", (_x, _y, z, c) => { c.copy(wood).lerp(grain, (Math.sin(i * 12.9 + z * 3) + 1) * 0.3); }, chamferBox(10, lid - floor - 10, gap * 0.56, 1.4), [x1 - 5, my, back + 4 + gap * (i + 0.5)]);
    }
  } else kit.box("satin", out, [D, lid - floor, 3], [(x0 + x1) / 2, my, back + 1.5], 0.8);

  // dark lines around the glass
  const line = white ? "#2a2a2d" : "#070708", g0 = x0 + 5, zf0 = show ? tray + 5 : back + 3, pane0 = open?.pane ?? [g0, lid, x1 - (tower ? 22 : 0), floor];
  if (edge) { // the painted border of a glass panel
    const [a, t, b, d] = pane0, m = open ? 27 : 20, hole = cutRect(a + m, d + m, b - m, t - m, [9, 9, 9, 9]);
    kit.add("satin", "#0c0c0e", slab([[a, d], [b, d], [b, t], [a, t]], open ? 2.4 : 1.2, 0, [hole]), [0, 0, open ? glass + 1.3 : glass - 0.5]);
  }
  if (!open) {
  for (const y of [floor + 1.4, lid - 1.4]) { kit.span("matte", line, [g0, y - 1.4, glass - 2.2], [x1, y + 1.4, glass - 0.2], 0); if (!tower) kit.span("matte", line, [x1 - 2.2, y - 1.4, zf0], [x1 - 0.2, y + 1.4, glass], 0); }
  kit.span("matte", line, [g0, floor, glass - 2.2], [g0 + 2.4, lid, glass - 0.2], 0); kit.span("matte", line, [x1 - (tower ? 24 : 2.6), floor, glass - 2.6], [x1 - (tower ? 21 : 0.2), lid, glass - 0.2], 0);
  if (!tower) kit.span("matte", line, [x1 - 2.2, floor, zf0], [x1 - 0.2, lid, zf0 + 2.4], 0);
  }

  if (bad) { // the case itself is the problem: light up its edges
    const t = 6; for (const a of [0, 1]) for (const b of [0, 1]) {
      kit.box("glow", FLAG, [D + t, t, t], [(x0 + x1) / 2, a ? y1 : y0, b ? glass : back], 0); kit.box("glow", FLAG, [t, y1 - y0 + t, t], [a ? x1 : x0, (y0 + y1) / 2, b ? glass : back], 0); kit.box("glow", FLAG, [t, t, W + t], [a ? x1 : x0, b ? y1 : y0, mz], 0);
    }
  }

  // see-through glass, and the front panel of the second chamber (it turns see-through if the power supply is the problem)
  const extra: THREE.Object3D[] = [], drop: { dispose(): void }[] = [];
  const pane = (geo: THREE.BufferGeometry, mat: THREE.Material, order: number) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = order; extra.push(m); drop.push(geo, mat); return m; };
  // The glass is only a faint, even veil. A plain see-through sheet looks the same as a real glass material and is much cheaper to draw.
  const glassMat = () => new THREE.MeshBasicMaterial({ color: "#b2b9bf", transparent: true, opacity: 0.055, toneMapped: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  pane(new THREE.PlaneGeometry(pane0[2] - pane0[0], pane0[1] - pane0[3]).translate((pane0[0] + pane0[2]) / 2, (pane0[1] + pane0[3]) / 2, open ? glass + 3 : glass - 0.6), glassMat(), 5);
  if (!tower) pane(new THREE.PlaneGeometry(glass - zf0, lid - floor).rotateY(Math.PI / 2).translate(x1 - 0.6, my, (glass + zf0) / 2), glassMat(), 5);
  if (show) {
    const m = pane(slab(cutRect(back, floor, tray + 1, lid, [1, 1, 1, 1]), 5, 0.8).rotateY(-Math.PI / 2).translate(x1, 0, 0), lit(new THREE.MeshStandardMaterial({ color: out, metalness: 0.35, roughness: 0.46, transparent: !!psu.bad, opacity: psu.bad ? 0.22 : 1, depthWrite: !psu.bad, side: THREE.DoubleSide, forceSinglePass: true })), psu.bad ? 4 : 0);
    m.castShadow = !psu.bad; m.receiveShadow = true;
  }
  const piece = kit.piece(undefined, extra);
  return { ...piece, dispose() { piece.dispose(); drop.forEach((d) => d.dispose()); } };
}

/** Power supply. at is its middle. */
export function makePower({ w, sfx, at, bad }: { w: number; sfx: boolean; at: V3; bad?: boolean }): Piece {
  const kit = new Kit(bad), [a, b, c] = sfx ? [125, 100, 63.5] : [150, 140, 86], [x, y, z] = at, f = z + c / 2;
  kit.box("satin", "#2a2a2d", [a, b, c], at, 1.6);
  kit.box("matte", "#101012", [a - 14, b - 14, 0.8], [x, y, f + 0.1], 0.2);
  kit.text("MOBOMV", 15, WHITE, [x, y + b * 0.17, f + 0.8], undefined, 0.08); kit.text(`${w} W`, 13, "#f0303a", [x, y - b * 0.13, f + 0.8], undefined, 0.06); kit.box("glow", "#f0202c", [a - 44, 1.6, 0.4], [x, y - b * 0.34, f + 0.7], 0);
  const side: V3 = [0, Math.PI / 2, 0];
  kit.text("MOBOMV", 9, WHITE, [x + a / 2 + 0.2, y + 14, z], side, 0.06); kit.text(`${w} W`, 13, "#f0303a", [x + a / 2 + 0.2, y - 12, z], side, 0.05);
  return kit.piece();
}
