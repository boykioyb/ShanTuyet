/** Ủ chum: the finished black tea rests for months in earthen jars. */
import { studio, m, wash, sweep, oval, tray, twist, ground, ctx, P, smoothstep, fbm } from './parts.mjs';
import { blackTea, pits } from './quyt.mjs';

/**
 * A stoneware jar: wide thick-lipped mouth, high round shoulder, narrow flat foot. `top` is the mouth, `foot` the base;
 * `rx` the half width of the shoulder.
 */
function jar(st, cx, top, foot, rx, seed) {
  const h = foot - top, mr = rx * 0.6, fr = rx * 0.62, Y = (u) => top + h * u;
  const right = [[mr, 0], [mr * 0.98, 0.07], [rx * 0.86, 0.17], [rx, 0.33], [rx * 0.98, 0.5], [rx * 0.86, 0.72], [fr * 1.05, 0.93], [fr, 1]];
  const body = [...right.map(([x, u]) => [cx + x, Y(u)]), [cx, foot + rx * 0.09], ...[...right].reverse().map(([x, u]) => [cx - x, Y(u)])];
  st.knock(body, 0.98, 0.5);
  const clay = st.sheet('#7A5230');
  wash(clay, body, { density: 0.62, spread: 0.02, bloom: 1.5, granulate: 2, seed, origin: { x: cx + rx, y: Y(0.7) },
    grad: (x, y) => 0.3 + 1.15 * smoothstep(-rx * 0.75, rx * 0.95, x - cx + (y - Y(0.55)) * 0.45 + (fbm(x / 13, y / 18, seed, 3) - 0.5) * rx * 0.7) });
  const shade = st.sheet('inkSoft');
  wash(shade, [[cx + rx * 0.45, Y(0.2)], [cx + rx * 0.93, Y(0.36)], [cx + rx * 0.86, Y(0.68)], [cx + fr * 0.85, Y(0.96)], [cx - fr * 0.3, Y(0.99)], [cx + rx * 0.4, Y(0.8)], [cx + rx * 0.62, Y(0.5)]], { density: 0.42, edge: 'soft', spread: 0.18, bloom: 1.2, granulate: 3, seed: seed + 1 });
  pits(st, '#3E2A18', cx, Y(0.56), rx * 0.86, h * 0.36, Math.round(rx * 1.5), seed + 2, 0.7);
  const l = st.sheet();
  const s = (pts, o) => m(l, pts, { load: 0.9, wet: 0.24, dry: 1.4, split: 0.3, ...o });
  // the two flanks, each one pull from the lip over the shoulder down to the foot
  s([[cx + mr, Y(0.06), 3], [cx + rx * 0.88, Y(0.18), rx * 0.13], [cx + rx, Y(0.38), rx * 0.2], [cx + rx * 0.87, Y(0.71), rx * 0.14], [cx + fr, Y(0.99), 2.4]], { seed: seed + 3, load: 1.08, wet: 0.3, dry: 1 });
  s([[cx - mr, Y(0.06), 2], [cx - rx * 0.89, Y(0.19), rx * 0.07], [cx - rx, Y(0.37), rx * 0.08], [cx - rx * 0.86, Y(0.72), rx * 0.06], [cx - fr, Y(0.98), 1.4]], { seed: seed + 4, load: 0.72, dry: 2, split: 0.5 });
  s([[cx - fr, Y(0.985), 2.4], [cx - fr * 0.3, foot + rx * 0.08, 5.4], [cx + fr * 0.4, foot + rx * 0.08, 5], [cx + fr, Y(0.975), 2.4]], { seed: seed + 5, load: 1.02 });
  // the marks of the potter's wheel on the shoulder
  s(sweep(cx, Y(0.24), rx * 0.84, rx * 0.17, P * 0.9, P * 0.3, (u) => 0.8 + 2.4 * Math.sin(P * u), 10, seed), { seed: seed + 6, load: 0.42, dry: 2.4 });
  s(sweep(cx, Y(0.62), rx * 0.92, rx * 0.17, P * 0.62, P * 0.08, (u) => 0.8 + 2.6 * Math.sin(P * u), 9, seed), { seed: seed + 7, load: 0.4, dry: 2.5 });
  return Y;
}

