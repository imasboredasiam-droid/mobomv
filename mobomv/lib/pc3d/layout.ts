import { get, type Sel } from "../parts.ts";

type V3 = [number, number, number];
type FanSpot = { at: V3; turn?: V3 };

// Motherboards. Positions are in mm from the top left corner of the board: u goes right, v goes down.
// In 3D that is x = u, y = -v, and z comes out of the board.

export type Rect = [number, number, number, number]; // left, top, right, bottom
export type BoardShape = {
  w: number; h: number;
  io: { u1: number; u2: number; top: number; step: number; bottom: number };
  sideFins?: Rect; topFins: Rect; socket: [number, number];
  ram: { u: number; pitch: number; n: number; top: number; bottom: number };
  m2: Rect; slots: { u: number; v: number; dark?: boolean }[]; plates: { at: Rect; word: boolean }[];
  chip?: Rect; power: Rect; cpuPower: Rect; sata: [number, number][]; headers: number; caps?: [number, number];
};

export const BOARDS: Record<string, BoardShape> = {
  ATX: {
    w: 244, h: 305, io: { u1: 39.5, u2: 50.5, top: 12, step: 116, bottom: 173 }, sideFins: [47, 18, 72, 128], topFins: [74, 2, 167, 24], socket: [108, 85.5],
    ram: { u: 168.3, pitch: 9.5, n: 4, top: 15, bottom: 146.5 }, m2: [63, 140, 160, 162.5],
    slots: [{ u: 53, v: 171 }, { u: 53, v: 231 }, { u: 54, v: 274, dark: true }],
    plates: [{ at: [54.5, 187.5, 150.5, 227.5], word: true }, { at: [55, 248, 150.5, 270], word: false }],
    chip: [159.5, 192, 221.5, 267], power: [222, 53, 235, 112], cpuPower: [13, 0, 49, 9], sata: [[227, 202], [227, 219.5]], headers: 292, caps: [12, 197],
  },
  mATX: {
    w: 244, h: 244, io: { u1: 39.5, u2: 50.5, top: 12, step: 104, bottom: 156 }, sideFins: [47, 18, 72, 122], topFins: [74, 2, 167, 22], socket: [108, 80],
    ram: { u: 168.3, pitch: 9.5, n: 4, top: 11, bottom: 142.5 }, m2: [63, 131, 160, 153],
    slots: [{ u: 53, v: 160 }, { u: 54, v: 219, dark: true }], plates: [{ at: [54.5, 176, 150.5, 213], word: true }],
    chip: [159.5, 162, 221.5, 222], power: [222, 46, 235, 105], cpuPower: [13, 0, 49, 9], sata: [[227, 172], [227, 189.5]], headers: 232, caps: [12, 180],
  },
  ITX: {
    w: 170, h: 170, io: { u1: 31, u2: 39, top: 6, step: 68, bottom: 106 }, topFins: [44, 2, 128, 16], socket: [83, 62],
    ram: { u: 139, pitch: 10, n: 2, top: 7, bottom: 138.5 }, m2: [42, 110, 128, 132], slots: [{ u: 28, v: 151 }], plates: [],
    power: [154.5, 40, 166.5, 99], cpuPower: [4, 0, 22, 7], sata: [[152, 104], [152, 121.5]], headers: 143,
  },
};

/** Turns the case height in lib/parts.ts into mm. */
export const CASE_MM = { show: 93.8, tower: 106, small: 98 };

// Works out where every part goes, from the parts that were picked.
// Millimetres from the middle of the case: x runs from the back to the front, y is up, z comes out towards the glass.

export type Layout = {
  kind: "show" | "tower" | "small"; ff: string;
  x0: number; x1: number; y0: number; y1: number; lid: number; floor: number; shroud: number; tray: number; glass: number; back: number;
  board: V3; boardSize: [number, number]; cpu: V3; rear: V3;
  card: V3; stand: number;
  rad: { side: "top" | "front"; start: number; edge: number; z: number };
  psu: { at: V3; visible: boolean };
  fans: { side: FanSpot[]; floor: FanSpot[]; rear: FanSpot[]; front: FanSpot[] };
};

/** Where the processor and the memory sit on a board photo, as parts of its width and height (0 to 1). */
export type BoardSpots = { cpu?: number[]; ram?: number[] };
/** The board's shape. With a photo, the processor and memory move to where they are in that photo. */
export function boardShape(ff: string, spots?: BoardSpots): BoardShape {
  const b = BOARDS[ff] ?? BOARDS.ATX, { cpu, ram } = spots ?? {};
  return {
    ...b,
    socket: cpu ? [((cpu[0] + cpu[2]) / 2) * b.w, ((cpu[1] + cpu[3]) / 2) * b.h] : b.socket,
    ram: ram ? { ...b.ram, pitch: ((ram[2] - ram[0]) * b.w) / b.ram.n, u: (ram[0] + (ram[2] - ram[0]) / b.ram.n / 2) * b.w, top: ((ram[1] + ram[3]) / 2) * b.h - 65.75, bottom: ((ram[1] + ram[3]) / 2) * b.h + 65.75 } : b.ram,
  };
}

