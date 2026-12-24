/**
 * Shared hand for the ten craft vignettes: one canvas, one ground line, light from the upper left.
 * World units: 270 x 225 (= 360 x 300 css px, the scale of the shop illustrations).
 */
import { sheetAt, mark, softFill, arc } from '../motifs/figure.mjs';
import { leaf as teaLeaf } from '../motifs/tealeaf.mjs';
import { blur } from '../core/geom.mjs';
import { ctx } from '../shop/ctx.mjs';

export { ctx, arc };
export const W = 270, H = 225, PPU = 4;
/** The ground every still life stands on. */
export const GY = 182;
export const P = Math.PI;
export const { smoothstep, fbm, clamp } = ctx.noise;

/** A picture under construction: sheets are laid back to front in the order they are asked for. */
export function studio() {
  const sprites = [];
  const sheet = (tint = 'ink', blend) => {
    const s = sheetAt(ctx, { x: 0, y: 0, w: W, h: H }, PPU);
    sprites.push({ sheet: s, tint, ...(blend ? { blend } : {}) });
    return s;
  };
  /** paper laid back over what stands behind */
  const knock = (poly, d = 0.97, feather = 0.7) => {
    const k = sheet('paper', 'knock');
    softFill(ctx, k, poly, { d, feather });
    return k;
  };
  return { sprites, sheet, knock };
}

/** One brush mark: pts [[x,y,width]...]. */
export const m = (s, pts, o = {}) => mark(ctx, s, pts, { wet: 0.2, dry: 1.3, wobble: 0.65, load: 0.85, pool: 0, ...o });
export const wash = (s, poly, o) => ctx.washPoly(s, poly, { spread: 0.14, bloom: 1, granulate: 2.2, ...o });

/** Part of an ellipse as a brush path; `w(u)` gives the width along it. */
export function sweep(cx, cy, rx, ry, a0, a1, w, n = 12, seed = 3, jit = 0.015) {
  return arc(cx, cy, rx, ry, a0, a1, n, jit, seed).map(([x, y], i) => [x, y, typeof w === 'function' ? w(i / n) : w]);
}
export const oval = (cx, cy, rx, ry, n = 18, jit = 0.02, seed = 2) => arc(cx, cy, rx, ry, 0, P * 2 * (1 - 1 / n), n - 1, jit, seed);

/** Lay `src` over `dst`, leaving a hair of bare paper round it. Both are full-canvas sheets or chips. */
export function over(dst, src, { gap = 0.9, k = 0.85, cut = [] } = {}) {
  const dx = src.px0 - dst.px0, dy = src.py0 - dst.py0;
  if (gap > 0) {
    const cov = new Float32Array(src.W * src.H);
    for (let i = 0; i < cov.length; i++) cov[i] = Math.min(1, src.ink[i] * 2.2);
    const soft = blur(cov, src.W, src.H, gap * src.ppu);
    for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= dst.W || Y >= dst.H) continue;
      const keep = 1 - k * Math.min(1, soft[y * src.W + x] * 2.4);
      dst.ink[Y * dst.W + X] *= keep;
      for (const o of cut) o.ink[Y * o.W + X] *= keep;
    }
  }
  for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
    const X = x + dx, Y = y + dy, i = y * src.W + x;
    if (src.ink[i] > 0 && X >= 0 && Y >= 0 && X < dst.W && Y < dst.H) dst.deposit(Y * dst.W + X, src.ink[i], 0);
  }
}
export const chip = (x, y, r) => sheetAt(ctx, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, PPU);

/** A fresh leaf: one press and lift; (x,y) is the stalk end. */
export function blade(dst, x, y, angle, len, { wid = len * 0.44, ink = 1.3, seed = 1, rib = true, dry = 0.3, gap = 0.8, bend, soft = 0, cut = [] } = {}) {
  const c = chip(x + Math.cos(angle) * len * 0.5, y + Math.sin(angle) * len * 0.5, len * 0.75 + wid + 4);
  teaLeaf(c, { x, y, angle, len, wid, ink, seed, rib, dry, soft, ...(bend === undefined ? {} : { bend }) });
  over(dst, c, { gap, cut: cut.filter((o) => o !== dst) });
}

