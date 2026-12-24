/** Chapter 3: the same plant, season after season. Every stage only adds ink to the one before. */
import { PIVOT, SWAY, PATHS, CLUSTERS, TONE, SHOOTS, foliage } from '../motifs/youngtree.mjs';
import { leaf } from '../motifs/tealeaf.mjs';
import { rootStroke, rootSystem } from '../motifs/roots.mjs';

export const group = 'tree';

const TAU = Math.PI * 2;
const P = (a) => a.map(([x, y, w = 1]) => ({ x, y, w }));
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** How thick the wood has grown in each stage, relative to the finished tree. */
const GIRTH = { s2: 0.3, s3: 0.55, s4: 1 };
const PREV = { s2: null, s3: 's2', s4: 's3' };

export async function paint(ctx) {
  const { Sheet, stroke, washFn, spatter, noise, rng } = ctx;
  const { fbm, smoothstep, clamp, lerp } = noise;
  const out = [];
  const F = foliage();

  // every part above ground breathes together: one shared id base = one sway phase in the runtime
  const above = (stage, id, sheet, o) => out.push({ id: `tree-crown~${stage}-${id}`, group: `tree.${stage}`, layer: 'main', tint: 'ink', soft: 0.1, pivot: PIVOT, sway: SWAY, sheet, ...o });
  const below = (stage, id, sheet, o) => out.push({ id: `tree-${stage}-${id}`, group: `tree.${stage}`, layer: 'main', tint: 'ink', soft: 0.1, sheet, ...o });
  /** Crown sprites are authored on the stage clock: absolute times, so wood and leaves stay in step. */
  const onClock = { seq: [0, 1], finish: { keepTime: true } };
  const span = (t0, t1) => { const a = clamp(t0, 0, 0.96); return { t0: a, t1: clamp(t1, a + 0.02, 1) }; };

  const crownSheet = () => new Sheet({ x: 2112, y: 425, w: 380, h: 390, ppu: 3 });
  const rootSheet = () => new Sheet({ x: 2115, y: 750, w: 380, h: 250, ppu: 3 });

  // ---------------------------------------------------------------- growth schedule
  /** Arc length of every node, per path. */
  const ARC = Object.fromEntries(Object.entries(PATHS).map(([k, p]) => {
    const a = [0];
    for (let i = 1; i < p.pts.length; i++) a.push(a[i - 1] + dist(p.pts[i - 1], p.pts[i]));
    return [k, a];
  }));
  const reachOf = (k, stage) => (stage ? PATHS[k].reach[stage] ?? 0 : 0);
  /** When (0..1 of the stage) new wood reaches node i of path k; wood of earlier stages is already there. */
  function arrival(stage, k, i) {
    const old = reachOf(k, PREV[stage]);
    if (old && i <= old) return 0.03;
    const speed = stage === 's2' ? 0.0046 : 0.0026;
    const p = PATHS[k];
    if (i === 0) return p.from ? arrival(stage, p.from[0], p.from[1]) : 0.03;
    return Math.min(0.62, arrival(stage, k, i - 1) + (ARC[k][i] - ARC[k][i - 1]) * speed);
  }
  const widthAt = (k, i, stage) => {
    const p = PATHS[k], L = ARC[k], f = L[i] / L[L.length - 1];
    const full = lerp(p.w[0], p.w[1], Math.pow(f, 0.8));
    const tip = i === reachOf(k, stage) ? 0.5 : i === reachOf(k, stage) - 1 ? 0.82 : 1;
    return Math.max(1.3, full * GIRTH[stage] ** (1 - f * 0.6) * tip);
  };

  /** Thin side limbs may stop short where they enter a big leaf mass; the structural wood never does. */
  const SIDE = new Set(['a1', 'a2', 'a3', 'c1', 'c2']);
  const buried = (stage, x, y) => (CLUSTERS[stage] ?? []).some(([cx, cy, rx, ry]) => rx >= 30 && Math.hypot((x - cx) / rx, (y - cy) / ry) < 0.6);

  /**
   * One continuous pull of the brush through nodes i0..i1 of a limb: straight runs, hard elbows (two points
   * close either side of each), a swelling at every node and a lean stretch between.
   */
  function run(sheet, stage, k, i0, i1, { R, load, t0, t1, seed, tail = 1 }) {
    const p = PATHS[k].pts, pts = [];
    const toward = (a, b, l) => { const d = dist(a, b) || 1, f = Math.min(0.3, l / d); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; };
    if (i0 > 0) { const q = toward(p[i0], p[i0 - 1], 2.5); pts.push([...q, widthAt(k, i0, stage)]); }
    for (let i = i0; i <= i1; i++) {
      const w = widthAt(k, i, stage), end = i === i1;
      if (i > i0 && !end) pts.push([...toward(p[i], p[i - 1], 2.6), w * 0.98]);
      pts.push([...p[i], w * (end ? 1 : 1.2)]);
      if (end) break;
      if (i > i0) pts.push([...toward(p[i], p[i + 1], 2.6), w * 0.96]);
      const [ax, ay] = p[i], [bx, by] = p[i + 1], cut = i + 1 === i1 ? tail : 1, bow = R.gauss(0, 0.04);
      pts.push([ax + (bx - ax) * 0.5 * cut - (by - ay) * bow, ay + (by - ay) * 0.5 * cut + (bx - ax) * bow, (w + widthAt(k, i + 1, stage)) * 0.4]);
      if (cut < 1) { pts.push([ax + (bx - ax) * cut, ay + (by - ay) * cut, widthAt(k, i + 1, stage) * 0.6]); break; }
    }
    const max = Math.max(...pts.map((q) => q[2]));
    stroke(sheet, P(pts.map(([x, y, w]) => [x, y, w / max])), {
      width: max, load, wet: 0.24, dryOut: 0.55, wobble: 0.85, pool: max > 5 ? 0.5 : 0, bleed: 0, fuse: max < 3 ? 0.3 : undefined,
      pressure: (u) => (u < 0.04 ? 1.1 : (1 - 0.08 * u) * (i1 === PATHS[k].reach[stage] ? 1 - 0.55 * Math.max(0, (u - 0.86) / 0.14) : 1)), ...span(t0, t1), seed,
    });
  }

  /** All limbs of a stage: the new runs, and old runs gone over again more broadly as the wood thickens. */
  function skeleton(sheet, stage) {
    const R = rng(900 + stage.charCodeAt(1));
    Object.entries(PATHS).forEach(([k, p], pi) => {
      const reach = reachOf(k, stage), old = reachOf(k, PREV[stage]);
      if (!reach) return;
      // the thick foot of the trunk is modelled separately
      const from = k === 'trunk' && stage !== 's2' ? 4 : 0;
      if (old > from) run(sheet, stage, k, from, old, { R, load: 0.8, t0: 0.02, t1: 0.26, seed: 1000 + pi * 40 + stage.charCodeAt(1) });
      const start = Math.max(old, from);
      if (reach > start) {
        const [ax, ay] = p.pts[reach - 1], [bx, by] = p.pts[reach];
        const tail = SIDE.has(k) && buried(stage, (ax + bx) / 2, (ay + by) / 2) ? 0.5 : 1;
        run(sheet, stage, k, start, reach, { R, load: 1.05, t0: arrival(stage, k, start), t1: arrival(stage, k, reach), seed: 1001 + pi * 40 + stage.charCodeAt(1), tail });
      }
      // a stub of a lost twig at some of the thick elbows
      for (let i = Math.max(1, start); i < reach; i++) {
        const a = p.pts[i], b = p.pts[i + 1], wa = widthAt(k, i, stage);
        if (wa > 3.6 && a[1] > 600 && R.chance(0.3)) {
          const h = Math.atan2(a[1] - b[1], a[0] - b[0]) + R.range(0.8, 1.4) * (R.chance(0.5) ? 1 : -1), l = R.range(5, 9), t = arrival(stage, k, i + 1);
          rootStroke(stroke, sheet, [a, [a[0] + Math.cos(h) * l * 0.55, a[1] + Math.sin(h) * l * 0.55 - 1], [a[0] + Math.cos(h) * l + R.gauss(0, 1.5), a[1] + Math.sin(h) * l - 3]], Math.min(2.8, wa * 0.55), 0.6, { load: 1.1, seed: 1500 + pi * 9 + i, ...span(t, t + 0.08) });
        }
      }
    });
  }

  /** Short dry scrapes of bark across the lower trunk. */
  function bark(sheet, n, halfAt, seed, t0, t1) {
    const R = rng(seed), pts = PATHS.trunk.pts;
    for (let i = 0; i < n; i++) {
      const u = R(), j = Math.min(3, Math.floor(u * 4)), f = u * 4 - j;
      const x = lerp(pts[j][0], pts[j + 1][0], f), y = lerp(pts[j][1], pts[j + 1][1], f);
      const half = halfAt(u), side = R.chance(0.72) ? R.range(-0.95, -0.1) : R.range(0.3, 0.9);
      const l = R.range(3, 9), lean = R.gauss(0, 0.5);
      const bx = x + side * half, t = t0 + (t1 - t0) * u;
      stroke(sheet, P([[bx, y], [bx + lean * l * 0.4 + R.gauss(0, 0.8), y - l * 0.55], [bx + lean * l * 0.6, y - l]]), {
        width: R.range(1.1, 3.4), load: R.range(0.55, 1.2) * (side < 0 ? 1 : 0.6), wet: R.range(0, 0.12), dryOut: 2.4, wobble: 1,
        pressure: 'press', pool: 0, ...span(t, t + 0.1), seed: seed * 17 + i,
      });
    }
  }

  /** One leaf of the crown; young ones stay thin and upright. */
  function paintLeaf(sheet, l, t, seed, o = {}) {
    const R = rng(seed);
    leaf(sheet, {
      x: l.x, y: l.y, angle: l.angle, len: l.len, wid: l.young ? l.len * 0.3 : l.wid, ink: TONE[l.tone] * R.range(0.82, 1.18),
      dry: l.tone === 0 ? R.range(0, 0.3) : R.range(0.08, 0.7), soft: l.tone === 0 && R.chance(0.5) ? 0.6 : 0,
      rib: l.len > 21 && l.tone >= 1 && l.tone <= 3 && R.chance(0.34), t, dur: 0.1, seed, ...o,
    });
  }

  /**
   * The leaves of one stage in three passes, pale first and burnt black last. Under them a few broad wet
   * touches into which the edge leaves dissolve.
   */
  function foliate(stage, list, z) {
    const R = rng(3000 + stage.charCodeAt(1));
    const under = crownSheet(), pale = crownSheet(), mid = crownSheet(), black = crownSheet();
    (CLUSTERS[stage] ?? []).forEach(([cx, cy, rx, ry, n, stageT, bias], c) => {
      for (let i = 0; i < (n > 8 ? 5 : n > 5 ? 3 : 2); i++) {
        const side = i % 2 ? 1 : -1, len = rx * R.range(1.0, 1.45);
        const angle = (side > 0 ? 0 : Math.PI) + side * R.gauss(0.1, 0.4);
        const x = cx + R.gauss(0, rx * 0.2) - Math.cos(angle) * len * 0.25, y = cy + R.gauss(0, ry * 0.35) - Math.sin(angle) * len * 0.25;
        leaf(under, { x, y, angle, len, wid: len * R.range(0.5, 0.68), ink: (0.2 + Math.max(0, bias) * 0.5) * R.range(0.7, 1.2), soft: 0.85, dry: 0.15, t: clamp(stageT - 0.05 + i * 0.04, 0, 0.8), dur: 0.2, seed: 3100 + c * 7 + i });
      }
    });
    list.forEach((l, i) => {
      const sheet = l.tone <= 1 ? pale : l.tone <= 3 ? mid : black;
      const lag = stage === 's2' ? 0 : l.tone <= 1 ? 0 : l.tone <= 3 ? 0.14 : 0.3;
      const t = stage === 's2' ? 0.14 + l.t * 0.6 + (l.tone > 2 ? 0.08 : 0) : clamp(l.t + lag, 0, 0.88);
      paintLeaf(sheet, l, t, 4000 + i * 3 + stage.charCodeAt(1) * 977);
    });
    // where a darker leaf lies over a paler one the pale one gives way, so no lenses build up
    for (const [low, high] of [[pale, mid], [pale, black], [mid, black]]) for (let i = 0; i < low.ink.length; i++) if (high.ink[i] > 0) low.ink[i] *= 1 - 0.55 * (1 - Math.exp(-high.ink[i]));
    for (const [name, sheet, dz, soft] of [['wash', under, -1, 0.3], ['pale', pale, 0, 0.1], ['mid', mid, 1, 0.1], ['dark', black, 2, 0.1]]) {
      if (sheet.ink.some((v) => v > 0.004)) above(stage, `leaves-${name}`, sheet, { z: z + dz, soft, ...onClock });
    }
    console.log(`  ${stage}: ${list.length} leaves`);
  }

  // ---------------------------------------------------------------- s2: the sapling
  {
    const under = crownSheet();
    stroke(under, P(PATHS.trunk.pts.slice(0, 5)), { width: 9, load: 0.22, wet: 0.85, dryOut: 0.4, pool: 0.5, bleed: 0.2, pressure: 'taper', seed: 1001 });
    above('s2', 'stem-wash', under, { z: 402, seq: [0, 0.4], soft: 0.14 });

    const wood = crownSheet();
    skeleton(wood, 's2');
    F.s2.forEach((l, i) => {
      const t = 0.12 + l.t * 0.6;
      stroke(wood, P([l.stalk, [l.x + Math.cos(l.angle) * 3, l.y + Math.sin(l.angle) * 3]]), { width: 1.5, load: 0.85, wet: 0.25, pool: 0, pressure: 'even', ...span(t, t + 0.06), seed: 1100 + i });
    });
    above('s2', 'wood', wood, { z: 411, ...onClock });
    foliate('s2', F.s2, 420);
  }

  /** Two broken contours, a pale body and dry grain: how the lower trunk thickens. */
  const TRUNK = PATHS.trunk.pts.slice(0, 5);
  const offset = (ws) => TRUNK.map(([x, y], i) => [x + ws[i], y]);

  // ---------------------------------------------------------------- s3: a young bush
  {
    const under = crownSheet();
    stroke(under, P(TRUNK), { width: 16, load: 0.24, wet: 0.88, dryOut: 0.4, pool: 0.5, bleed: 0.25, pressure: 'press', seed: 2001 });
    above('s3', 'trunk-wash', under, { z: 403, seq: [0, 0.3], soft: 0.14 });

    const wood = crownSheet();
    stroke(wood, P(offset([-6, -3.6, -4.2, -3.4, -2])), { width: 6.4, load: 1.0, wet: 0.16, dryOut: 1.5, wobble: 1, pressure: 'press', pool: 0.5, ...span(0.02, 0.26), seed: 2002 });
    stroke(wood, P(offset([5.6, 3.4, 3.2, 3, 2])), { width: 3, load: 0.75, wet: 0.08, dryOut: 1.8, wobble: 1, pressure: 'taper', pool: 0, ...span(0.05, 0.26), seed: 2003 });
    bark(wood, 14, (u) => 6 - u * 2, 2050, 0.08, 0.4);
    skeleton(wood, 's3');
    above('s3', 'wood', wood, { z: 412, ...onClock });
    foliate('s3', F.s3, 420);

    // deeper and wider below
    const roots = rootSheet(), hairs = rootSheet(), R = rng(2320);
    const RS = (pts, w, t0, seed, o = {}) => rootSystem(ctx, roots, hairs, R, pts, w, { t0, dur: 0.36, span, seed, forks: 2, hairs: 4, ...o });
    RS([[2299, 782], [2287, 795], [2272, 800], [2261, 815], [2245, 819], [2233, 834]], 8, 0, 2301);
    RS([[2302, 783], [2312, 797], [2329, 803], [2335, 819], [2352, 826], [2357, 843]], 7, 0.1, 2302);
    RS([[2298, 786], [2303, 802], [2296, 818], [2301, 832]], 6, 0.0, 2303, { forks: 1, hairs: 2 });
    below('s3', 'roots', roots, { z: 414, ...onClock });
    below('s3', 'root-hairs', hairs, { z: 414.1, ...onClock });
  }

  // ---------------------------------------------------------------- s4: the small tea tree
  {
    // keeps the far landscape out of the trunk (below every stroke of this plant)
    const knock = crownSheet();
    stroke(knock, P(TRUNK), { width: 24, load: 0.62, wet: 0.6, pool: 0, dryOut: 0.1, pressure: 'press', seed: 3000 });
    above('s4', 'trunk-knock', knock, { z: 398, seq: [0, 0.2], blend: 'knock' });

    const under = crownSheet();
    stroke(under, P(offset([0.5, 1, 1, 0.5, 0])), { width: 23, load: 0.25, wet: 0.8, dryOut: 0.7, pool: 0.6, bleed: 0.15, pressure: 'press', ...span(0, 0.6), seed: 3001 });
    above('s4', 'trunk-wash', under, { z: 403.5, seq: [0, 0.3], soft: 0.14 });

    const trunk = crownSheet();
    // the flared foot: toes of root gripping the earth
    const toe = (pts, w, seed, t0, load = 0.95) => rootStroke(stroke, trunk, pts, w, 1, { load, wet: 0.24, dryOut: 1.4, seed, ...span(t0, t0 + 0.18) });
    toe([[2292, 760], [2283, 774], [2269, 777], [2258, 785], [2241, 788]], 10, 3010, 0.02);
    toe([[2307, 760], [2314, 773], [2327, 777], [2338, 785], [2356, 786]], 8, 3011, 0.08, 0.8);
    toe([[2298, 768], [2291, 781], [2294, 792], [2286, 801]], 6, 3012, 0.12, 0.85);
    // contours, never closed: heavy and wet on the shaded left, a dry hair-line on the right
    stroke(trunk, P([[2289, 768, 1.25], [2285, 751, 1], [2292, 724, 0.72], [2288, 712, 1.05], [2289, 696, 0.75], [2281, 672, 0.6]]), { width: 9, load: 1.15, wet: 0.24, dryOut: 1.6, wobble: 0.9, pressure: 'press', pool: 0.6, ...span(0.05, 0.3), seed: 3020 });
    stroke(trunk, P([[2311, 768, 1], [2305, 750, 0.75], [2314, 725, 1], [2309, 712, 0.6]]), { width: 5, load: 0.95, wet: 0.14, dryOut: 1.7, wobble: 1, pressure: 'taper', pool: 0, ...span(0.1, 0.3), seed: 3021 });
    stroke(trunk, P([[2307, 696], [2303, 686], [2297, 668], [2302, 650]]), { width: 3.4, load: 0.8, wet: 0.08, dryOut: 2, wobble: 1, pressure: 'swell', pool: 0, ...span(0.22, 0.36), seed: 3022 });
    // broken grain up the middle
    stroke(trunk, P(offset([1, -1, 0, 1, 0])), { width: 11, load: 0.5, wet: 0.02, dryOut: 2.6, wobble: 1, pressure: 'even', pool: 0, split: 0.5, ...span(0.14, 0.4), seed: 3023 });
    bark(trunk, 30, (u) => 11 - u * 5, 3030, 0.18, 0.6);
    // knots and the dark crotches where the limbs part
    [[2299, 724, 1.0, 9, 5.5], [2292, 694, 2.3, 8, 5], [2296, 746, -1.4, 7, 3.4]].forEach(([x, y, angle, len, wid], i) => leaf(trunk, { x, y, angle, len, wid, ink: 2.6, dry: 0.4, ...span(0.4 + i * 0.07, 0.5 + i * 0.07), t: 0.4 + i * 0.07, seed: 3060 + i }));
    spatter(trunk, 2282, 768, { radius: 24, count: 13, size: 1.4, load: 0.95, t: 0.7, seed: 3070 });
    above('s4', 'trunk', trunk, { z: 414.5, ...onClock });

    const wood = crownSheet();
    skeleton(wood, 's4');
    above('s4', 'wood', wood, { z: 412.5, ...onClock });
    foliate('s4', F.s4, 423);

    const roots = rootSheet(), hairs = rootSheet(), R = rng(3420);
    const RS = (pts, w, t0, seed, o = {}) => rootSystem(ctx, roots, hairs, R, pts, w, { t0, dur: 0.38, span, seed, ...o });
    RS([[2262, 783], [2247, 794], [2229, 793], [2214, 806], [2196, 807], [2181, 822], [2163, 824]], 4.2, 0.05, 3401);
    RS([[2336, 783], [2351, 796], [2370, 797], [2385, 812], [2404, 813], [2418, 828], [2440, 832]], 3.2, 0.12, 3402);
    RS([[2272, 800], [2262, 818], [2264, 838], [2250, 854], [2252, 874], [2238, 892]], 4, 0.26, 3403, { load: 0.8 });
    RS([[2335, 819], [2352, 836], [2366, 858], [2386, 872], [2388, 896]], 3.2, 0.32, 3404, { load: 0.75 });
    RS([[2295, 796], [2284, 812], [2282, 832], [2271, 846]], 4.4, 0.18, 3405, { forks: 2, hairs: 3 });
    below('s4', 'roots', roots, { z: 414.2, ...onClock });
    below('s4', 'root-hairs', hairs, { z: 414.3, ...onClock });

    const damp = rootSheet();
    washFn(damp, { x: 2145, y: 778, w: 320, h: 195 }, (x, y) => {
      const e = Math.hypot((x - 2300) / 135, (y - 800) / 120) + (fbm(x / 30, y / 22, 3440, 4) - 0.5) * 0.9;
      return 0.16 * (1 - smoothstep(0.3, 1, e)) * smoothstep(778, 792, y + (fbm(x / 20, y / 9, 3441, 3) - 0.5) * 10) * smoothstep(0.4, 0.62, fbm(x / 34, y / 22, 3442, 4));
    }, { seed: 3443, time: { t0: 0, t1: 1, origin: { x: 2300, y: 800 } } });
    below('s4', 'damp', damp, { z: 404.8, seq: [0, 0.6], soft: 0.25 });
  }

  // ---------------------------------------------------------------- green: the season blooms
  {
    /** A thin, torn wash of colour: an uneven patch with bare holes, never a disc. */
    function bloom(sheet, x, y, rx, ry, density, seed, t0) {
      washFn(sheet, { x: x - rx * 1.7, y: y - ry * 1.9, w: rx * 3.4, h: ry * 3.8 }, (px, py) => {
        const e = Math.hypot((px - x) / rx, (py - y) / ry) + (fbm(px / 25, py / 20, seed, 3) - 0.5) * 1.5;
        if (e >= 1.1) return 0;
        const body = smoothstep(1.1, 0.75, e);
        const rim = Math.exp(-(((e - 0.82) / 0.1) ** 2)) * 0.45;
        return density * (body * (0.35 + 1.3 * fbm(px / 9, py / 9, seed + 1, 3) ** 1.3) + rim) * smoothstep(0.28, 0.56, fbm(px / 11, py / 10, seed + 2, 3));
      }, { seed, granulate: 1.4, time: { t0, t1: Math.min(1, t0 + 0.4), origin: { x: x - rx * 0.6, y: y - ry * 0.4 } } });
    }
    const moss = crownSheet(), deep = crownSheet();
    [
      [2374, 530, 36, 20, 0.3], [2356, 552, 32, 18, 0.15], [2408, 558, 20, 13, 0.45], [2278, 478, 34, 17, 0.4],
      [2204, 586, 36, 19, 0.0], [2180, 618, 20, 13, 0.1], [2436, 654, 22, 13, 0.5], [2388, 594, 26, 13, 0.25], [2292, 575, 17, 12, 0.35],
    ].forEach(([x, y, rx, ry, t], i) => {
      bloom(moss, x + 6, y - 5, rx, ry, 0.46 - (i % 3) * 0.06, 4100 + i * 9, t);
      if (i % 2 === 0) bloom(deep, x - 10, y + 8, rx * 0.55, ry * 0.55, 0.38, 4400 + i * 9, t + 0.08);
    });
    above('green', 'moss', moss, { z: 428, tint: 'moss', soft: 0.3, ...onClock });
    above('green', 'deep', deep, { z: 429, tint: 'mossDeep', soft: 0.3, ...onClock });

    // one bud, two leaves, standing upright at the outer tips
    const stems = crownSheet(), young = crownSheet();
    const R = rng(4700);
    SHOOTS.forEach(([x, y], i) => {
      const lean = (x - 2300) / 380 + R.gauss(0, 0.14), up = -Math.PI / 2 + lean, t = (i / SHOOTS.length) * 0.75;
      const bx = x - Math.cos(up) * 11, by = y - Math.sin(up) * 11;
      stroke(stems, P([[bx + R.gauss(0, 2), by + 11], [bx, by], [x, y]]), { width: 1.3, load: 0.45, wet: 0.2, pool: 0, pressure: 'taper', ...span(t, t + 0.1), seed: 4710 + i });
      leaf(young, { x, y: y + 1, angle: up + 0.04, len: R.range(10, 14), wid: 3.4, ink: 1.2, dry: 0.1, t: t + 0.1, dur: 0.1, seed: 4730 + i });
      leaf(young, { x: (x + bx) / 2, y: (y + by) / 2 + 1, angle: up - R.range(0.55, 0.95), len: R.range(12, 17), wid: 5, ink: 0.85, t: t + 0.05, dur: 0.12, seed: 4750 + i });
      leaf(young, { x: bx, y: by + 2, angle: up + R.range(0.6, 1), len: R.range(13, 18), wid: 5.6, ink: 0.75, t, dur: 0.12, seed: 4770 + i });
    });
    above('green', 'shoot-stems', stems, { z: 430, seq: [0.55, 0.95] });
    above('green', 'shoots', young, { z: 431, tint: 'mossDeep', seq: [0.6, 1] });
  }

  return out;
}
