/**
 * Bristle-model brush. All coordinates and sizes are in WORLD units.
 */
import { resample, bbox, blur, fillNearest } from './geom.mjs';
import { noise1, noise2, fbm, smoothstep, clamp, lerp } from './noise.mjs';
import { rng } from './rng.mjs';
import { paperTooth, toothLevel } from './paper.mjs';

/** Pressure presets: s in [0,1] (arc length) -> width factor. */
export const PRESSURE = {
  /** firm landing, long thinning tail */
  taper: (s) => (s < 0.08 ? lerp(0.7, 1, s / 0.08) : lerp(1, 0.14, Math.pow((s - 0.08) / 0.92, 1.5))),
  /** heavy head (dun bi), holds, then lifts */
  press: (s) => (s < 0.18 ? lerp(1.12, 0.82, smoothstep(0, 0.18, s)) : lerp(0.82, 0.38, Math.pow((s - 0.18) / 0.82, 1.3))),
  even: (s) => 0.9 + 0.1 * Math.sin(Math.PI * s),
  /** thin - thick - thin */
  swell: (s) => 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * clamp(s * 0.92 + 0.04)), 1.4),
  /** light entry, swells, final press and flick */
  hook: (s) => (s < 0.75 ? lerp(0.3, 0.75, s / 0.75) : s < 0.9 ? lerp(0.75, 1.1, (s - 0.75) / 0.15) : lerp(1.1, 0.2, (s - 0.9) / 0.1)),
};

/** Optical thickness of a solid mark at a given ink load. */
export const loadToInk = (load) => 2.6 * Math.pow(Math.max(0, load), 1.5);

function makeTile(sheet, box) {
  const ppu = sheet.ppu;
  const ox = Math.max(0, Math.floor(box.x * ppu - sheet.px0)), oy = Math.max(0, Math.floor(box.y * ppu - sheet.py0));
  const x1 = Math.min(sheet.W, Math.ceil((box.x + box.w) * ppu - sheet.px0));
  const y1 = Math.min(sheet.H, Math.ceil((box.y + box.h) * ppu - sheet.py0));
  const w = Math.max(1, x1 - ox), h = Math.max(1, y1 - oy);
  return { ox, oy, w, h, ink: new Float32Array(w * h), time: new Float32Array(w * h).fill(Infinity) };
}

/** Soft round deposit (kernel (1-q)^2) in tile pixel coordinates. */
function splat(tile, cx, cy, r, amp, t) {
  const { w, h, ink, time } = tile;
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(w - 1, Math.floor(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(h - 1, Math.floor(cy + r));
  const ir2 = 1 / (r * r);
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const q = (dx * dx + dy * dy) * ir2;
      if (q >= 1) continue;
      const v = amp * (1 - q) * (1 - q), i = y * w + x;
      ink[i] += v;
      if (v > 0.002 && t < time[i]) time[i] = t;
    }
  }
}

/**
 * Paint one brush stroke.
 *
 * @param {import('./sheet.mjs').Sheet} sheet
 * @param {{x:number,y:number,w?:number}[]} points control points, world units; w multiplies width locally.
 * @param {object} [o]
 * @param {number} [o.width=12]      full brush width, world units.
 * @param {keyof PRESSURE|((s:number)=>number)} [o.pressure='taper']
 * @param {number} [o.load=1]        ink darkness 0..1.5 (0.3 pale grey, 0.6 mid, 1 black).
 * @param {number} [o.wet=0.5]       0 bone dry (broken, streaky) .. 1 soggy (fused, rimmed, bleeding).
 * @param {number} [o.dryOut=0.5]    how quickly the brush empties along the stroke (0 never).
 * @param {number} [o.wobble=0.3]    hand tremor 0..1.
 * @param {number} [o.split=0]       0..1, the tail splits into separate hair clumps.
 * @param {number} [o.fuse]        0..1 merges single hairs into one body; default grows as the mark gets small.
 * @param {number} [o.pool=1]        ink blot where the brush lands (scaled by wet); 0 disables.
 * @param {number} [o.bleed]         0..1 feathery halo; default grows from wet > 0.72.
 * @param {number} [o.t0=0]          reveal time at stroke start.
 * @param {number} [o.t1=1]          reveal time at stroke end. The time map has only 255 levels per
 *   sprite: do not pack many long strokes into one sprite, or each advances in visible steps.
 * @param {number|string} [o.seed=1]
 */