/** Centre line of a twisted leaf. */
export function spine(x, y, angle, len, curl, kink = 0, n = 7) {
  const pts = [[0, 0]];
  for (let i = 1; i < n; i++) {
    const s = (i - 0.5) / (n - 1), h = angle + curl * (s - 0.5) * (0.5 + s) + kink * Math.sin(s * P * 2.3);
    pts.push([pts[i - 1][0] + (Math.cos(h) * len) / (n - 1), pts[i - 1][1] + (Math.sin(h) * len) / (n - 1)]);
  }
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  return pts.map(([px, py]) => [x + px - mx, y + py - my]);
}
/** A rolled / twisted leaf: one curled pull. */
export function twist(dst, x, y, angle, len, width, { curl = 1.6, kink = 0.3, seed = 1, load = 0.95, gap = 0.6, wet = 0.24, dry = 0.9, cut = [] } = {}) {
  const c = chip(x, y, len + 6);
  const w = (u) => 0.34 + 0.66 * Math.pow(Math.sin(P * (0.12 + 0.8 * u)), 1.2);
  const pts = spine(x, y, angle, len, curl, kink, 8);
  m(c, pts.map(([px, py], i) => [px, py, width * w(i / (pts.length - 1))]), { wet, dry, wobble: 0.5, load, tipIn: 0.8, tipOut: 0.3, seed });
  over(dst, c, { gap, k: 0.75, cut: cut.filter((o) => o !== dst) });
}

/** A wisp of steam from (x,y0) up to y1: a soft torn ribbon that thins into the paper. */
export function wisp(s, x, y0, y1, { amp = 9, wid = 7, d = 0.2, lean = 0, seed = 1, phase = 0 } = {}) {
  const h = y0 - y1;
  const cx = (u) => x + lean * u + Math.sin(u * P * 2.1 + phase) * amp * (0.3 + u);
  const pts = [0.04, 0.22, 0.42, 0.62, 0.82].map((u, i) => [cx(u) - wid * 0.35, y0 - h * u, wid * [0.25, 0.75, 0.55, 0.8, 0.3][i]]);
  m(s, pts, { wet: 0.12, dry: 2.4, split: 0.7, wobble: 0.9, load: d * 1.25, seed: seed + 9, tipIn: 0.4, tipOut: 0.2 });
  ctx.washFn(s, { x: x - 45, y: y1 - 4, w: 90, h: h + 8 }, (px, py) => {
    const u = (y0 - py) / h;
    if (u < 0 || u > 1) return 0;
    const ww = wid * (0.45 + 1.1 * u) * (0.7 + 0.7 * fbm(py / 13, seed, 4, 3));
    const q = (px - cx(u) + (fbm(px / 9, py / 14, seed + 2, 4) - 0.5) * ww * 1.9) / ww;
    const body = Math.exp(-q * q * 1.6) + 0.45 * Math.exp(-(((q - 0.75) / 0.22) ** 2));
    return d * body * smoothstep(0, 0.18, u) * Math.pow(1 - u, 0.8) * (0.45 + 1.1 * fbm(px / 7, py / 11, seed + 5, 4));
  }, { seed, granulate: 1.2 });
}

