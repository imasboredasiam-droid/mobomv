// Turns the 3D view into a small picture for the rankings list, with the same black to red background as the site.
export function rankShot(view: HTMLCanvasElement): string {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, w = (c.width = 800), h = (c.height = 600);
  const red = g.createLinearGradient(0, 0, 0, h);
  red.addColorStop(0, "#000"); red.addColorStop(0.45, "#000"); red.addColorStop(0.75, "#3a0000"); red.addColorStop(1, "#8a0303");
  g.fillStyle = red; g.fillRect(0, 0, w, h);
  const k = Math.min(w / view.width, h / view.height), vw = view.width * k, vh = view.height * k;
  g.drawImage(view, (w - vw) / 2, (h - vh) / 2, vw, vh);
  for (const quality of [0.85, 0.75, 0.6, 0.45]) { const out = c.toDataURL("image/jpeg", quality); if (out.length <= 140_000) return out; }
  return c.toDataURL("image/jpeg", 0.3);
}
