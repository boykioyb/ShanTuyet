/** Seeded 2D/1D value noise. Every function returns values in [0,1]. */
import { hash2 } from './rng.mjs';

const fade = (t) => t * t * (3 - 2 * t);

/** 1D value noise; `row` selects an independent lane (e.g. a bristle index). */
export function noise1(x, row, seed) {
  const i = Math.floor(x), f = fade(x - i);
  const a = hash2(i, row, seed), b = hash2(i + 1, row, seed);
  return a + (b - a) * f;
}

/** 2D value noise. `px`/`py` > 0 make the lattice periodic (seamless tiles). */
export function noise2(x, y, seed, px = 0, py = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = fade(x - ix), fy = fade(y - iy);
  let x0 = ix, x1 = ix + 1, y0 = iy, y1 = iy + 1;
  if (px) { x0 = ((x0 % px) + px) % px; x1 = ((x1 % px) + px) % px; }
  if (py) { y0 = ((y0 % py) + py) % py; y1 = ((y1 % py) + py) % py; }
  const a = hash2(x0, y0, seed), b = hash2(x1, y0, seed), c = hash2(x0, y1, seed), d = hash2(x1, y1, seed);
  const top = a + (b - a) * fx;
  return top + (c + (d - c) * fx - top) * fy;
}

/** Fractal sum, normalised to [0,1] (clusters around 0.5). */
export function fbm(x, y, seed, oct = 4) {
  let s = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    s += amp * noise2(x, y, seed + o * 101);
    tot += amp; amp *= 0.5; x = x * 2.03 + 17.7; y = y * 2.03 + 9.2;
  }
  return s / tot;
}

/** Periodic fbm: tile of size (px,py) lattice cells at octave 0. */
export function fbmPeriodic(x, y, seed, px, py, oct = 4) {
  let s = 0, amp = 0.5, tot = 0, m = 1;
  for (let o = 0; o < oct; o++) {
    s += amp * noise2(x * m, y * m, seed + o * 101, px * m, py * m);
    tot += amp; amp *= 0.5; m *= 2;
  }
  return s / tot;
}

/** Ridged fbm (sharp crests), [0,1]. */
export function ridged(x, y, seed, oct = 4) {
  let s = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = 1 - Math.abs(noise2(x, y, seed + o * 77) * 2 - 1);
    s += amp * n * n;
    tot += amp; amp *= 0.5; x = x * 2.07 + 5.3; y = y * 2.07 + 1.9;
  }
  return s / tot;
}

/** Domain-warped fbm: fibrous / feathery fields. `k` = warp strength in input units. */
export function warped(x, y, seed, k = 1.5, oct = 4) {
  const wx = fbm(x + 3.1, y + 7.4, seed + 11, 3) - 0.5;
  const wy = fbm(x - 5.2, y + 1.3, seed + 29, 3) - 0.5;
  return fbm(x + wx * k * 2, y + wy * k * 2, seed, oct);
}

export const smoothstep = (a, b, v) => {
  if (b === a) return v < a ? 0 : 1;
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