export function stroke(sheet, points, o = {}) {
  const {
    width = 12, pressure = 'taper', load = 1, wet = 0.5, dryOut = 0.5, wobble = 0.3,
    split = 0, pool = 1, t0 = 0, t1 = 1, seed = 1,
  } = o;
  // small marks cannot resolve single hairs: fuse them or they read as ruled hatching

  const bleed = o.bleed ?? clamp((wet - 0.72) / 0.28);
  const press = typeof pressure === 'function' ? pressure : PRESSURE[pressure];
  if (!press) throw new Error(`unknown pressure preset ${pressure}`);
  const ppu = sheet.ppu, R = rng(seed), S = (R() * 1e9) | 0;
  const step = 0.6 / ppu;
  const path = resample(points, step);
  const n = path.length, lenPx = (n - 1) * 0.6, lenW = (n - 1) * step;
  let maxMul = 0;
  for (const p of path) maxMul = Math.max(maxMul, p.w);
  const maxW = width * maxMul * ppu; // px
  // Texture lengths are authored in "reference pixels" (ppu 2) and converted, so a stroke keeps the same
  // character on every layer. Only the anti-aliasing minimums stay in real pixels.
  const k2 = ppu / 2, toRef = 2 / ppu, maxRef = width * maxMul * 2;
  const halo = bleed > 0 ? maxW * 0.45 + 16 * k2 + 4 : 4;
  // bbox of the resampled path: the spline may bulge outside its control points
  const tile = makeTile(sheet, bbox(path, (maxW * 1.25 + halo + lenPx * 0.02) / ppu + 4));
  const offX = sheet.px0 + tile.ox, offY = sheet.py0 + tile.oy;
  const level = toothLevel(ppu);

  // bristles
  const NB = Math.round(clamp(maxW * 0.9, 5, 140));
  const fuse = o.fuse ?? clamp(1 - maxRef / 56) * 0.75;
  const refNB = clamp(maxRef * 0.9, 5, 140);
  const narrow = clamp((maxRef - 10) / 55); // 0 thin .. 1 broad
  const B = [];
  for (let j = 0; j < NB; j++) {
    let u = -1 + (2 * (j + 0.5 + R.range(-0.45, 0.45))) / NB;
    u = Math.sign(u) * Math.pow(Math.abs(u), 1.08);
    const au = Math.abs(u);
    B.push({
      u, j,
      L: R.range(0.55, 1.0),
      fat: R.range(0.75, 1.0) + Math.pow(R(), 4) * 0.9, // hairs differ: a few fat, most fine
      dry: R.gauss(0, 0.07) + au * au * 0.10,
      start: (au * au * R.range(0.25, 0.75) + R() * R() * 0.35) * maxW * press(0) * 0.55,
      end: R() * R() * (0.5 + au) * maxW * 0.45,
      group: u < -0.28 ? -1 : u > 0.3 ? 1 : 0,
      // each hair arrives a little early or late: the reveal front is ragged, not a straight fade
      lag: (R() - 0.5) * Math.min(0.12, (maxW * 0.9) / Math.max(1, lenPx)),
    });
  }
  // Clumps: a drying brush does not comb, it breaks into a few uneven tufts which wander, converge,
  // part and lift on their own. (Own RNG fork so that the hair sequence above stays unchanged.)
  const RC = rng(seed).fork('clumps');
  const nC = Math.round(clamp(2.4 + refNB / 16 + RC.range(-0.6, 0.9), 2, 9));
  const cuts = [-1.01];
  const widths = Array.from({ length: nC }, () => 0.35 + Math.pow(RC(), 1.6) * 1.6);
  const wsum = widths.reduce((a, b) => a + b, 0);
  for (let c = 0, acc = 0; c < nC; c++) { acc += widths[c]; cuts.push(-1 + (2 * acc) / wsum); }
  cuts[nC] = 1.01;
  const C = Array.from({ length: nC }, (_, c) => ({
    mid: (cuts[c] + cuts[c + 1]) / 2,
    dry: RC.gauss(0, 0.11),
    tone: RC.range(0.8, 1.2),
    lag: (RC() - 0.5),
    drift: 0, spread: 1, lift: 0,
  }));
  for (const b of B) {
    let c = 0;
    while (c < nC - 1 && b.u > cuts[c + 1]) c++;
    b.c = c;
  }
  const dryness = clamp(1 - wet * 1.25) * clamp((maxRef - 7) / 26); // 0 wet or thin .. 1 broad and dry
  const tau = loadToInk(load);
  // reservoir length (world units)
  const reservoir = ((0.45 + load * 0.55) * (1 + 3 * wet) * (width * 6 + 90)) / Math.max(0.02, dryOut) * 0.55;
  const dBase = lerp(0.36, -0.45, wet), dRange = lerp(0.85, 0.55, wet) * Math.min(1, dryOut * 1.6);
  const phase = R.range(0, 100);

  // smoothed tangents + curvature
  const tx = new Float32Array(n), ty = new Float32Array(n), curv = new Float32Array(n);
  const reach = Math.max(2, Math.round((maxW * 0.18) / 0.6));
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - reach)], b = path[Math.min(n - 1, i + reach)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    tx[i] = (b.x - a.x) / d; ty[i] = (b.y - a.y) / d;
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - reach), b = Math.min(n - 1, i + reach);
    curv[i] = Math.acos(clamp(tx[a] * tx[b] + ty[a] * ty[b], -1, 1)) / Math.max(1, (b - a) * 0.6);
  }

  for (let i = 0; i < n; i++) {
    const s = i / (n - 1), sp = i * 0.6, sq = sp * toRef;
    const p = path[i];
    const tremor = 1 + wobble * 0.34 * (noise1(sq / (maxRef * 0.9 + 26), 1, S) - 0.5) + 0.05 * wobble * (noise1(sq / (20 + maxRef * 0.2), 2, S) - 0.5);
    const r = Math.max(0.55, (width * p.w * press(s) * ppu * tremor) / 2);
    const shift = wobble * maxW * 0.10 * (noise1(sq / (maxRef * 1.6 + 40), 3, S) - 0.5);
    // outer hairs only: a ragged rim that does not ripple the whole body in unison
    const eL = 0.17 * (noise1(sq / (10 + r * toRef * 0.8), 4, S) - 0.5), eR = 0.17 * (noise1(sq / (10 + r * toRef * 0.8), 5, S) - 0.5);
    const nx = -ty[i], ny = tx[i];
    const cx = p.x * ppu - offX + nx * shift, cy = p.y * ppu - offY + ny * shift;
    const spacing = (2 * r) / NB;
    const rd = clamp(Math.max(0.85, spacing * (1.15 + 0.6 * wet)) + fuse * 0.9 * k2, 0.7, 6);
    const depl = 1 - Math.exp((-s * lenW) / reservoir);
    const tail = smoothstep(0.78, 1, s) * 0.18 * dryOut * (1 - wet * 0.6);
    const boost = 1 + Math.min(0.7, curv[i] * r * 0.9);
    // normalised so that mean optical thickness is ~tau whatever the width / bristle count
    const amp = (tau * 0.6 * 2 * r) / NB / ((Math.PI * rd * rd) / 3) * boost * (1 - depl * 0.22) / 0.775;
    const splitK = split * smoothstep(0.55, 1, s);
    // the tufts open up as the brush empties
    const open = dryness * (0.45 + 0.75 * depl) + splitK * 0.3;
    for (let c = 0; c < nC; c++) {
      const cl = C[c];
      cl.drift = (noise1(sq / (70 + 26 * (c % 3)) + phase, 3000 + c, S) - 0.5) * 0.34 * open;
      cl.spread = 1 - open * (0.12 + 0.55 * (noise1(sq / 55 + phase, 3100 + c, S) - 0.45));
      cl.lift = noise1(sq / 46 + phase, 3200 + c, S) * 0.65 + noise1(sq / 17 + phase, 3300 + c, S) * 0.35;
    }
    for (let k = 0; k < NB; k++) {
      const b = B[k];
      if (sp < b.start || sp > lenPx - b.end) continue;
      const cl = C[b.c];
      const d = dBase + depl * dRange + b.dry * lerp(1, 0.45, dryness) + cl.dry * dryness + tail + splitK * 0.12;
      // neighbouring hairs clump together: streaks of varied breadth, long along the stroke
      const clump = noise2(sq / 95 + phase, b.u * (2.2 + refNB * 0.06), S + 31);
      // a whole tuft leaves the paper, never one hair on its own
      if (d > 0.04 && cl.lift + b.u * b.u * 0.12 + (noise1(sq / 33, k + 500, S) - 0.5) * 0.12 > 1.02 - d * 0.55) continue;
      let u = b.u + (noise1(sq / 160, k + 1000, S) - 0.5) * (0.04 + 0.05 * (1 - wet));
      u = cl.mid + (u - cl.mid) * cl.spread + cl.drift;
      if (splitK > 0) u = u * (1 - splitK * 0.25) + b.group * splitK * 0.75;
      const u4 = Math.min(1.3, u * u * u * u);
      // fine quiver so dry hairs never look ruled, and a torn outer edge
      const off = u * r * (1 + (u < 0 ? eL : eR) * u4) + (noise1(sq / 26, k + 2000, S) - 0.5) * 1.3 * k2 * (1 - wet)
        + (noise1(sq / 17, 3400 + b.c, S) - 0.5) * r * 0.14 * u4 * dryness;
      const x = cx + nx * off, y = cy + ny * off;
      let g = 1;
      if (d > -0.28) {
        // paper tooth: ragged, blotchy islands of bare paper (slightly drawn out along the stroke)
        const wx = (x + offX) / ppu, wy = (y + offY) / ppu;
        const blot = noise2(wx / 8, wy / 8, S + 41) * 0.55 + noise2(wx / 3.4, wy / 3.4, S + 43) * 0.33 + noise2(wx / 1.5, wy / 1.5, S + 45) * 0.12;
        const drag = noise2(sq / 70 + phase, (u * r * toRef) / 11, S + 47);
        const tooth = 0.5 + (blot - 0.5) * 1.35 + (drag - 0.5) * 0.45
          + (paperTooth(wx * 0.5 + 71, wy * 0.5 + 13, level) - 0.5) * 0.2 + (paperTooth(wx, wy, level) - 0.5) * 0.34;
        // narrow marks: gaps must run lengthwise, or the paper grain cuts them into dashed stitching
        const bn = ((clump - 0.5) * 0.45 + (noise1(sq / 70 + phase, 3500 + b.c, S) - 0.5) * 0.3) * (1.5 - 0.5 * narrow);
        g = smoothstep(d - 0.2, d + 0.18, 0.5 + (tooth - 0.5) * lerp(0.45, 1.0, narrow) + bn);
        if (g <= 0) continue;
      }
      // per-hair tone drifts along the stroke: visible striation inside the body
      const vary = (1 - 0.75 * wet) * (1 - fuse * 0.8);
      const tone = lerp(0.82, b.L * (0.75 + 0.5 * noise1(sq / 130, k + 1500, S)), vary * (1 - dryness * 0.65))
        * (1 + (clump - 0.5) * 0.7 * vary) * lerp(1, cl.tone, dryness);
      // inside a tuft the hairs touch: one body, not a comb
      const body = 1 + dryness * 0.75;
      splat(tile, x, y, Math.min(7, rd * lerp(b.fat, 1, wet) * body), (amp * tone * g) / (body * 0.9 + 0.1), t0 + (t1 - t0) * clamp(s + b.lag + cl.lag * 0.02));
    }
  }

  // ---- post-processing of the stroke tile ----
  const { w: W, h: H } = tile;
  let ink = tile.ink;
  const sigma = Math.max(wet * wet * clamp(maxRef / 18, 0.6, 4.5), fuse * wet * 1.3) * k2;
  if (wet > 0.08) ink = tile.ink = blur(ink, W, H, sigma);
  const cov = new Float32Array(W * H);
  const full = Math.max(0.08, tau * 0.55);
  for (let i = 0; i < cov.length; i++) cov[i] = Math.min(1, ink[i] / full);
  if (wet > 0.15) {
    const rimR = Math.max(0.8, clamp(maxRef * 0.085, 1.2, 11) * k2);
    const soft = blur(cov, W, H, rimR);
    const k = smoothstep(0.15, 0.75, wet);
    const mScale = 1 / Math.max(12, width * 1.1);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (ink[i] <= 0.0005) continue;
        const wx = (x + offX) / ppu, wy = (y + offY) / ppu;
        const mott = fbm(wx * mScale, wy * mScale, S + 5, 3) - 0.5;
        const tooth = paperTooth(wx, wy, level);
        let v = ink[i] * (1 - 0.52 * k * soft[i] * soft[i]);           // paler belly
        v *= 1 + k * 1.7 * mott;                                        // water marks
        v *= 1 + k * 0.45 * (0.5 - tooth);                              // granulation
        v += tau * 1.7 * k * Math.max(0, cov[i] - soft[i]) * (0.4 + 1.2 * noise2(wx * 0.07, wy * 0.07, S + 9)); // pigment rim
        ink[i] = Math.max(0, v);
      }
    }
  }
  if (pool > 0 && wet > 0.2 && maxW > 8) {
    // the loaded brush rests where it lands: a soft, irregular, slightly elongated darkening
    const i0 = Math.min(n - 1, Math.round((maxW * press(0) * 0.45) / 0.6));
    const p = path[i0];
    const r = width * p.w * press(0) * ppu * 0.5;
    const cx = p.x * ppu - offX, cy = p.y * ppu - offY;
    const amp = tau * pool * (wet - 0.2) * 0.75;
    const R2 = r * 2.2;
    for (let y = Math.max(0, Math.floor(cy - R2)); y < Math.min(H, cy + R2); y++) {
      for (let x = Math.max(0, Math.floor(cx - R2)); x < Math.min(W, cx + R2); x++) {
        const i = y * W + x;
        if (cov[i] <= 0.05) continue;
        const along = (x - cx) * tx[i0] + (y - cy) * ty[i0], across = (y - cy) * tx[i0] - (x - cx) * ty[i0];
        const sc = r * 0.55 + 3;
        const q = Math.hypot(along / (along > 0 ? 2.0 : 1.1), across) / r + (fbm(x / sc, y / sc, S + 13, 4) - 0.5) * 1.7;
        if (q >= 1.1) continue;
        ink[i] += amp * smoothstep(1.1, 0.35, q) * cov[i] * (0.5 + fbm(x / (sc * 0.6), y / (sc * 0.6), S + 14, 3));
      }
    }
  }
  if (bleed > 0) {
    const sig = Math.max(1.5, clamp(maxRef * 0.12, 3, 22) * k2);
    const m = blur(cov, W, H, sig);
    const sc = 1 / (sig * 1.4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const wx = x + offX, wy = y + offY;
        const dx = (fbm(wx * sc, wy * sc, S + 17, 4) - 0.5) * sig * 4.2;
        const dy = (fbm(wx * sc, wy * sc, S + 19, 4) - 0.5) * sig * 4.2;
        const xx = Math.round(x + dx), yy = Math.round(y + dy);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const mv = m[yy * W + xx];
        const v = smoothstep(0.03, 0.55, mv); // graded, not a flat second outline
        if (v <= 0) continue;
        const fib = Math.max(0, 0.1 + 2.0 * (fbm(wx * toRef / 4, wy * toRef / 4, S + 23, 3) - 0.28));
        const patchy = smoothstep(0.3, 0.7, fbm(wx / (sig * 6), wy / (sig * 6), S + 24, 3)) * 1.5;
        ink[i] += bleed * 0.24 * tau * v * fib * patchy * (1 - cov[i] * 0.85);
      }
    }
  }
  // pixels created by blur / bleed take the nearest brush time
  fillNearest(tile.time, W, H, Math.ceil(halo) + 8);
  sheet.merge(tile);
  return sheet;
}

