/** Ink washes: layered deformed polygons (washPoly) and arbitrary per-pixel fields (washFn). */
import { fillPoly, blur, bbox, roundClosed } from './geom.mjs';
import { noise2, fbm, warped, smoothstep, clamp } from './noise.mjs';
import { rng } from './rng.mjs';
import { paperTooth, toothLevel } from './paper.mjs';

/** Target density D (0..1) -> optical thickness. */
export const densityToInk = (d) => -Math.log(1 - clamp(d, 0, 0.985));

/** One level of recursive midpoint displacement; each vertex carries its own edge variance. */
function deform(poly, R, k) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    out.push(a);
    if (len < 2) continue;
    const v = (a.v + b.v) / 2;
    const at = clamp(R.gauss(0.5, 0.14), 0.2, 0.8);
    // clamped: an unbounded gaussian occasionally throws a needle far outside the wash
    const off = clamp(R.gauss(0, 1), -1.8, 1.8) * len * v * k;
    const along = clamp(R.gauss(0, 1), -1.8, 1.8) * len * v * k * 0.4;
    out.push({ x: a.x + dx * at + (-dy / len) * off + (dx / len) * along, y: a.y + dy * at + (dx / len) * off + (dy / len) * along, v: v * R.range(0.75, 1.25) });
  }
  return out;
}

/**
 * Watercolour-style wash. edge 'hard' is a wet pool of ink: one smooth, lobed body with a thin darker rim,
 * soft internal blooms and granulation. edge 'soft' is wet-on-wet.
 *
 * @param {import('./sheet.mjs').Sheet} sheet
 * @param {([number,number]|{x:number,y:number})[]} polygon rough outline, world units.
 * @param {object} [o]
 * @param {number} [o.density=0.4]   target ink density 0..1 of the body.
 * @param {number} [o.layers=30]     number of translucent deformed copies (soft edge only).
 * @param {number} [o.spread=0.18]   edge displacement relative to edge length.
 * @param {'hard'|'soft'} [o.edge='hard'] hard: dried rim; soft: wet-on-wet feathering.
 * @param {(x:number,y:number)=>number} [o.grad] density multiplier 0..1 in world coords.
 * @param {number} [o.granulate=1]   pigment settling in paper valleys.
 * @param {number} [o.bloom=0.5]     backruns / cauliflower edges and tonal pooling.
 * @param {{x:number,y:number}} [o.origin] where the brush first touched (the wash spreads from here).
 * @param {number} [o.t0=0] @param {number} [o.t1=1] @param {number|string} [o.seed=1]
 */
