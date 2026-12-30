import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { CATS, DEFAULT_SEL, check, get, total, type Cat, type Part } from "../lib/parts.ts";
import { applyParts, FIELDS, partKey, toForm, toPart } from "../lib/partForm.ts";
import { changes, made, missing, problems, readBuild, selOf, toSave, toText, type Pasted } from "../lib/pasteBuild.ts";

const cats = Object.keys(CATS) as Cat[];
const save = (p: Pasted) => applyParts(Object.fromEntries(toSave(p).map(({ cat, part }) => [partKey(cat, part.id), part])));
afterEach(() => applyParts({}));

const TEXT = `Sure! Here is the form:
\`\`\`
BUILD
Name: Fast one
Price group tag: under 30k
Short note: Good for 1080p
Your price: MVR 29,900
Order on the homepage: 2
Case colour: White

CPU: AMD Ryzen 5 7500F
Price: MVR 3,190
Shop: Technica
Short line: 6 cores, up to 5.0 GHz, AM5
Socket: AM5
Power: 65 watts

Cooler: Thermalright Assassin X 120
Price: 700
Type: Air cooler
Height: 148 mm

Motherboard: MSI PRO B650M-A WiFi
Price: 3,600
Socket: am5
Memory type: DDR5
Size: micro-ATX

RAM: Crucial 16GB (2x8GB) DDR5-4800
Price: 5,000
Memory type: DDR5
RGB lights: No

Graphics card: Colorful RTX 4060
Price: 6,750
Length: 249mm
Thickness: 2 slots
Power: 115W
Power supply the maker recommends: 450 watts
Fans on the front: 2

SSD: Samsung 980 1TB
Price: 3,980
Link: https://redwave.mv/product/x

Power supply: FSP VITA BD 650W
Price: 1,890
Power: 650
Size: ATX

Case: Tecware Timber M
Price: 1,790
3D shape: Tower
Motherboards that fit: mATX, mini-ITX
Power supplies that fit: ATX
Case height: 408 mm
Case depth: 370 mm
Fans in the front: 3
Look of the fans: Black with a light ring
Border on the glass: Wide black border
Longest graphics card: 320 mm
Thickest graphics card: 4 slots
Tallest air cooler: 175 mm
Longest card with a 240 mm radiator: 320 mm
\`\`\``;

