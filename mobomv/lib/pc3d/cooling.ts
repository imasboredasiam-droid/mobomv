import * as THREE from "three";
import { Kit, WHITE, cutRect, rod, roundRect, slab, tube, type P2, type Piece, type V3 } from "./kit";
import { makeFans, type FanSpot } from "./fans";

// Coolers. Positions are given in the space of the whole PC (mm from its middle).

export type LiquidOptions = {
  size: number;           // radiator length: 240 or 360
  cpu: V3;                // middle of the processor, on the board surface
  side: "top" | "front";  // where the radiator hangs
  start: number;          // top: its left end. front: its top end
  edge: number;           // top: its upper face. front: its outer face
  z: number;              // middle of the radiator
  look?: string;          // how its fans look
  bad?: boolean;
};
const joined = (kit: Kit, spots: FanSpot[], bad?: boolean, look?: string): Piece => {
  const fans = makeFans(spots, bad, 0, look), piece = kit.piece(fans.tick, [fans.group]);
  return { ...piece, dispose() { piece.dispose(); fans.dispose(); } };
};

export function makeLiquid({ size, cpu, side, start, edge, z, look, bad }: LiquidOptions): Piece {
  const kit = new Kit(bad), [cx, cy, cz] = cpu, n = Math.round(size / 120), long = size + 38, thick = 27, half = 60;

  // pump on the processor: white light frame around a black screen
  kit.box("matte", "#1b1b1d", [58, 58, 12], [cx, cy, cz + 9], 1); kit.add("satin", "#242426", slab(roundRect(73, 73, 15, 6), 30, 1.2), [cx, cy, cz + 14]);
  const light = new THREE.Color("#ffffff"), low = new THREE.Color("#b9b9be");
  kit.add("glow", (_x, _y, q, c) => { c.copy(low).lerp(light, Math.max(0, Math.min(1, (q - 6) / 8))); }, slab(roundRect(76, 76, 18, 8), 15, 2, [roundRect(61, 61, 12, 7).reverse()]), [cx, cy, cz + 40]);
  kit.add("matte", "#060607", slab(roundRect(62, 62, 12, 7), 1, 0), [cx, cy, cz + 52]);

  // radiator: a flat box with fins, its fans blow through it
  const spots: FanSpot[] = [];
  if (side === "top") {
    const y1 = edge, y0 = edge - thick, x0 = start, x1 = start + long, zf = z + half;
    kit.span("satin", "#2c2c2f", [x0, y0, zf - 5], [x1, y1, zf], 1); kit.span("satin", "#303033", [x0, y0, z - half], [x1, y1, z - half + 5], 1);
    kit.span("satin", "#38393c", [x0, y0, z - half + 1], [x0 + 6, y1, zf - 1], 1); kit.span("satin", "#38393c", [x1 - 6, y0, z - half + 1], [x1, y1, zf - 1], 1);
    kit.span("matte", "#171719", [x0 + 5, y0 + 2, z - half + 4], [x1 - 5, y1 - 7, zf - 4], 0);
    for (let i = 0; i < 24; i++) { const q = z - half + 7 + i * 4.6; kit.span("satin", "#2a2a2c", [x0 + 6, y1 - 8, q], [x1 - 6, y1 - 5, q + 0.8], 0); }
    kit.text("MOBOMV", 8, WHITE, [x0 + 22, y1 - 14.4, zf + 0.2], undefined, 0.14, "left"); kit.box("glow", "#f0404a", [33, 2.4, 0.4], [x0 + 115.5, y1 - 14.4, zf + 0.1], 0);
    kit.text(`${size} MM`, 8, WHITE, [x1 - 24, y1 - 14.4, zf + 0.2], undefined, 0.12, "right");
    for (let i = 0; i < n; i++) spots.push({ at: [x0 + 20 + 60 + i * 121.8, y0 - 25, z], turn: [Math.PI / 2, 0, 0] });
    const ends: V3[] = [[x1 - 7.5, y0 - 4, z - 8], [x1 - 7.5, y0 - 4, z + 29]];
    ends.forEach((e) => { kit.add("metal", "#f6f6f8", rod(6.4, 9, 24).rotateX(Math.PI / 2), e); kit.add("satin", "#1a1a1c", rod(7, 4, 20).rotateX(Math.PI / 2), [e[0], e[1] - 6, e[2]]); });
    hoses(kit, cx, cy, cz, y0 - 25 - 8, (i) => [[cx + (i ? 70 : 60), cy + 102 + (i ? -7 : 4), cz + 38 + i * 6], [(cx + x1) / 2 + 20, cy + 111 + (i ? -5 : 5), cz + 56 + i * 10], [x1 - 40, cy + 122 + (i ? 0 : 6), z - 12 + i * 26], [ends[i][0], ends[i][1] - 6, ends[i][2]]]);
  } else {
    const x1 = edge, x0 = edge - thick, y1 = start, y0 = start - long, zf = z + half;
    kit.span("satin", "#2c2c2f", [x0, y0, zf - 5], [x1, y1, zf], 1); kit.span("satin", "#38393c", [x0, y1 - 6, z - half], [x1, y1, zf - 1], 1); kit.span("satin", "#38393c", [x0, y0, z - half], [x1, y0 + 6, zf - 1], 1);
    kit.span("matte", "#171719", [x0 + 2, y0 + 5, z - half], [x1 - 2, y1 - 5, zf - 4], 0);
    const turn: V3 = [0, 0, -Math.PI / 2];
    kit.text("MOBOMV", 8, WHITE, [x0 + 13.5, y1 - 22, zf + 0.2], turn, 0.14, "left"); kit.box("glow", "#f0404a", [2.4, 33, 0.4], [x0 + 13.5, y1 - 115.5, zf + 0.1], 0); kit.text(`${size} MM`, 8, WHITE, [x0 + 13.5, y0 + 24, zf + 0.2], turn, 0.12, "right");
    for (let i = 0; i < n; i++) spots.push({ at: [x0 - 25, y1 - 80 - i * 121.8, z], turn: [0, -Math.PI / 2, 0] });
    const ends: V3[] = [[x0 - 4, y1 - 8, z - 8], [x0 - 4, y1 - 8, z + 29]];
    ends.forEach((e) => { kit.add("metal", "#f6f6f8", rod(6.4, 9, 24).rotateY(Math.PI / 2), e); });
    hoses(kit, cx, cy, cz, y1 - 8, (i) => [[cx + 80, cy + 96 + (i ? -8 : 6), cz + 47 + i * 6], [(cx + x0) / 2 + 20, cy + 98 + (i ? -9 : 5), cz + 66 + i * 8], [x0 - 60, y1 - 26 + i * 4, z - 6 + i * 24], [ends[i][0] - 4, ends[i][1], ends[i][2]]]);
  }
  return joined(kit, spots, bad, look);
}

