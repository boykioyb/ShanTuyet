import { blur } from '../core/geom.mjs';

/**
 * Ancient Shan Tuyết tea tree helpers: stem "bodies" (bare-paper trunks / limbs / roots) shaped by a few
 * heavy broken contour strokes and dry bark, tufted large-leaf crown masses, angular boulders.
 *
 * A stem is a list [x, y, radius] from base to tip. A body is a set of stems; later stems are in FRONT.
 * Every stem has a reveal window [t0,t1] so that paint grows along its own direction.
 * Light comes from the upper left, so the shadow side of every form faces right / down.
 */
const LX = 0.82, LY = 0.57; // direction of the shadow side

/** Sheet around points, padded. */
export function sheetFor(ctx, pts, pad, layer = 'main') {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return ctx.createSheet(layer, { x, y, w: Math.max(...xs) + pad - x, h: Math.max(...ys) + pad - y });
}

/* ------------------------------------------------------------------ bodies */

export function buildBody(ctx, stems, { seed = 1, burl = 0.34, hide = [], times } = {}) {
  const { noise, geom, rng } = ctx;
  const { fbm } = noise;
  const R = rng(seed), S = (R() * 1e6) | 0;
  const all = stems.flat();
  const x0 = Math.min(...all.map((p) => p[0] - p[2])) - 28, y0 = Math.min(...all.map((p) => p[1] - p[2])) - 28;
  const W = Math.ceil(Math.max(...all.map((p) => p[0] + p[2])) + 28 - x0), H = Math.ceil(Math.max(...all.map((p) => p[1] + p[2])) + 28 - y0);
  const sd = new Float32Array(W * H).fill(99), OWN = new Int16Array(W * H).fill(-1);
  const ST = stems.map((stem, i) => {
    const path = geom.resample(stem.map(([x, y, r]) => ({ x, y, w: r })), 2);
    let s = 0;
    const P = path.map((p, k) => {
      if (k) s += Math.hypot(p.x - path[k - 1].x, p.y - path[k - 1].y);
      const a = path[Math.max(0, k - 3)], b = path[Math.min(path.length - 1, k + 3)];
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      // knuckled, fissured outline: big lumps plus a small bite
      const lump = (side) => 1 + burl * 2 * (fbm(s / 44, i * 3.7 + side * 9, S, 3) - 0.5) + burl * 0.55 * (fbm(s / 11, i + side, S + 3, 2) - 0.5);
      return { x: p.x, y: p.y, s, tx: (b.x - a.x) / d, ty: (b.y - a.y) / d, rl: p.w * lump(-1), rr: p.w * lump(1), r: p.w };
    });
    const own = new Float32Array(W * H).fill(99), os = new Float32Array(W * H);
    for (const p of P) {
      const reach = Math.max(p.rl, p.rr) + 16;
      for (let y = Math.max(0, Math.floor(p.y - reach - y0)); y < Math.min(H, p.y + reach - y0); y++) {
        for (let x = Math.max(0, Math.floor(p.x - reach - x0)); x < Math.min(W, p.x + reach - x0); x++) {
          const dx = x0 + x + 0.5 - p.x, dy = y0 + y + 0.5 - p.y;
          const cross = -p.ty * dx + p.tx * dy;
          const d = Math.hypot(dx, dy) - (cross < 0 ? p.rl : p.rr), j = y * W + x;
          if (d < own[j]) { own[j] = d; os[j] = p.s; }
        }
      }
    }
    for (let j = 0; j < own.length; j++) {
      if (own[j] < 0) OWN[j] = i;
      if (own[j] < sd[j]) sd[j] = own[j];
    }
    return { P, own, os, len: s };
  });
  const bil = (g, x, y, out) => {
    const fx = x - x0 - 0.5, fy = y - y0 - 0.5, i = Math.floor(fx), j = Math.floor(fy);
    if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return out;
    const a = fx - i, b = fy - j, k = j * W + i;
    return (g[k] * (1 - a) + g[k + 1] * a) * (1 - b) + (g[k + W] * (1 - a) + g[k + W + 1] * a) * b;
  };
  const body = {
    stems: ST, x0, y0, W, H, seed: S,
    box: { x: x0, y: y0, w: W, h: H },
    sd: (x, y) => bil(sd, x, y, 99),
    stemSd: (i, x, y) => bil(ST[i].own, x, y, 99),
    /** reveal time of stem i at arc fraction f */
    tm(i, f) { const [a, b] = times?.[i] ?? [0, 1]; return a + (b - a) * Math.max(0, Math.min(1, f)); },
    /** reveal time of a pixel (front-most stem that owns it, else the nearest one) */
    timeAt(x, y) {
      const xi = Math.floor(x - x0), yi = Math.floor(y - y0);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) return 1;
      const j = yi * W + xi;
      let i = OWN[j];
      if (i < 0) { let bd = Infinity; ST.forEach((st, k) => { if (st.own[j] < bd) { bd = st.own[j]; i = k; } }); }
      return i < 0 ? 1 : body.tm(i, ST[i].os[j] / ST[i].len);
    },
    /** grain coordinates of a pixel: stem, distance along it, signed distance across it */
    frame(x, y) {
      const xi = Math.max(0, Math.min(W - 1, Math.floor(x - x0))), yi = Math.max(0, Math.min(H - 1, Math.floor(y - y0)));
      const j = yi * W + xi;
      let i = OWN[j];
      if (i < 0) { let bd = Infinity; ST.forEach((st, k) => { if (st.own[j] < bd) { bd = st.own[j]; i = k; } }); }
      i = Math.max(0, i);
      const st = ST[i], s = st.os[j], p = st.P[Math.min(st.P.length - 1, Math.round(s / 2))];
      const dx = x - p.x, dy = y - p.y;
      return { i, along: s + dx * p.tx + dy * p.ty, across: -p.ty * dx + p.tx * dy };
    },
    /** is a point of stem i covered by a form in front of it? */
    covered(i, x, y, s = 99, margin = 1.5) {
      for (let j = 0; j < ST.length; j++) {
        if (j === i) continue;
        if ((j > i || s < ST[i].P[0].r * 1.1) && body.stemSd(j, x, y) < -margin) return true;
      }
      return hide.some((b) => b.sd(x, y) < -margin);
    },
    /** point of stem i at arc fraction f, lateral position u (-1 left .. 1 right of travel) */
    at(i, f, u) {
      const P = ST[i].P, p = P[Math.round(Math.max(0, Math.min(1, f)) * (P.length - 1))];
      const r = u < 0 ? p.rl : p.rr;
      return { x: p.x - p.ty * u * r, y: p.y + p.tx * u * r, r: p.r, s: p.s, p };
    },
  };
  return body;
}

