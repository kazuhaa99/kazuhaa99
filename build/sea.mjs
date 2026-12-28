// Depth charts. The seeded noise is the one Isobath uses to draw a chart from a server key:
// https://github.com/kazuhaa99/isobath/blob/main/src/renderer/src/lib/sea.ts
import { contours } from 'd3-contour';

const GRID = 24;

export function randomFrom(seed) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (n) => ((n % GRID) + GRID) % GRID;

/** Seabed relief in chart units, roughly 0..1. */
export function relief(seed) {
  const random = randomFrom(seed);
  const grid = Array.from({ length: GRID * GRID }, random);
  const offset = random() * 6;
  const tilt = random() * Math.PI * 2;
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const u = smooth(x - xi), v = smooth(y - yi);
    const at = (a, b) => grid[wrap(b) * GRID + wrap(a)];
    return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
  };
  const layer = (x, y, scale, angle) => {
    const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale;
    return noise(x * cos - y * sin + offset, x * sin + y * cos + offset);
  };
  return (x, y) => layer(x, y, 1 / 32, tilt) * 0.65 + layer(x, y, 1 / 15, tilt + 1) * 0.28 + layer(x, y, 1 / 7.5, tilt + 2) * 0.07;
}

/** Contour paths for field(x, y) over a w × h picture. levels are quantiles of the field. */
export function chart(field, w, h, step, levels) {
  // One extra cell on every side, so that contours close outside the picture.
  const cols = Math.ceil(w / step) + 3, rows = Math.ceil(h / step) + 3;
  const values = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) values.push(field((c - 1) * step, (r - 1) * step));
  const sorted = [...values].sort((a, b) => a - b);
  const cuts = levels.map((q) => sorted[Math.floor(q * (sorted.length - 1))]);
  const toX = (v) => Math.round((v - 1.5) * step * 10), toY = toX;
  return contours().size([cols, rows]).thresholds(cuts)(values).map((level) => level.coordinates
    .flatMap((polygon) => polygon.map((ring) => {
      let px = toX(ring[0][0]), py = toY(ring[0][1]);
      let d = `M${px / 10} ${py / 10}l`;
      const parts = [];
      for (const [x, y] of ring.slice(1, -1)) {
        const nx = toX(x), ny = toY(y);
        if (nx === px && ny === py) continue;
        parts.push(`${(nx - px) / 10} ${(ny - py) / 10}`);
        px = nx; py = ny;
      }
      return d + parts.join(' ').replace(/ -/g, '-').replace(/0\./g, '.') + 'z';
    })).join(''));
}
