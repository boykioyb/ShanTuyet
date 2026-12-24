/** Hồng trà quýt: wild tangerines of Hoàng Liên Sơn, hollowed, filled with black tea, dried seven days in sun and dew. */
import { studio, m, wash, sweep, oval, blade, twist, tray, ground, ctx, P, smoothstep, fbm } from './parts.mjs';

const ORANGE = '#A9561A', DEEP = '#6A3510';
const xy = (pts) => pts.map(([x, y]) => [x, y]);

/** Pitted skin: a scatter of small uneven dots, thicker on the shaded side. */
export function pits(st, tint, cx, cy, rx, ry, n, seed, size = 0.75) {
  const s = st.sheet(tint), R = ctx.rng(seed);
  for (let i = 0; i < n; i++) {
    const a = R.range(0, P * 2), d = Math.sqrt(R()), x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
    if ((x - cx) / rx + (y - cy) / ry < -0.35 && R.chance(0.75)) continue;
    ctx.spatter(s, x, y, { radius: 0.5, count: 1, size: R.range(size * 0.6, size * 1.5), load: R.range(0.5, 0.95), seed: seed * 101 + i });
  }
}

/** A whole tangerine, a little flattened. */
function fruit(st, cx, cy, r, seed) {
  const ry = r * 0.86;
  const body = oval(cx, cy, r, ry, 18, 0.035, seed);
  st.knock(body, 0.98, 0.5);
  const skin = st.sheet(ORANGE);
  wash(skin, body, { density: 0.77, spread: 0.035, bloom: 1.3, granulate: 2.4, seed, grad: (x, y) => 0.3 + 1.05 * smoothstep(-r * 0.8, r * 0.9, (x - cx) * 0.7 + (y - cy) * 0.8 + (fbm(x / 7, y / 7, seed, 3) - 0.5) * r) });
  pits(st, DEEP, cx, cy, r - 3, ry - 3, Math.round(r * 2.2), seed + 1);
  const l = st.sheet();
  m(l, sweep(cx, cy, r, ry, P * -0.12, P * 0.72, (u) => 1.6 + r * 0.17 * Math.sin(P * u), 12, seed), { load: 1.02, wet: 0.32, dry: 1, seed: seed + 2, tipOut: 0.3 });
  m(l, sweep(cx, cy, r, ry, P * 0.86, P * 1.4, (u) => 1 + 1.8 * Math.sin(P * u), 9, seed), { load: 0.66, dry: 1.9, split: 0.4, seed: seed + 3 });
  m(l, sweep(cx, cy, r, ry, P * 1.56, P * 1.82, 1.6, 6, seed), { load: 0.5, dry: 1.8, seed: seed + 4 });
  m(l, [[cx - 4, cy - ry + 3, 1], [cx + 1, cy - ry + 1, 4], [cx + 5, cy - ry + 3.5, 1.2]], { load: 1, wet: 0.4, dry: 0.4, seed: seed + 5 });
}

/**
 * A hollowed shell: thick rough peel, pale pith round the mouth. (cx,cy) centre of the mouth, rx its half width,
 * `h` the depth of the cup below it.
 */