export const bodySheet = (ctx, body, pad = 30, layer = 'main') => ctx.createSheet(layer, { x: body.x0 - pad, y: body.y0 - pad, w: body.W + pad * 2, h: body.H + pad * 2 });

/** Paper-white silhouette (use with blend:'knock'). */
export function knock(ctx, sheet, body, { opacity = 0.98, fade, time } = {}) {
  const { washFn, noise } = ctx;
  washFn(sheet, body.box, (x, y) => {
    const d = body.sd(x, y);
    if (d > 8) return 0;
    const n = (noise.fbm(x / 7, y / 7, 911, 3) - 0.5) * 7;
    return opacity * noise.smoothstep(2.5, -2, d + n) * (fade ? fade(x, y) : 1);
  }, { time: time ?? ((x, y) => body.timeAt(x, y)), granulate: 0 });
}

/**
 * One brush pull along a stem: from arc fraction f0 to f1 at lateral position u (may drift to u1: the twist
 * of the grain). Where a front form covers it the pull lifts and lands again.
 */
export function pull(ctx, sheet, body, i, f0, f1, u, o = {}) {
  const { stroke, rng } = ctx;
  const { width = 8, load = 1, wet = 0.2, dryOut = 1.4, split = 0, pressure = 'press', u1 = u, wig = 0.02, seed = 1, fuse, pool = 0.5, fade, wobble = 0.45 } = o;
  const R = rng(seed);
  const st = body.stems[i];
  const n = Math.max(3, Math.round((Math.abs(f1 - f0) * st.len) / 16));
  const runs = [[]];
  for (let k = 0; k <= n; k++) {
    const q = k / n, f = f0 + (f1 - f0) * q;
    const p = body.at(i, f, u + (u1 - u) * q + R.gauss(0, wig));
    if (body.covered(i, p.x, p.y, p.s) || (fade && fade(p.x, p.y) < 0.35)) { if (runs.at(-1).length) runs.push([]); continue; }
    runs.at(-1).push({ x: p.x, y: p.y, w: R.range(0.8, 1.2) * Math.min(1.25, Math.max(0.45, p.r / st.P[Math.floor(st.P.length * f0 * 0.99)].r)), f });
  }
  runs.filter((r) => r.length >= 2).forEach((run, k) => {
    stroke(sheet, run, {
      width, load, wet, dryOut, split, wobble, pressure, pool, fuse,
      t0: body.tm(i, run[0].f), t1: Math.min(1, body.tm(i, run.at(-1).f) + 0.03), seed: seed * 13 + k,
    });
  });
}

/**
 * The bones of one stem: heavy wet broken contour on the shadow flank, thin dry skipping one on the lit
 * flank. `gaps` come from the run lists, so every outline stays open.
 */
export function bones(ctx, sheet, body, i, { seed = 1, shadow = [], lit = [], scale = 1, load = 1, fade, drag = true } = {}) {
  const st = body.stems[i];
  const rAt = (f) => st.P[Math.round(f * (st.P.length - 1))].r;
  const sideOf = (f) => {
    const p = st.P[Math.round(f * (st.P.length - 1))];
    return -p.ty * LX + p.tx * LY >= 0 ? 1 : -1;
  };
  shadow.forEach(([a, b, k = 1], n) => {
    const r = rAt((a + b) / 2), side = sideOf((a + b) / 2);
    const width = Math.max(4, Math.min(28, r * 0.54)) * scale * k;
    const inset = 1 - Math.min(0.3, (width * 0.36) / r);
    pull(ctx, sheet, body, i, a, b, side * inset, { width, load: 1.24 * load, wet: 0.36, dryOut: 0.8, split: n % 2 ? 0.4 : 0, pressure: n % 2 ? 'swell' : 'press', pool: 0.6, wig: 0.022, seed: seed * 31 + n, fade });
    // a broad side-brush drag just inside: the flank turns away from the light in broken flying white
    if (drag && r > 9) pull(ctx, sheet, body, i, Math.max(0, a - 0.04), b - (b - a) * 0.08, side * (inset - 0.36), { width: Math.min(30, r * 0.62), load: 0.9 * load, wet: 0.04, dryOut: 1.5, fuse: 0, pool: 0, u1: side * (inset - 0.28), wig: 0.02, pressure: 'press', seed: seed * 37 + n, fade });
  });
  lit.forEach(([a, b, k = 1], n) => {
    const r = rAt((a + b) / 2), side = -sideOf((a + b) / 2);
    const width = Math.max(3.2, Math.min(15, r * 0.32)) * scale * k;
    pull(ctx, sheet, body, i, a, b, side * (1 - Math.min(0.2, (width * 0.3) / r)), { width, load: 1.02 * load, wet: 0.14, dryOut: 1.3, pressure: n % 2 ? 'taper' : 'swell', pool: 0, fuse: 0.25, wig: 0.016, seed: seed * 41 + n, fade });
  });
}

