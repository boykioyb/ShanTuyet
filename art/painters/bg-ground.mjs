/**
 * The land the whole scroll stands on: overlapping banks (long contour strokes with washed faces), slope
 * texture, damp earth, stone families, grass clumps, the young tea slope and the footpath to the courtyard.
 * Everything is placed by hand; groundY() is met wherever another painter stands a subject on it.
 */
import { crestOf, contour, hatch, tuft, frond, stone, teaBush } from '../motifs/terrain.mjs';

export const group = 'ground';

const SEGS = [160, 1330, 2560, 3640, 4650, 5600, 6850, 7900];

/** Where other painters' subjects stand: dark marks keep out (level 0) or whisper. */
const QUIET = [[2070, 2545, 0], [3600, 4180, 0.3], [4390, 4540, 0.4], [4570, 4900, 0.35], [5650, 6300, 0.25], [6930, 7270, 0.15]];
const quiet = (ctx, x) => QUIET.reduce((v, [a, b, to]) => {
  const { smoothstep } = ctx.noise;
  return v * (1 - (1 - to) * smoothstep(a - 45, a + 5, x) * smoothstep(b + 45, b - 5, x));
}, 1);

/**
 * Banks, back to front. p = [x, dy from groundY]. face = wash depth under the crest, tone = its density.
 * rank: a bank hides the face of every bank with a smaller rank (mist gap above its crest).
 */
