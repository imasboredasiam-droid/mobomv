export type Cat = "cpu" | "cooler" | "board" | "ram" | "gpu" | "ssd" | "psu" | "case";
export type Part = {
  id: string; n: string; s: string; p: number;
  sock?: string; w?: number; ram?: string; ff?: string; type?: string;
  shop?: string;                      // the shop this part comes from, shown to customers
  k?: number; len?: number; sl?: number; max?: number; h?: number; ffs?: string[];
  minPsu?: number;                    // graphics card: power supply the maker recommends (left out if not known)
  tall?: number; rad?: number;        // cooler: height in mm (air) or radiator size (liquid)
  towers?: number;                    // air cooler: blocks of metal fins in 3D (2 if left out)
  slots?: number; coolMax?: number;   // case: graphics card thickness, air cooler height
  psus?: string[];                    // case: power supply sizes it takes
  rads?: Record<number, number>;      // case: radiator size -> longest card with it fitted
  look?: "show" | "tower" | "small";  // case: which 3D case it is drawn as
  deep?: number; wide?: number;       // case: real depth and width in mm (worked out if left out)
  inFans?: number;                    // case: fans in the front of a tower (as many as fit if left out)
  fanLook?: "black" | "plain" | "mobo"; // case and cooler: how the fans look in 3D
  edge?: "black" | "thin";            // case: a wide black border on the glass
  fans?: number;                      // graphics card: fans on the front in 3D (3 if left out)
  lights?: boolean;                   // memory: false = no light bar in 3D
  sticks?: number;                    // memory: how many sticks in 3D (every slot if left out)
  hidden?: boolean;                   // taken off the list in Admin > Parts. Old builds can still show it
};
export type Sel = Record<Cat, string> & {
  color?: string;
  fee?: string; // MVR on top of the parts, for building and testing. Only in builds that started from a ready-made one
};
// Case colours people can pick. The case is drawn in this colour in 3D.
export const CASE_COLORS = [{ id: "black", n: "Black" }, { id: "white", n: "White" }] as const;

// The parts the site starts with. Prices are rough estimates in MVR; check sizes and power
// figures against each maker before launch. Parts you add or change in Admin > Parts are
// put on top of these when the site opens (see lib/partsStore.ts).
export const CATS: Record<Cat, { t: string; o: Part[] }> = {
  cpu: { t: "Processor", o: [
    { id: "9950x", n: "AMD Ryzen 9 9950X", s: "AM5, 170W", sock: "AM5", w: 170, p: 8500 },
    { id: "9800x3d", n: "AMD Ryzen 7 9800X3D", s: "AM5, 120W", sock: "AM5", w: 120, p: 7400 },
    { id: "285k", n: "Core Ultra 9 285K", s: "LGA1851, 250W", sock: "LGA1851", w: 250, p: 9100 },
  ] },
  cooler: { t: "Cooling", o: [
    { id: "aio360", n: "ARCTIC Liquid Freezer III 360", s: "Liquid, 360 mm radiator", rad: 360, p: 2300 },
    { id: "aio240", n: "ARCTIC Liquid Freezer III 240", s: "Liquid, 240 mm radiator", rad: 240, p: 1900 },
    { id: "d15g2", n: "Noctua NH-D15 G2", s: "Air, 168 mm tall", tall: 168, p: 2900 },
    { id: "pa120", n: "Thermalright Peerless Assassin 120 SE", s: "Air, 155 mm tall", tall: 155, p: 800 },
    { id: "none", n: "No cooler", s: "I already have one", p: 0 },
  ] },
  board: { t: "Motherboard", o: [
    { id: "x870e", n: "ASUS ROG Crosshair X870E Hero", s: "AM5, DDR5, ATX", sock: "AM5", ram: "DDR5", ff: "ATX", p: 10800 },
    { id: "b650m", n: "MSI MAG B650M Mortar WiFi", s: "AM5, DDR5, mATX", sock: "AM5", ram: "DDR5", ff: "mATX", p: 3100 },
    { id: "b650i", n: "ASUS ROG Strix B650E-I", s: "AM5, DDR5, mini-ITX", sock: "AM5", ram: "DDR5", ff: "ITX", p: 5100 },
    { id: "z890", n: "ASUS ROG Strix Z890-E", s: "LGA1851, DDR5, ATX", sock: "LGA1851", ram: "DDR5", ff: "ATX", p: 7700 },
  ] },
  ram: { t: "Memory", o: [
    { id: "64", n: "G.Skill Trident Z5 Neo 64GB", s: "2x32GB DDR5-6000 CL30", type: "DDR5", k: 2, p: 6000 },
    { id: "32", n: "Corsair Vengeance 32GB", s: "2x16GB DDR5-6000", type: "DDR5", k: 2, p: 3000 },
    { id: "32d4", n: "Kingston Fury Beast 32GB", s: "2x16GB DDR4-3200", type: "DDR4", k: 2, lights: false, p: 1700 },
  ] },
  gpu: { t: "Graphics card", o: [
    { id: "5090a", n: "ASUS ROG Astral RTX 5090", s: "358 mm, 3.8 slots, 575W", len: 358, w: 575, minPsu: 1000, sl: 3.8, p: 66700 },
    { id: "5090", n: "NVIDIA RTX 5090 Founders", s: "304 mm, 2 slots, 575W", len: 304, fans: 2, w: 575, minPsu: 1000, sl: 2, p: 30800 },
    { id: "5080", n: "NVIDIA RTX 5080 Founders", s: "304 mm, 2 slots, 360W", len: 304, fans: 2, w: 360, minPsu: 850, sl: 2, p: 15400 },
  ] },
  ssd: { t: "Storage", o: [
    { id: "990p2", n: "Samsung 990 PRO 2TB", s: "NVMe M.2, PCIe 4.0", p: 3500 },
    { id: "sn7100", n: "WD Black SN7100 1TB", s: "NVMe M.2, PCIe 4.0", p: 1700 },
    { id: "none", n: "No storage", s: "I already have some", p: 0 },
  ] },
  psu: { t: "Power supply", o: [
    { id: "1200", n: "Corsair HX1200i", s: "1200W Platinum, ATX size", ff: "ATX", w: 1200, p: 4200 },
    { id: "sf1000", n: "Corsair SF1000", s: "1000W Platinum, small SFX size", ff: "SFX", w: 1000, p: 5000 },
    { id: "850", n: "Corsair RM850x", s: "850W Gold, ATX size", ff: "ATX", w: 850, p: 2200 },
    { id: "650", n: "Corsair CX650", s: "650W Bronze, ATX size", ff: "ATX", w: 650, p: 1100 },
  ] },
  case: { t: "Case", o: [
    { id: "large", look: "show", n: "Lian Li O11 Dynamic EVO XL", s: "GPU up to 460 mm, ATX", max: 460, slots: 8, coolMax: 167, psus: ["ATX", "SFX"], rads: { 240: 460, 360: 460 }, h: 5.3, ffs: ["ATX", "mATX", "ITX"], p: 3800 },
    { id: "mid", look: "tower", n: "Fractal Design North", s: "GPU up to 355 mm, ATX", max: 355, slots: 7, coolMax: 170, psus: ["ATX", "SFX"], rads: { 240: 355, 360: 300 }, h: 4.7, ffs: ["ATX", "mATX", "ITX"], p: 2200 },
    { id: "mini", look: "small", n: "Cooler Master NR200P V2", s: "GPU up to 357 mm, mini-ITX", max: 357, slots: 3, coolMax: 67, psus: ["SFX"], rads: { 240: 357 }, h: 3.9, ffs: ["ITX"], p: 1700 },
  ] },
};