/** Broad dry-brush bark: flying-white drags that twist around the stem, crowded on the shadow half. */
export function bark(ctx, sheet, body, i, { seed = 1, count = 10, load = 1, litShare = 0.25, fade } = {}) {
  const R = ctx.rng(seed);
  const st = body.stems[i];
  for (let c = 0; c < count; c++) {
    const f0 = R.range(0, 0.82), r = st.P[Math.round(f0 * (st.P.length - 1))].r;
    const span = (R.range(3, 6) * Math.max(10, r)) / st.len;
    const lit = R.chance(litShare);
    const u = lit ? -R.range(0.2, 0.6) : R.range(0.05, 0.75);
    pull(ctx, sheet, body, i, f0, Math.min(1, f0 + span), u, {
      width: Math.max(2.5, r * R.range(lit ? 0.14 : 0.24, lit ? 0.3 : 0.55)), load: load * R.range(0.5, 0.95) * (lit ? 0.55 : 1),
      wet: R.range(0, 0.07), dryOut: R.range(1.8, 2.8), fuse: 0, pool: 0, u1: u + R.range(-0.3, 0.15), wig: 0.015,
      pressure: R.pick(['taper', 'swell', 'press']), seed: seed * 1000 + c, fade,
    });
  }
}

/** Deep narrow fissures: burnt, broken, following the grain. */
export function fissures(ctx, sheet, body, i, { seed = 1, count = 8, load = 1.15, fade } = {}) {
  const R = ctx.rng(seed);
  const st = body.stems[i];
  for (let c = 0; c < count; c++) {
    const f0 = R.range(0.02, 0.85), r = st.P[Math.round(f0 * (st.P.length - 1))].r;
    if (r < 8) continue;
    const u = R.range(-0.25, 0.7);
    pull(ctx, sheet, body, i, f0, Math.min(1, f0 + R.range(20, 75) / st.len), u, {
      width: R.range(2.2, 5), load: load * R.range(0.8, 1.1), wet: R.range(0.05, 0.25), dryOut: 1.4, pool: 0, u1: u + R.range(-0.2, 0.2), wig: 0.04,
      pressure: 'swell', seed: seed * 500 + c, fade,
    });
  }
}

/** Patchy pooled washes inside the wood (never a gradient). list: [x, y, rx, ry, density, time] */
export function pools(ctx, sheet, body, list, { seed = 1 } = {}) {
  const { washPoly, rng } = ctx;
  const R = rng(seed);
  list.forEach(([x, y, rx, ry, density, t], n) => {
    const poly = Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * 6.283, j = R.range(0.35, 1.4); return [x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j]; });
    washPoly(sheet, poly, { density, edge: n % 3 ? 'hard' : 'soft', spread: 0.3, bloom: 1, layers: 18, t0: t, t1: Math.min(1, t + 0.1), seed: seed * 50 + n });
  });
  sheet.mask((x, y) => ctx.noise.smoothstep(2, -2, body.sd(x, y)));
}

/**
 * The turning flank: a ragged, grain-streaked wash along the shadow edge of the silhouette and in the
 * contact shadow behind front stems. Broken into pools, so most of the wood stays bare paper.
 */
export function flank(ctx, sheet, body, { density = 0.55, reach = 20, seed = 1, fade } = {}) {
  const { washFn, noise } = ctx;
  const { fbm, warped, smoothstep } = noise;
  washFn(sheet, body.box, (x, y) => {
    const d = body.sd(x, y);
    if (d > 1) return 0;
    const k = reach * (0.45 + 1.3 * fbm(x / 23, y / 31, seed, 3));
    let v = smoothstep(-5, 1, body.sd(x + LX * k, y + LY * k * 0.5));
    // the step behind a nearer stem
    for (let j = 1; j < body.stems.length; j++) {
      const f = body.stemSd(j, x, y);
      if (f > -2 && f < k * 0.55) v = Math.max(v, 0.8 * smoothstep(k * 0.55, 0, f) * smoothstep(6, -8, body.stemSd(j, x - LX * k, y - LY * k * 0.5)));
    }
    if (v <= 0) return 0;
    const g = body.frame(x + (fbm(x / 9, y / 9, seed + 5, 3) - 0.5) * 16, y + (fbm(x / 9, y / 9, seed + 6, 3) - 0.5) * 16);
    const streak = warped(g.across / 6.5, g.along / 52, seed + 3 + g.i * 7, 0.9, 4);
    const t = smoothstep(0.36, 0.64, streak);
    return Math.min(0.86, density * v * (0.12 + 1.6 * t)) * smoothstep(1, -2, d) * (fade ? fade(x, y) : 1);
  }, { time: (x, y) => body.timeAt(x, y), seed });
}