function shell(st, cx, cy, rx, h, seed, { inside = true, bump = 0.03 } = {}) {
  const ry = rx * 0.34;
  const lower = [[cx + rx, cy], [cx + rx * 0.97, cy + h * 0.42], [cx + rx * 0.72, cy + h * 0.82], [cx + rx * 0.3, cy + h], [cx - rx * 0.3, cy + h], [cx - rx * 0.72, cy + h * 0.82], [cx - rx * 0.97, cy + h * 0.42], [cx - rx, cy]].map(([x, y], i) => [x + (fbm(i * 1.7, seed, 3, 3) - 0.5) * rx * bump * 2.4, y + (fbm(i * 1.3, seed + 9, 4, 3) - 0.5) * rx * bump * 2.4]);
  const body = [...xy(sweep(cx, cy, rx, ry, P, P * 2, 1, 12, seed, 0.03)), ...lower];
  st.knock(body, 0.98, 0.5);
  const skin = st.sheet(ORANGE);
  wash(skin, body, { density: 0.77, spread: 0.035, bloom: 1.3, granulate: 2.4, seed, grad: (x, y) => 0.32 + 1.05 * smoothstep(-rx * 0.8, rx * 0.95, (x - cx) * 0.8 + (y - cy - h * 0.4) * 0.8 + (fbm(x / 8, y / 8, seed, 3) - 0.5) * rx * 0.8) });
  pits(st, DEEP, cx, cy + h * 0.55, rx - 5, h * 0.36, Math.round(rx * 1.6), seed + 1);
  // the mouth: pith as bare paper with a breath of cream, the hollow dusky inside it
  const lip = oval(cx, cy, rx - 1.5, ry - 1, 18, 0.04, seed);
  st.knock(lip, 0.94, 0.5);
  const pith = st.sheet('#C9A66A');
  wash(pith, lip, { density: 0.4, spread: 0.04, seed: seed + 2 });
  if (inside) {
    const hole = oval(cx + 0.5, cy + 1.2, rx - 7, ry - 4, 16, 0.06, seed + 1);
    st.knock(hole, 0.85, 0.6);
    const dusk = st.sheet('#6A3A18');
    wash(dusk, hole, { density: 0.72, spread: 0.06, bloom: 1.2, seed: seed + 3, grad: (x, y) => 1.3 - 0.75 * smoothstep(cy - ry, cy + ry, y) });
  }
  const l = st.sheet();
  m(l, sweep(cx, cy, rx, ry, P * 1.02, P * 1.98, (u) => 1.4 + 1.8 * Math.sin(P * u), 12, seed), { load: 0.74, dry: 1.6, split: 0.3, seed: seed + 4 });
  m(l, sweep(cx, cy, rx, ry, P * 0.99, P * 0.01, (u) => (inside ? 2 + 3.2 * Math.sin(P * u) : 1.4 + 1.8 * Math.sin(P * u)), 14, seed), { load: inside ? 1.02 : 0.86, wet: 0.32, dry: 0.9, seed: seed + 5 });
  m(l, [[cx + rx, cy + 1, 3], [cx + rx * 0.95, cy + h * 0.5, 6.4], [cx + rx * 0.62, cy + h * 0.9, 5], [cx + rx * 0.05, cy + h + 1, 1.4]], { load: 1.04, wet: 0.3, dry: 1.1, split: 0.2, seed: seed + 6 });
  m(l, [[cx - rx, cy + 1, 2], [cx - rx * 0.93, cy + h * 0.5, 3.2], [cx - rx * 0.6, cy + h * 0.9, 1]], { load: 0.66, dry: 1.8, split: 0.45, seed: seed + 7 });
}

/** A cut-off lid: a shallow cap of peel resting on its cut face, or leaning by `tilt`. */
function lid(st, cx, cy, rx, seed, tilt = 0) {
  const ca = Math.cos(tilt), sa = Math.sin(tilt), T = (x, y) => [cx + x * ca - y * sa, cy + x * sa + y * ca];
  const h = rx * 0.66, ry = rx * 0.3;
  const top = Array.from({ length: 11 }, (_, i) => { const a = P + (P * i) / 10; return T(Math.cos(a) * rx, Math.sin(a) * h); });
  const bot = Array.from({ length: 9 }, (_, i) => { const a = (P * (i + 1)) / 10; return T(Math.cos(a) * rx, Math.sin(a) * ry); });
  const body = [...top, ...bot];
  st.knock(body, 0.98, 0.5);
  const skin = st.sheet(ORANGE);
  wash(skin, body, { density: 0.75, spread: 0.03, bloom: 1.3, granulate: 2.4, seed, grad: (x, y) => 0.35 + 1.0 * smoothstep(-rx, rx, (x - cx) * 0.8 + (y - cy)) });
  pits(st, DEEP, cx, cy - h * 0.3, rx * 0.66, h * 0.4, Math.round(rx), seed + 1, 0.7);
  const l = st.sheet();
  const path = (pts, w) => pts.map(([x, y], i) => [x, y, w(i / (pts.length - 1))]);
  m(l, path(top.slice(4), (u) => 1.4 + 3.4 * Math.sin(P * u * 0.9 + 0.2)), { load: 1.02, wet: 0.3, dry: 1, seed: seed + 2 });
  m(l, path(top.slice(0, 4), () => 1.8), { load: 0.62, dry: 1.8, seed: seed + 3 });
  m(l, path([T(-rx, 0), ...[...bot].reverse(), T(rx, 0)], (u) => 1.4 + 2 * Math.sin(P * u)), { load: 0.94, dry: 1, seed: seed + 4 });
  const [sx, sy] = T(0, -h);
  m(l, [[sx - 3.5, sy + 1.5, 1], [sx + 0.5, sy - 0.5, 4.4], [sx + 4, sy + 2, 1.2]], { load: 1.05, wet: 0.4, dry: 0.4, seed: seed + 5 });
}

/** A tangerine leaf: dark, glossy, a narrow pointed press. */
const leafAt = (st, x, y, a, len, seed, tint = '#3D4A2B') => blade(st.sheet(tint), x, y, a, len, { wid: len * 0.42, ink: 1.9, seed, bend: seed % 2 ? 0.13 : -0.12, dry: 0.25 });

