import * as THREE from "three";
import { Kit, RED, WHITE, cutRect, rod, slab, type P2, type Piece, type V3 } from "./kit";
import { makeFans } from "./fans";

// Graphics cards. The card stands up with its fans towards the glass, like in the MoboMV video.
// x = 0 is the end with the video ports, y = 0 is the middle, z = 0 is the back plate.

export type CardOptions = { len: number; slots: number; fans: number; stand: number; free?: number; bad?: boolean };
export const cardSize = ({ len, slots }: { len: number; slots: number }) => ({ L: len - 7, H: 145, T: Math.max(36, slots * 20) });

/** Top of the power plug, so the cable knows where to go. free: how far along the card the space next to the cooler starts. high: the height of a card with a photo. */
export const cardPlug = ({ len, slots, fans, free = 0 }: { len: number; slots: number; fans: number; free?: number }, high = 0): V3 => {
  const { L, T } = cardSize({ len, slots });
  return [Math.max((high || fans === 3 ? 0.668 : 0.6) * L, Math.min(free, L - (high ? 14 : 42))), high ? high / 2 + 11 : 84, Math.min(27, T * 0.4)];
};

/** Where the fans sit and how big their holes are. */
export function cardFanSpots(L: number, fans: number) {
  const n = Math.max(1, fans), r = n === 3 ? 52 * Math.min(1, L / 351) : Math.min(60, L / n / 2 - 9);
  const first = n === 1 ? L / 2 : r + 10.5 * (L / 351), last = L - r - 3.5 - (n === 3 ? 0 : 6);
  return Array.from({ length: n }, (_, i) => ({ x: n === 1 ? first : first + ((last - first) * i) / (n - 1), r }));
}

