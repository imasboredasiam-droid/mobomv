"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import ChipLoader from "./ChipLoader";
import PhotoMarks, { type Marks } from "./PhotoMarks";
import { CATS, startSel, type Part, type Sel } from "@/lib/parts";
import { BOARDS } from "@/lib/pc3d/layout";
import { firstSpots, RAISED, type PartPhoto } from "@/lib/pc3d/photo";
import { cornerRatio, guessCorners, openPicture, packPhoto, reshape, straighten, toneOf, unpackPhoto, type Picture, type Point } from "@/lib/photoTools";
import type { PhotoCat } from "@/lib/photos";
const Scene = dynamic(() => import("./Scene"), { ssr: false, loading: () => <ChipLoader /> });

type Flat = { canvas: HTMLCanvasElement; url: string; outline?: number[] };
type Base = { canvas: HTMLCanvasElement; ratio: number; outline?: number[] }; // the straightened photo before it is made wider or narrower
type Source = { picture: Picture; url: string };
const WIDTH = { gpu: 1100, board: 960 };

/** A build that fits around the part, so the preview shows no other problems. */
function previewBuild(cat: PhotoCat, part: Part): Sel {
  const cpu = cat === "board" ? CATS.cpu.o.find((c) => c.sock === part.sock)?.id : undefined, ram = cat === "board" ? CATS.ram.o.find((r) => r.type === part.ram)?.id : undefined;
  return { ...startSel(), ...(cpu && { cpu }), ...(ram && { ram }), [cat]: part.id };
}
const limit = (r: number) => Math.min(4, Math.max(1.4, r)); // the shapes a graphics card can have, width / height
/** Fans are saved as parts of the photo's width, so their height in the photo changes with its shape. */
const moveFans = (f: number[], from: number, to: number) => f.map((v, i) => (i % 3 === 1 ? +((v * from) / to).toFixed(4) : v));
const evenFans = (n: number, ratio: number) => { const r = Math.min(0.42 / n, 0.41 / ratio); return Array.from({ length: n }, (_, i) => [(i + 0.5) / n, 0.5 / ratio, r]).flat(); };

