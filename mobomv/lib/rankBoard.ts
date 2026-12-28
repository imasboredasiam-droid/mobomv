import type { Sel } from "./parts.ts";

// How the rankings are sorted. Plain code, so tests/rankBoard.test.ts can test it.
export const BUDGET_CAP = 12000; // MVR. PCs up to this price can be on the "Best budget" board
export type Ranked = {
  id: string; name: string;
  parts: string;           // their real parts, one on each line
  sel: Sel;                // the closest match, for the 3D
  score: number | null;    // benchmark points. Empty = not on the Fastest board
  price: number | null;    // what the PC costs in MVR. Empty = not on the Best budget board
  founding: boolean; votes: number;
  img: string;             // a picture taken from the 3D, so the list stays fast on phones
  at: number;              // when it was added. Earlier wins a tie
};
export type Board = "fast" | "cool" | "budget";
export const BOARDS: { id: Board; name: string; rule: string }[] = [
  { id: "fast", name: "Fastest", rule: "Everyone runs the same free benchmark and sends a photo as proof." },
  { id: "cool", name: "Coolest looking", rule: "You decide. One vote per person for each PC." },
  { id: "budget", name: "Best budget", rule: `PCs that cost MVR ${BUDGET_CAP.toLocaleString("en-US")} or less. The fastest come first, then the ones with the most votes.` },
];

const points = (p: Ranked) => p.score ?? -1;
export function board(kind: Board, pcs: Ranked[]): Ranked[] {
  const tie = (a: Ranked, b: Ranked) => b.votes - a.votes || a.at - b.at;
  if (kind === "cool") return [...pcs].sort(tie);
  return pcs.filter((p) => (kind === "fast" ? p.score !== null : p.price !== null && p.price <= BUDGET_CAP)).sort((a, b) => points(b) - points(a) || tie(a, b));
}
/** Boards with nobody on them stay hidden. */
export const openBoards = (pcs: Ranked[]) => BOARDS.filter((b) => b.id === "cool" || board(b.id, pcs).length > 0);
/** Every place a PC holds, like "#1 Fastest". */
export const places = (id: string, pcs: Ranked[]) =>
  openBoards(pcs).map((b) => ({ name: b.name, place: board(b.id, pcs).findIndex((p) => p.id === id) + 1 })).filter((x) => x.place > 0).sort((a, b) => a.place - b.place);
export const oneLine = (parts: string) => parts.split("\n").map((l) => l.trim()).filter(Boolean).join(", ");
