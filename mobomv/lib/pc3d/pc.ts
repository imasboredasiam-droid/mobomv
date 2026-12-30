import { check, get, type Cat, type Sel } from "../parts.ts";
import { makeBoard, makeCables, makeMemory, type CableRun } from "./board";
import { makeCase, makePower } from "./case";
import { makeAir, makeLiquid } from "./cooling";
import { makeFans } from "./fans";
import { cardPlug, makeCard } from "./gpu";
import type { Piece, V3 } from "./kit";
import { airReach, boardShape, layout } from "./layout.ts";
import { makePhotoBoard, makePhotoCard, photoCardHeight, type PartPhoto } from "./photo";
import { makeCaseSide, makeCoolerFoot, makePhotoMemory, makePlate, placeFor, type CaseSide } from "./wear";

// Turns the picked parts into a list of 3D pieces. A piece is only built again when its key changes.
export type Job = { key: string; make: () => Piece; at?: V3 };

/** Real product photos for the picked parts, if they have one. */
export type Photos = Partial<Record<Cat | CaseSide, PartPhoto | null>>;

const ids = new WeakMap<PartPhoto, number>(); let nextId = 1;
const photoId = (p?: PartPhoto | null) => { if (!p) return 0; if (!ids.has(p)) ids.set(p, nextId++); return ids.get(p)!; };

