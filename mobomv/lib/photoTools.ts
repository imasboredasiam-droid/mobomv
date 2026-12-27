// Gets a product photo ready for the 3D parts, all inside the browser:
// finds the plain background, straightens the photo, and cuts out the part's shape.

export type Point = [number, number];
export type Picture = { canvas: HTMLCanvasElement; back: Mask };          // back marks the plain background
type Mask = { w: number; h: number; on: Uint8Array; found: boolean };

const sheet = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const pen = (c: HTMLCanvasElement) => c.getContext("2d", { willReadFrequently: true })!;

export async function openPicture(file: Blob): Promise<Picture> {
  const img = await createImageBitmap(file), k = Math.min(1, 1700 / Math.max(img.width, img.height));
  const canvas = sheet(img.width * k, img.height * k), g = pen(canvas);
  g.drawImage(img, 0, 0, canvas.width, canvas.height); img.close();
  const back = findBackground(canvas);
  // see-through photos (PNG) get a dark backing
  g.globalCompositeOperation = "destination-over"; g.fillStyle = "#17171a"; g.fillRect(0, 0, canvas.width, canvas.height); g.globalCompositeOperation = "source-over";
  return { canvas, back };
}

/** Starts at the edges of the photo and spreads over everything that has the same colour. */
function findBackground(photo: HTMLCanvasElement): Mask {
  const k = Math.min(1, 480 / Math.max(photo.width, photo.height)), small = sheet(photo.width * k, photo.height * k), g = pen(small), w = small.width, h = small.height;
  g.drawImage(photo, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h), edge: number[] = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  const middle = (c: number) => { const v = edge.map((i) => (d[i * 4 + 3] < 128 ? -1 : d[i * 4 + c])).sort((a, b) => a - b); return v[v.length >> 1]; };
  const mid = [middle(0), middle(1), middle(2)], clear = mid[0] < 0;
  const same = (i: number) => d[i * 4 + 3] < 128 || (!clear && Math.max(Math.abs(d[i * 4] - mid[0]), Math.abs(d[i * 4 + 1] - mid[1]), Math.abs(d[i * 4 + 2] - mid[2])) < 26);
  // a soft shadow: the same tint as the background, only darker, and changing slowly from one dot to the next
  const light = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3, base = (mid[0] + mid[1] + mid[2]) / 3;
  const shadow = (i: number, from: number) => {
    if (clear || base < 150) return false;
    const off = [0, 1, 2].map((c) => mid[c] - d[i * 4 + c]);
    return Math.max(...off) - Math.min(...off) < 13 && light(i) > base * 0.4 && Math.abs(light(i) - light(from)) < 10;
  };
  const todo = edge.filter(same), plain = todo.length / edge.length;
  todo.forEach((i) => (on[i] = 1));
  while (todo.length) {
    const i = todo.pop()!, x = i % w, y = (i / w) | 0;
    for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) if (n >= 0 && !on[n] && (same(n) || shadow(n, i))) { on[n] = 1; todo.push(n); }
  }
  const share = on.reduce((s, v) => s + v, 0) / on.length, found = plain > 0.5 && share > 0.02 && share < 0.88;
  return { w, h, on: found ? on : new Uint8Array(w * h), found };
}