export function washPoly(sheet, polygon, o = {}) {
  const { density = 0.4, layers = 30, spread = 0.18, edge = 'hard', grad, granulate = 1, bloom = 0.5, t0 = 0, t1 = 1, seed = 1 } = o;
  const R = rng(seed), S = (R() * 1e9) | 0, ppu = sheet.ppu;
  // round the rough outline first so that no straight polygon facets survive
  let poly = roundClosed(polygon.map((p) => ({ x: p.x ?? p[0], y: p.y ?? p[1] })), 3)
    .map((p) => ({ x: p.x, y: p.y, v: spread * Math.pow(R.range(0.2, 1.45), 2) }));
  const bb = bbox(poly);
  const size = Math.max(bb.w, bb.h);
  const pad = size * spread * 0.9 + 14 + (edge === 'soft' ? size * 0.14 : 0);
  const outline = poly;
  const coarse = deform(poly, R, 1); // some layers branch from here: translucent overlaps along the edge
  poly = deform(deform(coarse, R, 1), R, 1);

  const ox = Math.max(0, Math.floor((bb.x - pad) * ppu - sheet.px0)), oy = Math.max(0, Math.floor((bb.y - pad) * ppu - sheet.py0));
  const W = Math.max(1, Math.min(sheet.W, Math.ceil((bb.x + bb.w + pad) * ppu - sheet.px0)) - ox);
  const H = Math.max(1, Math.min(sheet.H, Math.ceil((bb.y + bb.h + pad) * ppu - sheet.py0)) - oy);
  const offX = sheet.px0 + ox, offY = sheet.py0 + oy;
  let acc = new Float32Array(W * H);
  const flat = [];
  for (let l = 0; l < (edge === 'soft' ? layers : 0); l++) {
    const wide = l % 4 === 0;
    let q = wide ? coarse : poly;
    const extra = edge === 'soft' ? 1.25 : 0.72;
    for (let i = 0; i < (wide ? 5 : 3); i++) q = deform(q, R, wide && i < 2 ? 1.1 : extra);
    flat.length = 0;
    for (const p of q) flat.push(p.x * ppu - offX, p.y * ppu - offY);
    fillPoly(acc, W, H, flat, 1 / layers);
  }
  if (edge === 'soft') {
    // wet-on-wet: diffuse the body, then pull it apart with a feathery warp
    const sig = size * ppu * 0.035;
    const b = blur(acc, W, H, sig);
    const sc = 1 / (size * 0.09);
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const wx = (x + offX) / ppu, wy = (y + offY) / ppu;
        const xx = Math.round(x + (fbm(wx * sc, wy * sc, S + 1, 5) - 0.5) * sig * 5);
        const yy = Math.round(y + (fbm(wx * sc, wy * sc, S + 2, 5) - 0.5) * sig * 5);
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) out[y * W + x] = b[yy * W + xx];
      }
    }
    acc = blur(out, W, H, 1.2);
  }

  let rim = null;
  if (edge === 'hard') {
    // one filled shape, rounded by blurring, lobed by a low-frequency warp, then re-thresholded
    for (const p of outline) flat.push(p.x * ppu - offX, p.y * ppu - offY);
    fillPoly(acc, W, H, flat, 1);
    const short = Math.min(bb.w, bb.h) * ppu;
    const sig = clamp(short * 0.035, 1, 40);
    const soft = blur(acc, W, H, sig);
    const amp = clamp((spread / 0.18) * short * 0.085, 1, 90) / ppu; // world units
    const s1 = 1 / (short / ppu * 0.3 + 6), s2 = 1 / (short / ppu * 0.09 + 2.5);
    const m = new Float32Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const wx = (x + offX) / ppu, wy = (y + offY) / ppu;
        const dx = (fbm(wx * s1, wy * s1, S + 11, 3) - 0.5) * 2 * amp + (noise2(wx * s2, wy * s2, S + 13) - 0.5) * amp * 0.5 + (noise2(wx / 2.6, wy / 2.6, S + 15) - 0.5) * 1.6;
        const dy = (fbm(wx * s1, wy * s1, S + 12, 3) - 0.5) * 2 * amp + (noise2(wx * s2, wy * s2, S + 14) - 0.5) * amp * 0.5 + (noise2(wx / 2.6, wy / 2.6, S + 16) - 0.5) * 1.6;
        const xx = Math.round(x + dx * ppu), yy = Math.round(y + dy * ppu);
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        m[y * W + x] = smoothstep(0.4, 0.6, soft[yy * W + xx]);
      }
    }
    acc = blur(m, W, H, 0.7);
    const sm = blur(acc, W, H, clamp(short * 0.014, 1.2, 8));
    rim = new Float32Array(W * H);
    for (let i = 0; i < m.length; i++) rim[i] = Math.max(0, acc[i] - sm[i]);
  }

  const origin = o.origin ?? { x: bb.x + bb.w * R.range(0.15, 0.4), y: bb.y + bb.h * R.range(0.2, 0.45) };
  let maxD = 1;
  for (const c of [[bb.x, bb.y], [bb.x + bb.w, bb.y], [bb.x, bb.y + bb.h], [bb.x + bb.w, bb.y + bb.h]]) {
    maxD = Math.max(maxD, Math.hypot(c[0] - origin.x, c[1] - origin.y) * 0.85);
  }
  const ink = densityToInk(density), level = Math.min(3, toothLevel(ppu) + 1); // washes feel only the coarser tooth
  const bs = 1 / (size * 0.3 + 8), ps = 1 / (size * 0.5 + 12);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const a = acc[i];
      if (a <= 0.004) continue;
      const wx = (x + offX) / ppu, wy = (y + offY) / ppu;
      let v = ink * Math.pow(a, 1.25);
      if (rim) v += ink * rim[i] * (0.45 + 1.1 * noise2(wx / 23, wy / 23, S + 3));
      // tonal pooling
      v *= Math.max(0.2, 1 + bloom * (edge === 'soft' ? 3 : 1.5) * (fbm(wx * ps, wy * ps, S + 4, edge === 'soft' ? 4 : 3) - 0.5));
      if (rim && bloom > 0) {
        // soft blooms: water pushes pigment aside; no contour lines inside the pool
        const n = warped(wx * bs, wy * bs, S + 5, 0.6, 3);
        v *= 1 - bloom * 0.3 * smoothstep(0.52, 0.72, n) + bloom * 0.16 * smoothstep(0.46, 0.3, n);
      } else if (bloom > 0) {
        const n = warped(wx * bs, wy * bs, S + 5, 1.2, 5) + (fbm(wx / 6, wy / 6, S + 6, 3) - 0.5) * 0.07;
        // a backrun is crisp on its advancing side and melts back into the wash on the other
        const wide = edge === 'soft' ? 2.6 : 1;
        const inside = smoothstep(0.585 - 0.012 * wide, 0.6, n) * (1 - smoothstep(0.6, 0.73, n));
        const front = Math.exp(-(((n - 0.574) / (0.022 * wide)) ** 2));
        v *= 1 - bloom * 0.34 * inside + bloom * 0.38 * front;
      }
      const tooth = paperTooth(wx, wy, level);
      v *= 1 + granulate * ((0.5 - tooth) * 0.2 + (noise2(wx / 2.2, wy / 2.2, S + 9) - 0.5) * 0.22) * (0.6 + 0.8 * noise2(wx / 40, wy / 40, S + 7));
      if (grad) v *= clamp(grad(wx, wy), 0, 4);
      if (v <= 0.001) continue;
      const d = Math.hypot(wx - origin.x, wy - origin.y) / maxD + (fbm(wx / 30, wy / 30, S + 8, 3) - 0.5) * 0.3;
      const si = (y + oy) * sheet.W + x + ox;
      sheet.ink[si] += v;
      const t = t0 + (t1 - t0) * clamp(d);
      if (v > 0.002 && t < sheet.time[si]) sheet.time[si] = t;
    }
  }
  return sheet;
}