const BANKS = [
  // ---- far ledges: low pale backs behind the standing ground ----
  { rank: 0, p: [[840, -18], [1010, -44], [1190, -36], [1330, -14]], width: 8, load: 0.28, face: 30, tone: 0.16 },
  { rank: 0, p: [[1440, -26], [1600, -66], [1720, -58], [1900, -20]], width: 10, load: 0.38, face: 46, tone: 0.24, hatch: [[1610, 7]] },
  { rank: 0, p: [[3130, -20], [3270, -50], [3450, -30], [3560, -10]], width: 8, load: 0.31, face: 34, tone: 0.17 },
  { rank: 0, p: [[5090, -34], [5200, -52], [5370, -28]], width: 7, load: 0.25, face: 26, tone: 0.13 },
  { rank: 0, p: [[6330, -14], [6450, -50], [6600, -40], [6770, -12]], width: 9, load: 0.34, face: 40, tone: 0.2, hatch: [[6470, 5]] },
  { rank: 0, p: [[7340, -16], [7480, -46], [7640, -30], [7760, -16]], width: 8, load: 0.28, face: 30, tone: 0.15 },

  // ---- the standing ground: a chain, each stroke beginning behind the fall of the one before ----
  { rank: 1, p: [[250, 14], [420, -2], [590, 6], [690, 22]], width: 10, load: 0.34, face: 52, tone: 0.17 },
  { rank: 1, p: [[610, -16], [760, -6], [930, 0], [1080, 26], [1150, 44]], width: 15, load: 0.59, face: 70, tone: 0.24, hatch: [[700, 6]] },
  { rank: 1, p: [[1030, -20], [1210, -4], [1360, 2], [1460, 24]], width: 12, load: 0.45, face: 62, tone: 0.24, hatch: [[1110, 5]] },
  { rank: 1, p: [[1340, -30], [1450, -36], [1560, -12], [1700, 0], [1860, 30], [1920, 48]], width: 14, load: 0.68, face: 92, tone: 0.34, hatch: [[1420, 10], [1620, 6]] },
  { rank: 1, p: [[1790, -16], [1900, -3], [2030, 0], [2085, 1]], width: 13, load: 0.54, face: 50, tone: 0.25, hatch: [[1845, 5]] },
  { rank: 1, p: [[2515, 0], [2610, 6], [2760, 22], [2900, 26], [3010, 40]], width: 12, load: 0.43, face: 62, tone: 0.2 },
  { rank: 1, p: [[2890, -2], [3060, 2], [3240, -6], [3400, 6], [3520, 30]], width: 17, load: 0.67, face: 78, tone: 0.3, hatch: [[2990, 8], [3200, 5]] },
  { rank: 1, p: [[3370, -14], [3520, -3], [3680, 0], [3900, 1], [4030, 6]], width: 9, load: 0.31, face: 40, tone: 0.14, soft: true },
  { rank: 1, p: [[3990, -2], [4180, 0], [4300, -1], [4420, 0], [4530, 8], [4640, 24]], width: 14, load: 0.54, face: 60, tone: 0.23, hatch: [[4210, 6]] },
  { rank: 1, p: [[4440, -3], [4560, 0], [4660, 0], [4790, 0], [4870, 2], [4950, 16]], width: 11, load: 0.41, face: 56, tone: 0.18, hatch: [[4880, 4]] },
  { rank: 1, p: [[4985, -18], [5140, -12], [5280, 6], [5420, -1], [5560, 0], [5720, 1]], width: 13, load: 0.51, face: 34, tone: 0.2, hatch: [[5050, 6]] },
  { rank: 1, p: [[5520, -4], [5700, 0], [5900, 0], [6080, 1], [6260, 2], [6350, 18]], width: 8, load: 0.28, face: 34, tone: 0.11, soft: true },
  { rank: 1, p: [[6345, -15], [6420, -20], [6560, -6], [6680, 8], [6800, 34], [6860, 46]], width: 18, load: 0.72, face: 84, tone: 0.32, hatch: [[6350, 9], [6590, 5]] },
  { rank: 1, p: [[6720, -10], [6850, -1], [6980, 0], [7130, 0], [7260, 4], [7330, 14]], width: 9, load: 0.3, face: 36, tone: 0.12, soft: true },
  { rank: 1, p: [[7240, -12], [7380, -4], [7500, 6], [7640, 20], [7790, 36]], width: 13, load: 0.46, face: 54, tone: 0.19, hatch: [[7300, 6]] },

  // ---- near banks: they rise out below the standing line and give the land its thickness ----
  { rank: 2, p: [[330, 108], [500, 122], [660, 140], [830, 164]], width: 9, load: 0.25, face: 40, tone: 0.11 },
  { rank: 2, p: [[880, 56], [1000, 66], [1170, 96], [1330, 130], [1460, 140]], width: 15, load: 0.51, face: 70, tone: 0.23, hatch: [[960, 7]] },
  { rank: 3, p: [[1240, 158], [1390, 132], [1520, 82], [1640, 72], [1800, 106], [1960, 156]], width: 14, load: 0.72, face: 82, tone: 0.36, hatch: [[1550, 9], [1690, 7]] },
  { rank: 2, p: [[1730, 50], [1860, 66], [1970, 92], [2040, 126]], width: 12, load: 0.45, face: 52, tone: 0.2 },
  { rank: 2, p: [[2600, 96], [2730, 74], [2890, 88], [3060, 126], [3200, 150]], width: 14, load: 0.41, face: 62, tone: 0.18, hatch: [[2680, 5]] },
  { rank: 2, p: [[3180, 46], [3320, 58], [3480, 94], [3640, 124], [3760, 130]], width: 17, load: 0.62, face: 72, tone: 0.27, hatch: [[3250, 8]] },
  { rank: 2, p: [[3720, 138], [3900, 120], [4080, 126], [4210, 150]], width: 10, load: 0.28, face: 42, tone: 0.13 },
  { rank: 2, p: [[4130, 62], [4260, 54], [4380, 82], [4520, 130], [4640, 144]], width: 16, load: 0.56, face: 66, tone: 0.24, hatch: [[4170, 6]] },
  { rank: 2, p: [[4600, 110], [4750, 86], [4880, 96], [5010, 138]], width: 11, load: 0.34, face: 52, tone: 0.15 },
  { rank: 2, p: [[5440, 72], [5580, 86], [5700, 116], [5830, 140]], width: 12, load: 0.38, face: 48, tone: 0.17 },
  { rank: 2, p: [[6060, 130], [6200, 82], [6360, 60], [6500, 82], [6640, 128], [6720, 140]], width: 16, load: 0.54, face: 66, tone: 0.24, hatch: [[6300, 6]] },
  { rank: 2, p: [[6820, 112], [6980, 98], [7120, 112], [7260, 140]], width: 9, load: 0.26, face: 42, tone: 0.11 },
  { rank: 2, p: [[7230, 46], [7350, 58], [7480, 90], [7620, 118], [7700, 140]], width: 15, load: 0.49, face: 62, tone: 0.21, hatch: [[7300, 5]] },
];