export function uchum() {
  const st = studio();
  const mist = st.sheet('mist');
  ctx.washFn(mist, { x: 34, y: 140, w: 204, h: 54 }, (x, y) => {
    const q = Math.hypot((x - 134) / 100, (y - 170) / 20) + (fbm(x / 32, y / 9, 1401, 4) - 0.5) * 0.9;
    return 0.15 * smoothstep(1, 0.3, q) * (0.3 + 1.4 * fbm(x / 30, y / 8, 1402, 4));
  }, { seed: 1401 });
  ground(st, 36, 240, 141);

  // the smaller jar behind, under an upturned bowl
  jar(st, 180, 100, 171, 37, 1420);
  const lid = [[153, 101], [157, 92], [168, 86], [180, 84.5], [192, 86], [203, 92], [207, 101], [180, 106]];
  st.knock(lid, 0.98, 0.5);
  const lw = st.sheet('#7A5230');
  wash(lw, lid, { density: 0.42, spread: 0.02, seed: 1431, grad: (x) => 0.5 + 1.0 * smoothstep(160, 204, x) });
  const ll = st.sheet();
  m(ll, [[155, 100, 2], [163, 88, 3.4], [182, 84.5, 2.4], [199, 89, 4], [207, 101, 3]], { load: 0.88, dry: 1.4, seed: 1432 });
  m(ll, sweep(180, 100, 28, 6, P * 0.99, P * 0.01, (u) => 2 + 3.4 * Math.sin(P * u), 12, 1433), { load: 1.02, wet: 0.3, dry: 0.9, seed: 1433 });
  m(ll, [[171, 85, 2], [180, 83, 4], [189, 85, 2]], { load: 0.95, wet: 0.35, dry: 0.6, seed: 1434 });

  // the great jar
  const cx = 105, top = 84, rx = 55;
  jar(st, cx, top, 179, rx, 1450);
  // its mouth: a thick rolled lip, then a cloth drawn over it and tied with cord
  const collar = [[cx - 36, top - 1], [cx + 36, top - 1], [cx + 35, top + 9], [cx - 35, top + 9]];
  st.knock(collar, 0.97, 0.6);
  const cloth = [[cx - 48, top + 19], [cx - 36, top + 1], [cx - 35, top - 9], [cx - 20, top - 17], [cx + 2, top - 19], [cx + 24, top - 16], [cx + 36, top - 8], [cx + 38, top + 2], [cx + 50, top + 20], [cx + 35, top + 16], [cx + 23, top + 28], [cx + 8, top + 17], [cx - 6, top + 25], [cx - 20, top + 16], [cx - 34, top + 26]];
  st.knock(cloth, 0.98, 0.5);
  const cw = st.sheet('inkSoft');
  wash(cw, cloth, { density: 0.15, spread: 0.02, bloom: 1.4, granulate: 2.4, seed: 1461, grad: (x, y) => 0.45 + 1.3 * smoothstep(-20, 44, x - cx) + 0.5 * smoothstep(top, top + 14, y) });
  const c = st.sheet();
  const s = (pts, o) => m(c, pts, { load: 0.85, wet: 0.24, dry: 1.3, split: 0.25, ...o });
  s([[cx - 35, top - 1, 1.6], [cx - 33, top - 10, 3.4], [cx - 17, top - 18, 2.4], [cx + 8, top - 19, 3], [cx + 28, top - 15, 4.4], [cx + 37, top - 3, 2]], { seed: 1462 });
  // the skirt of the cloth below the cord, falling in folds
  const skirt = [[cx - 37, top + 2], [cx + 38, top + 2], ...cloth.slice(9)];
  const sk = st.sheet('inkSoft');
  wash(sk, skirt, { density: 0.2, spread: 0.02, bloom: 1.2, seed: 1475, grad: (x) => 0.55 + 1.1 * smoothstep(-20, 46, x - cx) });
  const c2 = st.sheet();
  const h = (pts, o) => m(c2, pts, { load: 0.9, wet: 0.26, dry: 1.1, split: 0.2, ...o });
  h([[cx - 36, top + 3, 2], [cx - 48, top + 19, 4], [cx - 34, top + 26, 2.4], [cx - 20, top + 16, 3.2], [cx - 6, top + 25, 1.8]], { seed: 1463, load: 0.8 });
  h([[cx - 6, top + 25, 1.8], [cx + 8, top + 17, 3.4], [cx + 23, top + 28, 3], [cx + 35, top + 16, 4.4], [cx + 50, top + 20, 3.6], [cx + 39, top + 3, 2.4]], { seed: 1464, load: 1.05 });
  [[-28, -34, 22], [4, 8, 15], [25, 23, 25], [36, 40, 16]].forEach(([a, d, e], i) => h([[cx + a, top + 6, 2.6], [cx + (a + d) / 2 + 1, top + (6 + e) / 2, 1.8], [cx + d, top + e, 0.6]], { seed: 1476 + i, load: 0.55, dry: 1.6 }));
  [[-18, -12, -24, -2], [2, -14, 4, -3], [20, -11, 27, -1]].forEach(([a, b, d, e], i) => s([[cx + a, top + b, 0.6], [cx + (a + d) / 2 + 1, top + (b + e) / 2, 2], [cx + d, top + e, 0.6]], { seed: 1465 + i, load: 0.45, dry: 1.8 }));
  // the cord: two turns, a knot and its ends
  const cord = st.sheet('#4E3418');
  m(cord, sweep(cx, top - 1, 37, 7, P * 0.98, P * 0.02, 3.6, 14, 1470, 0.01), { load: 1.1, wet: 0.4, dry: 0.4, seed: 1470 });
  m(cord, sweep(cx, top + 3.5, 37, 7, P * 0.96, P * 0.04, 2.6, 14, 1471, 0.01), { load: 0.9, dry: 0.8, seed: 1471 });
  m(cord, [[cx - 20, top + 6, 3], [cx - 15, top + 8, 7], [cx - 10, top + 7, 3]], { load: 1.15, wet: 0.45, dry: 0.3, seed: 1472 });
  m(cord, [[cx - 16, top + 9, 2.6], [cx - 21, top + 21, 2.4], [cx - 18, top + 32, 1.2]], { load: 1, dry: 0.8, seed: 1473 });
  m(cord, [[cx - 13, top + 9, 2.4], [cx - 7, top + 18, 2.2], [cx - 8, top + 27, 1]], { load: 0.9, dry: 1, seed: 1474 });

  // a shallow bamboo dish of the tea, and a scoop resting in it
  tray(st, 190, 176, 39, 11.5, { depth: 6, seed: 1480, lip: 6 });
  blackTea(st, 184, 176, 27, 7, 14, 76, 1481, [13, 20]);
  const scoop = [[198, 170], [209, 165], [216, 168], [215, 175], [205, 178], [199, 176]];
  st.knock(scoop, 0.97, 0.5);
  const sw = st.sheet('#8A6A34');
  wash(sw, scoop, { density: 0.45, spread: 0.02, seed: 1482 });
  const sl = st.sheet();
  m(sl, [[199, 171, 1.4], [209, 165.5, 2.6], [217, 169, 3], [214, 176, 3.4], [203, 178.5, 1.6]], { load: 0.95, dry: 0.8, seed: 1483 });
  m(sl, [[213, 168, 3.4], [227, 160, 3], [239, 153, 2]], { load: 0.9, wet: 0.3, dry: 1, seed: 1484 });
  const loose = st.sheet('#3A2416');
  [[154, 189, 0.3], [228, 186, -0.6]].forEach(([x, y, a], i) => twist(loose, x, y, a, 11, 3.2, { curl: 1.8, seed: 1490 + i }));
  return st.sprites;
}
