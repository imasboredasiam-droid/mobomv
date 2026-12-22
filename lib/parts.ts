export type Cat = "cpu" | "board" | "ram" | "gpu" | "psu" | "case";
export type Part = {
  id: string; n: string; s: string; p: number;
  sock?: string; w?: number; ram?: string; ff?: string; type?: string;
  shop?: { name: string; url: string };
  k?: number; len?: number; sl?: number; max?: number; h?: number; ffs?: string[];
};
export type Sel = Record<Cat, string>;

// Sample catalogue. Prices are rough estimates in MVR; check sizes and power
// figures against each maker before launch. Shops will replace this later.
export const CATS: Record<Cat, { t: string; o: Part[] }> = {
  cpu: { t: "Processor", o: [
    { id: "9950x", n: "AMD Ryzen 9 9950X", s: "AM5, 170W", sock: "AM5", w: 170, p: 8500 },
    { id: "9800x3d", n: "AMD Ryzen 7 9800X3D", s: "AM5, 120W", sock: "AM5", w: 120, p: 7400 },
    { id: "285k", n: "Core Ultra 9 285K", s: "LGA1851, 250W", sock: "LGA1851", w: 250, p: 9100 },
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
    { id: "32d4", n: "Kingston Fury Beast 32GB", s: "2x16GB DDR4-3200", type: "DDR4", k: 2, p: 1700 },
  ] },
  gpu: { t: "Graphics card", o: [
    { id: "5090a", n: "ASUS ROG Astral RTX 5090", s: "358 mm, 3.8 slots, 575W", len: 358, w: 575, sl: 3.8, p: 66700 },
    { id: "5090", n: "NVIDIA RTX 5090 Founders", s: "304 mm, 2 slots, 575W", len: 304, w: 575, sl: 2, p: 30800 },
    { id: "5080", n: "NVIDIA RTX 5080 Founders", s: "304 mm, 2 slots, 360W", len: 304, w: 360, sl: 2, p: 15400 },
  ] },
  psu: { t: "Power supply", o: [
    { id: "1200", n: "Corsair HX1200i", s: "1200W Platinum, 12V-2x6", w: 1200, p: 4200 },
    { id: "850", n: "Corsair RM850x", s: "850W Gold", w: 850, p: 2200 },
    { id: "650", n: "Corsair CX650", s: "650W Bronze", w: 650, p: 1100 },
  ] },
  case: { t: "Case", o: [
    { id: "large", n: "Lian Li O11 Dynamic EVO XL", s: "GPU up to 446 mm, ATX", max: 446, h: 5.3, ffs: ["ATX", "mATX", "ITX"], p: 3800 },
    { id: "mid", n: "Fractal Design North", s: "GPU up to 355 mm, ATX", max: 355, h: 4.7, ffs: ["ATX", "mATX", "ITX"], p: 2200 },
    { id: "mini", n: "Cooler Master NR200P V2", s: "GPU up to 336 mm, mini-ITX", max: 336, h: 3.9, ffs: ["ITX"], p: 1700 },
  ] },
};

export const DEFAULT_SEL: Sel = { cpu: "9950x", board: "x870e", ram: "64", gpu: "5090a", psu: "1200", case: "large" };

export const get = (sel: Sel, c: Cat): Part => CATS[c].o.find((o) => o.id === sel[c]) ?? CATS[c].o[0];

export function check(sel: Sel) {
  const c = get(sel, "cpu"), b = get(sel, "board"), r = get(sel, "ram"), g = get(sel, "gpu"), u = get(sel, "psu"), k = get(sel, "case");
  const bad: Partial<Record<Cat, boolean>> = {};
  const list: { ok: boolean; title: string; text: string }[] = [];
  const add = (ok: boolean, title: string, good: string, fail: string, keys: Cat[]) => {
    list.push({ ok, title, text: ok ? good : fail });
    if (!ok) keys.forEach((x) => (bad[x] = true));
  };
  add(c.sock === b.sock, "Socket", `Socket matches (${b.sock})`, `Socket mismatch: CPU ${c.sock}, board ${b.sock}`, ["cpu", "board"]);
  add(r.type === b.ram, "Memory type", `Memory type matches (${r.type})`, `Memory is ${r.type}, board needs ${b.ram}`, ["ram", "board"]);
  add(!!k.ffs?.includes(b.ff!), "Board size", `${b.ff} board fits the case`, `Case can’t hold an ${b.ff} board`, ["board", "case"]);
  add(g.len! <= k.max!, "Graphics card length", `Graphics card fits (${g.len} of ${k.max} mm)`, `Graphics card too long: ${g.len} mm, max ${k.max} mm`, ["gpu", "case"]);
  const need = Math.round(((c.w! + g.w! + 100) * 1.2) / 50) * 50;
  add(u.w! >= need, "Power", `Power is enough (needs about ${need}W)`, `Power too low: ${u.w}W, needs about ${need}W`, ["psu"]);
  return { list, bad, problems: list.filter((x) => !x.ok).length };
}

export const total = (sel: Sel) => (Object.keys(CATS) as Cat[]).reduce((s, c) => s + get(sel, c).p, 0);
export const mvr = (n: number) => "MVR " + n.toLocaleString("en-US");
