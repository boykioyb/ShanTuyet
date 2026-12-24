/** Near slopes: old forest, the wooded knoll, a forest edge. Darker, warmer, a little moss. */
import { massif, crestFn, sweep, oldTree } from '../core/landscape.mjs';

export const group = 'near';

const base = { layer: 'near', tint: 'inkSoft', rough: 10 };

const SLOPES = [
  {
    id: 'near.h1', z: 310, seed: 81, ends: [170, 200], base: 800, mist: 140, knock: true,
    crest: [[140, 706], [230, 628], [300, 582], [366, 596], [430, 650], [520, 668], [640, 712], [820, 750]],
    wash: { edge: 0.46, depth: 40, body: 0.1, spur: 0.3 },
    spurs: [{ p: [[345, 602], [322, 660], [262, 712], [250, 760]], w: 46, side: -1, cun: 6, load: 0.5 }],
    line: { width: 5, load: 0.6, cover: 0.45, to: 420 },
    // [x, drop, height, load]
    trees: [
      [292, 22, 62, 0.45], [318, 10, 76, 0.55], [384, 14, 70, 0.5], [468, 16, 44, 0.3], [540, 14, 36, 0.22], [610, 12, 30, 0.18],
      [238, 66, 104, 0.95], [334, 46, 132, 1.05], [396, 62, 86, 0.85], [188, 70, 66, 0.6],
    ],
    pines: [[268, 46, 6, 52, 30, 0.9], [424, 40, 4, 40, 26, 0.4], [566, 30, 6, 30, 46, 0.22], [690, 20, 4, 24, 36, 0.18], [214, 100, 5, 46, 34, 0.65]],
  },
  {
    id: 'near.h2', z: 320, seed: 83, ends: [240, 220], base: 794, mist: 130, knock: true,
    crest: [[560, 758], [700, 716], [800, 684], [880, 690], [970, 636], [1056, 600], [1112, 622], [1190, 650], [1290, 668], [1370, 718], [1440, 758]],
    wash: { edge: 0.4, depth: 38, body: 0.08, spur: 0.26 },
    spurs: [{ p: [[992, 614], [970, 670], [916, 714], [908, 766]], w: 44, side: -1, cun: 6, load: 0.45 }],
    line: { width: 4.4, load: 0.55, cover: 0.45, from: 900, to: 1180 },
    trees: [
      [872, 14, 40, 0.17], [925, 14, 66, 0.3], [978, 12, 90, 0.75], [1038, 16, 112, 1], [1096, 40, 82, 0.9], [1146, 22, 58, 0.55], [1206, 30, 46, 0.4], [1262, 14, 54, 0.6], [1318, 26, 38, 0.35], [1010, 70, 54, 0.95], [862, 48, 34, 0.35],
    ],
    pines: [[800, 16, 6, 28, 46, 0.22], [1008, 66, 9, 42, 62, 0.8], [1180, 40, 7, 30, 56, 0.45], [946, 60, 5, 38, 30, 0.6], [1290, 38, 6, 26, 44, 0.3], [884, 30, 4, 24, 26, 0.28]],
  },
  // the far side of the hollow between the two slopes: pale treetops in the mist
  {
    id: 'near.h0', z: 300, seed: 85, ends: [150, 170], base: 790, mist: 90, rough: 8,
    crest: [[380, 736], [500, 700], [590, 690], [700, 716], [800, 706], [900, 736]],
    wash: { edge: 0.2, depth: 28, body: 0.05, spur: 0.1 },
    trees: [[556, 10, 30, 0.2], [604, 14, 40, 0.24], [770, 10, 34, 0.22]],
    pines: [[500, 16, 7, 24, 56, 0.2], [670, 20, 9, 30, 70, 0.24], [826, 14, 5, 20, 34, 0.18]],
  },
  {
    id: 'near.knoll', z: 330, seed: 87, ends: [120, 130], base: 764, mist: 90,
    crest: [[2760, 726], [2866, 650], [2945, 630], [3035, 640], [3165, 716]],
    wash: { edge: 0.22, depth: 30, body: 0.05, spur: 0.12 },
    line: { width: 3.6, load: 0.34, cover: 0.35 },
    trees: [[2906, 10, 44, 0.3], [2954, 8, 56, 0.4], [3012, 14, 40, 0.28]],
    pines: [[2870, 24, 4, 24, 28, 0.3], [3062, 20, 5, 22, 32, 0.28]],
  },
  {
    id: 'near.edge', z: 332, seed: 89, ends: [130, 160], base: 786, mist: 100, rough: 8,
    crest: [[4920, 752], [5040, 686], [5160, 650], [5270, 676], [5440, 750]],
    wash: { edge: 0.22, depth: 34, body: 0.05, spur: 0.1 },
    trees: [[5052, 16, 74, 0.45], [5104, 26, 96, 0.55], [5170, 18, 62, 0.4], [5300, 22, 50, 0.3]],
    pines: [[5066, 40, 6, 36, 50, 0.45], [5206, 26, 8, 34, 60, 0.38], [5338, 30, 4, 26, 34, 0.25]],
  },
];