export const DEFAULT_SEL: Sel = { cpu: "9950x", cooler: "aio360", board: "x870e", ram: "64", gpu: "5090a", ssd: "990p2", psu: "1200", case: "large", color: "black" };

// Fills in a saved or ordered build. Builds made before cooling and storage
// existed get "none", so their price does not change.
export const toSel = (saved?: Record<string, string>): Sel =>
  ({ ...DEFAULT_SEL, cooler: "none", ssd: "none", color: "black", ...saved }) as Sel;

const NOT_FOUND = "Part not found";
const find = (sel: Sel, c: Cat) => CATS[c].o.find((o) => o.id === sel[c]);
/** The picked part. A part that can't be found is drawn like the first one, but never sold under that name or price. */
export const get = (sel: Sel, c: Cat): Part => find(sel, c) ?? { ...CATS[c].o[0], n: NOT_FOUND, s: "Pick another one", p: 0 };

/** Parts people can pick. A part that was taken off the list stays visible in a build that already has it. */
export const onSale = (c: Cat, picked?: string) => CATS[c].o.filter((o) => !o.hidden || o.id === picked);

/** The build the builder opens with. Parts that were taken off the list are swapped for the best fit. */
export function startSel(): Sel {
  let sel = DEFAULT_SEL;
  for (const c of Object.keys(CATS) as Cat[]) {
    if (!find(sel, c)?.hidden) continue;
    const tries = onSale(c).map((o) => ({ ...sel, [c]: o.id }) as Sel);
    if (tries.length) sel = tries.reduce((best, t) => (check(t).problems < check(best).problems ? t : best));
  }
  return sel;
}