/** card: false leaves the graphics card out, to see the whole motherboard. */
export function pcJobs(sel: Sel, photos: Photos = {}, withCard = true): Job[] {
  const cardPhoto = photos.gpu, high = cardPhoto ? photoCardHeight(get(sel, "gpu").len!, cardPhoto.ratio) : undefined;
  const spots = photos.board?.spots, { bad } = check(sel), l = layout(sel, spots, photos.caseLeft?.spots, high), jobs: Job[] = [];
  const add = (name: string, options: unknown, make: () => Piece, at?: V3) => jobs.push({ key: name + JSON.stringify([options, at]), make, at });
  const cpu = get(sel, "cpu"), board = get(sel, "board"), ram = get(sel, "ram"), gpu = get(sel, "gpu"), cooler = get(sel, "cooler"), psu = get(sel, "psu"), ssd = get(sel, "ssd");
  const b = boardShape(l.ff, spots), [bx, by, bz] = l.board;

  // a photo on a flat side of a part
  const wear = (c: Cat | CaseSide) => {
    const main = c.startsWith("case") ? "case" : (c as Cat), photo = photos[c], part = get(sel, main), place = photo && placeFor(c, part, photo, l, spots); if (!photo || !place) return null;
    add(`${c}Photo`, [place, photoId(photo), bad[main]], () => makePlate({ ...place, photo, bad: bad[main] }));
    return place;
  };
  const power = { w: psu.w!, sfx: psu.ff === "SFX", bad: bad.psu, photo: !!wear("psu") };
  // a case with photos keeps the colour in its photos
  const look = get(sel, "case"), tone = [photos.case, photos.caseRight, photos.caseTop, photos.caseBack, photos.caseLeft].find((p) => p?.tones?.side)?.tones?.side, light = tone ? parseInt(tone.slice(1, 3), 16) + parseInt(tone.slice(3, 5), 16) + parseInt(tone.slice(5, 7), 16) > 270 : sel.color === "white";
  const worn = { front: !!photos.case, right: !!photos.caseRight, top: !!photos.caseTop, back: !!photos.caseBack }, box = { l, white: light, bad: bad.case, psu: power, worn, edge: look.edge === "black" };
  if (l.open && photos.caseLeft) { const photo = photos.caseLeft; add("caseLeft", [l.open, l.x0, l.y0, l.shroud, l.floor, l.glass, l.tray, photoId(photo)], () => makeCaseSide({ l, photo })); }
  wear("caseRight"); wear("caseTop"); wear("caseBack");
  add("case", [l.x0, l.y0, l.glass, l.tray, l.lid, l.floor, l.shroud, l.open, l.kind, l.ff, l.board[1], l.fans.side.length, l.rad.side, box.white, box.bad, power, worn, box.edge], () => makeCase(box));
  const all = [...l.fans.side, ...l.fans.rear, ...l.fans.floor, ...l.fans.front];
  add("fans", [all, look.fanLook], () => makeFans(all, false, 0, look.fanLook));

  const cooled = !!(cooler.tall || cooler.rad), main = { ff: l.ff, socket: (bad.cpu ? cpu.sock : board.sock) ?? "", ram: board.ram ?? "", cooler: cooled, ssd: ssd.id === "none" ? "" : ssd.id, bad: bad.board || (bad.cpu && !cooled) };
  const boardPhoto = photos.board;
  if (boardPhoto) add("boardPhoto", [l.ff, photoId(boardPhoto), main.bad], () => makePhotoBoard({ ff: l.ff, photo: boardPhoto, bad: main.bad }), l.board);
  else add("board", main, () => makeBoard(main), l.board);
  const memory = { ff: l.ff, lights: ram.lights !== false, sticks: ram.sticks, spots, bad: bad.ram };
  const ramPhoto = photos.ram;
  if (ramPhoto) add("ramPhoto", [memory, photoId(ramPhoto)], () => makePhotoMemory({ ...memory, photo: ramPhoto }), l.board);
  else add("ram", memory, () => makeMemory(memory), l.board);
  wear("ssd"); wear("case"); if (!cooled) wear("cpu"); // a cooler hides the processor

  const top: V3 = [l.cpu[0], l.cpu[1], l.cpu[2]];
  if (cooler.rad) { const o = { size: cooler.rad, cpu: top, ...l.rad, look: cooler.fanLook, bad: bad.cooler }; add("liquid", o, () => makeLiquid(o)); wear("cooler"); }
  else if (cooler.tall && photos.cooler) { const p = wear("cooler"); if (p) { const o = { cpu: top, high: p.at[2] - top[2], bad: bad.cooler }; add("foot", o, () => makeCoolerFoot(o)); } }
  else if (cooler.tall) { const o = { tall: cooler.tall, towers: cooler.towers, look: cooler.fanLook, cpu: top, bad: bad.cooler }; add("air", o, () => makeAir(o)); }

  // a tall air cooler hangs over the card, so the card's power plug sits next to it
  const free = (cooler.tall ?? 0) > 58 ? l.cpu[0] + airReach(cooler.tall!, cooler.towers, !!photos.cooler).front + 16 - l.card[0] : undefined;
  const card = { len: gpu.len!, slots: gpu.sl!, fans: gpu.fans ?? 3, stand: l.stand, free, bad: bad.gpu };
  if (!withCard) { /* nothing to draw */ }
  else if (cardPhoto) add("cardPhoto", [card, photoId(cardPhoto)], () => makePhotoCard({ ...card, name: gpu.n, photo: cardPhoto }), l.card);
  else add("card", card, () => makeCard(card), l.card);
  if (l.psu.visible || bad.psu) { const o = { ...power, at: l.psu.at }; add("psu", o, () => makePower(o)); }

  // cables: main power, processor power and graphics card power
  const pu = (b.power[0] + b.power[2]) / 2, pv = (b.power[1] + b.power[3]) / 2, from: V3 = [bx + pu, by - pv, bz], small = l.kind === "small";
  const slotX = l.fans.side.length ? l.fans.side[0].at[0] - 64 : small ? l.psu.at[0] - 40 : bx + b.w + 20, p = cardPlug(card, high);
  const plug: V3 = [l.card[0] + p[0], l.card[1] + p[1], l.card[2] + p[2]];
  const eu = (b.cpuPower[0] + b.cpuPower[2]) / 2, rise = Math.min(30, l.lid - by - 10); // the processor cable goes up to its opening in the wall
  const down: V3 = [0, -4.6, 0], right: V3 = [4.4, 0, 0], [fx, fy] = from, [gx, gy, gz] = plug, reach = Math.max(slotX + 3, gx + 44);
  // The cables end behind the side fans or in the power supply. In the other cases they go through the wall.
  const hidden = l.fans.side.length > 0 || small, z1 = l.tray + (small ? 14 : 30), z2 = l.tray + 30;
  // The cable of a short card would end in the middle of the motherboard. It runs over the memory instead, to the opening next to the board.
  const short = !hidden && gx + 45 < slotX, past = Math.max(bx + b.ram.u + (b.ram.n - 1) * b.ram.pitch + 10, gx + 24), hole = Math.min(gy + 4, by - (l.ff === "ITX" ? 108 : 148));
  const arc: V3[] = short ? [[gx + 9, gy + 17, gz - 1], [past, gy + 17, gz - 7], [slotX - 3, (gy + 14 + hole) / 2, l.tray + 36], [slotX, hole, l.tray - 1]]
    : [[gx + 8, gy + 19, gz - 7], [gx + 27, gy + 27, gz - 26], ...(hidden ? [[reach, gy + 31, z2] as V3] : [[gx + 40, gy + 29, l.tray + 24], [gx + 45, gy + 29, l.tray - 1]] as V3[])];
  const lean: V3[] = short ? [[2.2, -2.3, 0.6], [0.2, -3.2, 1], [0, -3.4, 0.4], [0, -3.4, 0]] : [[2.4, -1.7, 1], [0.5, -1.7, 2.4], ...(hidden ? [[0, -1.3, 2.9] as V3] : [[0.4, -2.6, 1.2], [0, -3.4, 0]] as V3[])];
  const runs: CableRun[] = [
    { colours: "KKKWKRRKWKKK", r: 2, comb: [fx + 25, fy, bz + 49.5], path: [[fx, fy, bz + 10], [fx + 4, fy, bz + 36], [fx + 19, fy, bz + 47.5], [fx + 38, fy, bz + 41], ...(hidden ? [[slotX, fy + 1.5, z1] as V3] : [[Math.max(slotX, fx + 46), fy, bz + 22], [Math.max(slotX + 4, fx + 50), fy, l.tray - 1]] as V3[])], step: Array(hidden ? 5 : 6).fill(down) },
    { colours: l.ff === "ITX" ? "KWWK" : "KWKKKKWK", r: 2, path: [[bx + eu, by - 4, bz + 10], [bx + eu, by + 4, bz + 23], [bx + eu + 2, by + rise / 2, bz + 21], [bx + eu + 14, by + rise, l.tray - 1]], step: [right, right, right, right] },
    { colours: "KWRRWK", r: 1.7, path: [[gx, gy - 4, gz], [gx, gy + 7, gz], ...arc], step: [[3.2, 0, 0], [3.2, 0, 0], ...lean] },
  ];
  if (!withCard) runs.pop();
  add("cables", runs, () => makeCables(runs));
  return jobs;
}