/**
 * One press-and-lift leaf-shaped mark (pointed tip, round belly, slight tail), centred on (x,y).
 * @param {object} [o] angle (rad, direction of travel), len, width (world units), load, wet, t (reveal time),
 *   dur (time spent, default 0.01), bend (-1..1 curvature), seed.
 */
export function dab(sheet, x, y, o = {}) {
  const { angle = 0, len = 16, width = 6, load = 0.9, wet = 0.45, t = 0, dur = 0.01, seed = 1 } = o;
  const R = rng(seed);
  const bend = o.bend ?? R.range(-0.5, 0.5);
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (a, b) => ({ x: x + c * a * len - s * b * len, y: y + s * a * len + c * b * len });
  const pts = [at(-0.5, 0), at(-0.12, bend * 0.13), at(0.22, bend * 0.12), at(0.5, -bend * 0.03)];
  const belly = R.range(0.3, 0.42);
  return stroke(sheet, pts, {
    width, load, wet, dryOut: 0.12, wobble: 0.35, pool: 0, bleed: 0, fuse: 0.8, t0: t, t1: t + dur, seed: R.int(1, 1e9),
    pressure: (u) => (u < belly ? 0.28 + 0.72 * Math.sin((u / belly) * Math.PI * 0.5)
      : 0.07 + 0.93 * Math.pow(Math.cos(((u - belly) / (1 - belly)) * Math.PI * 0.5), 1.15)),
  });
}