/** Lichen: crusted broken rings and clumps of stippled dots on the pale wood. list: [x, y, radius] */
export function lichen(ctx, sheet, body, list, { seed = 13 } = {}) {
  const { spatter, stroke, rng } = ctx;
  const R = rng(seed);
  list.forEach(([x, y, rr], n) => {
    const t = body.timeAt(x, y);
    if (n % 2) {
      for (let a = R.range(0, 6), e = a + R.range(3, 5.5), k = 0; a < e; a += 0.4, k++) {
        const px = x + Math.cos(a) * rr * R.range(0.75, 1.25), py = y + Math.sin(a) * rr * 0.85 * R.range(0.75, 1.25);
        if (body.sd(px, py) > -2) continue;
        stroke(sheet, [{ x: px, y: py }, { x: px + R.gauss(0, 2.2), y: py + R.gauss(0, 2.2) }], { width: R.range(1.8, 4.6), load: R.range(0.6, 1.05), wet: 0.4, dryOut: 0, pool: 0, fuse: 0.8, t0: t, t1: Math.min(1, t + 0.02), seed: seed * 997 + n * 61 + k });
      }
    }
    spatter(sheet, x + R.gauss(0, 4), y + R.gauss(0, 4), { radius: rr * 0.9, count: R.int(9, 18), size: R.range(1.6, 3), load: R.range(0.7, 1.1), t, seed: seed * 991 + n });
  });
  sheet.mask((x, y) => ctx.noise.smoothstep(1, -1, body.sd(x, y)));
}

/** Dark hollow: burnt-black irregular mouth with a dry lip on the lit side. */
export function hollow(ctx, sheet, { x, y, h, w, tilt = 0, t = 0 }, { seed = 3 } = {}) {
  const { stroke, rng } = ctx;
  const R = rng(seed);
  const at = (a, b) => ({ x: x + a * w + tilt * b * h, y: y + b * h });
  const t1 = Math.min(1, t + 0.12);
  stroke(sheet, [at(0.05, 0.52), at(-0.2, 0.18), at(0.14, -0.14), at(-0.05, -0.55)], { width: w, load: 1.35, wet: 0.45, dryOut: 0.9, wobble: 1, split: 0.8, pressure: 'swell', t0: t, t1, seed });
  stroke(sheet, [at(-0.55, 0.35), at(-0.7, -0.1), at(-0.3, -0.6), at(0.05, -0.72)], { width: w * 0.2, load: 0.8, wet: 0.06, dryOut: 1.8, pool: 0, t0: t, t1, seed: seed + 2 });
  stroke(sheet, [at(0.6, 0.5), at(0.66, 0.05), at(0.3, -0.34)], { width: w * 0.3, load: 0.95, wet: 0.05, dryOut: 2.2, pool: 0, pressure: 'swell', t0: t, t1, seed: seed + 1 });
  for (let i = 0; i < 9; i++) {
    const p = at(R.gauss(0, 0.6), R.range(-0.75, 0.75));
    stroke(sheet, [p, { x: p.x + R.gauss(1, 2), y: p.y - R.range(10, 26) }], { width: R.range(1.6, 4), load: 1, wet: 0.08, dryOut: 2, pool: 0, t0: t, t1, seed: seed + 9 + i });
  }
}

/** Burnt-black accents: short wet touches in forks and under limbs. list: [[x,y],[x,y],[x,y], width, time] */
export function accents(ctx, sheet, list, { seed = 5 } = {}) {
  list.forEach(([a, b, c, w, t], i) => {
    // a wedge: the brush lands hard in the fork and drags out dry
    ctx.stroke(sheet, [a, b, c].map(([x, y]) => ({ x, y })), { width: w * 0.9, load: 1.3, wet: 0.45, dryOut: 1.9, wobble: 1, split: 0.8, pressure: 'press', pool: 0.8, t0: t, t1: Math.min(1, t + 0.06), seed: seed * 100 + i });
  });
}

/* ------------------------------------------------------------------ foliage */

/** One large tea leaf: dark wet landing at the stalk, swelling belly, drier lifted tip. */
export function leaf(ctx, sheet, x, y, { angle = 0, len = 28, width = 11, load = 0.9, wet = 0.3, t = 0, dur = 0.01, bend = 0.3, seed = 1 } = {}) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const at = (a, b) => ({ x: x + c * a * len - s * b * len, y: y + s * a * len + c * b * len });
  ctx.stroke(sheet, [at(-0.5, 0), at(-0.16, bend * 0.11), at(0.2, bend * 0.1), at(0.5, -bend * 0.05)], {
    width, load, wet, dryOut: 1.5, wobble: 0.55, pool: 0.8, bleed: 0, fuse: 0.42, t0: t, t1: Math.min(1, t + dur), seed,
    pressure: (u) => (u < 0.3 ? 0.42 + 0.58 * Math.sin((u / 0.3) * Math.PI * 0.5) : 0.08 + 0.92 * Math.pow(Math.cos(((u - 0.3) / 0.7) * Math.PI * 0.5), 0.9)),
  });
}

const softCap = (ctx, sh, cap, seed) => {
  const { fbm } = ctx.noise;
  for (let y = 0; y < sh.H; y++) {
    for (let x = 0; x < sh.W; x++) {
      const i = y * sh.W + x;
      if (sh.ink[i] <= 0) continue;
      const n = fbm((sh.px0 + x) / sh.ppu / 34, (sh.py0 + y) / sh.ppu / 26, seed, 3);
      const c = cap * Math.max(0.35, 1 + (n - 0.5) * 2.6);
      sh.ink[i] = c * (1 - Math.exp(-sh.ink[i] / c));
    }
  }
};

export const mergeInto = (dst, src) => dst.merge({ ink: src.ink, time: src.time, w: src.W, h: src.H, ox: src.px0 - dst.px0, oy: src.py0 - dst.py0 });

/**
 * A dark leaf laid so that it stays a leaf: it does not add to the black under it, and it opens a thin lighter
 * seam around itself, so the edges of overlapping leaves survive.
 */
