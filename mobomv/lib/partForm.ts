import { CATS, type Cat, type Part } from "./parts.ts";
import { CASE_MM } from "./pc3d/layout.ts";

// The questions Admin > Parts asks for each kind of part, and the checks on the answers.
// Everything here is plain code without Firebase, so tests/partForm.test.ts can test it.

export type Field = {
  key: string; label: string; help?: string; optional?: boolean;
  when?: (f: Form) => boolean;                  // only ask when this is true
} & (
  | { kind: "number"; min: number; max: number; unit: string }
  | { kind: "text"; list: string[] }            // type anything, with suggestions
  | { kind: "choice"; options: [string, string][] }
  | { kind: "many"; options: [string, string][] }
);
export type Form = Record<string, string>;      // answers as typed. "many" answers are joined with commas

const BOARD_SIZES: [string, string][] = [["ATX", "ATX (full size)"], ["mATX", "mATX (medium)"], ["ITX", "mini-ITX (small)"]];
const PSU_SIZES: [string, string][] = [["ATX", "ATX (normal size)"], ["SFX", "SFX (small)"]];
const DDR: [string, string][] = [["DDR5", "DDR5"], ["DDR4", "DDR4"]];
const RADS = [120, 240, 280, 360];
const SOCKETS = ["AM5", "AM4", "LGA1851", "LGA1700", "LGA1200", "LGA1151"];
const fanLook: Field = { key: "fanLook", label: "Look of the fans", kind: "choice", options: [["mobo", "White with a red ring"], ["black", "Black with a light ring"], ["plain", "Plain black"]] };
const socket: Field = { key: "sock", label: "Socket", kind: "text", list: SOCKETS, help: "The processor and motherboard must have the same one." };

export const FIELDS: Record<Cat, Field[]> = {
  cpu: [socket, { key: "w", label: "Power", kind: "number", min: 10, max: 500, unit: "watts" }],
  cooler: [
    { key: "kind", label: "Type", kind: "choice", options: [["air", "Air cooler"], ["liquid", "Liquid cooler (AIO)"]] },
    { key: "tall", label: "Height", kind: "number", min: 25, max: 190, unit: "mm", when: (f) => f.kind !== "liquid" },
    { key: "towers", label: "Towers", kind: "choice", options: [["2", "Two towers"], ["1", "One tower"]], when: (f) => f.kind !== "liquid", help: "How many blocks of metal fins it has. Slim coolers have one." },
    { key: "rad", label: "Radiator size", kind: "choice", options: RADS.map((r) => [String(r), `${r} mm`]), when: (f) => f.kind === "liquid" },
    fanLook,
  ],
  board: [socket, { key: "ram", label: "Memory type", kind: "choice", options: DDR }, { key: "ff", label: "Size", kind: "choice", options: BOARD_SIZES }],
  ram: [{ key: "type", label: "Memory type", kind: "choice", options: DDR }, { key: "lights", label: "RGB lights", kind: "choice", options: [["yes", "Yes"], ["no", "No"]] },
    { key: "sticks", label: "Sticks", kind: "choice", options: [["auto", "Fill every slot"], ["1", "1"], ["2", "2"], ["4", "4"]], help: "How many are in the box. A 2x8GB kit has 2." }],
  gpu: [
    { key: "len", label: "Length", kind: "number", min: 120, max: 450, unit: "mm" },
    { key: "sl", label: "Thickness", kind: "number", min: 1, max: 4.5, unit: "slots", help: "For example 2 or 2.5." },
    { key: "w", label: "Power", kind: "number", min: 20, max: 800, unit: "watts", help: "What the card itself uses, for example 300. Not the size of the power supply." },
    { key: "minPsu", label: "Power supply the maker recommends", kind: "number", min: 200, max: 2000, unit: "watts", optional: true, help: "Leave empty if you don't know it. The site works it out from the watts." },
    { key: "fans", label: "Fans on the front", kind: "choice", options: [["1", "1"], ["2", "2"], ["3", "3"]] },
  ],
  ssd: [],
  psu: [{ key: "w", label: "Power", kind: "number", min: 200, max: 2500, unit: "watts" }, { key: "ff", label: "Size", kind: "choice", options: PSU_SIZES }],
  case: [
    { key: "look", label: "3D shape", kind: "choice", options: [["tower", "Tower"], ["show", "Glass showcase"], ["small", "Small mini-ITX box"]] },
    { key: "ffs", label: "Motherboards that fit", kind: "many", options: BOARD_SIZES },
    { key: "psus", label: "Power supplies that fit", kind: "many", options: PSU_SIZES },
    { key: "mm", label: "Case height", kind: "number", min: 200, max: 700, unit: "mm" },
    { key: "deep", label: "Case depth", kind: "number", min: 250, max: 700, unit: "mm", optional: true, help: "Front to back. Makes the 3D case the real size." },
    { key: "wide", label: "Case width", kind: "number", min: 150, max: 400, unit: "mm", optional: true },
    { key: "inFans", label: "Fans in the front (Tower)", kind: "choice", options: [["auto", "As many as fit"], ["0", "None"], ["1", "1"], ["2", "2"], ["3", "3"]] },
    fanLook,
    { key: "edge", label: "Border on the glass", kind: "choice", options: [["thin", "Thin line"], ["black", "Wide black border"]] },
    { key: "max", label: "Longest graphics card", kind: "number", min: 150, max: 600, unit: "mm" },
    { key: "slots", label: "Thickest graphics card", kind: "number", min: 1, max: 10, unit: "slots", help: "Usually the number of card slots at the back." },
    { key: "coolMax", label: "Tallest air cooler", kind: "number", min: 25, max: 200, unit: "mm" },
    ...RADS.map((r): Field => ({ key: `rad${r}`, label: `Longest card with a ${r} mm radiator`, kind: "number", min: 100, max: 600, unit: "mm", optional: true, help: `Leave empty if a ${r} mm radiator doesn't fit.` })),
  ],
};