/** The ground: a breath of stone and three dry side-brush drags. Same height in all ten. */
export function ground(st, x0, x1, seed = 1) {
  const w = x1 - x0, X = (u) => x0 + w * u, Y = GY;
  const tone = st.sheet(), line = st.sheet();
  const ends = (x, y) => smoothstep(x0 - 5, x0 + w * 0.18, x + (fbm(x / 12, y / 6, seed, 3) - 0.5) * 26) * smoothstep(x1 + 5, x1 - w * 0.18, x + (fbm(x / 11, y / 6, seed + 1, 3) - 0.5) * 26);
  wash(tone, [[X(0.05), Y + 2], [X(0.22), Y - 4], [X(0.45), Y], [X(0.68), Y - 5], [X(0.95), Y - 1], [X(0.86), Y + 9], [X(0.6), Y + 12], [X(0.38), Y + 16], [X(0.16), Y + 10]], {
    density: 0.27, edge: 'soft', spread: 0.3, bloom: 1.3, granulate: 3, seed: seed * 7 + 1, grad: (x, y) => ends(x, y) * (1.3 - 1.0 * smoothstep(Y + 4, Y + 17, y)),
  });
  const d = (pts, o) => m(line, pts, { wet: 0.22, dry: 1.7, split: 0.35, wobble: 0.8, tipIn: 0.8, tipOut: 0.4, ...o });
  d([[X(0.03), Y + 5, 1.4], [X(0.13), Y + 9, 5.6], [X(0.27), Y + 10, 3.6], [X(0.44), Y + 9, 0.8]], { load: 0.8, seed: seed * 7 + 2 });
  d([[X(0.53), Y + 12.5, 0.9], [X(0.63), Y + 13.5, 3], [X(0.73), Y + 11.5, 0.8]], { load: 0.56, seed: seed * 7 + 3 });
  d([[X(0.7), Y + 8.5, 1.4], [X(0.84), Y + 8, 6], [X(0.93), Y + 5.5, 4], [X(1), Y - 1, 0.9]], { load: 0.78, seed: seed * 7 + 4 });
  ctx.spatter(line, X(0.88), Y + 9, { radius: 4.5, count: 5, size: 0.9, load: 0.6, seed: seed * 7 + 5 });
  tone.mask((x, y) => ends(x, y) * smoothstep(Y + 22, Y + 13, y + (fbm(x / 9, y / 5, seed + 2, 3) - 0.5) * 8));
}

/**
 * A round bamboo tray (nong) seen from a little above: paper laid over what is behind, a thin patchy floor, a few
 * pulls for the weave, a broken far edge, a loaded front lip and the shallow wall under it.
 */
export function tray(st, cx, cy, rx, ry, { depth = 9, seed = 1, floor = 0.17, lip = 8, spread = 0.05 } = {}) {
  const lower = sweep(cx, cy + depth, rx - 3, ry, 0, P, 1, 12).map(([x, y]) => [x, y]);
  const upper = sweep(cx, cy, rx, ry, P, P * 2, 1, 12).map(([x, y]) => [x, y]);
  st.knock([...upper, ...lower], 0.98, 0.6);
  const tone = st.sheet('#6E5A36');
  wash(tone, oval(cx, cy, rx - 2, ry - 1.5), { density: floor, spread, bloom: 1.1, granulate: 2.6, seed, grad: (x, y) => 0.55 + 0.95 * smoothstep(cx - rx * 0.6, cx + rx * 0.9, x + (fbm(x / 14, y / 9, seed, 3) - 0.5) * 30) });
  wash(tone, [...lower, ...sweep(cx, cy, rx, ry, 0, P, 1, 12).map(([x, y]) => [x, y]).reverse()], { density: floor + 0.24, spread, seed: seed + 1, grad: (x) => 0.7 + 0.6 * smoothstep(cx - rx, cx + rx, x) });
  const line = st.sheet();
  // the weave: rhythm and gaps, never strand by strand
  [[-0.52, 0.34, 0.7], [-0.34, 0.5, 1], [-0.16, 0.6, 0.8], [0.3, -0.56, 0.9], [0.48, -0.42, 0.7]].forEach(([u, v, k], i) => {
    const x = cx + u * rx, y = cy + v * ry, d = u < 0 ? 1 : -1;
    m(line, [[x - 9 * k * d, y + 5 * k, 1], [x, y, 1.8], [x + 10 * k * d, y - 5.6 * k, 0.6]], { load: 0.36, dry: 2.2, split: 0.5, seed: seed + 20 + i });
  });
  m(line, sweep(cx, cy, rx, ry, P * 1.02, P * 1.56, (u) => 2 + lip * 0.3 * Math.sin(P * u), 10, seed), { load: 0.8, dry: 1.5, split: 0.3, seed: seed + 2 });
  m(line, sweep(cx, cy, rx, ry, P * 1.63, P * 1.99, (u) => 3 - 1.4 * u, 7, seed), { load: 0.62, dry: 2, split: 0.5, seed: seed + 3 });
  m(line, sweep(cx, cy, rx - 4, ry - 2.6, P * 1.14, P * 1.86, 1.4, 10, seed), { load: 0.4, dry: 2.4, seed: seed + 4 });
  m(line, sweep(cx, cy, rx, ry, P * 1.04, P * -0.03, (u) => 2.4 + lip * 0.75 * Math.sin(P * (0.08 + 0.84 * u)) ** 1.6, 15, seed), { load: 1.06, wet: 0.36, dry: 0.9, split: 0.2, pool: 0.3, seed: seed + 5, tipOut: 0.3 });
  m(line, sweep(cx, cy + depth, rx - 4, ry, P * 0.93, P * 0.1, (u) => 1.6 + 2.6 * Math.sin(P * u), 12, seed), { load: 0.68, dry: 1.9, split: 0.4, seed: seed + 6 });
  m(line, [[cx - rx + 0.5, cy + 1, 3], [cx - rx + 3, cy + depth * 0.8, 3.4], [cx - rx + 8, cy + depth + 2, 1]], { load: 0.8, seed: seed + 7 });
  m(line, [[cx + rx - 0.5, cy + 1, 3.6], [cx + rx - 3, cy + depth * 0.8, 3.8], [cx + rx - 9, cy + depth + 2, 1]], { load: 0.95, seed: seed + 8 });
}

