import { CASE_COLORS, CATS, mvr, type Cat, type Part, type Sel } from "./parts.ts";
import { emptyForm, FIELDS, newId, toForm, toPart, type Field, type Form } from "./partForm.ts";

// Admin > Paste a build: reads one block of text and turns it into a ready-made build with all its parts.
// The words before each colon are the questions from lib/partForm.ts, so a new question there works here too.
// Everything here is plain code without Firebase, so tests/pasteBuild.test.ts can test it.

export type PastedPart = {
  cat: Cat;
  id: string;        // a new id, the id of the part you already have, or "none"
  old?: Part;        // the part you already have with this name
  form: Form;        // the same answers as in Admin > Parts. Empty = the text does not say it
  guessed: string[]; // answers about the 3D look that the text does not say, so they stay standard
};
export type Pasted = {
  name: string; label: string; note: string; price: string; order: string; color: string;
  parts: Partial<Record<Cat, PastedPart>>;
  skipped: string[]; // lines that could not be used
};

const cats = Object.keys(CATS) as Cat[];
const TITLE: Record<Cat, string> = { cpu: "CPU", cooler: "Cooler", board: "Motherboard", ram: "RAM", gpu: "Graphics card", ssd: "SSD", psu: "Power supply", case: "Case" };
const KINDS: Record<string, Cat> = {
  cpu: "cpu", processor: "cpu", cooler: "cooler", cooling: "cooler", "cpu cooler": "cooler", motherboard: "board", board: "board", ram: "ram", memory: "ram",
  "graphics card": "gpu", gpu: "gpu", ssd: "ssd", storage: "ssd", "power supply": "psu", psu: "psu", case: "case", casing: "case", "pc case": "case",
};
type Top = "name" | "label" | "note" | "price" | "order" | "color";
const TOP: Record<string, Top> = { name: "name", "price group tag": "label", tag: "label", "short note": "note", note: "note", "your price": "price", price: "price", "order on the homepage": "order", order: "order", "case colour": "color", "case color": "color" };
const ANYWHERE = ["price group tag", "short note", "your price", "order on the homepage", "case colour", "case color"]; // these are about the whole build, also when they come after the parts
const COMMON: Record<string, string> = { name: "n", price: "p", shop: "shop", "short line": "s" };
const UNUSED = ["link", "links", "url", "source", "sources"]; // customers can read the parts list, so links to shops are not kept
const LOOKS = ["lights", "fans", "look", "inFans", "fanLook", "edge", "towers", "sticks"]; // these only change how a part looks in 3D