/**
 * A few tiny droplets flicked around (x,y).
 * @param {object} [o] radius (spread), count, size (max droplet radius), load, t, seed.
 */
export function spatter(sheet, x, y, o = {}) {
  const { radius = 30, count = 12, size = 2.2, load = 0.8, t = 0, seed = 1 } = o;
  const R = rng(seed), ppu = sheet.ppu;
  const tile = makeTile(sheet, { x: x - radius * 2.5 - size * 3, y: y - radius * 2.5 - size * 3, w: radius * 5 + size * 6, h: radius * 5 + size * 6 });
  for (let k = 0; k < count; k++) {
    const a = R() * Math.PI * 2, d = Math.min(2.4, Math.abs(R.gauss(0, 1))) * radius;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d;
    const rr = Math.max(0.8, size * ppu * Math.pow(R(), 2.2));
    const amp = loadToInk(load) * R.range(0.4, 1);
    for (let m = 0; m < 3; m++) { // lumpy, not a perfect disc
      splat(tile, px * ppu - sheet.px0 - tile.ox + R.gauss(0, rr * 0.35), py * ppu - sheet.py0 - tile.oy + R.gauss(0, rr * 0.35), rr * R.range(0.8, 1.35), amp * 0.55, t);
    }
  }
  sheet.merge(tile);
  return sheet;
}

