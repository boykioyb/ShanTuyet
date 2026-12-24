/**
 * World constants shared with the web runtime. All numbers come from ../shared/world.json.
 * World space: x right, y DOWN, size WORLD.w x WORLD.h units.
 */
import { readFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('../shared/world.json', import.meta.url), 'utf8'));

export const WORLD = cfg.world;
export const PALETTE = cfg.palette;
export const LAYERS = cfg.layers;
export const CHAPTERS = cfg.chapters;
export const GROUND = cfg.groundProfile;

/** Fritsch-Carlson monotone cubic tangents (no overshoot between profile points). */
const tangents = (() => {
  const n = GROUND.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((GROUND[i + 1][1] - GROUND[i][1]) / (GROUND[i + 1][0] - GROUND[i][0]));
  const m = GROUND.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], h = Math.hypot(a, b);
    if (h > 3) { m[i] = (3 * a * d[i]) / h; m[i + 1] = (3 * b * d[i]) / h; }
  }
  return m;
})();

/** Ground height (world y) at world x. Smooth, noise-free, clamped outside the profile. */
export function groundY(x) {
  const n = GROUND.length;
  if (x <= GROUND[0][0]) return GROUND[0][1];
  if (x >= GROUND[n - 1][0]) return GROUND[n - 1][1];
  let i = 0;
  while (x > GROUND[i + 1][0]) i++;
  const [x0, y0] = GROUND[i], [x1, y1] = GROUND[i + 1];
  const h = x1 - x0, t = (x - x0) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * tangents[i]
    + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * tangents[i + 1];
}