function stamp(ctx, sheet, x, y, o) {
  const r = o.len * 0.75 + 6;
  const tmp = ctx.createSheet(o.layer ?? 'main', { x: x - r, y: y - r, w: r * 2, h: r * 2 });
  leaf(ctx, tmp, x, y, o);
  const halo = blur(tmp.ink, tmp.W, tmp.H, 2.2 * tmp.ppu);
  const ox = tmp.px0 - sheet.px0, oy = tmp.py0 - sheet.py0;
  for (let j = Math.max(0, -oy); j < tmp.H && j + oy < sheet.H; j++) {
    for (let i = Math.max(0, -ox); i < tmp.W && i + ox < sheet.W; i++) {
      const k = j * tmp.W + i, d = (j + oy) * sheet.W + i + ox;
      const a = tmp.ink[k], seam = Math.min(1, halo[k] * 2.2) * (1 - Math.min(1, a * 1.6));
      const under = sheet.ink[d] * (1 - 0.62 * seam);
      sheet.ink[d] = Math.max(under, a) + 0.14 * Math.min(under, a);
      if (a > 0.004 && tmp.time[k] < sheet.time[d]) sheet.time[d] = tmp.time[k];
    }
  }
}

/**
 * One crown mass: tufts of 5–9 large leaves gathered in an unequal, ragged, flat-bottomed cloud.
 * sheets {pale, mid, dark, moss, wash, green}; m = [cx, cy, rx, ry].
 * Time spreads from `from` (where the limb enters) across the mass.
 */
export function mass(ctx, sheets, m, { seed = 1, t0 = 0, t1 = 1, from, size = 1, density = 1, strength = 1, keep, tips, layer = 'main', open = 0 } = {}) {
  const { rng, noise, washPoly } = ctx;
  const R = rng(seed);
  const [cx, cy, rx, ry] = m;
  const origin = from ?? [cx, cy + ry];
  const rim = (a) => 0.72 + 0.56 * noise.fbm(Math.cos(a) * 2.1 + 7, Math.sin(a) * 2.1 + 3, seed, 3);
  const n = Math.max(5, Math.round(((rx * ry) / (135 * size * size)) * density));
  const tufts = [];
  for (let i = 0, tries = 0; i < n && tries < n * 30; tries++) {
    const a = R.range(0, 6.283), d = Math.sqrt(R()) * 0.86;
    const u = Math.cos(a) * d * rim(a), v = Math.sin(a) * d * rim(a) * (Math.sin(a) > 0 ? 0.92 : 1);
    const x = cx + u * rx, y = cy + v * ry;
    if (keep && !keep(x, y)) continue;
    if (tufts.some((q) => Math.hypot(q.x - x, (q.y - y) * 1.5) < 10 * size)) continue;
    tufts.push({ x, y, u, v });
    i++;
  }
  const far = Math.max(1, ...tufts.map((q) => Math.hypot(q.x - origin[0], q.y - origin[1])));
  const tmp = {};
  const pad = 70 * size;
  for (const k of ['pale', 'mid', 'dark', 'moss']) tmp[k] = ctx.createSheet(layer, { x: cx - rx - pad, y: cy - ry - pad, w: (rx + pad) * 2, h: (ry + pad) * 2 });
  let leafNo = 0;
  tufts.sort((a, b) => a.y - b.y).forEach((q, ti) => {
    const t = t0 + (t1 - t0) * 0.8 * (Math.hypot(q.x - origin[0], q.y - origin[1]) / far);
    const clump = noise.noise2(q.x / 46, q.y / 34, seed + 5);
    const shade = q.v * 0.34 + q.u * 0.18 + (clump - 0.5) * 2.7 + R.gauss(0, 0.16) + 0.08;
    const tone = shade > 0.36 + open * 0.34 ? 'dark' : shade < -0.34 + open * 0.3 ? 'pale' : R.chance(0.2) ? 'moss' : R.chance(0.18) ? 'pale' : 'mid';
    const load = ({ pale: [0.34, 0.5], mid: [0.55, 0.78], moss: [0.6, 0.85], dark: [1.05, 1.35] })[tone];
    const out = Math.atan2(q.v * 1.3 + 0.18, q.u + R.gauss(0, 0.2));
    const count = R.int(5, 9);
    const hang = Math.PI / 2 + Math.cos(out) * -0.9 + R.gauss(0, 0.45); // the tuft's own lie
    const spread = R.range(1.7, 2.8);
    for (let k = 0; k < count; k++, leafNo++) {
      let a = out + (k / (count - 1) - 0.5) * spread * 2 * 0.72 + R.gauss(0, 0.22);
      a = Math.atan2(Math.sin(a) * 0.7 + Math.sin(hang) * 0.55, Math.cos(a) * 0.8 + Math.cos(hang) * 0.55); // tea leaves hang
      const len = R.range(22, 35) * size * (k === 0 || k === count - 1 ? 0.8 : 1);
      const off = len * R.range(0.42, 0.66);
      const px = q.x + Math.cos(a) * off, py = q.y + Math.sin(a) * off * 0.85;
      if (keep && !keep(px, py)) continue;
      // a few leaves of another tone inside every tuft keep the mass alive
      const odd = R.chance(0.14) ? (tone === 'dark' ? 'mid' : 'dark') : tone;
      (open && odd === 'dark' ? stamp : leaf)(ctx, tmp[odd], px, py, {
        angle: a, len, width: len * R.range(0.4, 0.52), load: odd === tone ? R.range(...load) : odd === 'dark' ? 1.1 : 0.7,
        wet: R.range(0.14, 0.42), t: t + (k / count) * 0.06, dur: 0.035, bend: (Math.cos(a) >= 0 ? 1 : -1) * R.range(0.1, 0.9), seed: seed * 211 + leafNo,
      });
    }
    if (tips && q.v < -0.15) {
      const a = Math.atan2(q.v - 0.5, q.u);
      tips.push({ x: q.x + Math.cos(a) * 17 * size, y: q.y + Math.sin(a) * 16 * size, dir: a, t });
    }
  });
  // a few single leaves left clear of the mass, so the silhouette stays ragged and legible
  for (let i = 0; i < Math.round((rx + ry) / 7); i++, leafNo++) {
    const a = R.range(0, 6.283);
    const x = cx + Math.cos(a) * rx * rim(a) * R.range(0.98, 1.14), y = cy + Math.sin(a) * ry * rim(a) * (Math.sin(a) > 0 ? 0.8 : 1.08);
    if (keep && !keep(x, y)) continue;
    const la = Math.atan2(Math.sin(a) * 0.5 + 0.55, Math.cos(a) + R.gauss(0, 0.3));
    const len = R.range(19, 28) * size;
    leaf(ctx, tmp[Math.sin(a) > -0.2 ? 'dark' : 'mid'], x, y, { angle: la, len, width: len * R.range(0.34, 0.44), load: R.range(0.75, 1.15), wet: R.range(0.1, 0.3), t: t0 + (t1 - t0) * R.range(0.6, 0.95), dur: 0.035, bend: R.range(-0.8, 0.8), seed: seed * 223 + leafNo });
  }
  const caps = { pale: 0.5, mid: 1.1, dark: 3.3 - 0.5 * open, moss: 1.0 };
  for (const k of ['pale', 'mid', 'dark', 'moss']) {
    softCap(ctx, tmp[k], caps[k] * strength, seed + 31);
    mergeInto(sheets[k], tmp[k]);
  }
  // wet ground of the mass: two or three small ragged pools, never an oval
  const blot = (target, x, y, ax, ay, dens, n2) => {
    if (keep && !keep(x, y)) return;
    const poly = Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * 6.283, j = R.range(0.3, 1.45); return [x + Math.cos(a) * ax * j, y + Math.sin(a) * ay * j]; });
    washPoly(target, poly, { density: dens, edge: 'soft', spread: 0.34, bloom: 0.9, layers: 18, t0, t1: t0 + (t1 - t0) * 0.6, seed: seed * 17 + n2, origin: { x: origin[0], y: origin[1] } });
  };
  blot(sheets.wash, cx + rx * 0.18, cy + ry * 0.2, rx * 0.46, ry * 0.42, 0.24 * strength * (1 - 0.45 * open), 1);
  blot(sheets.wash, cx - rx * 0.3, cy + ry * 0.05, rx * 0.32, ry * 0.34, 0.14 * strength, 2);
  blot(sheets.green, cx - rx * 0.1, cy - ry * 0.05, rx * 0.6, ry * 0.55, 0.22, 3);
  return tufts;
}