/**
 * A soft, wet, slightly irregular ellipse laid straight on the paper (no rim, no pale belly).
 * The primitive behind miDots / pineMarks; also good for pebble shadows and distant foliage.
 * @param {object} [o] rx, ry (world units), angle (rad), load, soft (0..1 edge softness), t, seed,
 *   taper (-1..1: narrows towards +x / -x of the mark's own axis).
 */
export function softMark(sheet, x, y, o = {}) {
  const { rx = 8, ry = 3, angle = 0, load = 0.8, soft = 0.55, t = 0, seed = 1, taper = 0 } = o;
  const S = typeof seed === 'number' ? seed | 0 : (rng(seed)() * 1e9) | 0;
  const ppu = sheet.ppu, m = Math.max(rx, ry) * 1.5 + 2 / ppu;
  const tile = makeTile(sheet, { x: x - m, y: y - m, w: m * 2, h: m * 2 });
  const offX = sheet.px0 + tile.ox, offY = sheet.py0 + tile.oy;
  const c = Math.cos(angle), s = Math.sin(angle), amp = loadToInk(load);
  const nk = 1.6 / Math.max(2, Math.min(rx, ry) * 2);
  const aa = 0.9 / Math.max(1, Math.min(rx, ry) * ppu);
  for (let py = 0; py < tile.h; py++) {
    const wy = (py + offY + 0.5) / ppu;
    for (let px = 0; px < tile.w; px++) {
      const wx = (px + offX + 0.5) / ppu, dx = wx - x, dy = wy - y;
      const a = (dx * c + dy * s) / rx;
      const b = (dy * c - dx * s) / (ry * Math.max(0.25, 1 - taper * clamp(a, -1, 1)));
      const q = Math.sqrt(a * a + b * b) + (fbm(wx * nk, wy * nk, S, 3) - 0.5) * 0.9 + (noise2(wx * nk * 3.3, wy * nk * 3.3, S + 3) - 0.5) * 0.22;
      const v = smoothstep(1 + aa, 1 - soft - aa, q);
      if (v <= 0) continue;
      const tooth = paperTooth(wx, wy, toothLevel(ppu));
      const i = py * tile.w + px;
      tile.ink[i] = amp * v * (0.82 + 0.5 * (fbm(wx * nk * 0.8, wy * nk * 0.8, S + 7, 3) - 0.3) + 0.22 * (0.5 - tooth));
      tile.time[i] = t;
    }
  }
  sheet.merge(tile);
  return sheet;
}