export function quyt() {
  const st = studio();
  ground(st, 36, 240, 111);
  // a short cut twig lying on the ground, its cut end to the left, the two fruits still on it to the right
  const tw = st.sheet();
  const t = (pts, seed, load = 1) => m(tw, pts, { load, wet: 0.34, dry: 0.5, split: 0.1, seed, tipIn: 0.95, tipOut: 0.7 });
  t([[47, 172, 7], [62, 152, 6], [88, 139, 5]], 1101);
  t([[84, 140, 5.2], [112, 134, 4.6], [140, 126, 4], [160, 116, 3]], 1102);
  t([[156, 118, 3], [176, 112, 2.6], [196, 122, 2.4]], 1103);
  t([[76, 144, 3], [70, 128, 2.4], [69, 120, 2]], 1104, 0.9);
  t([[112, 133, 3], [110, 118, 2.4], [110, 110, 2]], 1105, 0.9);
  [[69, 121, -2.45, 29], [70, 120, -1.15, 30], [110, 111, -2.15, 30], [111, 111, -0.7, 29], [158, 117, -1.75, 27], [58, 158, -2.75, 24], [176, 112, -0.55, 30]].forEach(([x, y, a, l], i) => leafAt(st, x, y, a, l, 1110 + i, i % 3 === 2 ? '#56643B' : '#3D4A2B'));
  fruit(st, 157, 140, 26, 1120);
  fruit(st, 200, 147, 24, 1130);
  // two shells in front, no wider than the fruit, their lids beside them
  shell(st, 104, 158, 24, 27, 1140);
  shell(st, 164, 160, 23, 26, 1150);
  lid(st, 66, 181, 18, 1160);
  lid(st, 210, 181, 18, 1170, 0.2);
  return st.sprites;
}

/** Twisted dry black tea over an ellipse, heaped by `peak`. */
export function blackTea(st, cx, cy, rx, ry, peak, n, seed, len = [13, 22]) {
  const bed = st.sheet('#3A2416');
  wash(bed, [[cx - rx, cy + 1], [cx - rx * 0.5, cy - peak * 0.7], [cx, cy - peak], [cx + rx * 0.55, cy - peak * 0.66], [cx + rx, cy + 1], [cx + rx * 0.45, cy + ry], [cx - rx * 0.45, cy + ry]], { density: 0.82, spread: 0.08, bloom: 1.3, seed });
  const a = st.sheet(), b = st.sheet('#4A2A18'), c = st.sheet('#8A5A24'), R = ctx.rng(seed);
  for (let i = 0; i < n; i++) {
    const u = R.range(-1, 1), y = cy + ry * 0.7 - R() * (peak + ry * 1.4) * (1 - u * u * 0.8);
    twist(i % 9 === 4 ? c : i % 2 ? a : b, cx + u * rx * 0.94, y, R.range(-1.2, 1.2) + (R.chance(0.5) ? P : 0), R.range(...len), R.range(2, 3.6), { curl: R.range(0.8, 2.6) * (R.chance(0.5) ? 1 : -1), seed: seed * 5 + i, load: R.range(0.75, 1.1), cut: [a, b, c], gap: 0.65 });
  }
}

export function vaotra() {
  const st = studio();
  ground(st, 36, 240, 121);
  // the little tray and its heap, behind and to the right
  tray(st, 192, 165, 48, 17, { depth: 8, seed: 1200, lip: 7 });
  blackTea(st, 192, 165, 33, 9, 22, 84, 1210);
  // the shell, filled to the brim
  shell(st, 99, 122, 50, 60, 1220, { inside: false, bump: 0.07 });
  pits(st, DEEP, 99, 158, 40, 20, 70, 1225, 1);
  blackTea(st, 99, 120, 36, 10, 26, 130, 1230, [13, 21]);
  lid(st, 150, 165, 29, 1250, 0.62);
  const loose = st.sheet('#3A2416');
  [[52, 186, 0.3], [178, 190, -0.5], [236, 184, 1], [166, 187, 2.6]].forEach(([x, y, a], i) => twist(loose, x, y, a, 12, 3.6, { curl: 1.8, seed: 1260 + i }));
  return st.sprites;
}

