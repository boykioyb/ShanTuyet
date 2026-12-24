/**
 * Sparse framing foreground: an old pine bough in the first screen, and low dark forms (mossy rocks, ferns,
 * long grass, a fallen branch) rising from the near edge at the transitions, never in front of a subject.
 */
import { pts } from '../core/landscape.mjs';
import { tuft, frond, stone } from '../motifs/terrain.mjs';

export const group = 'fore';

/**
 * The pine of the opening view: it leans in from the top right and hangs over the pale sun.
 * The fore layer is magnified by parallax, so on screen this sits a little above and right of the disc.
 */
function bough(ctx) {
  const { createSheet, stroke, dab, softMark, spatter, rng, noise } = ctx;
  const { clamp, smoothstep, fbm } = noise;
  const R = rng(211);
  const rect = { x: 1520, y: -150, w: 760, h: 520 };
  const wash = createSheet('fore', rect, { ppu: 0.75 }), wood = createSheet('fore', rect), needles = createSheet('fore', rect);
  // limbs are chains of short straight pulls: old wood turns at elbows, it does not curve
  const limb = (p, width, o) => {
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, ay] = p[i], [bx, by] = p[i + 1];
      const w = width * (1 - (i / p.length) * 0.6);
      const mx = (ax + bx) / 2 + R.gauss(0, 4), my = (ay + by) / 2 + R.gauss(0, 4);
      stroke(wood, pts([[ax, ay, 1.15], [mx, my, 0.85], [bx, by, 0.9]]), {
        width: w, wet: 0.14, load: 0.92, dryOut: 0.7, wobble: 1, pool: 0.3, split: 0.2, pressure: i === p.length - 2 ? 'taper' : 'even',
        t0: o.t + (i / p.length) * 0.2, t1: o.t + ((i + 1) / p.length) * 0.2, seed: o.seed * 40 + i,
      });
      // no knot on the last pull: a twig ends in a point, not a bead
      if (i < p.length - 2) softMark(wood, bx, by, { rx: w * R.range(0.36, 0.52), ry: w * 0.32, angle: Math.atan2(by - ay, bx - ax), load: 0.95, t: o.t + 0.2, seed: o.seed * 40 + i + 20 });
    }
  };
  // the trunk end thins away upward: it leaves the picture as a dry tail, never as a cut
  stroke(wood, pts([[2204, -64, 0.5], [2160, -26, 0.75], [2146, 10, 0.9], [2108, 46, 1], [2082, 72, 0.75]]), { width: 31, wet: 0.2, load: 0.9, dryOut: 0.8, wobble: 1, pool: 0, split: 0.3, pressure: 'even', t0: 0, t1: 0.08, seed: 30 });
  stroke(wood, pts([[2152, 2], [2190, -14], [2212, -48]]), { width: 9, wet: 0.08, load: 0.7, dryOut: 1.8, wobble: 1, pool: 0, t0: 0.08, t1: 0.14, seed: 31 });
  limb([[2112, 40], [2070, 80], [1994, 86], [1950, 134], [1868, 160], [1800, 184], [1726, 180], [1678, 208]], 27, { t: 0.04, seed: 1 });
  // one unbroken dry sinew carries the eye out to the last tuft
  stroke(wood, pts([[1870, 160], [1800, 183], [1726, 181], [1680, 206], [1660, 208]]), { width: 7.5, wet: 0.2, load: 0.9, dryOut: 0.7, wobble: 0.8, pool: 0, pressure: 'even', t0: 0.16, t1: 0.25, seed: 32 });
  limb([[2070, 80], [2012, 122], [1948, 150], [1956, 214]], 13, { t: 0.2, seed: 3 });
  limb([[1994, 86], [1924, 56], [1862, 46], [1808, 20]], 10, { t: 0.25, seed: 4 });
  limb([[1868, 160], [1838, 204], [1782, 222], [1762, 254]], 8, { t: 0.35, seed: 5 });
  limb([[1800, 184], [1756, 150], [1704, 142]], 5.5, { t: 0.4, seed: 6 });
  // bark: dry scales across the grain, knots and moss dots
  const spine = [[2112, 40], [2070, 80], [1994, 86], [1950, 134], [1868, 160], [1800, 184]];
  for (let i = 0; i < 34; i++) {
    const k = R.int(0, spine.length - 2), u = R();
    const x = noise.lerp(spine[k][0], spine[k + 1][0], u) + R.gauss(0, 5), y = noise.lerp(spine[k][1], spine[k + 1][1], u) + R.gauss(0, 6);
    stroke(wood, pts([[x + 4, y - 7], [x - R.range(2, 7), y - 1], [x - 1, y + 7]]), { width: R.range(2.2, 4.6), load: R.range(0.55, 1.1), wet: 0.05, dryOut: 2, pool: 0, t0: 0.3, t1: 0.33, seed: 20 + i });
    if (i % 5 === 0) softMark(wood, x, y - 8, { rx: R.range(3, 6), ry: R.range(2, 3.4), load: 1.2, t: 0.35, seed: 80 + i });
  }
  // needle fans [x, y, radius, lean]: quick dry flicks thrown from a twig end, a wet dark core where the brush touched first
  const fans = [
    [2080, 52, 33, 0.3], [2058, 66, 27, -0.5], [2102, 76, 22, 0.9], [2012, 46, 24, -0.1],
    [1958, 222, 34, 0.2], [1932, 214, 30, -0.6], [1982, 214, 24, 0.7], [2004, 168, 24, 0.5], [1988, 180, 18, -0.2],
    [1924, 122, 22, 0.2],
    [1812, 16, 36, 0.1], [1786, 28, 28, -0.6], [1842, 24, 26, 0.6], [1862, 42, 18, -0.1],
    [1760, 258, 31, 0.1], [1782, 250, 22, 0.8], [1736, 252, 25, -0.7],
    [1704, 142, 28, -0.2], [1728, 136, 21, 0.4],
    [1676, 208, 36, -0.15], [1650, 216, 27, -0.7], [1704, 196, 27, 0.55], [1890, 156, 20, 0.0],
  ];
  // each twig end carries a flat, crowded pad: a main fan and two half-hidden ones beside it
  const pads = fans.flatMap(([cx, cy, r, tilt]) => [
    [cx, cy, r * 1.3, tilt, 1],
    [cx - r * R.range(0.45, 0.9), cy + R.range(-3, 8), r * R.range(0.8, 1.05), tilt - R.range(0.2, 0.6), 0.7],
    [cx + r * R.range(0.45, 0.9), cy + R.range(0, 10), r * R.range(0.7, 1), tilt + R.range(0.2, 0.6), 0.55],
  ]);
  pads.forEach(([cx, cy, r, tilt, weight], i) => {
    const t = 0.25 + clamp((2090 - cx) / 440) * 0.65;
    softMark(wash, cx + R.gauss(0, 5), cy - r * 0.22, { rx: r * R.range(0.95, 1.35), ry: r * R.range(0.34, 0.5), angle: tilt * 0.2, load: R.range(0.26, 0.46) * weight, soft: 0.9, t, seed: 300 + i });
    const n = R.int(14, 21), dark = R.range(0.5, 1.15) * (0.35 + 0.65 * weight);
    for (let k = 0; k < n; k++) {
      const a = -Math.PI / 2 + tilt * 0.6 + R.range(-1.7, 1.7);
      const l = r * R.range(0.6, 1.25);
      const sx = cx + R.gauss(0, r * 0.14), sy = cy + R.gauss(0, 2);
      const ex = sx + Math.cos(a) * l * 1.2, ey = sy + Math.sin(a) * l * 0.74 + l * 0.08;
      stroke(needles, [{ x: sx, y: sy }, { x: (sx + ex) / 2, y: (sy + ey) / 2 - l * 0.07 }, { x: ex, y: ey }], {
        width: R.range(1.2, 2.5), load: dark * R.range(0.45, 1.2), wet: R.range(0.05, 0.3), dryOut: 0.8, wobble: 0.35, pool: 0, pressure: 'taper', t0: t + k * 0.002, t1: t + k * 0.002 + 0.02, seed: 1000 + i * 40 + k,
      });
    }
    if (weight === 1) {
      for (let k = 0; k < 3; k++) {
        dab(needles, cx + R.gauss(0, r * 0.2), cy - R.range(0, r * 0.1), { angle: R.gauss(0, 0.25), len: r * R.range(0.4, 0.65), width: r * R.range(0.1, 0.18), load: 1.15, wet: 0.7, t, seed: 600 + i * 4 + k });
      }
      spatter(needles, cx, cy - 6, { radius: r * 0.7, count: 3, size: 1.2, t, seed: 400 + i });
    }
  });
  // tall screens see bare paper above y 0: the wood breaks up and is gone before the sprite ends
  const fade = (x, y) => smoothstep(-58, 34, y + (fbm(x / 16, y / 34, 219, 4) - 0.5) * 56);
  for (const sh of [wash, wood, needles]) sh.mask(fade);
  const s = (id, sheet, z, tint, seq) => ({ id: `fore.bough.${id}`, group: 'fore.bough', layer: 'fore', z, tint, seq, soft: 0.1, sheet });
  return [s('wash', wash, 510, 'mossDeep', [0.3, 0.8]), s('wood', wood, 511, 'ink', [0, 0.6]), s('needles', needles, 512, 'ink', [0.35, 1])];
}

