// Sizes and picture sums for the moving logos. No imports here, so the tests can run it.

/** Width and height in em, so wide logos and square logos look about the same size next to each other. */
export function logoSize(ratio: number) {
  const r = Math.min(12, Math.max(0.3, ratio || 1));
  const h = Math.min(1.2, Math.sqrt(2.6 / r));
  return { w: +(h * r).toFixed(3), h: +h.toFixed(3) };
}

type Dots = Uint8ClampedArray;

/** The one colour all around the edge of a picture, or null if the edge is see-through or has many colours. */
export function edgeColor(d: Dots, w: number, h: number): number[] | null {
  const edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  if (edge.some((i) => d[i * 4 + 3] < 250)) return null;
  const mid = [0, 1, 2].map((c) => edge.map((i) => d[i * 4 + c]).sort((a, b) => a - b)[edge.length >> 1]);
  const same = edge.filter((i) => mid.every((m, c) => Math.abs(d[i * 4 + c] - m) < 20)).length;
  return same / edge.length > 0.9 ? mid : null;
}

/** Makes that colour see-through, with smooth edges. Changes the dots in place. */
export function clearColor(d: Dots, back: number[]) {
  for (let i = 0; i < d.length; i += 4) {
    const far = Math.max(...back.map((b, c) => Math.abs(d[i + c] - b)));
    const a = Math.min(1, Math.max(0, (far - 14) / 70));
    if (a > 0 && a < 1) for (let c = 0; c < 3; c++) d[i + c] = (d[i + c] - (1 - a) * back[c]) / a;
    d[i + 3] *= a;
  }
}

/** The box around everything you can see: left, top, width, height. Null if the picture is empty. */
export function seenBox(d: Dots, w: number, h: number): [number, number, number, number] | null {
  let l = w, t = h, r = -1, b = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 12) {
    if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y;
  }
  return r < 0 ? null : [l, t, r - l + 1, b - t + 1];
}