/** Banks (by their first x) that carry one of the few burnt-black accents. */
const ACCENT = [610, 1340, 3180, 4130, 6345];

/** Damp earth: [x, dy, rx, ry, density]. */
const DAMP = [
  [700, 44, 70, 9, 0.16], [1270, 56, 56, 10, 0.2], [1560, 112, 86, 13, 0.3], [1745, 34, 44, 7, 0.24], [2680, 58, 60, 8, 0.13],
  [3330, 92, 70, 11, 0.24], [4240, 96, 62, 10, 0.2], [5180, 58, 50, 7, 0.14], [6410, 40, 76, 10, 0.24], [7420, 76, 58, 9, 0.18],
];

/** Stone families: [x, dy, half width, flip, moss]; the first of each family is the large one. */
const STONES = [
  [[566, 40, 35, false, true], [606, 48, 17], [528, 50, 12, true]],
  [[1196, 26, 26, true], [1228, 32, 14]],
  [[1598, 4, 60, false, true], [1656, 14, 32, true], [1544, 16, 22, false, true], [1696, 22, 10], [1510, 24, 8]],
  [[1924, 70, 31, true, true], [1888, 80, 14]],
  [[3238, 30, 44, true, true], [3192, 40, 22], [3282, 42, 14, true], [3318, 46, 8]],
  [[4236, 24, 32, false, true], [4272, 34, 16, true]],
  [[5112, 30, 20, true], [5136, 36, 10]],
  [[6408, -2, 55, true, true], [6466, 10, 29], [6352, 12, 20, true, true], [6506, 18, 9]],
  [[6826, 62, 22, false], [6852, 68, 10]],
  [[7452, 18, 39, false, true], [7496, 30, 20, true], [7412, 34, 12]],
];

/** Silhouettes per family (large one first), so no two neighbours read alike. */
const SHAPE_OF = [
  ['boulder', 'slab', 'peak', 'wedge'], ['slab', 'boulder'], ['split', 'wedge', 'slab', 'boulder'], ['boulder', 'slab'], ['peak', 'boulder', 'slab', 'wedge'],
  ['slab', 'peak'], ['boulder', 'wedge'], ['slab', 'boulder', 'slab', 'peak'], ['boulder', 'slab'], ['split', 'slab', 'boulder'],
];

/** Grass clumps: [x, dy, blades, height, bend, load]. Deliberately uneven, with long empty stretches. */
const GRASS = [
  [492, 36, 7, 30, 0.5, 0.6], [640, 44, 12, 46, 0.3, 0.85], [668, 50, 5, 24, 0.6, 0.6],
  [1150, 40, 8, 34, -0.15, 0.7],
  [1345, -26, 6, 26, 0.55, 0.65], [1500, 14, 14, 58, 0.35, 1.0], [1524, 22, 7, 30, 0.7, 0.8],
  [1712, 8, 9, 42, 0.45, 0.9], [1780, 100, 11, 44, 0.3, 0.85], [1975, -1, 6, 22, 0.3, 0.55],
  [2590, 8, 5, 22, -0.2, 0.45],
  [3200, 28, 10, 44, -0.3, 0.8], [3296, 36, 6, 30, 0.5, 0.65], [3470, 92, 9, 38, 0.4, 0.75],
  [4205, 22, 8, 34, -0.25, 0.7], [4300, 56, 13, 50, 0.45, 0.85],
  [5010, 6, 6, 24, 0.4, 0.55], [5455, 1, 5, 18, 0.3, 0.45],
  [6362, 8, 9, 40, -0.35, 0.8], [6488, 4, 12, 52, 0.55, 0.95], [6560, 82, 7, 30, 0.3, 0.65], [6842, 58, 8, 28, 0.6, 0.6],
  [7398, 28, 9, 36, -0.1, 0.75], [7530, 16, 11, 46, 0.6, 0.8], [7690, 130, 6, 26, 0.4, 0.5],
];

/** Fallen leaves: [x, dy, count, spread]. */
const LEAVES = [[1340, 66, 5, 70], [1840, 34, 4, 50], [3420, 40, 5, 60], [4350, 40, 4, 60], [6600, 40, 3, 40], [7560, 60, 4, 60]];

