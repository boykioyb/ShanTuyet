/**
 * Staffage figures and small objects in the "few brush marks" manner.
 * A mark is a list of [x, y, width] triples in world units. Marks laid into one sheet through `wet()`
 * fuse like wet ink (no double darkening where they touch, so no joints).
 */
import { fillPoly, blur, roundClosed } from '../core/geom.mjs';

export const sheetAt = (ctx, rect, ppu = 3, name = '') => new ctx.Sheet({ ...rect, ppu, name });

/**
 * One brush mark straight onto `sheet`.
 * o: load, wet, dry, t, dur, wobble, split, bleed, pool, fuse, seed, tipIn, tipOut (width factors at the ends)
 */
export function mark(ctx, sheet, pts, o = {}) {
  const { load = 0.9, wet = 0.4, dry = 0.4, t = 0, dur = 0.05, wobble = 0.35, split = 0, bleed = 0, pool = 0, seed = 1, tipIn = 0.7, tipOut = 0.45 } = o;
  const max = Math.max(...pts.map((p) => p[2]));
  const extra = o.fuse === undefined ? {} : { fuse: o.fuse };
  ctx.stroke(sheet, pts.map(([x, y, w]) => ({ x, y, w: w / max })), {
    width: max, load, wet, dryOut: dry, wobble, split, pool, bleed, t0: t, t1: t + dur, seed, ...extra,
    pressure: (s) => (s < 0.14 ? tipIn + (1 - tipIn) * (s / 0.14) : s > 0.7 ? 1 - (1 - tipOut) * ((s - 0.7) / 0.3) : 1),
  });
  return sheet;
}

/** A painter for one sheet whose marks merge wet-into-wet: ink is (nearly) the max, not the sum. */
export function wet(ctx, sheet) {
  const tmp = new ctx.Sheet({ x: 0, y: 0, w: 4, h: 4, ppu: sheet.ppu });
  Object.assign(tmp, { px0: sheet.px0, py0: sheet.py0, W: sheet.W, H: sheet.H, ink: new Float32Array(sheet.W * sheet.H), time: new Float32Array(sheet.W * sheet.H).fill(Infinity) });
  const merge = () => {
    for (let i = 0; i < tmp.ink.length; i++) {
      const a = tmp.ink[i];
      if (a <= 0) continue;
      const b = sheet.ink[i];
      sheet.ink[i] = Math.max(a, b) + 0.12 * Math.min(a, b);
      if (tmp.time[i] < sheet.time[i]) sheet.time[i] = tmp.time[i];
      tmp.ink[i] = 0;
      tmp.time[i] = Infinity;
    }
  };
  const paint = (pts, o) => { mark(ctx, tmp, pts, o); merge(); };
  paint.dab = (x, y, o) => { ctx.dab(tmp, x, y, o); merge(); };
  return paint;
}

/** Thin line shorthand. */
export const line = (ctx, sheet, pts, w, o = {}) => mark(ctx, sheet, pts.map(([x, y]) => [x, y, w]), { wet: 0.2, dry: 0.9, tipIn: 0.8, tipOut: 0.3, ...o });

/** Coverage mask (0..1) of a polygon on a sheet, blurred by `feather` world units. */
export function polyMask(sheet, poly, feather = 0.6, smooth = true) {
  const { W, H, ppu, px0, py0 } = sheet;
  const P = smooth ? roundClosed(poly.map(([x, y]) => ({ x, y })), 6) : poly.map(([x, y]) => ({ x, y }));
  const flat = [];
  for (const p of P) flat.push(p.x * ppu - px0, p.y * ppu - py0);
  const buf = new Float32Array(W * H);
  fillPoly(buf, W, H, flat, 1);
  return blur(buf, W, H, feather * ppu);
}

/** Remove ink hidden behind a nearer form; the edge is torn by noise so it never looks scissored. */
export function maskOut(ctx, sheet, poly, feather = 1.2, amount = 1) {
  const m = polyMask(sheet, poly, feather);
  const { W, ppu, px0, py0 } = sheet;
  for (let i = 0; i < m.length; i++) {
    if (sheet.ink[i] <= 0) continue;
    const wx = (px0 + (i % W)) / ppu, wy = (py0 + ((i / W) | 0)) / ppu;
    const k = ctx.noise.clamp(m[i] * (1 + (ctx.noise.fbm(wx / 3, wy / 3, 17, 3) - 0.5) * 1.6));
    sheet.ink[i] *= 1 - amount * k;
    if (sheet.ink[i] < 0.004) { sheet.ink[i] = 0; sheet.time[i] = Infinity; }
  }
  return sheet;
}