/**
 * One clump rising from the near edge. rocks: [dx, dy, s, flip, shape]; grass: [dx, dy, blades, height, bend];
 * ferns: [dx, dy, side, length]; branch: polyline of a fallen limb. Offsets and sizes are scaled by k.
 * Everything melts into paper below `foot`.
 */
function clump(ctx, id, x, y, o) {
  const { createSheet, stroke, softMark, washPoly, rng, noise } = ctx;
  const { rocks = [], grass = [], ferns = [], branch, seed, foot = 1008, load = 1.05, k = 1 } = o;
  const R = rng(seed);
  const rect = { x: x - 330, y: y - 300, w: 660, h: 420 };
  const knock = createSheet('fore', rect, { ppu: 0.75 }), tone = createSheet('fore', rect, { ppu: 0.75 });
  const ink = createSheet('fore', rect, { ppu: 1.25 }), moss = createSheet('fore', rect, { ppu: 0.75 });
  // a little damp shadow gathered under each thing, never one pad under all
  const shadow = (cx, cy, w, i) => washPoly(tone, [[-1, 0.02], [-0.5, -0.2], [0.05, -0.08], [0.6, -0.24], [1, 0.06], [0.3, 0.2], [-0.55, 0.18]].map(([u, v]) => [cx + u * w, cy + v * w * 0.8]), {
    density: 0.2, edge: 'soft', spread: 0.34, bloom: 1, t0: 0, t1: 0.6, seed: seed + 100 + i,
  });
  rocks.forEach(([dx, dy, s, flip = false, shape = 'peak'], i) => {
    shadow(x + dx * k, y + dy, s * k * 1.25, i);
    stone(ctx, { knock, tone, line: ink, moss }, x + dx * k, y + dy, s * k, { flip, shape, seed: seed * 7 + i, load: 1.2, body: 0.3, t: 0.1 + i * 0.1 });
  });
  if (branch) {
    const P = branch.map(([dx, dy, w = 1]) => ({ x: x + dx * k, y: y + dy, w }));
    stroke(ink, P, { width: 13 * k, load, wet: 0.2, dryOut: 1, wobble: 1, pool: 0.4, split: 0.5, pressure: 'press', t0: 0.2, t1: 0.6, seed: seed + 5 });
    for (let i = 1; i < P.length - 1; i++) {
      const p = P[i], d = i % 2 ? -1 : 1;
      stroke(ink, [p, { x: p.x + R.range(8, 24), y: p.y + d * R.range(10, 24) }, { x: p.x + R.range(26, 50), y: p.y + d * R.range(14, 30) }], { width: R.range(3.4, 6), load: load * 0.8, wet: 0.08, dryOut: 1.6, wobble: 1, pool: 0, t0: 0.5, t1: 0.7, seed: seed + 10 + i });
    }
  }
  grass.forEach(([dx, dy, n, h, bend], i) => {
    tuft(ctx, ink, x + dx * k, y + dy, { n, h: h * k, bend, load: load * R.range(0.7, 1.1), width: 2.8 + h * k * 0.028, t: 0.2 + i * 0.15, seed: seed * 3 + i });
    if (i === 0) shadow(x + dx * k, y + dy, h * k * 0.55, 20);
  });
  ferns.forEach(([dx, dy, side, len], i) => frond(ctx, ink, x + dx * k, y + dy, { side, len: len * k, rise: R.range(0.55, 0.85), load: load * (i % 2 ? 0.6 : 0.95), t: 0.35 + i * 0.12, seed: seed * 5 + i }));
  for (let i = 0; i < 4; i++) softMark(ink, x + R.gauss(0, 55) * k, y + R.range(0, 16), { rx: R.range(2.5, 8), ry: R.range(1.2, 3), load: R.range(0.35, 0.85), t: 0.9, seed: seed + 30 + i });
  const fade = (px, py) => noise.smoothstep(foot, foot - 55, py + (noise.fbm(px / 24, py / 24, seed + 9, 3) - 0.5) * 36);
  for (const s of [ink, tone, knock, moss]) s.mask(fade);
  const s = (suffix, sheet, z, tint, seq, extra = {}) => ({ id: `${id}.${suffix}`, group: id, layer: 'fore', z, tint, seq, soft: 0.12, sheet, ...extra });
  return [
    ...(rocks.length ? [s('paper', knock, 513, 'ink', [0, 0.4], { blend: 'knock' }), s('moss', moss, 516, 'mossDeep', [0.5, 1])] : []),
    s('tone', tone, 514, 'inkSoft', [0, 0.6]),
    s('ink', ink, 517, 'ink', [0.2, 1]),
  ];
}