export function paint(ctx) {
  const { createSheet, washFn, washPoly, dab, rng, noise, groundY } = ctx;
  const { fbm, warped, smoothstep, clamp } = noise;
  const banks = BANKS.map((b, i) => ({ ...b, i, y: crestOf(ctx, b.p), x0: b.p[0][0], x1: b.p.at(-1)[0] }));
  const sprites = [];
  const soilCut = (x) => smoothstep(2130, 2040, x) + smoothstep(2500, 2580, x); // nothing below the surface there

  /** A nearer bank leaves a breath of bare paper above its crest and hides what lies under it. */
  const hidden = (rank, x, y) => banks.reduce((v, f) => {
    if (f.rank <= rank || x < f.x0 || x > f.x1) return v;
    const inside = smoothstep(f.x0, f.x0 + 90, x) * smoothstep(f.x1, f.x1 - 120, x);
    return v * (1 - 0.88 * inside * smoothstep(-20, -4, y - f.y(x)));
  }, 1);

  for (let g = 0; g < SEGS.length - 1; g++) {
    const a = SEGS[g], b = SEGS[g + 1];
    const id = `ground.g${g + 1}`;
    const mine = banks.filter((k) => k.x0 >= a && k.x0 < b);
    const lo = Math.min(...mine.map((k) => k.x0)) - 30, hi = Math.max(b, ...mine.map((k) => k.x1)) + 30;
    const T = (x) => clamp((x - lo) / (hi - lo));
    const rect = { x: lo - 120, y: 640, w: hi - lo + 240, h: 345 };
    const wash = createSheet('main', rect, { ppu: 0.75 });
    const line = createSheet('main', rect, { ppu: 1.5 });
    const inSeg = (x) => x >= a && x < b;

    for (const k of mine) {
      const R = rng(900 + k.i);
      // ---- the face of the bank: a pooled edge under the crest, streaked downhill, gone into paper ----
      const slant = R.pick([1.4, 2.2, -1.6]);
      const lean = (x) => slant * (0.7 + 0.6 * fbm(x / 170, k.i * 2.3, 37, 3));
      washFn(wash, { x: k.x0 - 30, y: 660, w: k.x1 - k.x0 + 60, h: 300 }, (x, y) => {
        const c = k.y(x) + (fbm(x / 13, k.i, 31, 3) - 0.5) * 7;
        const d = y - c;
        if (d < 0) return 0;
        const ends = smoothstep(k.x0 - 20, k.x0 + 70, x) * smoothstep(k.x1 + 20, k.x1 - (k.x1 - k.x0) * 0.45, x);
        const depth = k.face * (0.45 + 1.2 * smoothstep(0.28, 0.72, fbm(x / 120, k.i * 3.7, 32, 3)));
        const streak = smoothstep(0.34, 0.72, warped((x + (y - k.y(x)) * lean(x)) / 34, y / 80, 33 + k.i, 1.6, 4));
        const pool = smoothstep(0.3, 0.72, warped(x / 95, y / 46, 34, 1.2, 4));
        const lip = Math.exp(-d / 9) * (0.4 + 0.9 * pool);
        const body = smoothstep(depth, depth * 0.1, d) * (0.15 + 1.5 * pool) * (0.78 + 0.32 * streak);
        const v = k.tone * (0.8 * lip + 1.15 * body) * smoothstep(0, 2.5, d);
        return clamp(v, 0, 0.6) * ends * hidden(k.rank, x, y) * soilCut(x) * smoothstep(955, 885, y + (fbm(x / 70, y / 40, 36, 3) - 0.5) * 50) * (0.45 + 0.55 * quiet(ctx, x));
      }, { time: (x, y) => clamp(T(x) + 0.05 * clamp((y - k.y(x)) / 100)), seed: 35 + k.i });

      // ---- bones ----
      const q = 0.55 + 0.45 * Math.min(quiet(ctx, k.x0 + 40), quiet(ctx, (k.x0 + k.x1) / 2));
      contour(ctx, line, k.p, { width: k.width * (k.soft ? 0.9 : 1.15), load: k.load * (k.soft ? 1 : q) * (k.rank === 0 ? 0.6 : 0.9), wet: k.load > 0.9 ? 0.4 : k.load > 0.65 ? 0.2 : 0.07, time: T, seed: 100 + k.i * 7, rough: k.soft ? 1.2 : 2.6, q: (x) => quiet(ctx, x), accent: ACCENT.includes(k.p[0][0]) });
      (k.hatch ?? []).forEach(([x, n], j) => {
        if (quiet(ctx, x) < 0.6) return;
        hatch(ctx, line, k.p, x, { n: n + 3, len: 13 + k.width * 0.6, load: k.load * 0.62, time: T, seed: 300 + k.i * 5 + j, dir: k.i % 3 === 0 ? 1 : -1 });
      });
    }

    // ---- damp earth ----
    for (const [x, dy, rx, ry, density] of DAMP) {
      if (!inSeg(x)) continue;
      const y = groundY(x) + dy;
      washPoly(wash, [[x - rx, y + 2], [x - rx * 0.4, y - ry], [x + rx * 0.3, y - ry * 0.5], [x + rx, y + ry * 0.5], [x + rx * 0.2, y + ry], [x - rx * 0.6, y + ry * 0.7]], {
        density, edge: 'soft', spread: 0.24, bloom: 0.75, t0: T(x - rx), t1: T(x + rx), seed: Math.round(x),
      });
    }

    // ---- the soil cross-section belongs to the seed painter: only a soft surface line ----
    if (g === 1) {
      contour(ctx, line, [[2062, 1], [2180, 0], [2300, 0]], { width: 5, load: 0.34, wet: 0.2, time: T, seed: 61, rough: 0.8 });
      contour(ctx, line, [[2318, 1], [2440, 0], [2532, 2]], { width: 4.5, load: 0.3, wet: 0.15, time: T, seed: 62, rough: 0.8 });
    }

    // ---- grass, leaves ----
    GRASS.forEach(([x, dy, n, h, bend, load], i) => {
      if (!inSeg(x)) return;
      tuft(ctx, line, x, groundY(x) + dy, { n: n + 3, h: h * 1.25, bend, load: load * 0.85, width: 1.8 + h * 0.03, t: T(x), seed: 700 + i });
    });
    LEAVES.forEach(([x, dy, count, spread], i) => {
      if (!inSeg(x)) return;
      const R = rng(800 + i);
      for (let n = 0; n < count; n++) {
        const xx = x + R.gauss(0, spread * 0.5);
        dab(line, xx, groundY(xx) + dy + R.gauss(0, 9), { angle: R.range(-0.7, 0.7) + (R.chance(0.5) ? Math.PI : 0), len: R.range(7, 13), width: R.range(3, 5), load: R.range(0.35, 0.8), t: T(xx), seed: R.int(1, 1e9) });
      }
    });

    const s = (suffix, sheet, z, seq, extra = {}) => ({ id: `${id}.${suffix}`, group: id, layer: 'main', z, tint: 'inkSoft', seq, soft: 0.08, sheet, finish: { keepTime: true }, ...extra });
    sprites.push(s('wash', wash, 388, [0, 0.78]), s('line', line, 391, [0.18, 1], { tint: 'ink' }));
  }

  sprites.push(...stones(ctx), ...teaSlope(ctx), ...footpath(ctx));
  return sprites;
}

