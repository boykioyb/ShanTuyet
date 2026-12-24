/** Middle distance: the characterful mountain of chapter 1, low ridges, and the terraced hill. */
import { massif, crestFn, sweep } from '../core/landscape.mjs';

export const group = 'mid';

const base = { layer: 'mid', tint: 'inkSoft', rough: 18 };

const RANGES = [
  { id: 'mid.l', z: 205, seed: 51, ends: [260, 200], base: 700, mist: 120, rough: 12, tint: 'mist',
    crest: [[780, 660], [930, 590], [1060, 540], [1140, 556], [1240, 508], [1330, 540], [1470, 610]],
    wash: { edge: 0.24, depth: 40, body: 0.06, spur: 0.2 },
    spurs: [{ p: [[1240, 512], [1212, 566], [1220, 640]], w: 44, side: -1 }],
    dots: [[1100, 10, 8, 24, 0.4], [1262, 8, 9, 26, 0.45]] },

  // the dark mountain: cliffs, texture, trees
  { id: 'mid.m1', z: 220, seed: 7, ends: [170, 230], base: 738, mist: 185, rough: 24, knock: true,
    crest: [[1270, 720], [1360, 626], [1432, 562], [1482, 498], [1532, 476], [1566, 406], [1622, 358], [1670, 374], [1702, 424], [1756, 402], [1808, 458], [1852, 522], [1918, 550], [1972, 516], [2032, 558], [2108, 640], [2210, 712]],
    wash: { edge: 0.62, depth: 62, body: 0.12, spur: 0.62 },
    spurs: [
      { p: [[1622, 362], [1602, 440], [1562, 492], [1568, 566], [1524, 660]], w: 70, side: -1, cun: 20, load: 0.72, spine: 8 },
      { p: [[1626, 366], [1668, 452], [1658, 522], [1702, 592], [1710, 668]], w: 58, side: -1, cun: 15, load: 0.66, spine: 6.5 },
      { p: [[1756, 406], [1744, 478], [1772, 540], [1758, 632]], w: 52, side: -1, cun: 10, load: 0.6, spine: 5 },
      { p: [[1484, 502], [1456, 580], [1470, 660]], w: 48, side: -1, cun: 7, load: 0.55 },
      { p: [[1972, 520], [1948, 582], [1978, 660]], w: 46, side: -1, cun: 7, load: 0.45, spine: 4 },
      { p: [[1808, 462], [1838, 540], [1832, 610]], w: 36, side: -1, cun: 5, load: 0.45 },
    ],
    line: { width: 8.5, load: 0.98, cover: 0.93, from: 1400, to: 2080 },
    dots: [[1530, 2, 16, 34, 0.95], [1628, -1, 11, 22, 1.05], [1757, 2, 13, 28, 1], [1852, 10, 8, 24, 0.8], [1972, 0, 14, 32, 0.85], [1438, 6, 10, 28, 0.8], [1606, 34, 8, 24, 0.75]],
    pines: [[1462, 8, 7, 30, 36], [1800, 92, 8, 27, 46], [1650, 214, 6, 30, 40], [1902, 20, 4, 22, 22], [1356, 14, 5, 24, 26]] },

  { id: 'mid.v', z: 202, seed: 53, ends: [240, 260], base: 640, mist: 110, rough: 8, tint: 'mist',
    crest: [[2060, 620], [2200, 544], [2330, 566], [2480, 520], [2620, 556], [2840, 624]],
    wash: { edge: 0.1, depth: 28, body: 0.025, spur: 0.05 } },

  { id: 'mid.k', z: 225, seed: 57, ends: [220, 220], base: 696, mist: 160, knock: true,
    crest: [[2720, 640], [2878, 522], [2990, 468], [3070, 488], [3162, 458], [3282, 522], [3400, 546], [3580, 620]],
    wash: { edge: 0.36, depth: 46, body: 0.08, spur: 0.32 },
    spurs: [
      { p: [[3162, 462], [3132, 530], [3082, 570], [3078, 640]], w: 52, side: -1, cun: 9, load: 0.42, spine: 4.5 },
      { p: [[2992, 472], [3008, 540], [2978, 610]], w: 40, side: -1, cun: 5, load: 0.38 },
    ],
    line: { width: 5, load: 0.55, cover: 0.62 },
    dots: [[2990, 2, 12, 28, 0.6], [3166, 0, 10, 26, 0.65], [3300, 12, 8, 30, 0.45]],
    pines: [[2886, 14, 5, 20, 28], [3240, 30, 6, 22, 34]] },

  { id: 'mid.low', z: 204, seed: 61, ends: [300, 320], base: 664, mist: 110, rough: 10, tint: 'mist',
    crest: [[3300, 640], [3520, 546], [3702, 528], [3880, 566], [4052, 534], [4250, 522], [4420, 560], [4565, 538], [4800, 626]],
    wash: { edge: 0.2, depth: 30, body: 0.04, spur: 0.12 },
    spurs: [{ p: [[4250, 526], [4226, 580], [4240, 640]], w: 44, side: -1 }],
    dots: [[3702, 4, 8, 28, 0.32], [4260, 2, 10, 34, 0.34], [4560, 6, 7, 24, 0.3]] },

  { id: 'mid.q', z: 206, seed: 71, ends: [240, 320], base: 668, mist: 140, tint: 'mist',
    crest: [[5820, 650], [5990, 522], [6102, 498], [6200, 540], [6332, 486], [6424, 522], [6640, 630]],
    wash: { edge: 0.34, depth: 42, body: 0.06, spur: 0.26 },
    spurs: [{ p: [[6102, 502], [6076, 560], [6088, 630]], w: 44, side: -1 }, { p: [[6332, 490], [6306, 560], [6320, 630]], w: 50, side: -1, cun: 5, load: 0.3 }],
    line: { width: 3.8, load: 0.4, cover: 0.5 },
    dots: [[6100, 2, 9, 26, 0.45], [6336, 4, 8, 24, 0.5]] },
];