export default function PhotoEditor({ cat, part, saved, busy, onSave, onRemove }: { cat: PhotoCat; part: Part; saved: PartPhoto | null; busy: boolean; onSave: (p: PartPhoto) => void; onRemove: () => void }) {
  const card = cat === "gpu", ff = part.ff ?? "ATX", guess = useMemo(() => firstSpots(ff), [ff]);
  const [source, setSource] = useState<Source | null>(null);
  const [corners, setCorners] = useState<Point[]>([]);
  const [flat, setFlat] = useState<Flat | null>(null);
  const [ratio, setRatio] = useState(1);
  const [fans, setFans] = useState<number[]>([]);      // x, y, size as parts of the photo's width
  const [base, setBase] = useState<Base | null>(null);
  const [wide, setWide] = useState(1);                 // a photo taken from an angle makes round fans look oval. This makes them round again
  const soon = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [spin, setSpin] = useState(true);
  const [spots, setSpots] = useState<Record<string, number[]>>({});
  const [photo, setPhoto] = useState<PartPhoto | null>(null); // what the 3D view shows
  const [message, setMessage] = useState("");
  const file = useRef<HTMLInputElement>(null);

  // Start from the saved photo, if this part has one.
  useEffect(() => {
    let open = true;
    setSource(null); setFlat(null); setBase(null); setWide(1); setMessage(""); setPhoto(saved); setSpots({ ...guess, ...saved?.spots }); setFans([]); setSpin(true);
    if (saved) unpackPhoto(saved.img).then((canvas) => {
      if (!open) return;
      const outline = saved.outline?.length ? saved.outline : undefined;
      setFlat({ canvas, url: saved.img, outline }); setBase({ canvas, ratio: saved.ratio, outline }); setRatio(saved.ratio);
      setSpin(!!saved.fans?.length); setFans(saved.fans?.length ? saved.fans : evenFans(part.fans ?? 3, saved.ratio));
    }).catch(() => setMessage("The saved photo could not be opened. Add it again."));
    return () => { open = false; clearTimeout(soon.current); };
  }, [saved, guess, part]);

  function finish(f: Flat, r: number, useFans: number[], useSpin: boolean, useSpots: Record<string, number[]>) {
    const tones: Record<string, string> = card ? { side: toneOf(f.canvas, [0.1, 0.02, 0.9, 0.1], 0.7) } : Object.fromEntries(Object.keys(RAISED).filter((k) => useSpots[k]).map((k) => [k, toneOf(f.canvas, useSpots[k])]));
    setPhoto({ img: f.url, ratio: r, outline: f.outline, tones, ...(card ? { fans: useSpin ? useFans : [] } : { spots: useSpots }) });
  }
  function flatten(s: Source, c: Point[], newFans: boolean) {
    clearTimeout(soon.current);
    const own = card ? limit(cornerRatio(c)) : BOARDS[ff].w / BOARDS[ff].h, out = straighten(s.picture, c, WIDTH[cat], own), outline = card ? out.outline : undefined;
    const k = card && !newFans ? wide : 1, r = card ? limit(own * k) : own, canvas = k === 1 ? out.flat : reshape(out.flat, WIDTH[cat], r);
    const next: Flat = { canvas, url: packPhoto(canvas), outline }, f = newFans || !fans.length ? evenFans(part.fans ?? 3, r) : moveFans(fans, ratio, r);
    setBase({ canvas: out.flat, ratio: own, outline }); setWide(k); setFlat(next); setRatio(r); setFans(f); finish(next, r, f, spin, spots);
  }
  /** Makes the photo wider or narrower, and keeps every circle on its fan. */
  function widen(k: number) {
    if (!base) return;
    const r = limit(base.ratio * k), canvas = k === 1 ? base.canvas : reshape(base.canvas, WIDTH.gpu, r), next: Flat = { canvas, url: packPhoto(canvas), outline: base.outline }, f = moveFans(fans, ratio, r);
    setWide(k); setFlat(next); setRatio(r); setFans(f);
    clearTimeout(soon.current); soon.current = setTimeout(() => finish(next, r, f, spin, spots), 150); // the 3D view follows when the slider rests
  }
  async function pick(f?: File) {
    if (!f) return;
    setMessage("Opening the photo…");
    try {
      const picture = await openPicture(f), s = { picture, url: picture.canvas.toDataURL("image/jpeg", 0.9) }, c = guessCorners(picture);
      setSource(s); setCorners(c); flatten(s, c, true);
      setMessage(!card || picture.back.found ? "" : "This photo has no plain background, so the part will be cut out as a rectangle. A photo on white works best.");
    } catch { setMessage("That file could not be opened. Use a JPG, PNG or WebP photo."); }
    if (file.current) file.current.value = "";
  }

  const W = flat?.canvas.width ?? 1, H = flat?.canvas.height ?? 1, boxNames = Object.keys(RAISED).filter((k) => spots[k]);
  const fanMarks: Marks = { circles: Array.from({ length: fans.length / 3 }, (_, i) => fans.slice(i * 3, i * 3 + 3).map((v) => v * W)) };
  const boxMarks: Marks = { boxes: boxNames.map((k) => ({ name: RAISED[k].name, at: spots[k].map((v, i) => v * (i % 2 ? H : W)) })) };
  const readFans = (m: Marks) => m.circles!.flat().map((v) => +(v / W).toFixed(4));
  const readSpots = (m: Marks) => Object.fromEntries(m.boxes!.map((b, n) => [boxNames[n], b.at.map((v, i) => +(v / (i % 2 ? H : W)).toFixed(4))]));
  const thing = card ? "card" : "board", sel = useMemo(() => previewBuild(cat, part), [cat, part]), shown = useMemo(() => ({ [cat]: photo }), [cat, photo]);

  return (
    <div className="photo-tool">
      <div className="photo-steps">
        <h2>1. Add a photo</h2>
        <p>Use a photo taken straight from the front{card ? ", with the fans facing you and the video ports on the left" : ", with the back ports on the left"}. A plain white background works best.</p>
        <input ref={file} type="file" accept="image/*" aria-label={`Photo of ${part.n}`} onChange={(e) => pick(e.target.files?.[0])} />
        {message && <p role="status">{message}</p>}

        {source && (
          <>
            <h2>2. Put the red dots on the {thing}&rsquo;s corners</h2>
            <p>Drag each dot to a corner of the {thing} itself.{card && " Leave out the metal bracket, and make sure no fan is cut off."}</p>
            <PhotoMarks src={source.url} w={source.picture.canvas.width} h={source.picture.canvas.height} label={`Corners of the ${thing}`} marks={{ dots: corners }} onChange={(m) => setCorners(m.dots as Point[])} onDone={(m) => flatten(source, m.dots as Point[], false)} />
          </>
        )}
        {flat && card && (
          <>
            <h2>{source ? "3" : "2"}. Put the circles on the fans</h2>
            <label className="check-line"><input type="checkbox" checked={spin} onChange={(e) => { setSpin(e.target.checked); finish(flat, ratio, fans, e.target.checked, spots); }} /> Make the fans spin</label>
            {spin && <>
              <label className="wide-line">Do the fans look oval? Slide until they are round.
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
        {flat && !card && (
          <>
            <h2>{source ? "3" : "2"}. Line up the boxes</h2>
            <p>Drag each box over the same part in the photo. The processor and memory boxes place the cooler and the memory sticks. The others make that area stand out in 3D.</p>
            <PhotoMarks src={flat.url} w={W} h={H} label="Areas of the board" marks={boxMarks} onChange={(m) => setSpots(readSpots(m))} onDone={(m) => { const s = readSpots(m); finish(flat, ratio, fans, spin, s); }} />
          </>
        )}
      </div>

      <div className="photo-side">
        <div className="hero-3d frame"><Scene sel={sel} photos={shown} card={card} /></div>
        <p className="fine">{photo ? `${part.n} with its photo.` : `${part.n} has no photo yet, so it shows the MoboMV look.`}</p>
        <div className="row-actions">
          <button type="button" className="btn primary" disabled={busy || !photo || photo === saved} onClick={() => photo && onSave(photo)}>{busy ? "Saving…" : "Save photo"}</button>
          {saved && <button type="button" className="btn" disabled={busy} onClick={onRemove}>Remove photo</button>}
        </div>
      </div>
    </div>
  );
}