/** Each family stands on paper of its own, so no contour runs through a stone. */
function stones(ctx) {
  const { createSheet, groundY } = ctx;
  return STONES.flatMap((family, i) => {
    const [x, dy, s] = family[0], y = groundY(x) + dy;
    const rect = { x: x - 150, y: y - s * 2.4 - 20, w: 300, h: s * 3.4 + 80 };
    const knock = createSheet('main', rect, { ppu: 0.75 }), tone = createSheet('main', rect, { ppu: 1.0 });
    const line = createSheet('main', rect, { ppu: 1.5 }), moss = createSheet('main', rect, { ppu: 0.75 });
    let green = false;
    family.forEach(([sx, sdy, ss, flip = false, m = false], j) => {
      green ||= m;
      stone(ctx, { knock: ss > 7 ? knock : null, tone, line, moss: m ? moss : null }, sx, groundY(sx) + sdy, ss, {
        flip, shape: SHAPE_OF[i % SHAPE_OF.length][j % 4], seed: 2000 + i * 20 + j, load: j === 0 ? 1 : 0.8, t: j * 0.12, tall: j === 0 ? 1 : 0.85,
      });
    });
    const g = `ground.rock${i + 1}`;
    const o = (suffix, sheet, z, tint, seq, extra = {}) => ({ id: `${g}.${suffix}`, group: g, layer: 'main', z, tint, seq, soft: 0.12, sheet, ...extra });
    return [
      o('paper', knock, 392, 'ink', [0, 0.4], { blend: 'knock' }),
      o('tone', tone, 392.4, 'inkSoft', [0.1, 0.7]),
      ...(green ? [o('moss', moss, 392.6, 'mossDeep', [0.5, 1])] : []),
      o('line', line, 393, 'ink', [0.2, 1]),
    ];
  });
}