/** Lower case, without signs and without what is between brackets, so small differences in the text don't matter. */
const words = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, " ").replace(/[^a-z0-9.]+/g, " ").trim();
const letters = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const plain = (s: string) => s.replace(/\s*\([^)]*\)/g, "");
/** Takes away what a chat adds around the text: bullets, bold, and links. */
const tidy = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\*\*|__|`/g, "").replace(/^[\s>#•*-]+/, "").trim();
/** An answer that is only a hint between brackets counts as empty. */
const said = (s: string) => { const v = s.trim(); return /^\(.*\)$/.test(v) || /^(n\/?a|unknown|not sure|\?+|-+)$/i.test(v) ? "" : v; };
const number = (s: string) => (s.replace(/,(?=\d{3}(\D|$))/g, "").match(/\d+(\.\d+)?/) ?? [""])[0];
const price = (s: string) => (/^(free|included)\b/i.test(s) ? "0" : number(s));
const MONEY = /^(mvr|rf)?\.?\s*\d[\d,.]*(\s|\/|mvr|rf|$)/i;
const hasNone = (c: Cat) => CATS[c].o.some((o) => o.id === "none");

/** Finds the option that was meant: "Air", "240mm", "micro-ATX". */
function pick(options: [string, string][], v: string): string {
  const same = (s: string) => words(s).replace(/\bmicro ?atx\b|\bm atx\b/g, "matx").replace(/\bmini ?itx\b/g, "itx"), want = same(v);
  if (!want) return "";
  const all = options.map(([o, name]) => ({ o, value: same(o), name: same(name) }));
  return (all.find((x) => x.value === want || x.name === want) ?? all.find((x) => x.name.startsWith(want + " ") || want.startsWith(x.name + " ") || want.startsWith(x.value + " ")) ?? all.find((x) => x.o === number(v)))?.o ?? "";
}
function answer(x: Field, v: string): string {
  if (x.kind === "number") return number(v);
  if (x.kind === "text") return v;
  if (x.kind === "choice") return pick(x.options, v);
  const picked = v.split(/[,/&+]|\band\b/i).map((s) => pick(x.options, s));
  return x.options.map(([o]) => o).filter((o) => picked.includes(o)).join(",");
}

function partFrom(cat: Cat, found: Form): PastedPart {
  const none = CATS[cat].o.find((o) => o.id === "none");
  if (none && /^no(ne)?\b/i.test(found.n ?? "")) return { cat, id: "none", form: { n: none.n, p: "0" }, guessed: [] };
  const f = cat === "cooler" && !found.kind && (found.rad || found.tall) ? { ...found, kind: found.rad ? "liquid" : "air" } : found;
  const old = CATS[cat].o.find((o) => o.id !== "none" && letters(o.n) === letters(f.n ?? ""));
  if (old) return { cat, id: old.id, old, form: { ...toForm(cat, old), ...f, n: old.n }, guessed: [] };
  const unsaid = Object.fromEntries(FIELDS[cat].filter((x) => !LOOKS.includes(x.key)).map((x) => [x.key, ""])); // never guess a size
  return { cat, id: newId(), form: { ...emptyForm(cat), ...unsaid, ...f }, guessed: FIELDS[cat].map((x) => x.key).filter((k) => LOOKS.includes(k) && !f[k]) };
}

/** Reads the text. It also takes a simple table with: kind of part, name, shop, price. */
export function readBuild(text: string): Pasted {
  const out: Pasted = { name: "", label: "", note: "", price: "", order: "1", color: "black", parts: {}, skipped: [] }, found: Partial<Record<Cat, Form>> = {};
  let at: Cat | "build" | "skip" = "build";
  const lines = text.split(/\r?\n/), first = lines.findIndex((l) => words(l) === "build"); // what comes before "BUILD" is just talk
  for (const full of lines.slice(first + 1)) {
    const line = tidy(full);
    if (!/[a-z0-9]/i.test(line) || /^https?:/i.test(line)) continue;

    const cells = full.split(/[\t|]/).map(tidy).filter(Boolean);
    if (cells.length > 2 || (cells.length === 2 && full.includes("\t"))) {
      const kind = KINDS[words(cells[0])], [n, ...rest] = cells.slice(1), cost = rest.filter((c) => MONEY.test(c)).at(-1), shop = rest.find((c) => !MONEY.test(c));
      if (kind && !found[kind]) found[kind] = { n, ...(cost && { p: number(cost) }), ...(shop && { shop }) };
      else if (words(cells[0]) !== "part") out.skipped.push(cells.join(" | "));
      at = "build";
      continue;
    }

    const cut = line.indexOf(":"), key = words(cut < 0 ? line : line.slice(0, cut)), value = cut < 0 ? "" : said(line.slice(cut + 1)), kind = KINDS[key];
    if (kind) {
      if (found[kind]?.n && value) { at = "skip"; out.skipped.push(`${line} (a build has one of each part)`); continue; }
      at = kind; found[kind] = { ...found[kind], ...(value && { n: value }) };
      continue;
    }
    if (cut < 0) { out.skipped.push(line); continue; }
    const top = TOP[key];
    if (top && (at === "build" || ANYWHERE.includes(key))) {
      if (value) out[top] = top === "price" || top === "order" ? number(value) : top === "color" ? CASE_COLORS.find((k) => words(value).includes(k.id))?.id ?? "black" : value;
      continue;
    }
    if (at === "skip" || UNUSED.includes(key)) continue;
    if (at === "build") { out.skipped.push(line); continue; }
    const mine = found[at]!, common = COMMON[key], x = FIELDS[at].find((q) => words(q.label) === key), got = common ? (common === "p" ? price(value) : value) : x ? answer(x, value) : "";
    if (got) mine[common ?? x!.key] = got;
    else if (value || (!common && !x)) out.skipped.push(line);
  }
  for (const c of cats) if (found[c]) out.parts[c] = partFrom(c, found[c]);
  return out;
}

/** The part itself, or what is wrong with it. */
export const made = (x: PastedPart) => toPart(x.cat, x.id, x.form);

/** The questions that still need an answer. */
export function missing({ cat, id, form }: PastedPart): string[] {
  if (id === "none") return [];
  const no = (key: string) => !(form[key] ?? "").trim();
  return [...(no("n") ? ["Name"] : []), ...(no("p") ? ["Price"] : []), ...FIELDS[cat].filter((x) => !x.optional && (!x.when || x.when(form)) && no(x.key)).map((x) => x.label)];
}

/** An answer in words, like "148 mm" or "mATX, mini-ITX". */
function say(x: Field, v: string): string {
  if (!v || x.kind === "text") return v;
  return x.kind === "number" ? `${v} ${x.unit}` : x.options.filter(([o]) => v.split(",").includes(o)).map(([, name]) => plain(name)).join(", ");
}

/** What the text changes in a part you already have. */
export function changes(x: PastedPart): string[] {
  const { part } = made(x);
  if (!x.old || !part) return [];
  const was = toForm(x.cat, x.old), now = toForm(x.cat, part), out: string[] = [];
  const tell = (what: string, a: string, b: string) => { if (a !== b) out.push(`${what}: ${a || "empty"} → ${b || "empty"}`); };
  tell("Price", mvr(Number(was.p)), mvr(Number(now.p))); tell("Shop", was.shop, now.shop); tell("Short line", was.s, now.s);
  for (const q of FIELDS[x.cat]) tell(q.label, say(q, was[q.key] ?? ""), say(q, now[q.key] ?? ""));
  return x.old.hidden ? [...out, "Back on the list"] : out;
}

/** The new parts, and the parts you already have that the text changes. */
export const toSave = (p: Pasted) => Object.values(p.parts).flatMap((x) => {
  const { part } = x.id === "none" ? {} : made(x);
  return part && (!x.old || changes(x).length) ? [{ cat: x.cat, part }] : [];
});

/** The picked parts, for the 3D view and the homepage. A part that is not filled in yet stays the one from `rest`. */
export function selOf(p: Pasted, rest: Sel): Sel {
  const sel: Sel = { ...rest, color: p.color };
  for (const c of cats) {
    const x = p.parts[c];
    if (!x) { if (hasNone(c)) sel[c] = "none"; } else if (x.id === "none" || made(x).part) sel[c] = x.id;
  }
  return sel;
}

/** What is wrong with one part, or "" when it is ready. */
export function partProblem(p: Pasted, c: Cat): string {
  const x = p.parts[c];
  if (!x) return hasNone(c) ? "" : `${CATS[c].t}: the text has none.`;
  if (x.id === "none") return "";
  const gaps = missing(x), { error } = made(x);
  return gaps.length ? `${CATS[c].t}: fill in ${gaps.join(", ")}.` : error ? `${CATS[c].t}: ${error}` : "";
}
/** Your own price, or null when it is left empty. */
export const yourPrice = (p: Pasted) => (p.price.trim() ? Math.round(Number(p.price.replace(/[,\s]/g, ""))) : null);

/** What has to be fixed before the build can be added. */
export function problems(p: Pasted): string[] {
  const out: string[] = [], long = (what: string, v: string, max: number) => { if (v.trim().length > max) out.push(`${what} is too long. Use ${max} letters or less.`); };
  if (!p.name.trim()) out.push("Give the build a name.");
  long("The name", p.name, 60); long("The price group tag", p.label, 30); long("The short note", p.note, 120);
  const own = yourPrice(p);
  if (own !== null && !(own > 0 && own <= 1000000)) out.push("Your price must be a number, or leave it empty.");
  return [...out, ...cats.map((c) => partProblem(p, c)).filter(Boolean)];
}

const LINE: Partial<Record<Cat, string>> = { cpu: "like 6 cores, up to 5.0 GHz, AM5", ram: "like 2x8GB DDR5-4800", ssd: "like 1TB NVMe M.2, PCIe 4.0", psu: "like 650W Bronze, ATX size" };
const HOW = `Fill in this form for a PC on my website. Look up the real sizes and power of every part on the maker's or the shop's page.
Write each answer after the colon and keep the words before the colon the same. What is between brackets is only a hint, so replace it.
Leave it out if you can't find it, and tell me which ones. Answer with the whole form in one code block, so I can copy it.`;

