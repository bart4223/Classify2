// The app icon for the Dock, drawn on a canvas: sorting bars on a grey tile.

const BARS = [0.34, 0.5, 0.2, 0.78, 0.62, 0.92, 0.44];
// Same colours as the charts: green bars, orange = compared, red = swapped, blue = sorted
const COLORS = ["#2e9b4f", "#2e9b4f", "#e0841a", "#d33a2c", "#2e9b4f", "#2f6fd0", "#2f6fd0"];

export function drawIcon(size = 256): string {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return "";
  const s = size / 256;
  g.scale(s, s);
  const r = 52;
  g.beginPath();
  g.roundRect(8, 8, 240, 240, r);
  g.fillStyle = "#5f5f5f";
  g.fill();
  g.beginPath();
  g.roundRect(8, 8, 240, 112, [r, r, 0, 0]);
  g.fillStyle = "#7d7d7d";
  g.fill();
  const left = 38;
  const gap = 8;
  const w = (256 - 2 * left - gap * (BARS.length - 1)) / BARS.length;
  const base = 216;
  const maxH = 150;
  BARS.forEach((v, i) => {
    const h = maxH * v;
    g.fillStyle = COLORS[i];
    g.beginPath();
    g.roundRect(left + i * (w + gap), base - h, w, h, 4);
    g.fill();
  });
  return c.toDataURL("image/png");
}
