"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

// A photo with things you can drag on top: corner dots, fan circles, or named boxes.
// Dots and circles are in photo pixels. Boxes are left, top, right, bottom in photo pixels.
export type Marks = { dots?: number[][]; circles?: number[][]; boxes?: { name: string; at: number[] }[] };
type Grab = { kind: "dot" | "circle" | "size" | "box" | "corner"; i: number; from: [number, number]; was: number[] };

export default function PhotoMarks({ src, w, h, marks, onChange, onDone, label }: { src: string; w: number; h: number; marks: Marks; onChange: (m: Marks) => void; onDone: (m: Marks) => void; label: string }) {
  const svg = useRef<SVGSVGElement>(null), grab = useRef<Grab | null>(null), now = useRef(marks), [px, setPx] = useState(w / 600);
  now.current = marks;
  useEffect(() => { // keeps the handles the same size on small and big screens
    const el = svg.current; if (!el) return;
    const fit = () => setPx(w / Math.max(1, el.clientWidth)), eye = new ResizeObserver(fit); fit(); eye.observe(el);
    return () => eye.disconnect();
  }, [w]);
  const at = (e: PointerEvent): [number, number] => { const r = svg.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h]; };
  const inX = (v: number) => Math.min(w, Math.max(0, v)), inY = (v: number) => Math.min(h, Math.max(0, v));

  function move(g: Grab, dx: number, dy: number) {
    const m = now.current, a = g.was; let next: Marks = m;
    if (g.kind === "dot") next = { ...m, dots: m.dots!.map((d, i) => (i === g.i ? [inX(a[0] + dx), inY(a[1] + dy)] : d)) };
    if (g.kind === "circle") next = { ...m, circles: m.circles!.map((c, i) => (i === g.i ? [inX(a[0] + dx), inY(a[1] + dy), a[2]] : c)) };
    if (g.kind === "size") next = { ...m, circles: m.circles!.map((c, i) => (i === g.i ? [a[0], a[1], Math.max(w * 0.02, Math.min(w / 2, a[2] + dx))] : c)) };
    if (g.kind === "box" || g.kind === "corner") {
      const bw = a[2] - a[0], bh = a[3] - a[1], l = Math.min(w - bw, Math.max(0, a[0] + dx)), t = Math.min(h - bh, Math.max(0, a[1] + dy));
      const b = g.kind === "box" ? [l, t, l + bw, t + bh] : [a[0], a[1], Math.max(a[0] + w * 0.02, inX(a[2] + dx)), Math.max(a[1] + h * 0.015, inY(a[3] + dy))];
      next = { ...m, boxes: m.boxes!.map((x, i) => (i === g.i ? { ...x, at: b } : x)) };
    }
    now.current = next; onChange(next);
  }
  const start = (kind: Grab["kind"], i: number, was: number[]) => (e: PointerEvent) => { e.preventDefault(); e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId); grab.current = { kind, i, was, from: at(e) }; };
  const drag = (e: PointerEvent) => { const g = grab.current; if (!g) return; const p = at(e); move(g, p[0] - g.from[0], p[1] - g.from[1]); };
  const stop = () => { if (grab.current) { grab.current = null; onDone(now.current); } };
  // arrow keys nudge the handle that is selected
  const nudge = (kind: Grab["kind"], i: number, was: number[]) => (e: KeyboardEvent) => {
    const s = (e.shiftKey ? 10 : 1.5) * px, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key];
    if (!d) return; e.preventDefault(); move({ kind, i, was, from: [0, 0] }, d[0], d[1]); onDone(now.current);
  };
  const hold = (kind: Grab["kind"], i: number, was: number[], name: string) => ({ onPointerDown: start(kind, i, was), onPointerMove: drag, onPointerUp: stop, onPointerCancel: stop, onKeyDown: nudge(kind, i, was), tabIndex: 0, role: "button", "aria-label": `${name}. Drag it, or use the arrow keys.` });

  const { dots, circles, boxes } = marks;
  return (
    <svg ref={svg} className="marks" viewBox={`0 0 ${w} ${h}`} style={{ aspectRatio: `${w} / ${h}` }} role="group" aria-label={label}>
      <image href={src} width={w} height={h} />
      {dots && <path d={`M0 0H${w}V${h}H0ZM${dots.map((d) => d.join(" ")).join("L")}Z`} fillRule="evenodd" className="marks-dim" />}
      {dots && <path d={`M${dots.map((d) => d.join(" ")).join("L")}Z`} className="marks-line" />}
      {boxes?.map((b, i) => {
        const [l, t, r, d] = b.at;
        return (
          <g key={b.name}>
            <rect x={l} y={t} width={r - l} height={d - t} className="marks-box" {...hold("box", i, b.at, b.name)} />
            <text x={l + 5 * px} y={t + 15 * px} fontSize={12.5 * px} className="marks-name">{b.name}</text>
            <rect x={r - 7 * px} y={d - 7 * px} width={14 * px} height={14 * px} rx={3 * px} className="marks-grip" {...hold("corner", i, b.at, `Size of ${b.name}`)} />
          </g>
        );
      })}
      {circles?.map((c, i) => (
        <g key={i}>
          <circle cx={c[0]} cy={c[1]} r={c[2]} className="marks-box" {...hold("circle", i, c, `Fan ${i + 1}`)} />
          <path d={`M${c[0] - 7 * px} ${c[1]}h${14 * px}M${c[0]} ${c[1] - 7 * px}v${14 * px}`} className="marks-line" />
          <circle cx={c[0] + c[2]} cy={c[1]} r={8 * px} className="marks-grip" {...hold("size", i, c, `Size of fan ${i + 1}`)} />
        </g>
      ))}
      {dots?.map((d, i) => <circle key={i} cx={d[0]} cy={d[1]} r={11 * px} className="marks-dot" {...hold("dot", i, d, ["Top left", "Top right", "Bottom right", "Bottom left"][i] + " corner")} />)}
    </svg>
  );
}