/** Two hoses from the pump. They never go higher than top, so they stay under the fans and the roof. */
function hoses(kit: Kit, cx: number, cy: number, cz: number, top: number, rest: (i: number) => V3[]) {
  [-14, 14].forEach((o, i) => {
    const x = cx + o, z = cz + 28;
    kit.add("satin", "#17171a", rod(8.4, 5, 24).rotateX(Math.PI / 2), [x, cy + 39, z]); kit.add("metal", "#f6f6f8", rod(7.9, 9.5, 28).rotateX(Math.PI / 2), [x, cy + 46, z]);
    const way: V3[] = [[x, cy + 66 - i * 4, z + 1], [x + 1.5, cy + 80 - i * 6, z + 4], [x + 13, cy + 92 - i * 5, z + 10], ...rest(i)], end = way.pop()!, tight = Math.max(0, cy + 92 - top);
    // in a tight spot the hoses lean out towards the glass instead of up
    kit.add("matte", "#1f191a", tube([[x, cy + 49, z], ...way.map(([a, b, c], n) => [a, Math.min(b, top - i * 5 - (n < 2 ? 6 - n * 3 : 0) * Math.min(1, tight)), c + Math.min(22, tight * 0.6)] as V3), end], 7, 46, 11));
  });
}

/** Air cooler: two towers of metal fins with a fan in between, or one tower with a fan in front. tall is in mm above the processor. */
export function makeAir({ tall, towers: many = 2, look, cpu, bad }: { tall: number; towers?: number; look?: string; cpu: V3; bad?: boolean }): Piece {
  if (tall < 80) return makeLow(tall, cpu, bad);
  const one = many === 1, kit = new Kit(bad), [cx, cy, cz] = cpu, low = 38, top = tall - 4, big = tall > 160, H = big ? 140 : 122, thin = one ? 46 : big ? 42 : 36, gap = 27;
  kit.box("metal", "#a9aaae", [46, 46, 14], [cx, cy, cz + 12], 1.5); kit.box("satin", "#2b2b2e", [86, 12, 5], [cx, cy, cz + 18], 1);
  const towers = one ? [cx - 6] : [cx - gap / 2 - thin / 2 - 1, cx + gap / 2 + thin / 2 + 1];
  for (const x of towers) {
    const count = Math.floor((top - low) / 3);
    for (let i = 0; i < count; i++) { const o: P2[] = cutRect(-thin / 2, -H / 2, thin / 2, H / 2, [7, 7, 7, 7]); kit.add("metal", i % 2 ? "#5e6065" : "#6c6e73", slab(o, 0.7, 0), [x, cy, cz + low + i * 3]); }
    kit.add("satin", "#1b1b1e", slab(cutRect(-thin / 2, -H / 2, thin / 2, H / 2, [7, 7, 7, 7]), 4, 1), [x, cy, cz + top]);
  }
  for (const d of [-1, 1]) for (let i = 0; i < (one ? 4 : 5); i++) { // copper pipes, bent up into each tower
    const y = one ? cy + (i - 1.5) * (H / 5.2) : cy + (i - 2) * (H / 6.4), x = one ? towers[0] + d * 12 : d < 0 ? towers[0] : towers[1];
    kit.add("metal", "#c98a63", tube([[cx, cy + (i - 2) * 8.5, cz + 12], [cx + d * 16, cy + (i - 2) * 9, cz + 13], [x - d * 4, y, cz + 24], [x, y, cz + 42], [x, y, cz + top + 2]], 3, 18, 7)); kit.add("metal", "#d9a27d", rod(3, 6, 12, 1.2), [x, y, cz + top + 6]);
  }
  const plate = towers[one ? 0 : 1]; kit.text("MOBOMV", 9.5, WHITE, [plate, cy, cz + top + 4.3], [0, 0, -Math.PI / 2]); if (!one) kit.box("glow", "#f0202c", [2, 60, 0.4], [towers[0], cy, cz + top + 4.2], 0);
  const z = cz + low + 60;
  if (one) return joined(kit, [{ at: [plate + thin / 2 + 26, cy, Math.min(z, cz + top - 58)], turn: [0, Math.PI / 2, 0] }], bad, look);
  return joined(kit, [{ at: [cx + gap / 2 - 1, cy, Math.min(z, cz + top - 58)], turn: [0, Math.PI / 2, 0] }, { at: [towers[1] + thin / 2 + 26, cy, Math.min(z, cz + top - 58)], turn: [0, Math.PI / 2, 0] }], bad, look);
}

