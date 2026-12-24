/** Courtyard objects, each a few loaded and dry strokes. */
import { mark, wet, arc, leaf } from './figure.mjs';

const P = Math.PI;

/**
 * A round bamboo tray seen obliquely: a thin patchy floor, one loaded front lip that swells in the middle,
 * a broken far edge. (cx,cy) centre.
 */
export function tray(ctx, wash, ink, cx, cy, rx, ry, { t = 0, seed = 1 } = {}) {
  ctx.washPoly(wash, arc(cx + 2, cy + 0.5, rx * 0.9, ry * 0.82, 0, P * 1.85, 10, 0.12, seed), {
    density: 0.14, spread: 0.12, bloom: 0.9, granulate: 2.4, t0: t, t1: t + 0.25, seed,
  });
  const jitter = (pts, k) => pts.map(([x, y], i) => [x, y + Math.sin(i * 1.9 + seed + k) * 0.5]);
  const m = (pts, o) => mark(ctx, ink, pts, { wet: 0.22, dry: 1, wobble: 0.6, ...o });
  m(jitter(arc(cx, cy, rx, ry, P * 1.04, P * 0.06, 12), 0).map(([x, y], i) => [x, y, 1.2 + 3 * Math.sin((P * (i + 0.5)) / 13)]), { load: 0.92, wet: 0.35, t: t + 0.2, dur: 0.18, seed: seed + 1, tipOut: 0.35 });
  m(jitter(arc(cx + 1, cy + 4.4, rx - 4, ry, P * 0.84, P * 0.26, 8), 1).map(([x, y]) => [x, y, 1.3]), { load: 0.55, dry: 1.8, t: t + 0.4, dur: 0.1, seed: seed + 2 });
  m(jitter(arc(cx, cy, rx - 0.5, ry, P * 1.14, P * 1.52, 6), 2).map(([x, y]) => [x, y, 1.3]), { load: 0.6, t: t + 0.55, dur: 0.08, seed: seed + 3 });
  m(jitter(arc(cx, cy, rx - 0.5, ry, P * 1.68, P * 1.98, 5), 3).map(([x, y], i) => [x, y, 0.8 + i * 0.25]), { load: 0.48, t: t + 0.66, dur: 0.08, seed: seed + 4 });
}

/** Loose fresh leaves over an ellipse, in uneven clusters. */
export function leaves(ctx, sheet, cx, cy, rx, ry, n, { t = 0, span = 0.4, seed = 1, len = [6, 10], load = [0.5, 1] } = {}) {
  const R = ctx.rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R.range(0, 6.283), d = Math.pow(R(), 0.65);
    leaf(ctx, sheet, cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, R.range(-0.8, 0.8) + (R.chance(0.5) ? P : 0), R.range(...len), { t: t + (i / n) * span, seed: seed * 100 + i, load: R.range(...load) });
  }
}

/** Twisted dry tea: short curled dark hooks. */
export function curls(ctx, sheet, cx, cy, rx, ry, n, { t = 0, span = 0.5, seed = 1, peak = 0, w = 1.6 } = {}) {
  const R = ctx.rng(seed);
  for (let i = 0; i < n; i++) {
    const u = R.range(-1, 1), v = R.range(-1, 1) * Math.sqrt(1 - u * u);
    const x = cx + u * rx, y = cy + v * ry - peak * (1 - Math.abs(u)) * R();
    const a = R.range(-1.0, 1.0), len = R.range(5, 10), c = R.range(-2.6, 2.6), k = w * R.range(0.6, 1.2);
    mark(ctx, sheet, [[x, y, k * 0.6], [x + Math.cos(a) * len * 0.5 - Math.sin(a) * c, y + Math.sin(a) * len * 0.3 + Math.cos(a) * c * 0.6, k * 1.2], [x + Math.cos(a) * len, y + Math.sin(a) * len * 0.5, k * 0.5]],
      { t: t + (i / n) * span, dur: 0.02, seed: seed * 200 + i, load: R.range(0.5, 1.15), wet: 0.15, dry: 1.1 });
  }
}
export { wet };