/** The short line under the name, made from the answers. */
export function autoLine(c: Cat, p: Partial<Part>): string {
  const size = (ff?: string) => (ff === "ITX" ? "mini-ITX" : ff);
  switch (c) {
    case "cpu": return `${p.sock}, ${p.w}W`;
    case "cooler": return p.rad ? `Liquid, ${p.rad} mm radiator` : `Air, ${p.tall} mm tall`;
    case "board": return `${p.sock}, ${p.ram}, ${size(p.ff)}`;
    case "ram": return `${p.type}`;
    case "gpu": return `${p.len} mm, ${p.sl} slots, ${p.w}W`;
    case "ssd": return "Storage drive";
    case "psu": return `${p.w}W, ${p.ff} size`;
    case "case": return `GPU up to ${p.max} mm, ${size(p.ffs?.[0])}`;
  }
}

/** The id of a new part. */
export const newId = () => "p" + Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join("");

/** Empty answers for a new part. */
export function emptyForm(c: Cat): Form {
  const f: Form = { n: "", s: "", p: "", shop: "" };
  for (const x of FIELDS[c]) f[x.key] = x.kind === "choice" ? x.options[0][0] : x.kind === "many" ? x.options.map(([v]) => v).join(",") : "";
  if (c === "gpu") f.fans = "3";
  if (c === "cooler") f.rad = "240";
  return f;
}

/** A saved part, turned back into answers. */
export function toForm(c: Cat, p: Part): Form {
  const f = emptyForm(c), all = p as unknown as Record<string, unknown>;
  f.shop = p.shop ?? ""; f.n = p.n; f.p = String(p.p); f.s = p.s === autoLine(c, p) ? "" : p.s;
  for (const x of FIELDS[c]) { const v = all[x.key]; if (v !== undefined) f[x.key] = Array.isArray(v) ? v.join(",") : String(v); }
  if (c === "cooler") f.kind = p.rad ? "liquid" : "air";
  if (c === "ram") f.lights = p.lights === false ? "no" : "yes";
  if (c === "case") {
    f.look = p.look ?? (p.ffs?.length === 1 ? "small" : "tower");
    f.mm = String(Math.round(p.h! * CASE_MM[f.look as keyof typeof CASE_MM]));
    for (const r of RADS) f[`rad${r}`] = p.rads?.[r] ? String(p.rads[r]) : "";
  }
  return f;
}