/** First guess for the four corners: top left, top right, bottom right, bottom left. Follows a photo that is a little tilted. */
export function guessCorners({ canvas: { width: W, height: H }, back: { w, h, on, found } }: Picture): Point[] {
  const scale = (p: Point[]) => p.map(([x, y]) => [Math.min(W, Math.max(0, (x / w) * W)), Math.min(H, Math.max(0, (y / h) * H))] as Point);
  if (!found) return scale([[w * 0.06, h * 0.06], [w * 0.94, h * 0.06], [w * 0.94, h * 0.94], [w * 0.06, h * 0.94]]);
  const dots: Point[] = [], cx = w / 2, cy = h / 2, R = Math.ceil(Math.hypot(w, h) / 2) + 1;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (!on[y * w + x]) dots.push([x + 1 - cx, y + 1 - cy]);
  const boxAt = (deg: number) => {
    const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180), cols = new Uint32Array(R), rows = new Uint32Array(R); // 2 dots per step
    for (const [x, y] of dots) { cols[(x * c + y * s + R) >> 1]++; rows[(y * c - x * s + R) >> 1]++; }
    // small bits that stick out (a power plug, a card slot) are left out
    const ends = (a: Uint32Array) => { const min = Math.max(...a) * 0.4; let i = 0, j = a.length - 1; while (i < j && a[i] < min) i++; while (j > i && a[j] < min) j--; return [i * 2 - R, j * 2 + 2 - R]; };
    const [l, r] = ends(cols), [t, b] = ends(rows);
    return { size: (r - l) * (b - t), at: ([[l, t], [r, t], [r, b], [l, b]] as Point[]).map(([x, y]) => [x * c - y * s + cx, y * c + x * s + cy] as Point) };
  };
  const flat = boxAt(0); let best = 0, small = flat;
  for (const step of [1, 0.2]) { const from = best; for (let i = step === 1 ? -12 : -5; i <= (step === 1 ? 12 : 5); i++) { const b = boxAt(from + i * step); if (b.size < small.size * 0.997) { small = b; best = from + i * step; } } }
  return scale((small.size < flat.size * 0.97 ? small : flat).at); // only turn when it clearly fits better
}

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const cornerRatio = (c: Point[]) => (gap(c[0], c[1]) + gap(c[3], c[2])) / Math.max(1, gap(c[0], c[3]) + gap(c[1], c[2]));

/** Pulls the area between the four corners into a straight rectangle. */
export function straighten({ canvas, back }: Picture, c: Point[], width: number, ratio: number) {
  const W = Math.round(width), H = Math.round(width / ratio), out = sheet(W, H), src = pen(canvas).getImageData(0, 0, canvas.width, canvas.height), res = pen(out).createImageData(W, H), clear = new Uint8Array(W * H);
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = c, ax = x1 - x2, bx = x3 - x2, sx = x0 - x1 + x2 - x3, ay = y1 - y2, by = y3 - y2, sy = y0 - y1 + y2 - y3, det = ax * by - bx * ay || 1e-6;
  const g = (sx * by - bx * sy) / det, h = (ax * sy - sx * ay) / det, sw = canvas.width, sh = canvas.height, s = src.data, o = res.data;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W, v = (j + 0.5) / H, q = g * u + h * v + 1, n = j * W + i;
    const x = Math.min(sw - 1.001, Math.max(0, ((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / q - 0.5)), y = Math.min(sh - 1.001, Math.max(0, ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / q - 0.5));
    const xi = x | 0, yi = y | 0, fx = x - xi, fy = y - yi, p = (yi * sw + xi) * 4;
    for (let k = 0; k < 3; k++) o[n * 4 + k] = (s[p + k] * (1 - fx) + s[p + 4 + k] * fx) * (1 - fy) + (s[p + sw * 4 + k] * (1 - fx) + s[p + sw * 4 + 4 + k] * fx) * fy;
    o[n * 4 + 3] = 255;
    if (back.found) clear[n] = back.on[Math.min(back.h - 1, ((y / sh) * back.h) | 0) * back.w + Math.min(back.w - 1, ((x / sw) * back.w) | 0)];
  }
  pen(out).putImageData(res, 0, 0);
  return { flat: out, outline: back.found ? outlineOf(clear, W, H) : undefined };
}

/** Walks around the biggest shape that is not background. Returns x,y,x,y... from 0 to 1, or nothing if it fills the photo. */
function outlineOf(clear: Uint8Array, W: number, H: number): number[] | undefined {
  const w = 420, h = Math.max(20, Math.round((w * H) / W)), solid = new Uint8Array((w + 2) * (h + 2)), row = w + 2; // one empty cell all around
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) solid[(y + 1) * row + x + 1] = clear[Math.min(H - 1, Math.floor(((y + 0.5) * H) / h)) * W + Math.min(W - 1, Math.floor(((x + 0.5) * W) / w))] ? 0 : 1;
  // keep only the biggest shape
  const group = new Int32Array(solid.length); let best = 0, size = 0, id = 0;
  for (let i = 0; i < solid.length; i++) if (solid[i] && !group[i]) {
    const todo = [i]; group[i] = ++id; let n = 0;
    while (todo.length) { const j = todo.pop()!; n++; for (const m of [j - 1, j + 1, j - row, j + row]) if (solid[m] && !group[m]) { group[m] = id; todo.push(m); } }
    if (n > size) { size = n; best = id; }
  }
  if (size > w * h * 0.985 || size < w * h * 0.3) return undefined;
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < row && y < h + 2 && group[y * row + x] === best;
  let sx = 0, sy = 0; outer: for (sy = 0; sy < h + 2; sy++) for (sx = 0; sx < row; sx++) if (at(sx, sy)) break outer;
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], path: Point[] = []; let x = sx, y = sy, d = 6;
  for (let step = 0; step < 9000; step++) {
    path.push([x, y]); let k = 0;
    for (; k < 8; k++) { const [dx, dy] = dirs[(d + 6 + k) % 8]; if (at(x + dx, y + dy)) { d = (d + 6 + k) % 8; x += dx; y += dy; break; } }
    if (k === 8 || (x === sx && y === sy && step > 2)) break;
  }
  if (path.length < 40) return undefined;
  const half = path.length >> 1, line = [...simplify(path.slice(0, half + 1), 1.15), ...simplify([...path.slice(half), path[0]], 1.15).slice(1, -1)];
  // pull the edge in a touch, so no background shows
  const cx = line.reduce((s, p) => s + p[0], 0) / line.length, cy = line.reduce((s, p) => s + p[1], 0) / line.length;
  return line.flatMap(([px, py]) => [Math.min(1, Math.max(0, (px - 0.5 - Math.sign(px - cx) * 0.9) / w)), Math.min(1, Math.max(0, (py - 0.5 - Math.sign(py - cy) * 0.9) / h))]).map((v) => +v.toFixed(4));
}
function simplify(p: Point[], tolerance: number): Point[] {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p[p.length - 1]], L = gap(a, b) || 1e-6; let far = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const q = L < 0.01 ? gap(a, p[i]) : Math.abs((b[0] - a[0]) * (a[1] - p[i][1]) - (a[0] - p[i][0]) * (b[1] - a[1])) / L; if (q > far) { far = q; at = i; } }
  return far <= tolerance ? [a, b] : [...simplify(p.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(p.slice(at), tolerance)];
}