/**
 * Arbitrary per-pixel wash.
 *
 * @param {import('./sheet.mjs').Sheet} sheet
 * @param {{x:number,y:number,w:number,h:number}} box world rect to evaluate.
 * @param {(x:number,y:number)=>number} amount target density 0..1 at world (x,y).
 * @param {object} [o]
 * @param {((x:number,y:number)=>number)|{t0?:number,t1?:number,origin?:{x:number,y:number}}} [o.time]
 *   per-pixel time, or a radial spread from origin (default: top-left of box, 0..1).
 * @param {number} [o.granulate=1] @param {number|string} [o.seed=1]
 */
export function washFn(sheet, box, amount, o = {}) {
  const { time = {}, granulate = 1, seed = 1 } = o;
  const S = (rng(seed)() * 1e9) | 0, ppu = sheet.ppu, level = Math.min(3, toothLevel(ppu) + 1);
  const x0 = Math.max(0, Math.floor(box.x * ppu - sheet.px0)), x1 = Math.min(sheet.W, Math.ceil((box.x + box.w) * ppu - sheet.px0));
  const y0 = Math.max(0, Math.floor(box.y * ppu - sheet.py0)), y1 = Math.min(sheet.H, Math.ceil((box.y + box.h) * ppu - sheet.py0));
  let tf = time;
  if (typeof time !== 'function') {
    const { t0 = 0, t1 = 1, origin = { x: box.x, y: box.y } } = time;
    let maxD = 1;
    for (const c of [[box.x, box.y], [box.x + box.w, box.y], [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]]) {
      maxD = Math.max(maxD, Math.hypot(c[0] - origin.x, c[1] - origin.y));
    }
    tf = (x, y) => t0 + (t1 - t0) * clamp(Math.hypot(x - origin.x, y - origin.y) / maxD + (fbm(x / 34, y / 34, S + 2, 3) - 0.5) * 0.3);
  }
  for (let y = y0; y < y1; y++) {
    const wy = (sheet.py0 + y + 0.5) / ppu;
    for (let x = x0; x < x1; x++) {
      const wx = (sheet.px0 + x + 0.5) / ppu;
      const d = amount(wx, wy);
      if (!(d > 0.003)) continue;
      const tooth = paperTooth(wx, wy, level);
      const v = densityToInk(d) * (1 + granulate * ((0.5 - tooth) * 0.2 + (noise2(wx / 2.2, wy / 2.2, S + 1) - 0.5) * 0.22)
        * (0.6 + 0.8 * noise2(wx / 40, wy / 40, S)));
      sheet.deposit(y * sheet.W + x, Math.max(0, v), tf(wx, wy));
    }
  }
  return sheet;
}