/** Short elbowed twig: 2–3 straight-ish segments with a knuckle. pts = [[x,y]..] */
export function twig(ctx, sheet, pts, { width = 5, load = 0.95, t0 = 0, t1 = 1, seed = 1 } = {}) {
  ctx.stroke(sheet, pts.map(([x, y], i) => ({ x, y, w: i === 0 ? 1.15 : i === pts.length - 1 ? 0.75 : 1 })), {
    width, load, wet: 0.3, dryOut: 0.8, wobble: 1, pressure: 'press', pool: 0.6, t0, t1, seed,
  });
}

/** Twigs reaching from the limb end into a mass: elbowed, forked, mostly to be hidden by leaves. */
export function fan(ctx, sheet, from, m, { seed = 1, t0 = 0, t1 = 1, count = 4, width = 6 } = {}) {
  const R = ctx.rng(seed);
  const [cx, cy, rx, ry] = m;
  for (let i = 0; i < count; i++) {
    const u = ((i + 0.5) / count - 0.5) * 1.5 + R.gauss(0, 0.12);
    const end = [cx + u * rx * 0.8, cy + R.range(-0.4, 0.35) * ry];
    const mid = [from[0] + (end[0] - from[0]) * R.range(0.4, 0.6) + R.gauss(0, 7), from[1] + (end[1] - from[1]) * R.range(0.35, 0.65) + R.range(2, 16)];
    twig(ctx, sheet, [from, mid, end], { width: width * R.range(0.6, 1.1), t0, t1: (t0 + t1) / 2, seed: seed * 20 + i });
    const side = R.chance(0.5) ? 1 : -1;
    twig(ctx, sheet, [mid, [mid[0] + side * R.range(12, 28), mid[1] - R.range(4, 14)], [mid[0] + side * R.range(20, 42), mid[1] - R.range(16, 34)]], { width: width * 0.45, load: 0.8, t0: (t0 + t1) / 2, t1, seed: seed * 20 + i + 10 });
  }
}

/**
 * Snow-down buds: small muted-gold touches just outside the dark, where the gold can read.
 * `dense(x,y)` returns the ink already there; the barest candidates win.
 */