const HILL = {
  id: 'mid.terr', z: 228, seed: 67, ends: [200, 220], base: 668, mist: 100, rough: 9, knock: true,
  crest: [[4820, 650], [4958, 522], [5090, 452], [5190, 434], [5298, 472], [5382, 450], [5500, 500], [5642, 560], [5810, 646]],
  wash: { edge: 0.3, depth: 36, body: 0.05, spur: 0.2 },
  spurs: [{ p: [[5190, 438], [5210, 500], [5186, 570], [5200, 630]], w: 40, side: -1 }],
  line: { width: 4.6, load: 0.55, cover: 0.55 },
  dots: [[5196, 0, 14, 34, 0.75], [5382, 2, 9, 26, 0.65], [5010, 12, 7, 24, 0.5]],
  pines: [[5130, 8, 5, 22, 26], [5420, 10, 4, 18, 20]],
};

/** Terraced fields (ruong bac thang): thin broken parallel lines that bend with the hill. */
function terraces(ctx) {
  const { createSheet, stroke, washFn, rng, noise } = ctx;
  const { fbm, smoothstep, clamp, lerp } = noise;
  const crest = crestFn(HILL.crest, 0, 1);
  const T = sweep(4820, 5810);
  const R = rng(73);
  const rect = { x: 4830, y: 380, w: 940, h: 340 };
  const lines = createSheet('mid', rect);
  const green = createSheet('mid', rect);
  // Two flanks of the hill. Each terrace hugs the slope: a blend of the crest shape and a sagging level line,
  // so they bend, crowd together near the gully and open out lower down.
  const fans = [
    { a: 4925, b: 5215, levels: [0.1, 0.19, 0.25, 0.37, 0.52, 0.6, 0.76], sag: 20, foot: (x) => 640 - (x - 4925) * 0.08 },
    { a: 5195, b: 5660, levels: [0.09, 0.15, 0.27, 0.34, 0.39, 0.55, 0.68, 0.84], sag: -14, foot: (x) => 612 + (x - 5195) * 0.1 },
  ];
  fans.forEach((f, fi) => {
    f.levels.forEach((lv, k) => {
      const a = f.a + R.range(-30, 60) - k * 5, b = f.b - R.range(-20, 90) + k * 6;
      const yAt = (x) => {
        const u = clamp((x - a) / (b - a));
        return lerp(crest(x) + 8, f.foot(x), lv) + f.sag * Math.sin(Math.PI * u) * lv * 1.6
          + (fbm(x / 58, k * 3.7 + fi * 11, 77, 3) - 0.5) * 24 + (fbm(x / 17, k * 1.9, 78, 2) - 0.5) * 5;
      };
      let x = a;
      while (x < b - 20) {
        const xe = Math.min(b, x + R.range(26, 190));
        const p = [];
        for (let i = 0; i <= 8; i++) { const xx = lerp(x, xe, i / 8); p.push({ x: xx, y: yAt(xx), w: R.range(0.4, 1.6) }); }
        const fade = smoothstep(a - 10, a + 50, (x + xe) / 2) * smoothstep(b + 10, b - 60, (x + xe) / 2) * (1 - 0.45 * lv);
        stroke(lines, p, { width: R.range(1.6, 4.6), load: (0.22 + 0.62 * fade) * R.range(0.5, 1.2), wet: R.range(0.1, 0.6), dryOut: R.range(0.8, 1.8), wobble: 0.6, pool: 0, pressure: R.pick(['taper', 'swell', 'press']), t0: T(x), t1: T(xe), seed: 800 + fi * 100 + k * 9 + Math.round(x) });
        x = xe + (R.chance(0.3) ? R.range(40, 110) : R.range(-6, 24));
      }
      if ((k + fi) % 2 === 0) {
        washFn(green, { x: a, y: 420, w: b - a, h: 240 }, (x, y) => {
          const d = y - yAt(x);
          if (d < 0 || d > 20) return 0;
          return 0.36 * smoothstep(0, 3, d) * smoothstep(20, 6, d) * smoothstep(a, a + 70, x) * smoothstep(b, b - 70, x)
            * smoothstep(0.34, 0.7, fbm(x / 50, y / 14, 90 + k, 3));
        }, { time: (x) => T(x), seed: 900 + k });
      }
    });
  });
  const s = (id, sheet, z, tint, seq) => ({ id: `mid.terr.${id}`, group: 'mid.terr', layer: 'mid', z, tint, seq, soft: 0.12, sheet, finish: { keepTime: true } });
  return [s('moss', green, 232, 'moss', [0.35, 0.9]), s('terraces', lines, 233, 'inkSoft', [0.3, 1])];
}

export function paint(ctx) {
  return [...RANGES, HILL].flatMap((r) => massif(ctx, { ...base, ...r })).concat(terraces(ctx));
}