export function layout(sel: Sel, spots?: BoardSpots): Layout {
  const c = get(sel, "case"), b = get(sel, "board"), l = get(sel, "cooler"), u = get(sel, "psu");
  const kind = c.look ?? (c.ffs?.length === 1 ? "small" : "tower"), ff = BOARDS[b.ff!] ? b.ff! : "ATX", { w, h } = BOARDS[ff];
  const show = kind === "show", tower = kind === "tower";
  // The case is never drawn smaller than the biggest board it takes, whatever numbers were typed in.
  const big = (c.ffs ?? []).map((f) => BOARDS[f]).filter(Boolean), bigW = Math.max(170, ...big.map((x) => x.w)), bigH = Math.max(170, ...big.map((x) => x.h)), cool = c.coolMax ?? 0;
  const D = Math.max(c.max! + (tower ? 57 : show ? 8 : 17), tower ? 90 + bigW : kind === "small" ? 366 : 24 + bigW), H = Math.max(c.h! * CASE_MM[kind], (tower ? 189 : show ? 128 : 106) + bigH);
  const room = Math.max(kind === "small" ? 160 : 187, cool + 16), W = room + (show ? 97 : tower ? 31 : 24);
  const x0 = -D / 2, x1 = D / 2, y1 = H / 2, y0 = -y1, lid = y1 - 8.5, floor = y0 + 12.5, glass = W / 2, back = -glass, tray = glass - room;
  const shroud = tower ? floor + 88 : floor, frontRad = tower && l.rad === 360;

  const top = show ? lid - 98 : tower ? lid - 80 : lid - 82, board: V3 = [x0 + 11.5, top, tray + 5.5];
  const [su, sv] = boardShape(ff, spots).socket, cpu: V3 = [board[0] + su, top - sv, board[2]];
  const floorFans = tower ? 0 : Math.floor((D - 6) / 121.5), under = tower ? shroud : floor + 25;
  const cardY = Math.max(top - 240, under + 14 + 72.5), card: V3 = [x0 + 18, cardY, tray + 64];
  const sideX = x1 - 104, sideRoom = show && sideX - 60 > board[0] + 244 + 20;

  const fans: Layout["fans"] = { side: [], floor: [], rear: [], front: [] };
  if (sideRoom) for (let i = 0; i < Math.min(3, Math.floor((H - 208) / 124) + 1); i++) fans.side.push({ at: [sideX, y1 - 118.5 - i * 124, tray + 40] });
  for (let i = 0; i < floorFans; i++) fans.floor.push({ at: [show ? x0 + 94 + i * 122 : (i - (floorFans - 1) / 2) * 121.5, floor + 25, tray + 92], turn: [-Math.PI / 2, 0, 0] });
  const rear: V3 = [x0 + 28, top - 73, Math.min(tray + 110, glass - 62)];
  fans.rear.push({ at: rear, turn: [0, Math.PI / 2, 0] });
  if (tower && !frontRad) for (let i = 0; i < Math.min(3, Math.floor((H - 143) / 121.5) + 1); i++) fans.front.push({ at: [x1 - 46, lid - 62 - i * 121.5, tray + 92], turn: [0, -Math.PI / 2, 0] });

  const psuSize = u.ff === "SFX" ? [125, 100, 63.5] : [150, 140, 86];
  const psu: V3 = kind === "small" ? [board[0] + 170 + 7 + psuSize[0] / 2, top - 2 - psuSize[1] / 2, tray + psuSize[2] / 2]
    : show ? [x1 - 14 - psuSize[0] / 2, lid - 30 - psuSize[1] / 2, back + 5 + psuSize[2] / 2] : [x0 + 30 + psuSize[0] / 2, floor + psuSize[2] / 2, tray + 92];

  return {
    kind, ff, x0, x1, y0, y1, lid, floor, shroud, tray, glass, back, board, boardSize: [w, h], cpu, rear, card, stand: Math.max(0, cardY - 72 - under),
    rad: frontRad ? { side: "front", start: lid - 6, edge: x1 - 21, z: tray + 92 } : { side: "top", start: show ? x0 + 21.5 : Math.max(x0 + 21.5, -((l.rad ?? 240) + 38) / 2), edge: lid - 10, z: tray + 92 },
    psu: { at: psu, visible: kind === "small" }, fans,
  };
}