/** Low cooler for small cases: one block of fins with a fan on top that blows down. */
function makeLow(tall: number, [cx, cy, cz]: V3, bad?: boolean): Piece {
  const kit = new Kit(bad), top = Math.max(22, tall - 8), half = 47;
  kit.box("metal", "#a9aaae", [44, 44, 10], [cx, cy, cz + 9], 1.5);
  kit.span("matte", "#0a0a0b", [cx - half + 2, cy - half + 2, cz + 14], [cx + half - 2, cy + half - 2, cz + top - 3], 0);
  for (let x = -half; x <= half - 0.7; x += 2.9) kit.span("metal", "#74767b", [cx + x, cy - half, cz + 13], [cx + x + 0.7, cy + half, cz + top], 0);
  kit.add("satin", "#1f1f22", slab(roundRect(96, 96, 6, 6), tall - top, 0.8, [Array.from({ length: 40 }, (_, i) => [Math.cos(-i * Math.PI / 20) * 44, Math.sin(-i * Math.PI / 20) * 44] as P2)]), [cx, cy, cz + top]);
  kit.add("glow", "#8d0a13", new THREE.RingGeometry(41.5, 43.4, 60), [cx, cy, cz + top + 0.6]);
  const fans = makeFans([{ at: [cx, cy, cz + tall - 1] }], bad, 44), piece = kit.piece(fans.tick, [fans.group]);
  return { ...piece, dispose() { piece.dispose(); fans.dispose(); } };
}