/** Soft-edged plane: only for paper knock-outs and very quiet tone. */
export function softFill(ctx, sheet, poly, o = {}) {
  const { d = 0.4, feather = 0.8, tone = 0, grad, t0 = 0, t1 = 1, dir = [0, 1], seed = 3 } = o;
  const m = polyMask(sheet, poly, feather);
  const { W, H, ppu, px0, py0 } = sheet;
  const proj = poly.map(([x, y]) => x * dir[0] + y * dir[1]);
  const lo = Math.min(...proj), hi = Math.max(...proj);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (m[i] < 0.01) continue;
      const wx = (px0 + x + 0.5) / ppu, wy = (py0 + y + 0.5) / ppu;
      let v = d * Math.min(1, m[i]);
      if (tone) v *= 1 + tone * 2 * (ctx.noise.fbm(wx / 9, wy / 9, seed, 4) - 0.5);
      if (grad) v *= grad(wx, wy);
      if (v <= 0.004) continue;
      const k = ctx.noise.clamp((wx * dir[0] + wy * dir[1] - lo) / (hi - lo || 1) + (ctx.noise.fbm(wx / 14, wy / 14, seed + 1, 3) - 0.5) * 0.25);
      sheet.deposit(i, ctx.densityToInk(v), t0 + (t1 - t0) * k);
    }
  }
  return sheet;
}

/**
 * Paper knock-out grown from the painted marks themselves (plus optional polygons), so no halo of a
 * shape that is not there. Time follows the marks.
 */
export function knockFrom(ctx, sheets, o = {}) {
  const { grow = 1.6, polys = [], d = 0.95 } = o;
  const s0 = sheets[0];
  const { W, H, ppu, px0, py0 } = s0;
  const out = new ctx.Sheet({ x: 0, y: 0, w: 4, h: 4, ppu });
  const cov = new Float32Array(W * H), time = new Float32Array(W * H).fill(Infinity);
  for (const s of sheets) {
    for (let i = 0; i < cov.length; i++) {
      cov[i] = Math.max(cov[i], Math.min(1, s.ink[i] * 4));
      if (s.ink[i] > 0.02 && s.time[i] < time[i]) time[i] = s.time[i];
    }
  }
  for (const p of polys) {
    const m = polyMask(s0, p, 0.8);
    for (let i = 0; i < cov.length; i++) {
      cov[i] = Math.max(cov[i], m[i]);
      if (m[i] > 0.3 && time[i] === Infinity) time[i] = 0.3;
    }
  }
  const b = blur(cov, W, H, grow * ppu);
  const ink = new Float32Array(W * H);
  const { smoothstep } = ctx.noise;
  // spread the mark times into the grown rim
  for (let k = 0; k < Math.ceil(grow * ppu * 3); k++) {
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        if (time[i] === Infinity && b[i] > 0.03) time[i] = Math.min(time[i - 1], time[i + 1], time[i - W], time[i + W]);
      }
    }
  }
  for (let i = 0; i < ink.length; i++) {
    const a = smoothstep(0.05, 0.4, b[i]) * d;
    if (a > 0.01) ink[i] = ctx.densityToInk(a);
    else time[i] = Infinity;
    if (ink[i] && time[i] === Infinity) time[i] = 0.5;
  }
  Object.assign(out, { px0, py0, W, H, ink, time });
  return out;
}

/** A tiny leaf press. */
export const leaf = (ctx, sheet, x, y, angle, len, o = {}) => ctx.dab(sheet, x, y, {
  angle, len, width: o.width ?? len * 0.42, load: o.load ?? 0.8, wet: o.wet ?? 0.35, t: o.t ?? 0, dur: 0.02, seed: o.seed ?? 1,
});

/** Ellipse points (for rims, trays, pans) from angle a0 to a1 (radians), with slight irregularity. */
export function arc(cx, cy, rx, ry, a0, a1, n = 14, jit = 0, seed = 1) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    const j = 1 + jit * (Math.sin(a * 3.1 + seed) * 0.6 + Math.sin(a * 5.7 + seed * 2.3) * 0.4);
    out.push([cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j]);
  }
  return out;
}

export const ellipse = (cx, cy, rx, ry, n = 16) => arc(cx, cy, rx, ry, 0, Math.PI * 2 * (1 - 1 / n), n - 1);

/**
 * The back-basket (gùi): a pale patchy wash, a heavy rim and a few dry hatches. (x,y) rim centre,
 * wt/wb half widths at rim/base, lean shifts the base towards +x.
 */