/** Young tea rows on a gentle slope behind the standing line, shrinking and paling with distance. */
function teaSlope(ctx) {
  const { createSheet, washFn, stroke, rng, noise, groundY } = ctx;
  const { smoothstep, fbm, warped, clamp } = noise;
  const rect = { x: 2560, y: 650, w: 620, h: 180 };
  const wash = createSheet('main', rect, { ppu: 0.75 });
  const line = createSheet('main', rect, { ppu: 1.5 }), moss = createSheet('main', rect, { ppu: 1.0 });
  const T = (x) => clamp((x - 2600) / 540);
  const fade = (x) => smoothstep(2620, 2720, x) * (1 - 0.5 * smoothstep(2860, 2960, x)) * smoothstep(3130, 3040, x);
  // rows follow the swell of the slope: [x from, x to, dy left, dy right, arch, bush radius, load]
  const rows = [
    [2760, 2985, -58, -70, 14, 7.5, 0.34],
    [2685, 3040, -36, -52, 18, 10.5, 0.46],
    [2730, 3100, -13, -30, 15, 14, 0.62],
    [2640, 3010, 12, -6, 12, 18.5, 0.82],
  ];
  rows.forEach(([x0, x1, d0, d1, arch, r, load], i) => {
    const R = rng(1200 + i);
    const y = (x) => {
      const u = (x - x0) / (x1 - x0);
      return groundY(x) + noise.lerp(d0, d1, u) - arch * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)) + 3 * Math.sin(x / 47 + i * 2);
    };
    // bushes grow into one another in short runs, then the row breaks
    let x = x0 + R.range(0, 16), n = 0, run = R.int(2, 5);
    while (x < x1) {
      const rr = r * R.range(0.65, 1.3);
      teaBush(ctx, { line, moss }, x, y(x) + R.gauss(0, r * 0.12), rr, { load: load * fade(x) * R.range(0.75, 1.2), t: T(x), seed: 1300 + i * 60 + n, green: R.chance(0.5) });
      n++;
      run--;
      x += rr * R.range(1.25, 1.75) + (run <= 0 ? r * R.range(1.2, 3.2) : 0);
      if (run <= 0) run = R.int(2, 6);
    }
    // the terrace under the row: two long broken pulls
    const mid = noise.lerp(x0, x1, R.range(0.4, 0.62));
    [[x0 - 26, mid - 8], [mid + 22, x1 + 34]].forEach(([a, b], k) => {
      const P = [0, 0.33, 0.66, 1].map((u) => noise.lerp(a, b, u)).map((xx) => ({ x: xx, y: y(xx) + r * 0.36 + 2 }));
      stroke(line, P, { width: r * 0.42, load: load * 0.66 * fade((a + b) / 2), wet: 0.12, dryOut: 1.1, wobble: 0.8, pool: 0, split: 0.4, pressure: k ? 'swell' : 'press', t0: T(a), t1: T(b), seed: R.int(1, 1e9) });
    });
  });
  washFn(wash, { x: 2600, y: 670, w: 540, h: 150 }, (x, y) => {
    const top = groundY(x) - 80 + (fbm(x / 70, 2.5, 71, 3) - 0.5) * 22 - (x - 2640) * 0.04;
    const streak = smoothstep(0.38, 0.72, warped(x / 90, (y + x * 0.07) / 13, 72, 1, 4));
    return 0.2 * fade(x) * smoothstep(top, top + 16, y) * smoothstep(groundY(x) + 26, groundY(x) - 30, y) * (0.25 + 1.1 * streak);
  }, { time: (x) => T(x), seed: 73 });
  const s = (suffix, sheet, z, tint, seq) => ({ id: `ground.tea.${suffix}`, group: 'ground.tea', layer: 'main', z, tint, seq, soft: 0.1, sheet, finish: { keepTime: true } });
  return [s('wash', wash, 388.5, 'moss', [0, 0.7]), s('leaf', moss, 389, 'mossDeep', [0.25, 0.9]), s('line', line, 389.5, 'inkSoft', [0.15, 1])];
}