/**
 * Leaves heaped over an ellipse, back to front; each one hides what it lies on. `inks` [[sheet, share]...].
 */
export function pile(inks, { cx, cy, rx, ry, n, len = [12, 19], fat = [0.28, 0.46], ink = [1.1, 2.2], peak = 0, seed = 1, gap = 0.8, spread = 1 }) {
  const R = ctx.rng(seed), all = inks.map(([s]) => s), total = inks.reduce((a, [, k]) => a + k, 0);
  const spots = [];
  for (let i = 0; i < n; i++) {
    const a = R.range(0, P * 2), d = Math.pow(R(), 0.55), u = Math.cos(a) * d;
    spots.push([cx + u * rx, cy + Math.sin(a) * d * ry - (1 - u * u) * R() * peak]);
  }
  spots.sort((a, b) => a[1] - b[1]).forEach(([x, y], i) => {
    let pick = R() * total, s = inks[0][0];
    for (const [sh, k] of inks) { if ((pick -= k) <= 0) { s = sh; break; } }
    const a = R.range(-1, 1) * spread + (R.chance(0.5) ? P : 0), l = R.range(...len);
    blade(s, x - Math.cos(a) * l * 0.5, y - Math.sin(a) * l * 0.5, a, l, { ink: R.range(...ink), seed: seed * 31 + i, wid: l * R.range(...fat), bend: R.range(-0.28, 0.28), dry: R.range(0.15, 0.7), rib: R.chance(0.45), cut: all, gap });
  });
}

/** A young shoot: a short stem, two leaves opening and the bud between them. (x,y) foot of the stem. */
export function shoot(dst, stem, x, y, angle, size, { seed = 1, cut = [], ink = 1.5 } = {}) {
  const c = Math.cos(angle), s = Math.sin(angle), at = (d) => [x + c * d, y + s * d];
  const [jx, jy] = at(size * 0.42);
  m(stem, [[x, y, size * 0.07], [...at(size * 0.22), size * 0.08], [jx, jy, size * 0.05]], { load: 0.85, wet: 0.3, dry: 0.5, seed });
  blade(dst, jx, jy, angle - 0.82, size * 0.82, { seed: seed + 1, ink, wid: size * 0.34, bend: 0.14, cut, dry: 0.3 });
  blade(dst, jx, jy, angle + 0.78, size * 0.7, { seed: seed + 2, ink: ink * 0.85, wid: size * 0.3, bend: -0.15, cut, dry: 0.4 });
  blade(dst, jx, jy, angle + 0.02, size * 0.62, { seed: seed + 3, ink: ink * 0.7, wid: size * 0.14, bend: 0.06, cut, dry: 0.2, rib: false });
}
