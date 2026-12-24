/**
 * Paper.
 *  - paperTooth(x,y,level): world-anchored height field in [0,1] with a UNIFORM histogram (so dry-brush
 *    thresholds break strokes up gradually). Precomputed periodic tile: period 512 world units, 0.5 unit/texel.
 *  - paperTile(): the seamless 1024² giấy dó display tile (mean 0.5) written to public/art/paper.webp.
 */
import { rng } from './rng.mjs';
import { noise2, fbmPeriodic } from './noise.mjs';

const N = 1024;
const UNIT = 0.5; // world units per texel of the tooth tile

/** Splat a thin curved fibre into a periodic NxN field. */
function fibre(f, x, y, ang, len, bend, width, amp) {
  let a = ang;
  for (let s = 0; s < len; s += 0.6) {
    // curvature wanders, so long fibres meander instead of closing into arcs
    a += bend * (noise2(s / 11, (ang * 997) % 251, 77) - 0.5) * 7;
    x += Math.cos(a) * 0.6; y += Math.sin(a) * 0.6;
    const k = Math.sin((Math.PI * (s + 0.3)) / (len + 0.6)); // thin at both ends
    const rad = width;
    for (let j = Math.floor(y - rad); j <= y + rad; j++) {
      for (let i = Math.floor(x - rad); i <= x + rad; i++) {
        const q = ((i - x) ** 2 + (j - y) ** 2) / (rad * rad);
        if (q >= 1) continue;
        f[(((j % N) + N) % N) * N + (((i % N) + N) % N)] += amp * k * (1 - q) * 0.45;
      }
    }
  }
}

function equalize(f) {
  let lo = Infinity, hi = -Infinity;
  for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const bins = 4096, hist = new Float64Array(bins), scale = (bins - 1) / (hi - lo || 1);
  for (const v of f) hist[((v - lo) * scale) | 0]++;
  for (let i = 1; i < bins; i++) hist[i] += hist[i - 1];
  const out = new Float32Array(f.length);
  for (let i = 0; i < f.length; i++) out[i] = hist[((f[i] - lo) * scale) | 0] / f.length;
  return out;
}

let mips = null;
function build() {
  const f = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      f[y * N + x] = noise2(x / 4, y / 4, 5, 256, 256) * 0.55 + noise2(x / 8, y / 8, 6, 128, 128) * 0.45
        + noise2(x / 2, y / 2, 7, 512, 512) * 0.2 + noise2(x / 32, y / 32, 8, 32, 32) * 0.22;
    }
  }
  const r = rng(91);
  for (let i = 0; i < 5200; i++) {
    fibre(f, r() * N, r() * N, r.gauss(0, 0.9), r.range(10, 46), r.gauss(0, 0.02), r.range(0.9, 1.7), r.chance(0.5) ? 0.55 : -0.55);
  }
  mips = [equalize(f)];
  let cur = f, size = N;
  for (let l = 1; l <= 3; l++) {
    const h = size / 2, next = new Float32Array(h * h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < h; x++) {
        next[y * h + x] = (cur[2 * y * size + 2 * x] + cur[2 * y * size + 2 * x + 1]
          + cur[(2 * y + 1) * size + 2 * x] + cur[(2 * y + 1) * size + 2 * x + 1]) / 4;
      }
    }
    mips.push(equalize(next));
    cur = next; size = h;
  }
}

/** Mip level for a sheet of `ppu` pixels per unit (avoids aliasing on far layers). */
export const toothLevel = (ppu) => Math.max(0, Math.min(3, Math.round(Math.log2(1 / (ppu * UNIT)))));

/** Paper height at world (x,y), bilinear, uniform in [0,1]. */
export function paperTooth(x, y, level = 0) {
  if (!mips) build();
  const t = mips[level], n = N >> level, k = 1 / (UNIT * (1 << level));
  const u = x * k, v = y * k, iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, m = n - 1;
  const x0 = iu & m, x1 = (iu + 1) & m, y0 = (iv & m) * n, y1 = ((iv + 1) & m) * n;
  const a = t[y0 + x0] + (t[y0 + x1] - t[y0 + x0]) * fu;
  const b = t[y1 + x0] + (t[y1 + x1] - t[y1 + x0]) * fu;
  return a + (b - a) * fv;
}

/** Seamless giấy dó tile, Float32 [0,1] with mean 0.5, size 1024². */
export function paperTile() {
  const f = new Float32Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      f[y * N + x] = 0.5
        + (fbmPeriodic(x / 256, y / 256, 21, 4, 4, 4) - 0.5) * 0.20   // soft mottling
        + (fbmPeriodic(x / 64, y / 32, 23, 16, 32, 3) - 0.5) * 0.07
        + (noise2(x / 2, y / 2, 31, 512, 512) - 0.5) * 0.10           // fine tooth
        + (noise2(x, y, 33, 1024, 1024) - 0.5) * 0.05;
    }
  }
  const r = rng(417);
  for (let i = 0; i < 2600; i++) {
    const long = r.chance(0.12);
    fibre(f, r() * N, r() * N, r() * Math.PI * 2, long ? r.range(60, 150) : r.range(10, 46),
      r.gauss(0, long ? 0.02 : 0.03), r.range(0.8, long ? 1.5 : 1.15), r.chance(0.65) ? -r.range(0.05, 0.2) : r.range(0.04, 0.13));
  }
  for (let i = 0; i < 900; i++) { // bark flecks
    fibre(f, r() * N, r() * N, r() * 6.28, r.range(1, 4), 0.1, r.range(0.8, 1.8), -r.range(0.1, 0.45));
  }
  let mean = 0;
  for (const v of f) mean += v;
  mean /= f.length;
  for (let i = 0; i < f.length; i++) f[i] = Math.max(0, Math.min(1, f[i] - mean + 0.5));
  return f;
}