/** A small filled tangerine with its lid back on, darkening as it dries. */
function dried(st, cx, cy, r, seed) {
  const ry = r * 0.86;
  const body = oval(cx, cy, r, ry, 16, 0.045, seed);
  st.knock(body, 0.98, 0.4);
  const skin = st.sheet('#66561F');
  wash(skin, body, { density: 0.76, spread: 0.04, bloom: 1.4, granulate: 3, seed, grad: (x, y) => 0.45 + 0.95 * smoothstep(-r, r, (x - cx) * 0.7 + (y - cy) * 0.8) });
  // burnt orange still showing through, in patches on the lit side
  const warm = st.sheet('#B0601F');
  wash(warm, oval(cx - r * 0.26, cy - r * 0.08, r * 0.62, ry * 0.58, 10, 0.25, seed + 1), { density: 0.62, edge: 'soft', spread: 0.34, bloom: 1.5, seed: seed + 1 });
  pits(st, '#4A3A14', cx, cy, r - 2.5, ry - 2.5, Math.round(r * 1.2), seed + 2, 0.55);
  const l = st.sheet();
  // the seam of the lid and its stalk
  m(l, sweep(cx, cy - ry * 0.46, r * 0.8, ry * 0.26, P * 0.98, P * 0.04, (u) => 0.9 + 1.4 * Math.sin(P * u), 9, seed), { load: 0.84, dry: 1, seed: seed + 3 });
  m(l, sweep(cx, cy, r, ry, P * -0.14, P * 0.74, (u) => 1.4 + r * 0.2 * Math.sin(P * u), 11, seed), { load: 1.04, wet: 0.3, dry: 0.9, seed: seed + 4 });
  m(l, sweep(cx, cy, r, ry, P * 0.88, P * 1.72, (u) => 0.9 + 1.5 * Math.sin(P * u), 9, seed), { load: 0.64, dry: 1.8, split: 0.4, seed: seed + 5 });
  m(l, [[cx - 3, cy - ry * 0.82, 1], [cx + 0.5, cy - ry * 0.9, 3.6], [cx + 3.6, cy - ry * 0.78, 1]], { load: 1.05, wet: 0.4, dry: 0.4, seed: seed + 6 });
}

/** Seven days of sun and dew: day on the left, night on the right. */
export function phoisuong() {
  const st = studio();
  const sun = st.sheet('gold');
  const sx = 58, sy = 52, sr = 22;
  ctx.washFn(sun, { x: sx - 30, y: sy - 30, w: 60, h: 60 }, (x, y) => {
    const dx = x - sx, dy = y - sy, r = Math.hypot(dx, dy) + (fbm(x / 8, y / 8, 3, 4) - 0.5) * 3.2;
    const rim = Math.exp(-(((r - sr + 2.5) / 2.6) ** 2)) * smoothstep(-0.2, 1, (-dx + dy) / 30);
    return smoothstep(sr + 2, sr - 2.5, r) * (0.42 + 0.34 * (fbm(x / 11, y / 11, 4, 3) - 0.5)) + rim * 0.3;
  }, { seed: 3 });
  // a little night behind the moon, so the thin crescent reads
  const mx = 212, my = 50;
  const night = st.sheet('mist');
  ctx.washFn(night, { x: mx - 36, y: my - 34, w: 81, h: 72 }, (x, y) => {
    const q = Math.hypot(x - mx - 4, (y - my - 4) * 1.05) / 22 + (fbm(x / 12, y / 12, 8, 4) - 0.5) * 0.95;
    const hollow = smoothstep(27, 10, Math.hypot(x - mx + 9, y - my + 6));
    return 0.36 * smoothstep(1, 0.2, q) * (0.4 + 1.2 * fbm(x / 13, y / 9, 9, 3)) * (1 - 0.8 * hollow);
  }, { seed: 4 });
  const moon = st.sheet('inkSoft');
  m(moon, sweep(mx, my, 18, 18, -P * 0.4, P * 0.74, (u) => 0.5 + 7.6 * Math.sin(P * u) ** 1.7, 18, 2, 0.006), { load: 0.9, wet: 0.36, dry: 0.7, seed: 1301, tipIn: 0.5, tipOut: 0.2 });
  const band = st.sheet('mist');
  ctx.washFn(band, { x: 34, y: 56, w: 204, h: 56 }, (x, y) => {
    const q = Math.hypot((x - 136) / 98, (y - 84 - 5 * Math.sin(x / 26)) / 11) + (fbm(x / 30, y / 8, 11, 4) - 0.5) * 1.1;
    return 0.3 * smoothstep(1, 0.2, q) * (0.3 + 1.4 * fbm(x / 34, y / 6, 12, 4));
  }, { seed: 5 });
  ground(st, 34, 240, 131);
  tray(st, 136, 143, 92, 31, { depth: 10, seed: 1310, lip: 9, spread: 0.012 });
  const shade = st.sheet('inkSoft');
  const spots = [[94, 132, 17], [132, 126, 18], [171, 132, 17], [72, 153, 17], [110, 152, 19], [151, 151, 19], [193, 152, 17], [130, 171, 18], [173, 170, 17]];
  spots.forEach((p) => { p[1] -= 9; });
  spots.forEach(([x, y, r], i) => wash(shade, oval(x + 5, y + r * 0.72, r * 0.95, r * 0.3), { density: 0.3, edge: 'soft', spread: 0.3, seed: 1320 + i }));
  spots.forEach(([x, y, r], i) => dried(st, x, y, r, 1340 + i * 10));
  return st.sprites;
}