/** A faint footpath from the near bank, winding up towards the courtyard; it narrows as it goes. */
function footpath(ctx) {
  const { createSheet, stroke, softMark, washFn, rng, noise } = ctx;
  const { smoothstep, clamp, fbm } = noise;
  const R = rng(88);
  const sheet = createSheet('main', { x: 4860, y: 730, w: 760, h: 270 }, { ppu: 1.5 });
  const wash = createSheet('main', { x: 4860, y: 730, w: 760, h: 270 }, { ppu: 0.75 });
  // [centre x, centre y, half width]
  const P = [[5040, 928, 32], [5130, 910, 28], [5215, 898, 25], [5268, 876, 20], [5306, 852, 15], [5366, 831, 11], [5450, 815, 8], [5530, 798, 4]];
  const side = (d, seed, from, to) => {
    const pts = P.slice(from, to).map(([x, y, w]) => ({ x: x + R.gauss(0, 4), y: y + d * w * 0.55 + (fbm(x / 30, seed, 89, 3) - 0.5) * 6 }));
    stroke(sheet, pts, { width: d > 0 ? 6 : 4.5, load: d > 0 ? 0.55 : 0.42, wet: 0.2, dryOut: 1.1, wobble: 0.8, pool: 0.2, pressure: 'swell', t0: from / P.length, t1: to / P.length, seed: R.int(1, 1e9) });
  };
  side(-1, 1, 0, 4); side(-1, 2, 3, 6); side(-1, 3, 5, 8);
  side(1, 4, 0, 3); side(1, 5, 3, 7);
  for (let i = 0; i < 16; i++) {
    const u = R() * (P.length - 1.001), k = Math.floor(u), f = u - k;
    const x = noise.lerp(P[k][0], P[k + 1][0], f), y = noise.lerp(P[k][1], P[k + 1][1], f), w = noise.lerp(P[k][2], P[k + 1][2], f);
    softMark(sheet, x + R.gauss(0, 8), y + R.gauss(0, w * 0.3), { rx: w * R.range(0.1, 0.24) + 1.5, ry: w * 0.07 + 0.8, load: R.range(0.25, 0.55), t: u / P.length, seed: R.int(1, 1e9) });
  }
  washFn(wash, { x: 4880, y: 750, w: 710, h: 225 }, (x, y) => {
    let best = 9;
    for (let k = 0; k < P.length - 1; k++) {
      const [ax, ay, aw] = P[k], [bx, by, bw] = P[k + 1];
      const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2));
      best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, (y - ay - (by - ay) * t) * 1.7) / noise.lerp(aw, bw, t));
    }
    // the worn earth stays paper; the verges are barely toned
    const q = best + (fbm(x / 22, y / 14, 90, 3) - 0.5) * 0.8;
    return 0.11 * smoothstep(0.7, 1.15, q) * smoothstep(2.3, 1.2, q) * smoothstep(4900, 5040, x) * smoothstep(975, 935, y);
  }, { time: (x) => clamp((x - 4960) / 580), seed: 91 });
  const s = (suffix, sheet, z, seq) => ({ id: `ground.path.${suffix}`, group: 'ground.path', layer: 'main', z, tint: 'inkSoft', seq, soft: 0.1, sheet, finish: { keepTime: true } });
  return [s('wash', wash, 389.8, [0, 0.8]), s('line', sheet, 392, [0.2, 1])];
}
