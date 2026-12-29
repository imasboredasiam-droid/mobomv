"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import ChipLoader from "./ChipLoader";
import PhotoMarks, { type Marks } from "./PhotoMarks";
import { CATS, check, onSale, startSel, type Cat, type Part, type Sel } from "@/lib/parts";
import { BOARDS } from "@/lib/pc3d/layout";
import { firstSpots, RAISED, type PartPhoto } from "@/lib/pc3d/photo";
import { cornerRatio, guessCorners, openPicture, packPhoto, reshape, straighten, toneOf, unpackPhoto, type Picture, type Point } from "@/lib/photoTools";
import type { Photos } from "@/lib/pc3d/pc";
import { CASE_BOXES, firstCaseSpots } from "@/lib/pc3d/wear";
import { partOf, type PhotoCat } from "@/lib/photos";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

type Flat = { canvas: HTMLCanvasElement; url: string; outline?: number[] };
type Base = { canvas: HTMLCanvasElement; ratio: number; outline?: number[] }; // the straightened photo before it is made wider or narrower
type Source = { picture: Picture; url: string };

// For each kind of part: how sharp its photo is saved, which shapes it can have (width / height), and how to take the photo.
const KIND: Record<PhotoCat, { width: number; min: number; max: number; cut?: boolean; thing: string; how: string; note?: string }> = {
  gpu: { width: 1100, min: 1.4, max: 4, cut: true, thing: "card", how: "taken straight from the front, with the fans facing you and the video ports on the left" },
  board: { width: 960, min: 0.5, max: 2, thing: "board", how: "taken straight from the front, with the back ports on the left" },
  cpu: { width: 420, min: 0.8, max: 1.25, thing: "processor", how: "of the metal top, taken straight from above", note: "A cooler covers the processor, so people only see this photo when they pick No cooler." },
  cooler: { width: 640, min: 0.6, max: 1.7, cut: true, thing: "cooler", how: "taken straight from above, looking down on the cooler. For a liquid cooler, use a photo of only the round or square pump" },
  ram: { width: 1000, min: 2.4, max: 7, cut: true, thing: "memory stick", how: "of one stick, taken straight from the side, with the gold contacts at the bottom", note: "The sticks stand close together, so you mostly see the photo on the last one." },
  ssd: { width: 760, min: 0.6, max: 6, cut: true, thing: "drive", how: "taken straight from the front", note: "An M.2 stick is shown on the motherboard. A 2.5 inch drive is shown at the bottom of cases with the Tower shape. In other cases it is hidden." },
  psu: { width: 760, min: 0.7, max: 2.6, thing: "side", how: "of one flat side, like the side with the label", note: "You see this photo in cases with the Tower or the Small box shape. In the Glass showcase the power supply is hidden." },
  case: { width: 620, min: 0.25, max: 1, thing: "front", how: "of the front panel only, taken straight from the front", note: "The photo covers the whole front of the case. A case with photos keeps the colour in its photos. Leave this out for a case with a glass front." },
  caseLeft: { width: 1100, min: 0.5, max: 1.6, thing: "case", how: "of the side with the glass, taken straight from that side with the glass taken off and nothing inside, and the front of the case on the right", note: "This gives the 3D case its real frame, inside wall and power supply cover. It only works for cases with the Tower shape." },
  caseRight: { width: 700, min: 0.5, max: 1.6, thing: "case", how: "of the closed side, taken straight from that side, with the front of the case on the left", note: "Turn the 3D PC around to see it." },
  caseTop: { width: 760, min: 0.9, max: 4, thing: "top", how: "taken straight from above, with the front of the case on the right and the glass side at the bottom" },
  caseBack: { width: 620, min: 0.25, max: 1, thing: "back", how: "taken straight from the back", note: "Turn the 3D PC around to see it." },
};