/**
 * Mi-dots (米點): a loose cluster of short, horizontal, soft wet dabs, varied in tone. Distant foliage,
 * moss on crests, misty tree clumps.
 * @param {object} [o] count, rx, ry (cluster radius), len, thick (one dot, world units), load,
 *   loadVar (0..1), angle, t0, t1 (reveal, laid left to right), seed,
 *   base(x) (dots sit along this line, e.g. a crest, instead of the fixed y).
 */
export function miDots(sheet, x, y, o = {}) {
  const { count = 14, rx = 30, ry = 12, len = 11, thick = 4, load = 0.75, loadVar = 0.55, angle = 0, t0 = 0, t1 = 1, seed = 1, base } = o;
  const R = rng(seed);
  const dots = Array.from({ length: count }, () => ({
    x: x + clamp(R.gauss(0, 0.5), -1.2, 1.2) * rx,
    y: y + clamp(R.gauss(0, 0.5), -1.2, 1.2) * ry,
    k: R.range(0.55, 1.25), tone: 1 - loadVar * R(), a: angle + R.gauss(0, 0.09), s: R.int(1, 1e9),
  })).sort((a, b) => a.x - b.x);
  if (base) for (const d of dots) d.y += base(d.x) - y;
  dots.forEach((d, i) => softMark(sheet, d.x, d.y, {
    rx: (len / 2) * d.k, ry: (thick / 2) * d.k * (0.8 + 0.4 * ((d.s % 7) / 7)), angle: d.a, load: load * d.tone,
    soft: 0.45, taper: 0.25 * ((d.s % 3) - 1), t: t0 + (t1 - t0) * (i / Math.max(1, count - 1)), seed: d.s,
  }));
  return sheet;
}