export function check(sel: Sel) {
  const c = get(sel, "cpu"), b = get(sel, "board"), r = get(sel, "ram"), g = get(sel, "gpu"), u = get(sel, "psu"), k = get(sel, "case"), l = get(sel, "cooler");
  const bad: Partial<Record<Cat, boolean>> = {};
  const list: { ok: boolean; title: string; text: string }[] = [];
  const add = (ok: boolean, title: string, good: string, fail: string, keys: Cat[]) => {
    list.push({ ok, title, text: ok ? good : fail });
    if (!ok) keys.forEach((x) => (bad[x] = true));
  };
  add(c.sock === b.sock, "Socket", `Socket matches (${b.sock})`, `Socket mismatch: CPU ${c.sock}, board ${b.sock}`, ["cpu", "board"]);
  add(r.type === b.ram, "Memory type", `Memory type matches (${r.type})`, `Memory is ${r.type}, board needs ${b.ram}`, ["ram", "board"]);
  add(!!k.ffs?.includes(b.ff!), "Board size", `${b.ff} board fits the case`, `Case can’t hold an ${b.ff} board`, ["board", "case"]);
  const radOk = !l.rad || l.rad in k.rads!;
  const max = l.rad && radOk ? k.rads![l.rad] : k.max!;
  const room = max < k.max! ? `${max} mm with this radiator` : `${max} mm`;
  add(g.len! <= max, "Graphics card length", `Graphics card fits (${g.len} of ${room})`, `Graphics card too long: ${g.len} mm, max ${room}`, max < k.max! ? ["gpu", "cooler", "case"] : ["gpu", "case"]);
  add(g.sl! <= k.slots!, "Graphics card thickness", `Card thickness fits (${g.sl} of ${k.slots} slots)`, `Graphics card too thick: ${g.sl} slots, case has ${k.slots}`, ["gpu", "case"]);
  if (l.rad) add(radOk, "Cooling", `${l.rad} mm radiator fits the case`, `Case can’t hold a ${l.rad} mm radiator`, ["cooler", "case"]);
  else if (l.tall) add(l.tall <= k.coolMax!, "Cooling", `Cooler fits (${l.tall} of ${k.coolMax} mm)`, `Cooler too tall: ${l.tall} mm, max ${k.coolMax} mm`, ["cooler", "case"]);
  add(k.psus!.includes(u.ff!), "Power supply size", `${u.ff} power supply fits the case`, `Case needs an ${k.psus!.join(" or ")} power supply, this one is ${u.ff}`, ["psu", "case"]);
  const need = powerNeed(sel);
  add(u.w! >= need, "Power", `Power is enough (needs about ${need}W)`, `Power too low: ${u.w}W, needs about ${need}W`, ["psu"]);
  for (const x of Object.keys(CATS) as Cat[]) { // only shown when something is wrong
    const o = find(sel, x);
    if (!o) add(false, CATS[x].t, "", "This part could not be found. Pick another one.", []);
    else if (o.hidden) add(false, CATS[x].t, "", `${o.n} is no longer sold. Pick another one.`, []);
  }
  return { list, bad, problems: list.filter((x) => !x.ok).length };
}

// Rough power draw: processor + graphics card + 100W for everything else.
export const powerDraw = (sel: Sel) => get(sel, "cpu").w! + get(sel, "gpu").w! + 100;
// Power supply to recommend: 20% spare, rounded up to 50W, never below the card maker's advice.
export const powerNeed = (sel: Sel) => Math.max(get(sel, "gpu").minPsu ?? 0, Math.ceil((powerDraw(sel) * 1.2) / 50) * 50);

/** What comes on top of the parts. Below 0 when your ready-made price is lower than the parts. */
export const fee = (sel: Sel) => Math.round(Number(sel.fee)) || 0;
export const feeName = (n: number) => (n > 0 ? "Building and testing" : "Ready-made discount");
export const total = (sel: Sel) => (Object.keys(CATS) as Cat[]).reduce((s, c) => s + get(sel, c).p, fee(sel));
/** A ready-made build at your own price: the difference with the parts becomes the fee.
 *  Without a price, or when a part could not be loaded, only the parts count. */
export const atPrice = (sel: Sel, price: number | null): Sel =>
  price === null || !(Object.keys(CATS) as Cat[]).every((c) => find(sel, c)) ? sel : { ...sel, fee: String(price - total({ ...sel, fee: "0" })) };
export const mvr = (n: number) => "MVR " + n.toLocaleString("en-US");
const nothing = new Set([NOT_FOUND, ...Object.values(CATS).flatMap((x) => x.o.filter((o) => o.id === "none").map((o) => o.n))]);
/** The price of one part. A real part that costs 0 comes with another part, so it says "Included". */
export const partPrice = (name: string, price: number) => (price === 0 && !nothing.has(name) ? "Included" : mvr(price));

/** The parts that change between two PCs, for the Improve my PC reply. "None" parts are left out: there is nothing to buy. */
export const upgrades = (now: Sel, after: Sel) =>
  (Object.keys(CATS) as Cat[]).filter((c) => now[c] !== after[c] && after[c] !== "none")
    .map((cat) => { const { n, p, shop } = get(after, cat); return { cat, name: n, price: p, ...(shop && { shop }) }; });