/** The form as text, with the answers that are already known. This is what you send to Claude. */
export function toText(p?: Pasted): string {
  const line = (label: string, v: string | undefined, hint: string) => `${label}: ${v?.trim() || `(${hint})`}`;
  const hint = (x: Field) => [
    x.kind === "number" ? x.unit : x.kind === "text" ? `like ${x.list.slice(0, 4).join(", ")}` : x.options.map(([, name]) => plain(name)).join(x.kind === "many" ? ", " : " or "),
    x.when && "only if it has one", x.help ? plain(x.help).replace(/\.$/, "") : x.optional && "leave it out if you don't know",
  ].filter(Boolean).join(". ");
  const top = ["BUILD", line("Name", p?.name, "a short name for this PC"), line("Price group tag", p?.label, "like Under 30k"), line("Short note", p?.note, "one line, 120 letters at most"),
    line("Your price", p?.price && `MVR ${p.price}`, "what the customer pays, in MVR"), line("Order on the homepage", p?.order, "1 shows first"), line("Case colour", CASE_COLORS.find((k) => k.id === p?.color)?.n, CASE_COLORS.map((k) => k.n).join(" or "))];
  const parts = cats.map((c) => {
    const x = p?.parts[c], f = x?.form ?? {};
    if (x?.id === "none") return `${TITLE[c]}: none`;
    const asked = FIELDS[c].filter((q) => !q.when || !f.kind || q.when(f));
    return [line(TITLE[c], f.n, `brand and model${hasNone(c) ? ", or none" : ""}`), line("Price", f.p && `MVR ${f.p}`, "in MVR"), line("Shop", f.shop, "customers see this. Leave it out to hide it"),
      line("Short line", f.s, LINE[c] ?? "leave it out, the site makes it from the sizes"), ...asked.map((q) => line(q.label, x?.guessed.includes(q.key) ? "" : say(q, f[q.key] ?? ""), hint(q)))].join("\n");
  });
  return [HOW, top.join("\n"), ...parts].join("\n\n");
}
