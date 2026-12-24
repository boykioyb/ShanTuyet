/**
 * Roots as the brush finds them: short runs that wander and elbow, thinning all the way, forking at
 * uneven angles, ending in dry broken flicks.
 */

/** A wandering polyline from `from` towards heading `a` (rad), pulled by gravity. */
export function wander(R, from, a, length, { step = 8, jit = 0.5, gravity = 0.18 } = {}) {
  const pts = [from.slice()];
  let [x, y] = from, h = a, done = 0;
  while (done < length - 1) {
    const l = Math.min(length - done, step * R.range(0.6, 1.35));
    h += R.gauss(0, jit);
    h += (a - h) * 0.35 + Math.sin(Math.PI / 2 - h) * gravity;
    x += Math.cos(h) * l; y += Math.sin(h) * l; done += l;
    pts.push([x, y]);
  }
  return pts;
}

/** Point and heading at fraction f of a polyline. */
function at(pts, f) {
  const i = Math.min(pts.length - 2, Math.floor(f * (pts.length - 1))), u = f * (pts.length - 1) - i;
  const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
  return { p: [ax + (bx - ax) * u, ay + (by - ay) * u], a: Math.atan2(by - ay, bx - ax) };
}

/** One tapering pull along `pts`: width w0 -> w1. */
export function rootStroke(stroke, sheet, pts, w0, w1, { load = 0.9, t0 = 0, t1 = 1, seed = 1, wet = 0.18, dryOut = 1.3 } = {}) {
  const n = pts.length - 1;
  stroke(sheet, pts.map(([x, y], i) => ({ x, y, w: (1 - (i / n)) * (1 - w1 / w0) + w1 / w0 })), {
    width: w0, load, wet, dryOut, wobble: 0.6, pool: w0 > 4 ? 0.5 : 0, bleed: 0,
    fuse: w0 < 2.4 ? 0.1 : undefined, pressure: (s) => (s < 0.08 ? 1.12 : 1 - 0.15 * s), t0, t1, seed,
  });
}

/**
 * A whole root: the main pull, `forks` side roots and a few hairs.
 * `span(t0,t1)` records stage times and returns {t0,t1}.
 */
export function rootSystem({ stroke }, sheet, hairSheet, R, pts, width, { t0 = 0, dur = 0.4, span, forks = 3, hairs = 5, load = 0.9, seed = 1 } = {}) {
  const T = span ?? ((a, b) => ({ t0: a, t1: b }));
  rootStroke(stroke, sheet, pts, width, width * 0.14, { load, seed, ...T(t0, t0 + dur) });
  let side = R.chance(0.5) ? 1 : -1;
  const branches = [pts];
  for (let k = 0; k < forks; k++) {
    const f = 0.14 + (k + R.range(0.1, 0.8)) * (0.68 / Math.max(1, forks));
    const { p, a } = at(pts, f);
    side = R.chance(0.72) ? -side : side;
    const w = width * (1 - f * 0.7) * R.range(0.32, 0.55);
    const q = wander(R, p, a + side * R.range(0.6, 1.35), R.range(9, 16) + width * 2.4 * (1 - f) * R.range(0.5, 1), { step: 6, jit: 0.45, gravity: 0.3 });
    const s = t0 + dur * f + 0.02;
    rootStroke(stroke, sheet, q, Math.max(1.5, w), 0.35, { load: load * R.range(0.65, 0.95), wet: 0.12, seed: seed * 7 + k, ...T(s, s + dur * 0.5) });
    branches.push(q);
  }
  for (let j = 0; j < hairs; j++) {
    const b = R.pick(branches), f = R.range(0.3, 1);
    const { p, a } = at(b, Math.min(0.999, f));
    const q = wander(R, p, a + R.gauss(0, 1) * 1.1, R.range(5, 13), { step: 4, jit: 0.5, gravity: 0.25 });
    const s = Math.min(0.9, t0 + dur * (0.5 + f * 0.5));
    rootStroke(stroke, hairSheet, q, R.range(1.1, 1.9), 0.25, { load: R.range(0.5, 0.85), wet: 0.02, dryOut: 2.4, seed: seed * 13 + j, ...T(s, s + 0.08) });
  }
}