export function buds(ctx, sheet, tips, { seed = 31, count = 30, dense, size = 1 } = {}) {
  const { dab, rng } = ctx;
  const R = rng(seed);
  const ranked = tips.map((p) => {
    // walk outward until the paper is nearly bare
    let { x, y } = p;
    const c = Math.cos(p.dir), s = Math.sin(p.dir);
    for (let k = 0; k < 14 && dense && dense(x, y) > 2.1; k++) { x += c * 3.5; y += s * 3.5; }
    return { ...p, x, y, ink: dense ? dense(x, y) : 0, key: R() };
  }).filter((p) => p.ink < 2.2).sort((a, b) => a.key - b.key);
  const chosen = [];
  for (const p of ranked) {
    if (chosen.length >= count) break;
    if (chosen.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 17 * size)) continue;
    chosen.push(p);
  }
  chosen.sort((a, b) => a.t - b.t).forEach((p, i) => {
    const a = -Math.PI / 2 + Math.cos(p.dir) * 0.6 + R.gauss(0, 0.2);
    const pair = R.chance(0.6) ? 2 : 1;
    for (let j = 0; j < pair; j++) {
      const d = a + (j - 0.5) * (pair - 1) * 0.7, len = R.range(11, 15) * size * (j ? 0.72 : 1);
      dab(sheet, p.x + Math.cos(d) * len * 0.45, p.y + Math.sin(d) * len * 0.45, { angle: d, len, width: len * 0.44, load: R.range(1.2, 1.45), wet: 0.35, t: i / chosen.length, dur: 0.02, seed: seed * 7 + i * 3 + j });
    }
  });
  return chosen.length;
}

/* ------------------------------------------------------------------ rocks */

const inPoly = (poly, x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};

/**
 * Boulder: `poly` = outline from left foot over the top to right foot, `shade` = the shadow plane polygon.
 * Everything outside `shade` stays bare paper (the lit top plane). The foot dissolves.
 */
export function rockShape(ctx, { poly, shade }, { seed = 1 } = {}) {
  const { noise } = ctx;
  const ys = poly.map((p) => p[1]), xs = poly.map((p) => p[0]);
  const top = Math.min(...ys), bot = Math.max(...ys), left = Math.min(...xs), right = Math.max(...xs);
  const fade = (x, y) => noise.smoothstep(bot + 4, bot - (bot - top) * 0.34, y + (noise.fbm(x / 22, y / 22, seed + 5, 3) - 0.5) * 34);
  const jag = (P) => (x, y) => inPoly(P, x + (noise.fbm(x / 11, y / 11, seed, 3) - 0.5) * 8, y + (noise.fbm(x / 11, y / 11, seed + 1, 3) - 0.5) * 8);
  const has = jag(poly), dark = jag(shade);
  // fractional coverage, so that no edge is ever a hard sawtooth
  const soft = (f, r) => (x, y) => (f(x, y) * 2 + f(x - r, y) + f(x + r, y) + f(x, y - r) + f(x, y + r) + f(x - r * 0.7, y - r * 0.7) + f(x + r * 0.7, y + r * 0.7)) / 8;
  return { poly, shade, top, bot, left, right, fade, has, dark, cover: soft(has, 2.6), tone: soft(dark, 3.4), box: { x: left - 8, y: top - 8, w: right - left + 16, h: bot - top + 16 } };
}

export function rockKnock(ctx, sheet, rock, time) {
  ctx.washFn(sheet, rock.box, (x, y) => 0.97 * rock.cover(x, y) * rock.fade(x, y), { time, granulate: 0 });
}

/**
 * Shadow plane: one wet pooled tone, darkest under the plane break and draining toward the foot. The top
 * plane stays bare paper.
 */
export function rockWash(ctx, sheet, rock, { seed = 1, t0 = 0, t1 = 1, density = 1 } = {}) {
  const { washFn, noise } = ctx;
  const { smoothstep, warped } = noise;
  const h = rock.bot - rock.top;
  washFn(sheet, rock.box, (x, y) => {
    const cov = Math.min(rock.cover(x, y), rock.tone(x, y));
    if (cov <= 0) return 0;
    const u = (x - rock.left) / (rock.right - rock.left);
    const v = (y - rock.top) / h;
    const n = warped(x / 46, y / 62, seed + 2, 1.3, 4);
    // under the break (a few units below the lit top) the pigment pools
    const pool = rock.dark(x, y - 13) ? 0 : 0.3;
    const d = (0.58 - 0.34 * smoothstep(0.35, 0.95, v) + pool) * (0.4 + 1.2 * smoothstep(0.34, 0.66, n));
    // the lower left corner of the plane melts into the paper
    const melt = smoothstep(0.25, 0.85, u + (1 - v) * 0.75 + (noise.fbm(x / 30, y / 30, seed + 8, 3) - 0.5) * 0.6);
    return Math.min(0.86, d) * density * rock.fade(x, y) * cov * melt;
  }, { time: { t0, t1, origin: { x: (rock.left + rock.right) / 2, y: rock.top } } });
}