/**
 * Upright marks: far pines / distant trees. Each tree is a thin trunk tick plus a few short layered
 * strokes, broad below and pointed above. (x,y) is the foot of the middle tree; trees stand on
 * `base(x)` when given, else on y.
 * @param {object} [o] count, rx (horizontal spread), height, load, base, t0, t1, seed.
 */
export function pineMarks(sheet, x, y, o = {}) {
  const { count = 7, rx = 40, height = 28, load = 0.7, base, t0 = 0, t1 = 1, seed = 1 } = o;
  const R = rng(seed);
  const trees = Array.from({ length: count }, () => {
    const tx = x + R.range(-1, 1) * rx;
    return { x: tx, y: (base ? base(tx) : y) + R.gauss(0, height * 0.08), h: height * R.range(0.5, 1.25), tone: R.range(0.55, 1.15), s: R.int(1, 1e9) };
  }).sort((a, b) => a.x - b.x);
  trees.forEach((tr, i) => {
    const Q = rng(tr.s), t = t0 + (t1 - t0) * (i / Math.max(1, count - 1));
    const lean = Q.gauss(0, 0.07), h = tr.h, l = load * tr.tone;
    softMark(sheet, tr.x + lean * h * 0.5, tr.y - h * 0.48, { rx: h * 0.52, ry: Math.max(0.6, h * 0.025), angle: -Math.PI / 2 + lean, load: l, soft: 0.35, t, seed: Q.int(1, 1e9) });
    const tiers = Math.round(clamp(h / 5, 3, 7));
    for (let k = 0; k < tiers; k++) {
      const u = k / tiers, w = h * (0.26 * (1 - u) + 0.05) * Q.range(0.7, 1.3);
      softMark(sheet, tr.x + lean * h * u + Q.gauss(0, w * 0.25), tr.y - h * (0.2 + 0.78 * u), {
        rx: w, ry: Math.max(0.6, h * 0.055), angle: Q.gauss(0.04, 0.16), load: l * Q.range(0.6, 1.05), soft: 0.5, t, seed: Q.int(1, 1e9),
      });
    }
  });
  return sheet;
}

