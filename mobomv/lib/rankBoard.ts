import type { Sel } from "./parts.ts";

// How the rankings are sorted. Plain code, so tests/rankBoard.test.ts can test it.
export type Ranked = {
  id: string; name: string;
  parts: string;           // their real parts, one on each line
  sel: Sel;                // the closest match, for the 3D
  score: number | null;    // benchmark points
  price: number | null;    // what the PC costs in MVR
  founding: boolean; votes: number;
  verified: boolean;       // the check mark: this PC belongs to a verified member
  cats: string[];          // the hand-picked categories it is in
  img: string;             // a picture taken from the 3D, so the list stays fast on phones
  at: number;              // when it was added. Earlier wins a tie
};

/** One category. You add, change and remove them in Admin > Rankings. */
export type Board = {
  id: string; name: string;
  by: "votes" | "points" | "price"; // who comes first: most votes, most points or lowest price
  max: number | null;               // price limit in MVR. Empty = no limit
  pick: boolean;                    // true = only the PCs you choose
  note: string;                     // your own text under the name. Empty = the text from ruleText
};
export const BOARDS_ID = "rank-boards"; // the record in the slides collection
export const MAX_BOARDS = 12;
/** Used until you save your own categories. */
export const FIRST_BOARDS: Board[] = [
  { id: "fast", name: "Fastest", by: "points", max: null, pick: false, note: "" },
  { id: "cool", name: "Cleanest builds", by: "votes", max: null, pick: false, note: "" },
  { id: "budget", name: "Best budget", by: "points", max: 12000, pick: false, note: "" },
];

const mvr = (n: number) => `MVR ${n.toLocaleString("en-US")}`;
/** Reads the saved categories, and skips anything that is broken. */
export function readBoards(saved: unknown): Board[] {
  if (!Array.isArray(saved)) return FIRST_BOARDS;
  const list = saved.flatMap((b): Board[] => (b && typeof b.id === "string" && typeof b.name === "string" && b.name.trim()
    ? [{ id: b.id, name: b.name, by: b.by === "votes" || b.by === "price" ? b.by : "points", max: typeof b.max === "number" && b.max > 0 ? b.max : null, pick: b.pick === true, note: String(b.note ?? "") }] : []));
  return list.length ? list : FIRST_BOARDS;
}
export const ruleText = (b: Board) => b.note || [
  b.pick && "PCs picked by MoboMV.",
  b.max !== null && `PCs that cost ${mvr(b.max)} or less.`,
  { votes: "You decide. One vote per person for each PC.", points: "The most benchmark points come first. Everyone runs the same free test and sends a photo as proof.", price: "The lowest price comes first." }[b.by],
].filter(Boolean).join(" ");

/** The PCs in one category, best first. */
export function board(b: Board, pcs: Ranked[]): Ranked[] {
  const everyone = b.max === null && !b.pick;
  const value = (p: Ranked) => (b.by === "votes" ? p.votes : b.by === "points" ? p.score ?? -1 : p.price === null ? -Infinity : -p.price);
  return pcs
    .filter((p) => (!b.pick || p.cats.includes(b.id)) && (b.max === null || (p.price !== null && p.price <= b.max)))
    // A category for everyone only takes PCs that have the number it needs. In the others they come last.
    .filter((p) => !everyone || b.by === "votes" || (b.by === "points" ? p.score : p.price) !== null)
    .sort((x, y) => (value(x) === value(y) ? 0 : value(y) - value(x)) || y.votes - x.votes || x.at - y.at);
}
/** Categories with nobody in them stay hidden. */
export const openBoards = (all: Board[], pcs: Ranked[]) => { const some = all.filter((b) => board(b, pcs).length > 0); return some.length ? some : all.slice(0, 1); };
/** Every place a PC holds, like "#1 Fastest". */
export const places = (id: string, all: Board[], pcs: Ranked[]) =>
  all.map((b) => ({ id: b.id, name: b.name, place: board(b, pcs).findIndex((p) => p.id === id) + 1 })).filter((x) => x.place > 0).sort((a, b) => a.place - b.place);
export const votesText = (n: number) => `${n.toLocaleString("en-US")} ${n === 1 ? "vote" : "votes"}`;
export const pointsText = (n: number) => `${n.toLocaleString("en-US")} points`;
/** The number shown next to a PC in a category. */
export const result = (b: Board, p: Ranked) =>
  b.by === "votes" ? votesText(p.votes) : b.by === "points" && p.score !== null ? pointsText(p.score) : p.price !== null ? mvr(p.price) : "";
export const oneLine = (parts: string) => parts.split("\n").map((l) => l.trim()).filter(Boolean).join(", ");