/** The same photo, made wider or narrower. ratio is width / height. */
export function reshape(c: HTMLCanvasElement, width: number, ratio: number) {
  const out = sheet(width, width / ratio), g = pen(out); g.imageSmoothingQuality = "high";
  g.drawImage(c, 0, 0, out.width, out.height); return out;
}

/** Average colour of an area (left, top, right, bottom from 0 to 1). */
export function toneOf(c: HTMLCanvasElement, [l, t, r, b]: number[], dim = 1) {
  const one = sheet(1, 1), g = pen(one), mid = sheet(24, 24), m = pen(mid);
  m.drawImage(c, l * c.width, t * c.height, Math.max(1, (r - l) * c.width), Math.max(1, (b - t) * c.height), 0, 0, 24, 24);
  g.drawImage(mid, 0, 0, 1, 1); const d = m.getImageData(0, 0, 24, 24).data, s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k];
  return "#" + s.map((v) => Math.round((v / 576) * dim).toString(16).padStart(2, "0")).join("");
}

/** Saves the photo as text, small enough for one database record. */
export function packPhoto(c: HTMLCanvasElement, max = 690000) {
  for (let q = 0.88; q > 0.4; q -= 0.07) { const out = c.toDataURL("image/jpeg", q); if (out.length < max) return out; }
  const less = sheet(c.width * 0.75, c.height * 0.75); pen(less).drawImage(c, 0, 0, less.width, less.height);
  return less.toDataURL("image/jpeg", 0.7);
}
export async function unpackPhoto(img: string) {
  const i = new Image(); i.src = img; await i.decode();
  const c = sheet(i.naturalWidth, i.naturalHeight); pen(c).drawImage(i, 0, 0); return c;
}