export function makeCard({ len, slots, fans, stand, free, bad }: CardOptions): Piece {
  const kit = new Kit(bad), { L, T } = cardSize({ len, slots }), k = L / 351, spots = cardFanSpots(L, fans);
  const deep = Math.min(30, T * 0.55), front = T;
  const a = (fans === 3 ? 0.392 : 0.36) * L, b = (fans === 3 ? 0.672 : 0.6) * L; // the lower part of the top edge

  const outline: P2[] = [[0, 64], [9, 73], [a, 73], [a + 7.5, 65], [b - 7.5, 65], [b, 73], [L - 29, 73], [L, 43], [L, -43], [L - 25, -72], [b - 5, -72], [b - 12, -65], [a - 6, -65], [a - 13, -72], [9, -72], [0, -62]];
  const holes = spots.map((s) => [s.x, 0, s.r] as V3);
  const shell = new THREE.Color("#2e2e31"), hollow = new THREE.Color("#070708"); // darker inside the fan holes
  kit.add("satin", (x, y, z, c) => { const inHole = z < deep - 0.5 && spots.some((s) => Math.hypot(x - s.x, y) < s.r + 1.9); c.copy(inHole ? hollow : shell); }, slab(outline, deep, 2, holes, 48), [0, 0, front - deep]);

  // top, bottom and cooling fins behind the front
  const backZ = 3;
  kit.span("matte", "#33262a", [8, 69, backZ + 5], [a, 72.6, front - 4], 0.8); kit.span("matte", "#33262a", [b, 69, backZ + 5], [L - 30, 72.6, front - 4], 0.8); kit.span("matte", "#2c2125", [a, 61, backZ + 5], [b, 64.6, front - 4], 0.6);
  kit.span("satin", "#232325", [8, -71, backZ + 5], [L - 24, -67, front - 4], 0.8);
  for (const x of [a - 1, b + 1]) kit.span("matte", "#1f181a", [x - 1, 56, backZ + 4], [x + 1, 71, front - 5], 0);
  const finFront = front - deep + 2, n = Math.floor((L - 20) / 3.5);
  kit.span("matte", "#050506", [6, -66, backZ + 2], [L - 20, 60, finFront - 13], 0);
  kit.deep = (_x, _y, z) => 0.12 + 0.88 * Math.min(1, Math.max(0, (z - finFront + 12) / 12));
  for (let i = 0; i < n; i++) { const x = 5 + i * 3.5; kit.span("metal", "#707175", [x, -65, backZ + 3], [x + 0.5, 60, finFront], 0); }
  kit.deep = null;
  kit.span("metal", "#96979c", [L - 40, -64, Math.min(backZ + 16, finFront - 10)], [L - 7, 63, finFront - 1], 1.2); // end of the cooler
  kit.add("satin", "#2c2c2f", slab(cutRect(-2, -68, L - 20, 70, [6, 12, 12, 6]), 2.4, 0.6)); // back plate
  kit.span("metal", "#c5c6ca", [-5, -60, 0], [-3.6, 69, T - 4], 0.3); // metal bracket with the video ports

  // red light behind the fans, white light bars between them
  for (const s of spots) kit.add("glow", "#8d0a13", new THREE.RingGeometry(s.r * 0.93, s.r * 0.985, 60), [s.x, 0, front - deep + 3.5]);
  for (let i = 0; i < spots.length - 1; i++) {
    const x = (spots[i].x + spots[i + 1].x) / 2 - 1.5, top = 64;
    for (const d of [1, -1]) kit.add("matte", "#1a1a1c", slab(([[-15, top], [15, top], [6.5, top - 13], [-6.5, top - 13]] as P2[]).map(([p, q]) => [p, q * d] as P2), 0.4, 0), [x, d > 0 ? 0 : 1, front - 0.05]);
    kit.box("glow", WHITE, [9.4, 124, 3], [x, -1, front + 1], 1.4);
    kit.add("metal", "#dcdcde", rod(2.2, 1, 16), [x, -69, front + 0.3]);
  }
  kit.add("glow", WHITE, slab(cutRect(L - 11.6, -45, L - 5, 36, [0, 6, 6, 0]), 1.6, 0.4), [0, 0, front - 0.2]);
  kit.box("glow", "#f0202c", [4.6, 85, 2], [5.2, -1, front + 0.4], 0.8);
  for (const [x, y] of [[5.5, 64.5], [5.5, -65.5], [L - 27, 64.5], [L - 8.5, -49.5]]) kit.add("metal", "#dcdcde", rod(2.2, 1, 16), [x, y, front + 0.3]);
  for (const [x, y, t] of [[14, 57, 0.75], [14, -57, -0.75], [L - 18, 46, -0.8], [L - 15, -56, 0.8]]) kit.box("matte", "#1d1d1f", [13, 0.8, 0.3], [x, y, front + 0.02], 0, [0, 0, t]);

  // writing on the top edge
  const up: V3 = [-Math.PI / 2, 0, 0];
  kit.text("MOBOMV", 13 * Math.min(1, T / 60), WHITE, [14 * k, 72.8, front - 22 * Math.min(1, T / 70)], up, 0.1, "left"); kit.box("glow", RED, [112 * k, 0.5, 1.6], [66 * k, 72.8, front - 5.5], 0);
  kit.text(`${len} MM`, 8 * Math.min(1, T / 60), "#d9d9dc", [L - 38, 72.8, front - 18 * Math.min(1, T / 70)], up, 0.1, "right");
  const plug = cardPlug({ len, slots, fans, free }); kit.span("matte", "#1b1b1d", [plug[0] - 13, 62, plug[2] - 7], [plug[0] + 13, plug[1], plug[2] + 7], 0.8); // power plug
  if (stand > 0) for (const x of [L * 0.07, L * 0.39]) { kit.span("satin", "#1c1c1e", [x - 7, -72 - stand, 12], [x + 7, -68, 17], 0.6); }

  const blades = makeFans(spots.map((s) => ({ at: [s.x, 0, front - 2] as V3 })), bad, spots[0].r), piece = kit.piece(blades.tick, [blades.group]);
  return { ...piece, dispose() { piece.dispose(); blades.dispose(); } };
}
