/** Chapter 2: the earth, the tea seed, its root and first shoot. */
import { SPROUT, SPROUT_LEAVES, BUD } from '../motifs/youngtree.mjs';
import { tuft } from '../motifs/terrain.mjs';
import { leaf } from '../motifs/tealeaf.mjs';
import { wander, rootStroke, rootSystem } from '../motifs/roots.mjs';

export const group = 'seed';

const TAU = Math.PI * 2;
/** The nut, seen close: centre and half axes. */
const SEED = { x: 2300, y: 842, rx: 18, ry: 16.5 };
const P = (a) => a.map(([x, y, w = 1]) => ({ x, y, w }));

/** Collects strokes with absolute group times, so that the sprite's seq preserves them exactly. */
function timed() {
  let lo = 1, hi = 0;
  return {
    span(t0, t1) { lo = Math.min(lo, t0); hi = Math.max(hi, t1); return { t0, t1 }; },
    get seq() { return [lo, hi]; },
  };
}

export async function paint(ctx) {
  const { Sheet, stroke, washPoly, washFn, softMark, spatter, noise, rng, groundY } = ctx;
  const { fbm, warped, smoothstep, clamp } = noise;
  const out = [];
  const add = (grp, id, sheet, o) => out.push({ id, group: `seed.${grp}`, layer: 'main', tint: 'ink', soft: 0.1, sheet, ...o });
  const sheet = (x, y, w, h, ppu = 4) => new Sheet({ x, y, w, h, ppu });

  // ------------------------------------------------------------------ earth
  {
    const R = rng(311);
    const rect = { x: 2000, y: 744, w: 610, h: 256 };
    const box = { x: 2030, y: 764, w: 550, h: 216 };
    /** the ground line, broken by the hand */
    const surf = (x) => groundY(x) + (fbm(x / 21, 0.7, 31, 3) - 0.5) * 9 + (fbm(x / 9, 2.1, 32, 2) - 0.5) * 1.6
      // two low heaps and a hollow, dying out before the ground painter takes over
      - 7 * Math.exp(-(((x - 2203) / 26) ** 2)) - 5 * Math.exp(-(((x - 2402) / 34) ** 2)) + 3 * Math.exp(-(((x - 2348) / 20) ** 2));
    // stones [x, y, rx, ry, tilt]: left bare in the washes, shaded on their undersides
    const STONES = [[2207, 841, 14, 9.5, -0.06], [2391, 858, 11, 8.5, 0.45], [2244, 908, 7, 4.6, 0.3], [2356, 810, 5.5, 3.6, -0.4]];
    const stoneAt = (x, y) => {
      for (const [cx, cy, rx, ry, a] of STONES) {
        const c = Math.cos(a), sn = Math.sin(a), u = ((x - cx) * c + (y - cy) * sn) / rx, v = ((y - cy) * c - (x - cx) * sn) / ry;
        const q = Math.hypot(u, v) + (fbm(x / 6, y / 6, 97, 3) - 0.5) * 0.45;
        if (q < 1.15) return smoothstep(1.15, 0.9, q) * smoothstep(0.75, -0.1, v);
      }
      return 0;
    };
    /** 0 right around the nut (a breath of paler earth lets it read), 1 away from it */
    const clear = (x, y) => smoothstep(1.05, 1.95, Math.hypot((x - SEED.x) / SEED.rx, (y - SEED.y) / SEED.ry) + (fbm(x / 13, y / 13, 55, 3) - 0.5) * 0.9);
    /** the way the shoot takes: kept paler so that it reads through the dark topsoil */
    const way = (x, y) => {
      if (y > 832 || y < 778) return 1;
      let i = 0;
      while (i < 3 && y < SPROUT[i + 1][1]) i++;
      const [ax, ay] = SPROUT[i], [bx, by] = SPROUT[i + 1];
      const cx = ax + (bx - ax) * clamp((ay - y) / (ay - by));
      return 1 - 0.5 * Math.exp(-(((x - cx) / 7.5) ** 2));
    };
    /** outline of the whole body of earth: wide at the top, narrowing and tearing downwards */
    const body = (x, y) => {
      const depth = y - surf(x);
      const n = fbm(x / 58, y / 40, 5, 4) - 0.5, m = fbm(x / 17, y / 13, 9, 3) - 0.5;
      const half = 270 - Math.max(0, depth) * 0.9 - 40 * smoothstep(26, 0, depth);
      const side = Math.abs(x - 2306) + n * 170 + m * 60;
      return smoothstep(-1.5, 2.5, depth + m * 3) * smoothstep(half, half - 120, side) * (1 - smoothstep(868, 962, y + n * 105 + m * 34));
    };

    // the body: one wash, damp under the surface, thinning with depth
    const soil = sheet(rect.x, rect.y, rect.w, rect.h, 3);
    washFn(soil, box, (x, y) => {
      const e = body(x, y);
      if (e <= 0) return 0;
      const depth = y - surf(x);
      const moist = Math.exp(-(((x - SEED.x) / 82) ** 2) - (((y - SEED.y - 6) / 58) ** 2));
      const tone = 0.085 + 0.15 * smoothstep(120, 24, depth + (warped(x / 44, y / 30, 41, 1.2, 4) - 0.5) * 70) + 0.17 * moist;
      // the water moved: mottling inside one body, and a few torn holes low down
      const mott = 0.35 + 1.3 * smoothstep(0.3, 0.72, warped(x / 34, y / 25, 77, 1.3, 5));
      const hole = smoothstep(0.6, 0.69, warped(x / 41, y / 23, 83, 1.1, 4)) * smoothstep(38, 70, depth) * (1 - moist);
      return e * tone * mott * (1 - 0.92 * hole) * (0.3 + 0.7 * clear(x, y)) * way(x, y) * (1 - 0.5 * stoneAt(x, y));
    }, { seed: 312, granulate: 2, time: { t0: 0, t1: 1, origin: { x: SEED.x, y: SEED.y } } });
    add('soil', 'seed-soil-wash', soil, { z: 401, seq: [0, 0.7], soft: 0.2 });

    // topsoil: a second, heavier load dropped into the wet band under the surface
    const damp = sheet(rect.x, rect.y, rect.w, rect.h, 3);
    washFn(damp, box, (x, y) => {
      const depth = y - surf(x);
      if (depth < -2 || depth > 70) return 0;
      const thick = 14 + 30 * smoothstep(0.32, 0.7, fbm(x / 47, 3.3, 45, 3)) + (fbm(x / 13, y / 17, 46, 4) - 0.5) * 38;
      const band = smoothstep(thick + 9, thick - 8, depth) * smoothstep(-1, 3, depth);
      const ends = smoothstep(2052, 2160, x + (fbm(x / 31, y / 19, 47, 3) - 0.5) * 90) * smoothstep(2562, 2450, x + (fbm(x / 29, y / 21, 48, 3) - 0.5) * 90);
      const grain = smoothstep(0.3, 0.75, warped(x / 19, y / 12, 49, 1.4, 4));
      const wet = 0.2 * smoothstep(15, 1, depth + (fbm(x / 9, y / 6, 50, 3) - 0.5) * 16) * smoothstep(0.34, 0.62, fbm(x / 33, 1.9, 51, 3));
      return clamp(band * ends * (0.12 + 0.4 * grain + wet) * way(x, y) * (0.3 + 0.7 * clear(x, y)), 0, 0.66);
    }, { seed: 313, granulate: 2.4, time: { t0: 0, t1: 1, origin: { x: SEED.x, y: 790 } } });
    add('soil', 'seed-soil-damp', damp, { z: 402, seq: [0.12, 0.8], soft: 0.2 });

    // shadows under the stones and a few places where the loaded brush rested
    const pools = sheet(rect.x, rect.y, rect.w, rect.h, 3);
    STONES.forEach(([cx, cy, rx, ry, a], i) => {
      const c = Math.cos(a), sn = Math.sin(a);
      const P0 = (u, v) => [cx + u * rx * c - v * ry * sn, cy + u * rx * sn + v * ry * c];
      // a breath of grey over the whole stone: it sits in the earth, it is not a hole in it
      washPoly(pools, [P0(-1, 0.2), P0(-0.75, -0.6), P0(0, -0.95), P0(0.7, -0.55), P0(1.05, 0.05), P0(0.4, 0.85), P0(-0.55, 0.8)],
        { density: 0.15, seed: 376 + i, spread: 0.12, bloom: 1, granulate: 2, t0: 0.15 + i * 0.1, t1: 0.5 + i * 0.1 });
      washPoly(pools, [P0(-1, 0.15), P0(-0.2, 0.3), P0(0.6, 0.05), P0(1.05, -0.2), P0(1.05, 0.7), P0(0.35, 1.25), P0(-0.6, 1.1)],
        { density: 0.46, seed: 370 + i, edge: 'soft', layers: 16, spread: 0.24, bloom: 0.8, granulate: 2, t0: 0.2 + i * 0.1, t1: 0.6 + i * 0.1 });
    });
    [[2262, 868, 22, 11, 0.2], [2348, 878, 24, 11, 0.17], [2168, 806, 30, 10, 0.2], [2437, 814, 34, 11, 0.18], [2318, 912, 24, 12, 0.13]].forEach(([cx, cy, rx, ry, density], i) => {
      const Q = rng(320 + i);
      washPoly(pools, Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * TAU, m = 1 + Q.gauss(0, 0.34); return [cx + Math.cos(a) * rx * m, cy + Math.sin(a) * ry * m]; }),
        { density, seed: 325 + i, edge: 'soft', layers: 18, spread: 0.4, bloom: 1, granulate: 1.6, t0: 0.1 + i * 0.12, t1: 0.5 + i * 0.1, origin: { x: SEED.x, y: SEED.y }, grad: (x, y) => body(x, y) * clear(x, y) });
    });
    add('soil', 'seed-soil-pools', pools, { z: 403, seq: [0.15, 0.85], soft: 0.2 });

    // the surface: broken pulls running outwards from where the shoot will come up
    const top = sheet(rect.x, rect.y, rect.w, rect.h, 4);
    const run = (x0, x1, width, load, wet, t0, seed, pressure = 'press', lift = 0) => {
      const n = Math.max(3, Math.round(Math.abs(x1 - x0) / 12)), Q = rng(seed);
      stroke(top, Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return { x, y: surf(x) + Q.gauss(0, 0.5) - lift * Math.sin((Math.PI * i) / n), w: Q.range(0.3, 1.5) }; }),
        { width, load, wet, dryOut: wet > 0.3 ? 1.1 : 2.4, wobble: 1, pool: 0.2, split: 0.6, pressure, t0, t1: t0 + 0.2, seed });
    };
    // right side: heavy, then dry, lifting, landing again, gone
    run(2306, 2341, 6.4, 1.05, 0.45, 0, 341);
    run(2334, 2397, 4, 0.85, 0.06, 0.16, 342, 'swell', 2.5);
    run(2414, 2449, 5, 0.9, 0.35, 0.4, 343, 'taper');
    run(2444, 2492, 2.2, 0.55, 0.05, 0.52, 344, 'swell', -2);
    run(2506, 2548, 2.6, 0.4, 0.02, 0.62, 354, 'taper');
    // left side, unequal to the right
    run(2292, 2262, 5, 1.0, 0.3, 0.02, 345, 'taper');
    run(2250, 2200, 3.6, 0.7, 0.08, 0.2, 346, 'swell', 1);
    run(2206, 2164, 3.6, 0.8, 0.06, 0.32, 347, 'swell', 2);
    run(2146, 2104, 3.6, 0.6, 0.08, 0.46, 348, 'taper', 1);
    run(2096, 2056, 2.2, 0.4, 0.02, 0.62, 353, 'taper');
    // a thinner second line, riding low, that ties the broken pulls together
    run(2309, 2384, 2.4, 0.75, 0.06, 0.3, 349, 'swell', -4);
    run(2376, 2436, 2.8, 0.85, 0.1, 0.42, 350, 'taper', -2);
    run(2288, 2224, 2.6, 0.8, 0.06, 0.34, 351, 'swell', -3);
    run(2230, 2140, 2.2, 0.65, 0.04, 0.48, 352, 'taper', -2);
    // damp seams: the wash sits heaviest where it touches the line
    [[2321, 30, 4.2], [2262, 40, 4.8], [2203, 24, 3.6], [2386, 36, 4], [2444, 20, 3.4]].forEach(([x, len, wid], i) => {
      leaf(top, { x: x - len / 2, y: surf(x) + 4.5, angle: (i % 2 ? 0.05 : -0.04), len, wid, ink: 0.8, dry: 0.4, soft: 0.5, t: 0.25 + i * 0.1, dur: 0.12, seed: 360 + i });
    });
    // the crust the shoot has heaved up: two small clods tipped apart
    [[2290.5, 779.6, 0.42, 10, 4.6], [2306.5, 779.2, -0.5, 8.5, 4], [2313, 777.8, -0.15, 4, 2.6]].forEach(([x, y, a, len, wid], i) => {
      leaf(top, { x: x - (Math.cos(a) * len) / 2, y: y - (Math.sin(a) * len) / 2, angle: a, len, wid, ink: 1.7, dry: 0.35, t: 0.3 + i * 0.05, dur: 0.1, seed: 355 + i });
    });
    add('soil', 'seed-soil-surface', top, { z: 410, seq: [0.2, 0.8] });

    // grass on the surface, hair roots hanging from it
    const grass = sheet(rect.x, rect.y, rect.w, rect.h, 4);
    [[2112, 3, 13, -0.2], [2170, 5, 19, -0.35], [2262, 3, 10, 0.3], [2367, 3, 12, -0.15], [2413, 6, 22, 0.35], [2492, 4, 15, 0.2]].forEach(([x, n, h, bend], i) => {
      tuft(ctx, grass, x, surf(x) + 1, { n, h, bend, load: 0.9 - (i % 3) * 0.2, width: 2.1, t: 0.1 + i * 0.13, seed: 420 + i });
    });
    let k = 0;
    for (const [cx, n, deep] of [[2122, 2, 18], [2174, 4, 38], [2236, 3, 30], [2262, 1, 46], [2349, 2, 26], [2409, 5, 42], [2468, 2, 24], [2506, 1, 16]]) {
      for (let j = 0; j < n; j++, k++) {
        const x = cx + R.gauss(0, 5), y = surf(x) + R.range(0, 3);
        rootStroke(stroke, grass, wander(R, [x, y], Math.PI / 2 + R.gauss(0, 0.55), deep * R.range(0.5, 1.25), { step: 6, jit: 0.45 }), R.range(1.5, 2.8), 0.25, { load: R.range(0.65, 1.1), wet: 0.03, dryOut: 2, seed: 400 + k, t0: 0.3 + (k % 9) * 0.06, t1: 0.45 + (k % 9) * 0.06 });
      }
    }
    add('soil', 'seed-soil-grass', grass, { z: 410.5, seq: [0.4, 1] });

    // a few small clods sitting proud of the ground
    [[2154, 7], [2222, 5], [2348, 6.5], [2384, 4], [2464, 5]].forEach(([x, len], i) => {
      leaf(top, { x: x - len / 2, y: surf(x) - 1.2, angle: i % 2 ? 0.3 : -0.25, len, wid: len * 0.55, ink: 1.3, dry: 0.45, t: 0.3 + i * 0.1, dur: 0.1, seed: 366 + i });
    });

    const line = sheet(rect.x, rect.y, rect.w, rect.h, 4);
    // stones: angular, a torn dry shoulder and a heavy wet foot that stops short
    STONES.forEach(([cx, cy, rx, ry, a], i) => {
      const t = 0.15 + i * 0.13, c = Math.cos(a), sn = Math.sin(a), Q = rng(375 + i);
      const S = (list) => P(list.map(([u, v]) => { const uu = u + Q.gauss(0, 0.11), vv = v + Q.gauss(0, 0.11); return [cx + uu * rx * c - vv * ry * sn, cy + uu * rx * sn + vv * ry * c, Q.range(0.5, 1.5)]; }));
      stroke(line, S([[-1.05, 0.3], [-0.86, -0.34], [-0.36, -0.94], [0.12, -0.72]]), { width: ry * 0.36, load: 0.85, wet: 0.03, dryOut: 2.2, wobble: 1, pool: 0, split: 0.5, pressure: 'taper', t0: t, t1: t + 0.07, seed: 380 + i });
      stroke(line, S([[0.42, -0.8], [0.96, -0.3]]), { width: ry * 0.22, load: 0.65, wet: 0.02, dryOut: 2.4, wobble: 1, pool: 0, pressure: 'swell', t0: t + 0.03, t1: t + 0.08, seed: 385 + i });
      stroke(line, S([[1.04, -0.12], [0.7, 0.66], [-0.05, 0.9], [-0.5, 0.74]]), { width: ry * (i ? 0.62 : 0.46), load: 1.05, wet: 0.3, dryOut: 1.7, wobble: 1, pool: 0.4, split: 0.5, pressure: 'press', t0: t + 0.05, t1: t + 0.1, seed: 390 + i });
      stroke(line, S([[-0.55, -0.05], [0.0, -0.16], [0.3, 0.2], [0.42, 0.55]]), { width: ry * 0.2, load: 0.55, wet: 0, dryOut: 2.6, wobble: 1, pool: 0, pressure: 'taper', t0: t + 0.1, t1: t + 0.14, seed: 395 + i });
    });
    // dry texture strokes lying roughly with the bedding, in twos and threes
    [[2150, 822, 0.12], [2184, 866, 0.3], [2246, 804, -0.1], [2229, 876, -0.2], [2334, 894, 0.15], [2404, 832, -0.12], [2450, 846, -0.3], [2276, 936, 0.08], [2368, 930, -0.18], [2118, 800, 0.05], [2486, 806, 0.14]].forEach(([x, y, a], i) => {
      for (let j = 0; j < R.int(2, 3); j++) {
        const l = R.range(11, 27), h = a + R.gauss(0, 0.12), x0 = x + R.gauss(0, 6) + j * 4, y0 = y + j * R.range(3.5, 6);
        stroke(line, P([[x0, y0], [x0 + Math.cos(h) * l * 0.5, y0 + Math.sin(h) * l * 0.5 + R.gauss(0, 1.3)], [x0 + Math.cos(h) * l, y0 + Math.sin(h) * l]]),
          { width: R.range(2, 5), load: R.range(0.4, 0.85), wet: 0, dryOut: 2.4, wobble: 1, pool: 0, pressure: 'press', split: 0.6, t0: 0.15 + i * 0.05, t1: 0.3 + i * 0.05, seed: 330 + i * 5 + j });
      }
    });
    // crumbs and grit: thick near the top, rare below
    const DRIFTS = [[2150, 808], [2196, 800], [2262, 797], [2272, 868], [2328, 858], [2348, 798], [2418, 806], [2452, 838], [2226, 858], [2338, 914]];
    for (let i = 0; i < 96; i++) {
      const [dx, dy] = DRIFTS[i % DRIFTS.length];
      const x = dx + R.gauss(0, 15), y = Math.max(surf(x) + 5, dy + R.gauss(0, 7) + (x - dx) * 0.2), deep = clamp((y - surf(x)) / 150), len = 1.4 + R() ** 2.4 * 8;
      if (x < 2100 || x > 2500 || y > 940 || clear(x, y) < 0.9 || way(x, y) < 0.8 || stoneAt(x, y) > 0) continue;
      softMark(line, x, y, { rx: len * 0.34, ry: len * R.range(0.18, 0.28), angle: R.gauss(0.1, 0.45), load: R.range(0.3, 1.15) * (1.1 - deep * 0.5), soft: R.range(0.2, 0.55), t: clamp(0.2 + deep * 0.7), seed: 1000 + i });
    }
    spatter(line, 2254, 866, { radius: 14, count: 12, size: 1.3, load: 0.8, t: 0.45, seed: 391 });
    spatter(line, 2408, 818, { radius: 24, count: 10, size: 1.1, load: 0.7, t: 0.65, seed: 392 });
    // rootlets of other plants threading the earth
    [[2150, 812, 0.9, 34], [2444, 826, 2.1, 40], [2402, 790, 1.2, 46], [2196, 796, 1.9, 38], [2392, 908, 0.4, 20]].forEach(([x, y, a, len], i) => {
      rootStroke(stroke, line, wander(R, [x, y], a, len, { step: 6, jit: 0.5 }), 1.7, 0.3, { load: 0.7, wet: 0.03, dryOut: 1.8, seed: 440 + i, t0: 0.5 + i * 0.07, t1: 0.65 + i * 0.07 });
    });
    add('soil', 'seed-soil-line', line, { z: 412, seq: [0.3, 1] });
  }

  // ------------------------------------------------------------------ the seed
  {
    const { x: sx, y: sy, rx, ry } = SEED;
    const bump = (a, at0, w0) => Math.exp(-((Math.atan2(Math.sin(a - at0), Math.cos(a - at0)) / w0) ** 2));
    // three rounded corners: a tea seed is pressed against its neighbours in the capsule
    const rf = (a) => 0.965 + 0.135 * Math.cos(3 * (a + 1.75)) + 0.05 * bump(a, -1.8, 0.3) - 0.04 * bump(a, -0.6, 0.6) + 0.025 * Math.sin(2 * a + 1.3);
    const pt = (a, k = 1) => [sx + Math.cos(a) * rx * rf(a) * k, sy + Math.sin(a) * ry * rf(a) * k];
    /** 1 on the rim */
    const rad = (x, y) => {
      const u = (x - sx) / rx, v = (y - sy) / ry, a = Math.atan2(v, u);
      return Math.hypot(u, v) / (rf(a) * (1 + (fbm(x / 4, y / 4, 88, 3) - 0.5) * 0.11));
    };
    const rect = [sx - 44, sy - 44, 88, 88];
    const box = { x: sx - 29, y: sy - 29, w: 58, h: 58 };

    const knock = sheet(...rect);
    washFn(knock, box, (x, y) => 0.92 * (1 - smoothstep(0.86, 1.04, rad(x, y))), { seed: 601, granulate: 0, time: { t0: 0, t1: 1, origin: { x: sx - 11, y: sy - 11 } } });
    add('seed', 'seed-seed-knock', knock, { z: 416, seq: [0, 0.2], blend: 'knock', soft: 0.3 });

    // the first load: a thin matt wash over the whole nut; this is all the lit flank ever gets
    const body = sheet(...rect);
    washFn(body, box, (x, y) => {
      const r = rad(x, y);
      if (r > 1.04) return 0;
      return (0.45 + (fbm(x / 12, y / 12, 602, 3) - 0.5) * 0.4) * (1 - smoothstep(0.92, 1.02, r));
    }, { seed: 603, granulate: 2.2, time: { t0: 0, t1: 1, origin: { x: sx - 12, y: sy - 11 } } });
    add('seed', 'seed-seed-wash', body, { z: 417, seq: [0.05, 0.4], soft: 0.25 });

    // the second load, wet and nearly black, floods the shaded two thirds as one mass
    const turns = sheet(...rect);
    washFn(turns, box, (x, y) => {
      const r = rad(x, y);
      if (r > 1.02) return 0;
      const u = (x - sx) / rx, v = (y - sy) / ry;
      const q = u * 0.66 + v * 0.75 + (fbm(x / 12, y / 12, 640, 4) - 0.5) * 1.0;
      // matt: the pool is uneven, and the dry husk lets grain through
      const grain = smoothstep(0.66, 0.86, fbm(x / 2.6, y / 1.5, 643, 3));
      const d = smoothstep(-0.42, 0.0, q) * (0.62 + 0.62 * fbm(x / 9, y / 9, 642, 3)) * (1 - 0.2 * grain) + 0.14 * Math.exp(-(((q + 0.24) / 0.08) ** 2));
      return clamp(d, 0, 0.97) * (1 - smoothstep(0.93, 1.01, r));
    }, { seed: 641, granulate: 1.4, time: { t0: 0, t1: 1, origin: { x: sx + 12, y: sy + 8 } } });
    add('seed', 'seed-seed-turns', turns, { z: 417.4, seq: [0.25, 0.62] });

    // a rough, dry contour that bites the edge of the shadow side only
    const line = sheet(...rect);
    const arc = (a0, a1, n, k = 1) => Array.from({ length: n }, (_, i) => { const [x, y] = pt(a0 + (a1 - a0) * (i / (n - 1)), k); return { x, y, w: 1 }; });
    stroke(line, arc(-0.45, 1.5, 7, 0.9), { width: 3, load: 1.25, wet: 0.04, dryOut: 2, wobble: 1, pressure: 'swell', pool: 0, split: 0.5, t0: 0, t1: 0.4, seed: 604 });
    stroke(line, arc(1.7, 2.7, 6, 0.99), { width: 2.4, load: 1.0, wet: 0, dryOut: 2.8, wobble: 1, pressure: 'taper', pool: 0, t0: 0.35, t1: 0.65, seed: 605 });
    stroke(line, arc(3.9, 4.5, 4, 1.0), { width: 1.7, load: 0.7, wet: 0, dryOut: 2.6, wobble: 1, pressure: 'taper', pool: 0, t0: 0.6, t1: 0.75, seed: 610 });
    add('seed', 'seed-seed-line', line, { z: 418, seq: [0.45, 0.78] });

    // the hilum: a small matt patch near the crown with a short dark touch under it
    const scar = sheet(...rect);
    leaf(scar, { x: sx - 6.6, y: sy - 11, angle: 0.02, len: 12, wid: 4.8, ink: 0.24, dry: 0.65, soft: 0.45, seed: 606 });
    add('seed', 'seed-seed-scar', scar, { z: 418.3, seq: [0.7, 0.86], blend: 'knock' });
    const lip = sheet(...rect);
    stroke(lip, P([[sx - 6.6, sy - 8.4], [sx - 1.8, sy - 7.6], [sx + 4.2, sy - 9.8]]), { width: 1.7, load: 0.8, wet: 0.06, dryOut: 2.2, wobble: 1, pool: 0, pressure: 'press', split: 0.5, seed: 608 });
    add('seed', 'seed-seed-lip', lip, { z: 418.6, seq: [0.84, 1] });
  }

  // ------------------------------------------------------------------ the root
  {
    const R = rng(700);
    const rect = [2215, 832, 170, 150];
    // it pushes out through the foot of the seed: the wet landing of the brush is the crack
    const MAIN = [[2300.5, 854], [2298.4, 864], [2301, 876], [2303.5, 891], [2300, 903], [2296, 916], [2297.5, 932], [2295, 946], [2296.5, 963]];
    const mainT = 0.55;

    const under = sheet(...rect);
    washFn(under, { x: 2262, y: 852, w: 76, h: 120 }, (x, y) => {
      let d = Infinity, f = 0;
      for (let i = 0; i < MAIN.length - 1; i++) {
        const [ax, ay] = MAIN[i], [bx, by] = MAIN[i + 1], vx = bx - ax, vy = by - ay;
        const u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy));
        const e = Math.hypot(x - ax - vx * u, y - ay - vy * u);
        if (e < d) { d = e; f = (i + u) / (MAIN.length - 1); }
      }
      const r = 13 * (1 - 0.6 * f) + (fbm(x / 11, y / 11, 701, 4) - 0.5) * 16;
      // gone before the box ends, so no straight edge shows under the root tip
        return r > 1 ? 0.18 * (1 - smoothstep(r * 0.25, r, d)) * (1 - 0.5 * f) * smoothstep(968, 938, y) : 0;
    }, { seed: 701, time: { t0: 0, t1: 1, origin: { x: SEED.x, y: SEED.y } } });
    add('root', 'seed-root-wash', under, { z: 411, seq: [0, mainT], soft: 0.14 });

    const main = sheet(...rect);
    // two pulls: a loaded, wet upper root and a drier, thinning continuation
    rootStroke(stroke, main, MAIN.slice(0, 5), 7, 3.8, { load: 1.05, wet: 0.45, dryOut: 1.3, seed: 702, t0: 0, t1: 0.5 });
    rootStroke(stroke, main, MAIN.slice(3), 4.6, 0.5, { load: 0.95, wet: 0.14, dryOut: 1.6, seed: 703, t0: 0.42, t1: 0.92 });
    rootStroke(stroke, main, [[2298.8, 857], [2296.5, 866], [2299.4, 875], [2301.6, 886]], 2.6, 0.6, { load: 1.35, wet: 0.06, dryOut: 2, seed: 704, t0: 0.08, t1: 0.4 });
    // where the husk splits: two short lips drawn back from the root
    for (const [pts, t, s] of [[[[2299, 856], [2292.5, 857.5], [2288.5, 853.5]], 0.02, 721], [[[2302, 856], [2307.5, 859], [2312.5, 857]], 0.06, 722]]) rootStroke(stroke, main, pts, 2.6, 0.5, { load: 1.3, wet: 0.2, seed: s, t0: t, t1: t + 0.08 });
    add('root', 'seed-root-main', main, { z: 420, seq: [0, mainT], finish: { keepTime: true } });

    const side = sheet(...rect), hairs = sheet(...rect), T = timed();
    // [junction on the main root, heading, length, width, when]
    [[1, 2.55, 46, 3.8, 0.12], [2, 0.42, 52, 3.6, 0.2], [4, 2.3, 34, 2.8, 0.36], [5, 0.7, 30, 2.4, 0.46], [7, 2.0, 16, 1.8, 0.62]].forEach(([i, a, len, width, t0], k) => {
      const pts = wander(R, MAIN[i], a, len, { step: 8, jit: 0.55, gravity: 0.34 });
      rootSystem(ctx, side, hairs, R, pts, width, { t0, dur: 0.24, span: T.span, forks: len > 40 ? 3 : 1, hairs: len > 40 ? 3 : 1, load: 1.05 - (k % 3) * 0.14, seed: 710 + k });
    });
    // fine hairs straight off the main root, in uneven groups
    for (const [f, n] of [[1.4, 2], [3.3, 1], [5.6, 3]]) {
      const i = Math.floor(f), u = f - i, x = MAIN[i][0] + (MAIN[i + 1][0] - MAIN[i][0]) * u, y = MAIN[i][1] + (MAIN[i + 1][1] - MAIN[i][1]) * u;
      for (let j = 0; j < n; j++) {
        const t = clamp(mainT * (f / 8) + 0.2 + j * 0.02, 0, 0.9);
        rootStroke(stroke, hairs, wander(R, [x, y + j * 1.8], (R.chance(0.5) ? 0.5 : 2.6) + R.gauss(0, 0.4), R.range(5, 13), { step: 4, jit: 0.5 }), R.range(1.1, 1.8), 0.25, { load: R.range(0.55, 0.9), wet: 0.02, dryOut: 2.4, seed: 760 + Math.round(f * 10) + j, ...T.span(t, t + 0.07) });
      }
    }
    add('root', 'seed-root-side', side, { z: 413, seq: T.seq });
    add('root', 'seed-root-hair', hairs, { z: 414, seq: T.seq });
  }

  // ------------------------------------------------------------------ the shoot
  {
    const rect = [2255, 690, 95, 160];
    const w = [1.18, 1.14, 1.05, 1.0, 0.98, 0.9, 0.82, 0.68, 0.55];
    const stemPts = SPROUT.map(([x, y], i) => [x, y, w[i]]);
    const under = sheet(...rect);
    stroke(under, P(stemPts), { width: 5.6, load: 0.16, wet: 0.9, dryOut: 0.2, pool: 0.4, bleed: 0.15, wobble: 0.5, pressure: 'even', seed: 801 });
    add('sprout', 'seed-sprout-wash', under, { z: 411.5, seq: [0, 0.55], soft: 0.12 });

    const stem = sheet(...rect);
    // the neck in one pale-to-mid pull, then the upper shoot darker: the eye climbs to the leaves
    stroke(stem, P(stemPts.slice(0, 6)), { width: 3.6, load: 0.62, wet: 0.3, dryOut: 1.2, wobble: 0.7, pressure: 'even', pool: 0.8, t0: 0, t1: 0.55, seed: 802 });
    stroke(stem, P(stemPts.slice(4)), { width: 3.2, load: 0.9, wet: 0.2, dryOut: 1.3, wobble: 0.7, pressure: 'swell', pool: 0, t0: 0.44, t1: 0.9, seed: 807 });
    stroke(stem, P([[2299.6, 832], [2306.4, 822], [2309.8, 808], [2306, 796]]), { width: 1.6, load: 1.15, wet: 0.12, dryOut: 1.4, wobble: 0.7, pool: 0, pressure: 'taper', t0: 0.05, t1: 0.4, seed: 803 });
    stroke(stem, P([[2299.6, 783], [2296.2, 768], [2297.4, 754]]), { width: 1.6, load: 1.15, wet: 0.15, dryOut: 1.2, pool: 0, pressure: 'swell', t0: 0.55, t1: 0.75, seed: 804 });
    // scale leaves low on the shoot
    leaf(stem, { x: 2297.6, y: 768, angle: -2.05, len: 7.5, wid: 2.8, ink: 1.6, t: 0.8, dur: 0.12, seed: 805 });
    leaf(stem, { x: 2299, y: 752, angle: -1.05, len: 6.5, wid: 2.4, ink: 1.2, t: 0.88, dur: 0.12, seed: 806 });
    add('sprout', 'seed-sprout-stem', stem, { z: 412.5, seq: [0, 0.6] });

    const leaves = sheet(...rect);
    SPROUT_LEAVES.forEach((l, i) => {
      stroke(leaves, P([[2299.5, l.y + 4], [l.x + Math.cos(l.angle) * 3, l.y + Math.sin(l.angle) * 3]]), { width: 1.8, load: 0.95, wet: 0.3, pool: 0, pressure: 'even', t0: i * 0.35, t1: i * 0.35 + 0.1, seed: 810 + i });
      leaf(leaves, { ...l, x: l.x + Math.cos(l.angle), y: l.y + Math.sin(l.angle), ink: i ? 1.0 : 2.4, dry: i ? 0.55 : 0.3, rib: true, bend: i ? -0.12 : 0.14, t: i * 0.35 + 0.05, dur: 0.35, seed: 812 + i });
    });
    leaf(leaves, { ...BUD, ink: 2.6, dry: 0.15, bend: 0.1, t: 0.72, dur: 0.22, seed: 815 });
    leaf(leaves, { x: 2299, y: 730, angle: -Math.PI / 2 - 0.4, len: 10, wid: 3.4, ink: 0.7, t: 0.82, dur: 0.18, seed: 816 });
    add('sprout', 'seed-sprout-leaves', leaves, { z: 421, seq: [0.55, 0.92], finish: { keepTime: false } });
  }

  return out;
}