function forest(ctx, slope) {
  const { createSheet, rng, pineMarks, washFn, noise } = ctx;
  const { id, crest: C, trees = [], pines = [], z, seed } = slope;
  const crest = crestFn(C, 10, seed + 3);
  const x0 = C[0][0], x1 = C.at(-1)[0], T = sweep(x0, x1);
  const R = rng(seed + 5);
  const xs = [...trees.map((t) => t[0]), ...pines.map((p) => p[0])];
  const lo = Math.min(...xs) - 130, hi = Math.max(...xs) + 130;
  const rect = { x: lo, y: Math.min(...C.map((p) => p[1])) - 170, w: hi - lo, h: 0 };
  rect.h = slope.base + 90 - rect.y;
  const wood = createSheet('near', rect), leaf = createSheet('near', rect), shade = createSheet('near', rect), moss = createSheet('near', rect);
  // back rows first so that reveal order reads front-over-back
  [...trees].sort((a, b) => a[3] - b[3]).forEach(([x, drop, h, load], i) => {
    oldTree(ctx, { wood, leaf, shade }, x, crest(x) + drop + h * 0.2, { h, load, lean: R.gauss(0, 0.09), t: T(x) * 0.9, seed: seed * 7 + i });
  });
  pines.forEach(([x, drop, n, h, rx, load], i) => pineMarks(leaf, x, crest(x) + drop, {
    count: n, rx, height: h, load, base: (xx) => crest(xx) + drop + 6, t0: T(x - rx), t1: T(x + rx), seed: seed + 40 + i,
  }));
  // foliage and wood dissolve into the mist below the slope
  const fade = (x, y) => noise.smoothstep(slope.base - 4, slope.base - 80, y + (noise.fbm(x / 40, y / 40, seed + 4, 3) - 0.5) * 60);
  for (const s of [wood, leaf, shade]) s.mask(fade);
  // a little moss green low on the slope, under the trees
  washFn(moss, { x: lo, y: rect.y, w: hi - lo, h: rect.h }, (x, y) => {
    const d = y - crest(x);
    if (d < -6) return 0;
    const n = noise.warped(x / 56, y / 34, seed + 8, 1.2, 4);
    const heavy = Math.max(...trees.map((t) => t[3] * Math.exp(-(((x - t[0]) / 70) ** 2))), 0);
    return 0.42 * heavy * noise.smoothstep(0.42, 0.72, n) * noise.smoothstep(-6, 16, d) * Math.exp(-Math.max(0, d) / 62) * fade(x, y);
  }, { time: (x) => T(x), seed: seed + 6 });
  const s = (suffix, sheet, dz, tint, seq) => ({ id: `${id}.${suffix}`, group: id, layer: 'near', z: z + dz, tint, seq, soft: 0.1, sheet, finish: { keepTime: true } });
  return [
    s('moss', moss, 4, 'moss', [0.3, 0.8]),
    s('shade', shade, 5, 'mossDeep', [0.3, 0.75]),
    s('wood', wood, 6, 'ink', [0.35, 0.85]),
    s('leaf', leaf, 7, 'ink', [0.5, 1]),
  ];
}

export function paint(ctx) {
  return SLOPES.flatMap(({ trees, pines, ...m }) => massif(ctx, { ...base, ...m }).concat(forest(ctx, { ...m, trees, pines })));
}