export function basket(ctx, washSheet, inkSheet, { x, y, wt = 13, wb = 6.5, h = 38, lean = 0.14 }, o = {}) {
  const { t = 0, seed = 5, span = 1 } = o;
  const at = (k) => t + k * span;
  const bx = x + h * lean;
  const w = wet(ctx, washSheet);
  // body: two pale pulls down the weave, bare paper between them
  w([[x - wt * 0.55, y + 2, wt * 0.85], [x - wt * 0.45 + h * lean * 0.5, y + h * 0.5, wt * 0.7], [bx - wb * 0.4, y + h, wb * 0.9]], { load: 0.36, wet: 0.55, dry: 1, t, dur: 0.2 * span, seed, tipIn: 1, tipOut: 0.8 });
  w([[x + wt * 0.45, y + 3, wt * 0.8], [x + wt * 0.35 + h * lean * 0.6, y + h * 0.5, wt * 0.55], [bx + wb * 0.5, y + h - 2, wb * 0.7]], { load: 0.27, wet: 0.45, dry: 1.4, t: at(0.2), dur: 0.2 * span, seed: seed + 1, tipIn: 1 });
  const s = (pts, o2) => mark(ctx, inkSheet, pts, { wet: 0.2, dry: 1.2, load: 0.8, wobble: 0.6, ...o2 });
  // rim: one loaded pull
  s([[x - wt - 1.5, y - 0.5, 1.6], [x - wt * 0.3, y + 2.4, 3.6], [x + wt + 1, y - 0.5, 1.6]], { t: at(0.4), dur: 0.1 * span, seed: seed + 2, load: 1, wet: 0.35 });
  s([[x - wt, y + 1, 2.4], [x - wt * 0.8 + h * lean * 0.5, y + h * 0.54, 1.9], [bx - wb, y + h, 1.2]], { t: at(0.52), dur: 0.1 * span, seed: seed + 3, load: 0.72 });
  // two binding hatches and one stave, never a grid
  s([[x - wt * 0.95, y + h * 0.36, 1.2], [x - wt * 0.1 + h * lean * 0.3, y + h * 0.43, 2], [x + wt * 0.7, y + h * 0.36, 0.8]], { t: at(0.64), dur: 0.08 * span, seed: seed + 4, load: 0.6, dry: 1.6 });
  s([[bx - wb - 1, y + h * 0.75, 1], [bx, y + h * 0.8, 1.8], [bx + wb + 1, y + h * 0.73, 0.8]], { t: at(0.74), dur: 0.08 * span, seed: seed + 5, load: 0.55, dry: 1.6 });
  s([[x + wt * 0.05, y + 6, 0.7], [bx + wb * 0.1, y + h - 3, 1.3]], { t: at(0.84), dur: 0.08 * span, seed: seed + 6, load: 0.55, dry: 1.8 });
  s([[bx - wb - 0.5, y + h - 0.5, 1.4], [bx, y + h + 1.8, 2.8], [bx + wb + 1, y + h - 1.5, 1.2]], { t: at(0.92), dur: 0.06 * span, seed: seed + 7, load: 0.85 });
}

/**
 * Take out of `dst` what `src` (a nearer mark, e.g. an arm) already covers: with multiply compositing
 * the two then read as max(dst, src), so no dark lens at a shoulder and nothing shows through.
 */
export function under(dst, src, k = 1) {
  const dx = dst.px0 - src.px0, dy = dst.py0 - src.py0;
  for (let y = 0; y < dst.H; y++) {
    for (let x = 0; x < dst.W; x++) {
      const sx = x + dx, sy = y + dy, i = y * dst.W + x;
      if (dst.ink[i] <= 0 || sx < 0 || sy < 0 || sx >= src.W || sy >= src.H) continue;
      dst.ink[i] = Math.max(0, dst.ink[i] - k * src.ink[sy * src.W + sx]);
      if (dst.ink[i] < 0.004) { dst.ink[i] = 0; dst.time[i] = Infinity; }
    }
  }
  return dst;
}

/** The seq of a sprite painted on a figure's common clock: the part of `win` that the sheets' marks cover. */
export function clock([a, b], sheets) {
  let lo = 1, hi = 0;
  for (const s of sheets) {
    for (let i = 0; i < s.ink.length; i++) {
      if (s.ink[i] <= 0.02 || s.time[i] === Infinity) continue;
      lo = Math.min(lo, s.time[i]); hi = Math.max(hi, s.time[i]);
    }
  }
  return hi < lo ? [a, b] : [a + (b - a) * lo, a + (b - a) * Math.min(1, hi)].map((v) => Math.round(v * 1000) / 1000);
}

/**
 * Where the reaching arm lies over the torso it is revealed WITH the torso (time only, same rect): under() cuts
 * the arm's shape out of the body, which would otherwise show as a bite at the shoulder until the arm is drawn.
 */
export function join(arm, body) {
  for (let i = 0; i < arm.ink.length; i++) if (arm.ink[i] > 0.02 && body.ink[i] > 0.05) arm.time[i] = Math.min(arm.time[i], body.time[i]);
}