/** A build that fits around the part, so the preview shows no other problems. */
function previewBuild(cat: Cat, part: Part): Sel {
  const keep: Partial<Sel> = { [cat]: part.id }, tower = CATS.case.o.find((o) => o.look === "tower" && (cat !== "psu" || o.psus?.includes(part.ff!)));
  if (cat === "cpu") keep.cooler = "none";
  if ((cat === "ssd" || cat === "psu") && tower) keep.case = tower.id;
  let sel = { ...startSel(), ...keep } as Sel;
  const board = cat === "cpu" ? onSale("board").find((b) => b.sock === part.sock) : cat === "ram" ? onSale("board").find((b) => b.ram === part.type) : undefined;
  if (board) sel = { ...sel, board: board.id };
  for (let round = 0; round < 2; round++) for (const c of Object.keys(CATS) as Cat[]) if (!(c in keep)) // swap the other parts for ones that fit
    for (const o of onSale(c)) { const next = { ...sel, [c]: o.id } as Sel; if (check(next).problems < check(sel).problems) sel = next; }
  return sel;
}
/** Fans are saved as parts of the photo's width, so their height in the photo changes with its shape. */
const moveFans = (f: number[], from: number, to: number) => f.map((v, i) => (i % 3 === 1 ? +((v * from) / to).toFixed(4) : v));
const evenFans = (n: number, ratio: number) => { const r = Math.min(0.42 / n, 0.41 / ratio); return Array.from({ length: n }, (_, i) => [(i + 0.5) / n, 0.5 / ratio, r]).flat(); };