/**
 * Texture strokes (皴, cun) hung along a slope line. They follow the fall of the slope, come in uneven
 * groups with bare stretches between, and vary in length, pressure and dryness.
 * @param {{x:number,y:number}[]} spine slope line from top to foot (a spur or ridge flank).
 * @param {object} [o] side (+1: hang to the right of the spine, -1: left), count, len (mean), width (max),
 *   load, spread (distance from spine), t0, t1, time(x) -> t (overrides t0/t1), seed.
 */
export function cunStrokes(sheet, spine, o = {}) {
  const { side = 1, count = 14, len = 40, width = 11, load = 0.6, spread = 16, t0 = 0, t1 = 1, time, seed = 1 } = o;
  const R = rng(seed);
  const path = resample(spine, 2), n = path.length;
  const at = (u) => {
    const i = Math.round(clamp(u) * (n - 1)), a = path[Math.max(0, i - 6)], b = path[Math.min(n - 1, i + 6)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return { p: path[i], tx: (b.x - a.x) / d, ty: (b.y - a.y) / d };
  };
  let done = 0, u = R.range(0, 0.12);
  while (done < count) {
    const group = Math.min(count - done, R.pick([1, 2, 2, 3, 4, 5]));
    const { p, tx, ty } = at(u);
    // outward normal on the requested side
    let nx = -ty, ny = tx;
    if (Math.sign(nx || 1) !== side) { nx = -nx; ny = -ny; }
    const out = Math.abs(R.gauss(0, spread)) + 2;
    const lean = R.range(0.12, 0.6), L = len * 1.25 * Math.exp(R.gauss(0, 0.32)), dryness = R();
    for (let k = 0; k < group; k++, done++) {
      const sx = p.x + nx * (out + k * R.range(2.5, 7)) + tx * R.gauss(0, len * 0.14);
      const sy = p.y + ny * (out * 0.4 + k * R.range(1, 4)) + ty * R.gauss(0, len * 0.14);
      let dx = tx * (1 - lean) + nx * lean, dy = Math.abs(ty * (1 - lean) + ny * lean);
      const m = Math.hypot(dx, dy) || 1;
      dx /= m; dy /= m;
      const l = L * R.range(0.8, 1.15);
      const t = time ? time(sx) : t0 + (t1 - t0) * clamp(u + R.range(-0.05, 0.05));
      stroke(sheet, [
        { x: sx, y: sy },
        { x: sx + dx * l * 0.5 + R.gauss(0, l * 0.03), y: sy + dy * l * 0.5 },
        { x: sx + dx * l + R.gauss(0, l * 0.05), y: sy + dy * l * R.range(0.92, 1.05) },
      ], {
        width: Math.min(l / 6, width * R.range(0.35, 0.85)), load: load * R.range(0.55, 1.1) * (1 - u * 0.35), wet: dryness < 0.1 ? R.range(0.3, 0.45) : R.range(0, 0.14),
        dryOut: R.range(1, 2.6), wobble: 0.8, pool: 0, bleed: 0, pressure: R.pick(['taper', 'taper', 'swell']),
        t0: t, t1: Math.min(1, t + 0.04), seed: R.int(1, 1e9),
      });
    }
    u += R.range(0.04, 0.2);
    if (u > 0.92) u = R.range(0.02, 0.4);
  }
  return sheet;
}