/** Checks the answers and makes the part. The error says what to fix. */
export function toPart(c: Cat, id: string, f: Form): { part: Part; error?: undefined } | { part?: undefined; error: string } {
  const n = (f.n ?? "").trim(), p = Number((f.p ?? "").replace(/[,\s]/g, "")), out: Record<string, unknown> = {};
  if (!n) return { error: "Type the name of the part." };
  if (n.length > 60) return { error: "The name is too long. Use 60 letters or less." };
  if (!(f.p ?? "").trim() || !Number.isFinite(p) || p < 0 || p > 1000000) return { error: "Type the price in MVR as a number. Type 0 if it comes with another part." };
  for (const x of FIELDS[c]) {
    if (x.when && !x.when(f)) continue;
    const v = (f[x.key] ?? "").trim();
    if (x.kind === "number") {
      if (!v && x.optional) continue;
      const num = Number(v);
      if (!v || !Number.isFinite(num) || num < x.min || num > x.max) return { error: `${x.label} must be a number from ${x.min} to ${x.max} ${x.unit}.` };
      out[x.key] = num;
    } else if (x.kind === "text") {
      const word = v.toUpperCase().replace(/\s+/g, "");
      if (!word || word.length > 12) return { error: `Fill in: ${x.label}.` };
      out[x.key] = word;
    } else if (x.kind === "choice") {
      if (!x.options.some(([o]) => o === v)) return { error: `Choose: ${x.label}.` };
      out[x.key] = v;
    } else {
      const picked = v.split(",").filter((o) => x.options.some(([y]) => y === o));
      if (!picked.length) return { error: `Choose at least one: ${x.label}.` };
      out[x.key] = picked;
    }
  }
  if (c === "cooler") { delete out.kind; if (out.rad) out.rad = Number(out.rad); if (out.towers === "1") out.towers = 1; else delete out.towers; }
  if (out.fanLook === "mobo") delete out.fanLook;
  if (c === "ram") { if (out.lights === "no") out.lights = false; else delete out.lights; if (out.sticks === "auto") delete out.sticks; else out.sticks = Number(out.sticks); }
  if (c === "gpu") out.fans = Number(out.fans);
  if (c === "case") {
    if (out.inFans === "auto") delete out.inFans; else out.inFans = Number(out.inFans);
    if (out.edge === "thin") delete out.edge;
    if (out.look === "small" && String(out.ffs) !== "ITX") return { error: "The small box only holds mini-ITX boards. Untick the other sizes, or choose the Tower shape." };
    const rads: Record<number, number> = {}, max = out.max as number;
    for (const r of RADS) { const v = out[`rad${r}`] as number | undefined; delete out[`rad${r}`]; if (v) rads[r] = Math.min(v, max); }
    out.rads = rads; out.h = Math.round(((out.mm as number) / CASE_MM[out.look as keyof typeof CASE_MM]) * 1000) / 1000; delete out.mm;
  }
  const shop = (f.shop ?? "").trim().slice(0, 40), part = { ...out, id, n, s: "", p: Math.round(p), ...(shop && { shop }) } as Part;
  part.s = (f.s ?? "").trim().slice(0, 80) || autoLine(c, part);
  return { part };
}

// ---- putting the saved parts on top of the ones in lib/parts.ts ----

const cats = Object.keys(CATS) as Cat[];
const BASE = Object.fromEntries(cats.map((c) => [c, [...CATS[c].o]])) as Record<Cat, Part[]>;
export const partKey = (c: Cat, id: string) => `${c}-${id}`;
/** True for parts written in lib/parts.ts. The others were added in the admin panel. */
export const isBuiltIn = (c: Cat, id: string) => BASE[c].some((o) => o.id === id);

/** Reads one saved part. Anything broken gives null, so it can never break the builder. */
export function readPart(key: string, raw: unknown): { cat: Cat; part: Part } | null {
  const [, cat, id] = /^([a-z]+)-([a-z0-9]+)$/i.exec(key) ?? [];
  if (!id || !cats.includes(cat as Cat) || id === "none" || !raw || typeof raw !== "object") return null;
  try {
    const p = raw as Part, made = toPart(cat as Cat, id, toForm(cat as Cat, p));
    return made.part ? { cat: cat as Cat, part: p.hidden === true ? { ...made.part, hidden: true } : made.part } : null;
  } catch { return null; }
}

/** Changes CATS: built-in parts are replaced by their saved version, and your own parts are added below them. */
export function applyParts(saved: Record<string, unknown>) {
  const read = Object.entries(saved).map(([k, v]) => readPart(k, v)).filter((x) => x !== null);
  for (const c of cats) {
    const mine = new Map(read.filter((x) => x.cat === c).map((x) => [x.part.id, x.part]));
    const base = BASE[c].map((o) => mine.get(o.id) ?? o), own = [...mine.values()].filter((o) => !isBuiltIn(c, o.id)).sort((a, b) => a.n.localeCompare(b.n));
    CATS[c].o = [...base.filter((o) => o.id !== "none"), ...own, ...base.filter((o) => o.id === "none")];
  }
}