/** others: the photos on the other sides of the same case, for the 3D view. */
export default function PhotoEditor({ cat, part, saved, others, busy, onSave, onRemove }: { cat: PhotoCat; part: Part; saved: PartPhoto | null; others?: Photos; busy: boolean; onSave: (p: PartPhoto) => void; onRemove: () => void }) {
  const kind = KIND[cat], isBoard = cat === "board", areas: Record<string, { name: string }> | null = isBoard ? RAISED : cat === "caseLeft" ? CASE_BOXES : null, card = cat === "gpu", air = cat === "cooler" && !!part.tall, round = card || air; // round: it can have fans that spin
  const limit = (r: number) => Math.min(kind.max, Math.max(kind.min, r)), count = card ? part.fans ?? 3 : 1, still = air && part.tall! >= 80; // from above, a tall cooler shows no fan
  const ff = part.ff ?? "ATX", guess = useMemo(() => (cat === "caseLeft" ? firstCaseSpots() : firstSpots(ff)), [cat, ff]);
  const [source, setSource] = useState<Source | null>(null);
  const [corners, setCorners] = useState<Point[]>([]);
  const [flat, setFlat] = useState<Flat | null>(null);
  const [ratio, setRatio] = useState(1);
  const [fans, setFans] = useState<number[]>([]);      // x, y, size as parts of the photo's width
  const [base, setBase] = useState<Base | null>(null);
  const [wide, setWide] = useState(1);                 // a photo taken from an angle makes round fans look oval. This makes them round again
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [spin, setSpin] = useState(!still);
  const [spots, setSpots] = useState<Record<string, number[]>>({});
  const [photo, setPhoto] = useState<PartPhoto | null>(null); // what the 3D view shows
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);

  // Start from the saved photo, if this part has one.
  useEffect(() => {
    let open = true;
    setSource(null); setFlat(null); setBase(null); setWide(1); setMessage(""); setPhoto(saved); setSpots({ ...guess, ...saved?.spots }); setFans([]); setSpin(!still);
    if (saved) unpackPhoto(saved.img).then((canvas) => {
      if (!open) return;
      const outline = saved.outline?.length ? saved.outline : undefined;
      setFlat({ canvas, url: saved.img, outline }); setBase({ canvas, ratio: saved.ratio, outline }); setRatio(saved.ratio);
      setSpin(!!saved.fans?.length); setFans(saved.fans?.length ? saved.fans : evenFans(count, saved.ratio));
    }).catch(() => setMessage("The saved photo could not be opened. Add it again."));
    return () => { open = false; clearTimeout(soon.current); };
  }, [saved, guess, part, count, still]);

  function finish(f: Flat, r: number, useFans: number[], useSpin: boolean, useSpots: Record<string, number[]>) {
    const tones: Record<string, string> = !isBoard ? { side: toneOf(f.canvas, card ? [0.1, 0.02, 0.9, 0.1] : [0.2, 0.2, 0.8, 0.8], 0.7) } : Object.fromEntries(Object.keys(RAISED).filter((k) => useSpots[k]).map((k) => [k, toneOf(f.canvas, useSpots[k])]));
    setPhoto({ img: f.url, ratio: r, outline: f.outline, tones, ...(areas ? { spots: useSpots } : { fans: round && useSpin ? useFans : [] }) });
  }
  function flatten(s: Source, c: Point[], newFans: boolean) {
    clearTimeout(soon.current);
    const own = isBoard ? BOARDS[ff].w / BOARDS[ff].h : limit(cornerRatio(c)), out = straighten(s.picture, c, kind.width, own), outline = kind.cut ? out.outline : undefined;
    const k = round && !newFans ? wide : 1, r = round ? limit(own * k) : own, canvas = k === 1 ? out.flat : reshape(out.flat, kind.width, r);
    const next: Flat = { canvas, url: packPhoto(canvas), outline }, f = newFans || !fans.length ? evenFans(count, r) : moveFans(fans, ratio, r);
    setBase({ canvas: out.flat, ratio: own, outline }); setWide(k); setFlat(next); setRatio(r); setFans(f); finish(next, r, f, spin, spots);
  }
  /** Makes the photo wider or narrower, and keeps every circle on its fan. */
  function widen(k: number) {
    if (!base) return;
    const r = limit(base.ratio * k), canvas = k === 1 ? base.canvas : reshape(base.canvas, kind.width, r), next: Flat = { canvas, url: packPhoto(canvas), outline: base.outline }, f = moveFans(fans, ratio, r);
    setWide(k); setFlat(next); setRatio(r); setFans(f);
    clearTimeout(soon.current); soon.current = setTimeout(() => finish(next, r, f, spin, spots), 150); // the 3D view follows when the slider rests
  }
  /** For a photo that is already cut out: takes everything, up to its edges. */
  function useAll(s: Source) {
    const { canvas, back } = s.picture, { width: w, height: h } = canvas, c: Point[] = [[0, 0], [w, 0], [w, h], [0, h]], next = { ...s, picture: { canvas, back: { ...back, found: false } } };
    setSource(next); setCorners(c); flatten(next, c, false); setMessage("");
  }
  async function pick(f?: File) {
    if (!f) return;
    setMessage("Opening the photo…");
    try {
      const picture = await openPicture(f), s = { picture, url: picture.canvas.toDataURL("image/jpeg", 0.9) }, c = guessCorners(picture);
      setSource(s); setCorners(c); flatten(s, c, true);
      setMessage(!kind.cut || picture.back.found ? "" : "This photo has no plain background, so the part will be cut out as a rectangle. A photo on white works best. Is it already cut out? Press Use the whole photo.");
    } catch { setMessage("That file could not be opened. Use a JPG, PNG or WebP photo."); }
    if (file.current) file.current.value = "";
  }

  const W = flat?.canvas.width ?? 1, H = flat?.canvas.height ?? 1, boxNames = Object.keys(areas ?? {}).filter((k) => spots[k]);
  const fanMarks: Marks = { circles: Array.from({ length: fans.length / 3 }, (_, i) => fans.slice(i * 3, i * 3 + 3).map((v) => v * W)) };
  const boxMarks: Marks = { boxes: boxNames.map((k) => ({ name: areas![k].name, at: spots[k].map((v, i) => v * (i % 2 ? H : W)) })) };
  const readFans = (m: Marks) => m.circles!.flat().map((v) => +(v / W).toFixed(4));
  const readSpots = (m: Marks) => Object.fromEntries(m.boxes!.map((b, n) => [boxNames[n], b.at.map((v, i) => +(v / (i % 2 ? H : W)).toFixed(4))]));
  const thing = kind.thing, sel = useMemo(() => previewBuild(partOf(cat), part), [cat, part]), shown = useMemo(() => ({ ...others, [cat]: photo }), [cat, photo, others]);

  return (
    <div className="photo-tool">
      <div className="photo-steps">
        <h2>1. Add a photo</h2>
        <p>Use a photo {kind.how}. A plain white background works best.</p>
        {kind.note && <p>{kind.note}</p>}
        <input ref={file} type="file" accept="image/*" aria-label={`Photo of ${part.n}`} onChange={(e) => pick(e.target.files?.[0])} />
        {message && <p role="status">{message}</p>}

        {source && (
          <>
            <h2>2. Put the red dots on the {thing}&rsquo;s corners</h2>
            <p>Drag each dot to a corner of the {thing} itself.{card && " Leave out the metal bracket, and make sure no fan is cut off."}</p>
            <PhotoMarks src={source.url} w={source.picture.canvas.width} h={source.picture.canvas.height} label={`Corners of the ${thing}`} marks={{ dots: corners }} onChange={(m) => setCorners(m.dots as Point[])} onDone={(m) => flatten(source, m.dots as Point[], false)} />
            <div className="row-actions"><button type="button" className="btn" onClick={() => useAll(source)}>Use the whole photo</button></div>
          </>
        )}
        {flat && round && (
          <>
            <h2>{source ? "3" : "2"}. {card ? "Put the circles on the fans" : "Put the circle on the fan"}</h2>
            <label className="check-line"><input type="checkbox" checked={spin} onChange={(e) => { setSpin(e.target.checked); finish(flat, ratio, fans, e.target.checked, spots); }} /> {card ? "Make the fans spin" : "Make the fan spin"}</label>
            {spin && <>
              <label className="wide-line">Does a fan look oval? Slide until it is round.
                <span><small>Narrower</small><input type="range" min={0.6} max={1.7} step={0.01} value={wide} onChange={(e) => widen(Number(e.target.value))} /><small>Wider</small></span>
              </label>
              <p>Then drag each circle onto its fan. The dot on the right changes its size.</p>
              <PhotoMarks src={flat.url} w={W} h={H} label="Fans" marks={fanMarks} onChange={(m) => setFans(readFans(m))} onDone={(m) => finish(flat, ratio, readFans(m), spin, spots)} />
              <div className="row-actions">
                {[1, 2, 3, 4].map((n) => <button key={n} type="button" className="btn" aria-pressed={fans.length / 3 === n} onClick={() => { const f = evenFans(n, ratio); setFans(f); finish(flat, ratio, f, spin, spots); }}>{n} {n === 1 ? "fan" : "fans"}</button>)}
              </div>
            </>}
          </>
        )}
        {flat && areas && (
          <>
            <h2>{source ? "3" : "2"}. Line up the boxes</h2>
            <p>Drag each box over the same part in the photo. {isBoard ? "The processor and memory boxes place the cooler and the memory sticks. The others make that area stand out in 3D." : "Inside wall is the big wall where the motherboard goes. Power supply cover is the flat part under it. Glass panel is how far the glass reaches."}</p>
            <PhotoMarks src={flat.url} w={W} h={H} label={isBoard ? "Areas of the board" : "Areas of the case"} marks={boxMarks} onChange={(m) => setSpots(readSpots(m))} onDone={(m) => { const s = readSpots(m); finish(flat, ratio, fans, spin, s); }} />
          </>
        )}
      </div>

      <div className="photo-side">
        <div className="hero-3d frame"><Scene sel={sel} photos={shown} card={card || partOf(cat) === "case"} /></div>
        <p className="fine">{photo ? `${part.n} with its ${others ? "photos" : "photo"}.` : `${part.n} has no photo yet, so it shows the MoboMV look.`}</p>
        <div className="row-actions">
          <button type="button" className="btn primary" disabled={busy || !photo || photo === saved} onClick={() => photo && onSave(photo)}>{busy ? "Saving…" : "Save photo"}</button>
          {saved && <button type="button" className="btn" disabled={busy} onClick={onRemove}>Remove photo</button>}
        </div>
      </div>
    </div>
  );
}