export function paint(ctx) {
  return [
    ...bough(ctx),
    // opening view, bottom left: the dominant mossy rock and ferns, cut by the edge, below the text
    ...clump(ctx, 'fore.f1', 575, 985, {
      seed: 221, k: 1.6, rocks: [[0, 0, 56, false, 'boulder'], [70, 6, 24, true, 'slab']],
      ferns: [[-34, -8, -1, 92], [-22, -18, -1, 62], [44, -6, 1, 72]], grass: [[-60, 0, 10, 66, -0.35], [92, 6, 7, 40, 0.55]],
    }),
    // before the young tree: only long grass leaning inward
    ...clump(ctx, 'fore.f2', 1938, 990, { seed: 223, grass: [[0, 0, 13, 112, -0.25], [28, 6, 6, 50, 0.15]] }),
    // under the chapter-four text: only a low fallen branch
    ...clump(ctx, 'fore.f3', 2965, 988, { seed: 225, load: 0.8, branch: [[-92, 14, 1.2], [-44, -2, 1], [-4, 4, 0.8], [46, -14, 0.6], [80, -10, 0.3]] }),
    ...clump(ctx, 'fore.f4', 4285, 988, {
      seed: 227, k: 1.4, rocks: [[14, 0, 50, true, 'wedge'], [-48, 8, 22, false, 'boulder']], grass: [[-74, 0, 10, 74, -0.25]],
    }),
    ...clump(ctx, 'fore.f5', 5300, 986, { seed: 229, k: 0.9, grass: [[0, 0, 10, 82, 0.45]], ferns: [[-14, 2, -1, 70]] }),
    ...clump(ctx, 'fore.f6', 6690, 986, {
      seed: 239, k: 1.55, rocks: [[0, 0, 52, false, 'split'], [68, 8, 20, true, 'boulder']], ferns: [[-42, -6, -1, 90], [-30, -16, -1, 56]], grass: [[52, -2, 9, 48, 0.3]],
    }),
    ...clump(ctx, 'fore.f7', 7575, 988, { seed: 233, k: 0.95, grass: [[24, 0, 13, 100, 0.4], [-44, 10, 6, 46, -0.3]] }),
  ];
}