/** Heavy angular contour over the top, the plane break, a few long axe cuts and burnt moss dots. */
export function rockLines(ctx, sheet, rock, { seed = 1, t0 = 0, t1 = 1, load = 1 } = {}) {
  const { stroke, rng } = ctx;
  const R = rng(seed);
  const span = t1 - t0;
  const w = rock.right - rock.left, h = rock.bot - rock.top;
  const scale = Math.min(1.15, Math.max(0.55, w / 190));
  // angular pulls: points are doubled close to each corner so that the spline keeps the facets
  const facets = (pts) => {
    const out = [];
    pts.forEach(([x, y], i) => {
      if (i) {
        const [px, py] = pts[i - 1];
        for (const u of [0.1, 0.5, 0.9]) out.push({ x: px + (x - px) * u + R.gauss(0, u === 0.5 ? 2.4 : 0.5), y: py + (y - py) * u + 2 + R.gauss(0, u === 0.5 ? 2.4 : 0.5), w: R.range(0.65, 1.3) });
      }
    });
    return out;
  };
  const edge = (pts, width, l, wet, k, pressure = 'press', dryOut = 1.3) => stroke(sheet, facets(pts), {
    width: width * scale, load: l * load, wet, dryOut, wobble: 0.6, split: 0.35, pressure, pool: 0.6, t0: t0 + span * k, t1: t0 + span * (k + 0.28), seed: seed * 17 + Math.round(k * 100),
  });
  const P = rock.poly, n = P.length;
  const peak = P.reduce((b, p, i) => (p[1] < P[b][1] ? i : b), 0);
  // two pulls up the lit side, two down the shadow side: each stays loaded, with a gap at the corner
  const half = Math.max(1, Math.ceil(peak / 2));
  edge(P.slice(0, half + 1), 11, 1.05, 0.2, 0, 'press', 0.8);
  if (peak > half) edge(P.slice(half, peak + 1), 9, 1.0, 0.14, 0.06, 'taper', 0.7);
  edge(P.slice(peak, peak + 3), 20, 1.25, 0.38, 0.14, 'press', 0.7);
  if (n - 1 > peak + 2) edge(P.slice(peak + 2, n), 12, 1.05, 0.2, 0.24, 'taper', 0.9);
  const S = rock.shade;
  edge(S.slice(0, 3), 11, 1.15, 0.14, 0.34, 'taper');
  // a second facet line inside the lit top
  edge([[S[1][0] - w * 0.04, S[1][1] - h * 0.02], [S[1][0] - w * 0.16, S[1][1] + h * 0.22], [S[1][0] - w * 0.14, S[1][1] + h * 0.46]], 6, 0.85, 0.08, 0.45, 'taper');
  // axe-cut cun: a few broad side-brush drags falling from the break, in two groups
  for (const [fx, m] of [[0.56, 4], [0.8, 3]]) {
    for (let i = 0; i < m; i++) {
      const x = rock.left + w * (fx + i * 0.045 + R.gauss(0, 0.015));
      let y = rock.top;
      while (y < rock.bot && !rock.dark(x, y)) y += 3;
      y += R.range(4, 16);
      const len = h * R.range(0.22, 0.42);
      stroke(sheet, [{ x, y }, { x: x + len * 0.16, y: y + len * 0.5 }, { x: x + len * 0.2, y: y + len }], {
        width: R.range(11, 21) * scale, load: load * R.range(0.85, 1.2), wet: R.range(0, 0.08), dryOut: 2.4, wobble: 0.6, fuse: 0, pool: 0, pressure: 'press', t0: t0 + span * R.range(0.5, 0.8), t1, seed: seed * 100 + i + Math.round(fx * 90),
      });
    }
  }
  // burnt-ink dian clumps sitting in the joints
  for (let c = 0; c < 2; c++) {
    const [px, py] = c ? S[0] : P[Math.min(n - 2, peak + 1)];
    for (let j = 0; j < 7; j++) {
      const x = px + R.gauss(0, 8), y = py + R.gauss(3, 4), l = R.range(3, 10) * scale;
      stroke(sheet, [{ x: x - l / 2, y }, { x: x + l / 2, y: y + R.gauss(0, 1.5) }], { width: l * 0.68, load: R.range(0.9, 1.35), wet: 0.6, dryOut: 0, pool: 0, fuse: 0.7, pressure: 'swell', t0: t1 - 0.02, t1, seed: seed * 300 + c * 20 + j });
    }
  }
}

/* ------------------------------------------------------------------ old wood */

/** Old tea wood: straight-ish runs that turn at a hard, slightly swollen elbow (the spline is pinned on both sides). */
export function angular(stem, { pin = 10, swell = 1.14, bow = 3.5 } = {}) {
  const out = [stem[0]];
  // the hand never rules a line: each run is bent a little off true, alternately
  const mid = (a, b, i) => {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (i % 2 ? -1 : 1) * Math.min(bow, d * 0.06);
    if (d > 44) out.push([(a[0] + b[0]) / 2 - ((b[1] - a[1]) / d) * k, (a[1] + b[1]) / 2 + ((b[0] - a[0]) / d) * k, ((a[2] + b[2]) / 2) * 0.96]);
  };
  for (let i = 1; i < stem.length - 1; i++) {
    mid(stem[i - 1], stem[i], i);
    const [x, y, r] = stem[i];
    const near = (q) => {
      const d = Math.hypot(q[0] - x, q[1] - y) || 1, k = Math.min(pin, d * 0.3) / d;
      return [x + (q[0] - x) * k, y + (q[1] - y) * k, r + (q[2] - r) * k];
    };
    out.push(near(stem[i - 1]), [x, y, r * swell], near(stem[i + 1]));
  }
  mid(stem.at(-2), stem.at(-1), stem.length - 1);
  out.push(stem.at(-1));
  return out;
}

/** Contour runs that break at every elbow: `shadow` on each straight run, `lit` on part of every other one. */
export function elbowRuns(stem, { gap = 6, lit: first = 0 } = {}) {
  const at = [0];
  for (let i = 1; i < stem.length; i++) at.push(at[i - 1] + Math.hypot(stem[i][0] - stem[i - 1][0], stem[i][1] - stem[i - 1][1]));
  const len = at.at(-1), g = gap / len, shadow = [], lit = [];
  for (let i = 0; i < stem.length - 1; i++) {
    const a = at[i] / len, b = at[i + 1] / len;
    shadow.push([Math.min(a + g * (i ? 1 : 0.3), b), Math.max(b - g, a)]);
    if (i % 2 === first) lit.push([a + (b - a) * 0.16, b - (b - a) * 0.1]);
  }
  return { shadow, lit };
}