test("the text of a whole PC becomes a build that fits", () => {
  const p = readBuild(TEXT);
  assert.deepEqual(problems(p), []); assert.deepEqual(p.skipped, []);
  assert.deepEqual([p.name, p.label, p.note, p.price, p.order, p.color], ["Fast one", "under 30k", "Good for 1080p", "29900", "2", "white"]);
  assert.equal(toSave(p).length, 8);
  save(p);
  const sel = selOf(p, DEFAULT_SEL), { list } = check(sel);
  assert.deepEqual(list.filter((x) => !x.ok), []); assert.equal(total(sel), 26900); assert.equal(sel.color, "white");
  const { id: _, h, ...box } = get(sel, "case");
  assert.deepEqual(box, { look: "tower", ffs: ["mATX", "ITX"], psus: ["ATX"], deep: 370, inFans: 3, fanLook: "black", edge: "black", max: 320, slots: 4, coolMax: 175, rads: { 240: 320 }, n: "Tecware Timber M", s: "GPU up to 320 mm, mATX", p: 1790 });
  assert.ok(Math.abs(h! * 106 - 408) < 0.1);
  assert.deepEqual([get(sel, "ram").lights, get(sel, "cpu").shop, get(sel, "gpu").len, get(sel, "board").ff], [false, "Technica", 249, "mATX"]);
});
test("pasting the same text again adds nothing", () => {
  save(readBuild(TEXT));
  const again = readBuild(TEXT);
  assert.deepEqual(problems(again), []); assert.deepEqual(toSave(again), []);
});
test("every question on the parts page can be written and read back", () => {
  for (const c of cats) for (const o of CATS[c].o) {
    if (o.id === "none") continue;
    const form = { ...toForm(c, o), n: `New ${o.n}`, shop: "Shop A" }, want = toPart(c, "x", form).part!;
    const p: Pasted = { name: "A", label: "", note: "", price: "", order: "1", color: "black", skipped: [], parts: { [c]: { cat: c, id: "x", form, guessed: [] } } };
    const back = readBuild(toText(p)), x = back.parts[c]!;
    assert.deepEqual(back.skipped, [], c); assert.deepEqual({ ...made(x).part, id: "x" }, want);
  }
});
test("no question has the same words as a kind of part, or as another question", () => {
  const plain = (s: string) => s.toLowerCase().replace(/\([^)]*\)/g, " ").trim();
  const taken = readBuild(["CPU: a", ...cats.map((c) => `${CATS[c].t}: b`)].join("\n")).parts;
  assert.deepEqual(Object.keys(taken).sort(), [...cats].sort());
  for (const c of cats) { const all = FIELDS[c].map((x) => plain(x.label)); assert.equal(new Set(all).size, all.length); for (const l of all) assert.ok(!["cpu", "price", "shop", "short line", "name", "case colour", ...cats.map((k) => CATS[k].t.toLowerCase())].includes(l), l); }
});
test("a part you already have is used again, and its changes are shown", () => {
  const card = toPart("gpu", "mine", { n: "Colorful RTX 4060", p: "6750", s: "", shop: "", len: "249", sl: "2", w: "150", minPsu: "450", fans: "2" }).part!;
  applyParts({ "gpu-mine": { ...card, hidden: true } });
  const p = readBuild(TEXT), x = p.parts.gpu!;
  assert.equal(x.id, "mine"); assert.deepEqual(changes(x), ["Power: 150 watts → 115 watts", "Back on the list"]);
  const saved = toSave(p).find((s) => s.cat === "gpu")!.part;
  assert.deepEqual([saved.id, saved.w, saved.hidden, saved.s], ["mine", 115, undefined, "249 mm, 2 slots, 115W"]);
  // Only the name is enough for a part you have.
  const short = readBuild("GPU: colorful rtx-4060").parts.gpu!;
  assert.deepEqual([short.id, short.form.n, missing(short)], ["mine", "Colorful RTX 4060", []]);
});
test("the text can say how the cooler, fans and memory look, and old text still works", () => {
  const first = readBuild(TEXT); save(first);
  const text = TEXT.replace("Height: 148 mm", "Height: 148 mm\nTowers: One tower\nLook of the fans: Plain black").replace("RGB lights: No", "RGB lights: No\nSticks: 2").replace("Black with a light ring", "Plain black");
  const p = readBuild(text); assert.deepEqual(problems(p), []); assert.deepEqual(p.skipped, []);
  assert.deepEqual(toSave(p).map(({ cat }) => cat).sort(), ["case", "cooler", "ram"]);
  assert.deepEqual(changes(p.parts.cooler!), ["Towers: Two towers → One tower", "Look of the fans: White with a red ring → Plain black"]);
  assert.deepEqual(changes(p.parts.ram!), ["Sticks: Fill every slot → 2"]); assert.deepEqual(changes(p.parts.case!), ["Look of the fans: Black with a light ring → Plain black"]);
  applyParts(Object.fromEntries([...toSave(first), ...toSave(p)].map(({ cat, part }) => [partKey(cat, part.id), part]))); assert.deepEqual(toSave(readBuild(text)), []);
});
test("a simple table is read, and the sizes are asked for", () => {
  const p = readBuild(`3,190
Part\tPick\tShop\tMVR
CPU\t[Ryzen 5 7500F](https://technicamv.com/products/a)\tTechnica\t3,190
| Cooler | [Thermalright Assassin X 120](https://smake.tech/b) | Smake | 700 |
Case\t[Tecware Timber M, 4 fans included](https://technicamv.com/c)\tTechnica\t1,790 total price and`);
  assert.deepEqual(p.skipped, ["3,190"]);
  assert.deepEqual([p.parts.cpu!.form.n, p.parts.cpu!.form.shop, p.parts.cpu!.form.p], ["Ryzen 5 7500F", "Technica", "3190"]);
  assert.deepEqual([p.parts.cooler!.form.n, p.parts.cooler!.form.p, p.parts.case!.form.p, p.parts.case!.form.n], ["Thermalright Assassin X 120", "700", "1790", "Tecware Timber M, 4 fans included"]);
  assert.deepEqual(missing(p.parts.cpu!), ["Socket", "Power"]); assert.deepEqual(missing(p.parts.cooler!), ["Type", "Height"]);
  assert.ok(missing(p.parts.case!).includes("Longest graphics card"));
  // What goes back to Claude keeps the answers, and asks for the rest.
  const ask = toText(p);
  assert.match(ask, /CPU: Ryzen 5 7500F\nPrice: MVR 3190\nShop: Technica\n/); assert.match(ask, /Case height: \(mm\)/); assert.match(ask, /RGB lights: \(Yes or No\)/);
});
test("sizes are never guessed", () => {
  const p = readBuild("Name: X\nMotherboard: Some board\nPrice: 100\nSocket: AM5"), todo = problems(p);
  assert.ok(todo.includes("Motherboard: fill in Memory type, Size.")); assert.ok(todo.includes("Case: the text has none.")); assert.ok(!todo.some((t) => t.startsWith("Cooling")));
  assert.deepEqual(toSave(p), []);
  assert.deepEqual(["29,900", "", "abc"].map((price) => problems({ ...readBuild(TEXT), price }).length), [0, 0, 1]);
  assert.ok(problems(readBuild("PSU: Y\nPrice: 5\nPower: 90000\nSize: ATX")).some((t) => t.includes("from 200 to 2500")));
});
test("an empty form is not a build, and hints are not answers", () => {
  const p = readBuild(toText());
  assert.deepEqual(p.skipped, []); assert.deepEqual([p.name, p.label, p.note, p.price, p.order, p.color], ["", "", "", "", "1", "black"]);
  for (const c of cats) { const x = p.parts[c]!; assert.ok(missing(x).includes("Name") && missing(x).includes("Price"), c); }
  assert.deepEqual(toSave(p), []);
});
test("small differences in the text don't matter", () => {
  const p = readBuild("- **Name:** Test\n* **CPU:** Core i5\n- Price: MVR 4,970/-\n- Socket : lga 1700\n- Power: 148W (max)\n\nCooling: Big AIO\nPrice: free\nRadiator size: 240mm\nColour of the box: blue\nHello there\nStorage: none\nSSD: Second one\nPrice: 5");
  assert.deepEqual([p.name, p.parts.cpu!.form.p, made(p.parts.cpu!).part!.sock, made(p.parts.cpu!).part!.w], ["Test", "4970", "LGA1700", 148]);
  const cooler = made(p.parts.cooler!).part as Part; assert.deepEqual([cooler.rad, cooler.tall, cooler.p], [240, undefined, 0]);
  assert.equal(p.parts.ssd!.id, "none"); assert.deepEqual(p.skipped, ["Colour of the box: blue", "Hello there", "SSD: Second one (a build has one of each part)"]);
});
test("a build without a cooler or storage gets none", () => {
  const sel = selOf(readBuild("CPU: AMD Ryzen 7 9800X3D"), DEFAULT_SEL);
  assert.deepEqual([sel.cpu, sel.cooler, sel.ssd, sel.gpu], ["9800x3d", "none", "none", DEFAULT_SEL.gpu]);
});
