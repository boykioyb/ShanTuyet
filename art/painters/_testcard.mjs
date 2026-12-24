/**
 * Engine proof sheet (group "test"), laid out in x 0..2400, y 0..1000.
 * Also the reference for how painters are meant to use the API: lines and washes that must appear at
 * different moments go into different sprites (time is the MINIMUM per pixel inside one sheet).
 */
export const group = 'test';

export function paint(ctx) {
  const { createSheet, stroke } = ctx;
  const sprites = [];
  const add = (id, sheet, extra = {}) => sprites.push({ id: `test-${id}`, group, layer: 'main', tint: 'ink', seq: [0, 1], soft: 0.06, sheet, ...extra });
  strokes(ctx, add);
  washes(ctx, add);
  leaves(ctx, add);
  mountain(ctx, add);
  tree(ctx, add);
  return sprites;
}

/** a. eight strokes soggy -> bone dry, thin -> thick; b. long S calligraphy. */
function strokes({ createSheet, stroke }, add) {
  const a = createSheet('main', { x: 10, y: 10, w: 760, h: 560 });
  const spec = [
    [10, 1.0, 1.0, 0.1], [16, 0.95, 0.85, 0.2], [22, 0.75, 0.9, 0.35], [28, 0.62, 0.7, 0.4],
    [34, 0.45, 1.0, 0.6], [40, 0.32, 1.0, 0.8], [46, 0.16, 1.0, 1.0], [56, 0.02, 1.1, 1.2],
  ];
  let y = 55;
  spec.forEach(([width, wet, load, dryOut], i) => {
    stroke(a, [{ x: 70, y: y + 4 }, { x: 240, y: y - 6 }, { x: 460, y: y + 3 }, { x: 690, y: y - 8 }],
      { width, wet, load, dryOut, pressure: i % 3 === 2 ? 'press' : 'taper', t0: i / 9, t1: (i + 1.6) / 10, seed: 100 + i });
    y += 30 + width * 0.85;
  });
  add('strokes', a, { seq: [0, 0.7] });

  const b = createSheet('main', { x: 10, y: 560, w: 760, h: 420 });
  stroke(b, [
    { x: 110, y: 660, w: 0.8 }, { x: 260, y: 630, w: 1.1 }, { x: 360, y: 700, w: 0.45 }, { x: 320, y: 790, w: 0.55 },
    { x: 340, y: 870, w: 1.25 }, { x: 470, y: 905, w: 1.0 }, { x: 590, y: 850, w: 0.4 }, { x: 700, y: 770, w: 0.75 },
  ], { width: 52, wet: 0.5, load: 1.05, dryOut: 1.0, split: 0.8, wobble: 0.5, pressure: (s) => (s < 0.04 ? 0.8 + s * 5 : s > 0.88 ? 1 - (s - 0.88) * 5 : 1), seed: 7 });
  add('s', b, { seq: [0.1, 0.8] });
}

/** c. four washes: hard blob, wet-on-wet, mist fade, moss over ink. */
function washes({ createSheet, washPoly, washFn, noise }, add) {
  const blob = (cx, cy, rx, ry, k = 0) => Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2, j = 1 + 0.22 * Math.sin(i * 2.7 + k);
    return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j];
  });
  const hard = createSheet('main', { x: 760, y: 0, w: 360, h: 300 });
  washPoly(hard, blob(935, 140, 112, 84), { density: 0.55, edge: 'hard', seed: 3 });
  add('wash-hard', hard, { seq: [0.05, 0.4], soft: 0.15 });

  const soft = createSheet('main', { x: 1050, y: 0, w: 420, h: 320 });
  washPoly(soft, blob(1255, 145, 105, 82, 2), { density: 0.6, edge: 'soft', spread: 0.22, seed: 11 });
  add('wash-soft', soft, { seq: [0.15, 0.5], soft: 0.2 });

  const mist = createSheet('main', { x: 760, y: 280, w: 340, h: 310 });
  washFn(mist, { x: 775, y: 290, w: 310, h: 290 }, (x, y) => {
    const n = noise.warped(x / 70, y / 100, 5, 1.6, 4), m = noise.fbm(x / 14, y / 14, 6, 3);
    const top = 340 + (noise.fbm(x / 70, 0, 8, 4) - 0.5) * 90;
    const side = noise.smoothstep(790, 850, x + (m - 0.5) * 60) * noise.smoothstep(1070, 1000, x + (n - 0.5) * 90);
    const down = Math.pow(noise.clamp(1 - (y - top) / 200), 1.7);
    return 0.72 * noise.smoothstep(-3, 2, y - top + (m - 0.5) * 9) * down * side * (0.45 + 1.1 * n);
  }, { time: { t0: 0, t1: 1, origin: { x: 800, y: 330 } } });
  add('wash-mist', mist, { seq: [0.25, 0.65], soft: 0.2 });

  const base = createSheet('main', { x: 1090, y: 260, w: 380, h: 340 });
  washPoly(base, blob(1250, 425, 105, 78, 4), { density: 0.38, seed: 21 });
  add('wash-under', base, { seq: [0.3, 0.6], soft: 0.15 });
  const moss = createSheet('main', { x: 1140, y: 290, w: 360, h: 320 });
  washPoly(moss, blob(1320, 455, 92, 70, 1), { density: 0.62, seed: 22, bloom: 0.8 });
  add('wash-moss', moss, { seq: [0.55, 0.85], soft: 0.15, tint: 'moss', z: 401 });
}

/** d. ~60 tea-leaf dabs on a twig. */
function leaves({ createSheet, stroke, dab, spatter, rng }, add) {
  const R = rng(5);
  const twig = createSheet('main', { x: 760, y: 600, w: 620, h: 360 });
  const main = [{ x: 820, y: 890 }, { x: 920, y: 830 }, { x: 1010, y: 815 }, { x: 1120, y: 750 }, { x: 1240, y: 725 }];
  stroke(twig, main, { width: 13, wet: 0.35, load: 1, dryOut: 0.5, wobble: 0.8, pressure: 'taper', t1: 0.45, seed: 31 });
  const sides = [
    [{ x: 920, y: 830 }, { x: 935, y: 765 }, { x: 975, y: 720 }],
    [{ x: 1010, y: 815 }, { x: 1085, y: 835 }, { x: 1150, y: 872 }],
    [{ x: 1120, y: 750 }, { x: 1130, y: 700 }, { x: 1180, y: 665 }],
  ];
  sides.forEach((p, i) => stroke(twig, p, { width: 7, wet: 0.3, dryOut: 0.6, wobble: 0.9, t0: 0.4 + i * 0.15, t1: 0.65 + i * 0.15, seed: 40 + i }));
  add('twig', twig, { seq: [0.1, 0.45], z: 402 });

  const lv = createSheet('main', { x: 760, y: 590, w: 620, h: 380 });
  const clusters = [[975, 718, 15], [1180, 665, 14], [1150, 872, 11], [1240, 725, 13], [1055, 785, 8]];
  let k = 0;
  const total = clusters.reduce((n, c) => n + c[2], 0);
  for (const [cx, cy, n] of clusters) {
    for (let i = 0; i < n; i++, k++) {
      const a = R.range(0, Math.PI * 2), d = Math.sqrt(R()) * 40;
      const len = R.range(26, 46), dir = a + R.gauss(0, 0.45) + 0.25;
      const load = R.pick([0.35, 0.5, 0.65, 0.85, 1.05]);
      dab(lv, cx + Math.cos(a) * d + Math.cos(dir) * len * 0.25, cy + Math.sin(a) * d * 0.7 + Math.sin(dir) * len * 0.25, {
        angle: dir, len, width: len * R.range(0.32, 0.46), load, wet: R.range(0.25, 0.85), t: k / total, dur: 1.5 / total, seed: 900 + k,
      });
    }
    spatter(lv, cx, cy, { radius: 36, count: 5, size: 1.6, t: k / total, seed: 70 + k });
  }
  add('leaves', lv, { seq: [0.4, 0.95], z: 403 });
}

/** e. mini mountain, ~900 x 380 units: crest + descending spurs carry the structure, mist eats the foot. */
function mountain(ctx, add) {
  const { createSheet, stroke, washFn, noise, rng } = ctx;
  const { fbm, ridged, smoothstep, clamp, lerp } = noise;
  const R = rng(17);
  const jag = (pts, amp, seed) => (x) => {
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const t = clamp((x - x0) / (x1 - x0));
    return lerp(y0, y1, lerp(t, t * t * (3 - 2 * t), 0.35))
      + (ridged(x / 46, 0.5, seed, 4) - 0.55) * amp + (fbm(x / 13, 2.5, seed + 1, 3) - 0.5) * amp * 0.35;
  };
  const FRONT = [[1440, 430], [1520, 372], [1590, 306], [1650, 252], [1700, 266], [1770, 182], [1822, 126], [1862, 150], [1900, 208], [1960, 236], [2030, 204], [2075, 228], [2140, 304], [2230, 362], [2320, 425]];
  const BACK = [[1420, 330], [1500, 262], [1575, 188], [1640, 214], [1720, 152], [1800, 200], [1900, 138], [1985, 90], [2040, 112], [2120, 172], [2200, 184], [2280, 268], [2350, 340]];
  const front = jag(FRONT, 22, 3), back = jag(BACK, 18, 9);
  // spurs run down from the crest: [points, strength, side that falls into shadow]
  const SPURS = [
    [[1822, 130], [1800, 190], [1760, 232], [1748, 300], [1700, 372]], [[1822, 130], [1862, 205], [1852, 260], [1900, 322], [1905, 400]],
    [[1650, 254], [1632, 318], [1580, 362], [1558, 420]], [[2030, 206], [2012, 270], [2045, 316], [2030, 398]],
    [[2075, 230], [2128, 322], [2180, 372], [2196, 424]], [[1960, 236], [1940, 292], [1968, 352]],
  ];
  const spurX = SPURS.map((pts) => (y) => {
    if (y <= pts[0][1] || y >= pts.at(-1)[1]) return null;
    let i = 0;
    while (y > pts[i + 1][1]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    return lerp(x0, x1, (y - y0) / (y1 - y0)) + (fbm(y / 17, x0 / 9, 44, 3) - 0.5) * 22;
  });
  const rect = { x: 1390, y: 40, w: 1000, h: 500 };
  const ends = (x, a, b, f = 150) => smoothstep(a, a + f, x) * smoothstep(b, b - f, x);
  // the foot dissolves along a drifting mist line, never along the sheet rectangle
  const foot = (x, y, base) => smoothstep(base + 40, base - 95, y + (fbm(x / 150, y / 60, 71, 4) - 0.5) * 150);

  const far = createSheet('main', rect);
  washFn(far, { x: 1400, y: 50, w: 980, h: 420 }, (x, y) => {
    const d = y - back(x);
    if (d < -4) return 0;
    const n = fbm(x / 70 + d / 90, d / 55, 52, 4);
    return clamp(smoothstep(-2, 2, d + (fbm(x / 8, y / 8, 53, 3) - 0.5) * 5) * (0.34 * Math.exp(-d / 46) + 0.17 * Math.exp(-d / 180))
      * (0.35 + 1.4 * smoothstep(0.3, 0.72, n)) * ends(x, 1420, 2355) * foot(x, y, 330), 0, 0.6);
  }, { time: { t0: 0, t1: 1, origin: { x: 1985, y: 90 } }, seed: 2 });
  far.mask((x, y) => 1 - 0.92 * smoothstep(-14, 6, y - front(x)) * ends(x, 1440, 2320, 90));
  add('mtn-far', far, { seq: [0.1, 0.45], soft: 0.2, z: 398 });

  const wash = createSheet('main', rect);
  washFn(wash, { x: 1400, y: 90, w: 980, h: 420 }, (x, y) => {
    const d = y - front(x);
    if (d < -4) return 0;
    const wob = (fbm(x / 26, y / 26, 62, 4) - 0.5) * 30;
    // under the crest
    let v = 0.56 * Math.exp(-Math.pow(d / (30 + 46 * fbm(x / 75, 1, 63, 3)), 1.2));
    // shadow flank of each spur: crisp on the ridge side, melting away on the other
    SPURS.forEach((pts, i) => {
      const sx = spurX[i](y);
      if (sx === null) return;
      const u = x - sx + wob * 0.35;
      if (u < -5) return;
      const age = (y - pts[0][1]) / (pts.at(-1)[1] - pts[0][1]);
      const w = 14 + 52 * Math.sin(Math.PI * clamp(age * 0.85 + 0.1));
      v = Math.max(v, 0.6 * smoothstep(-4, 3, u) * Math.exp(-Math.max(0, u) / w) * smoothstep(1, 0.55, age) * smoothstep(0, 0.1, age));
    });
    v += 0.1 * Math.exp(-d / 150);
    const tone = 0.45 + 1.15 * smoothstep(0.28, 0.72, fbm((x + wob * 2) / 34, (y + wob) / 46, 64, 4));
    return clamp(v * tone * smoothstep(-2.5, 1.5, d + (fbm(x / 7, y / 7, 65, 3) - 0.5) * 5) * ends(x, 1440, 2320) * foot(x, y, 385), 0, 0.9);
  }, { time: { t0: 0, t1: 1, origin: { x: 1822, y: 130 } }, seed: 3 });
  add('mtn-wash', wash, { seq: [0, 0.65], soft: 0.18, z: 399 });

  const line = createSheet('main', rect);
  const along = (ridge, x0, x1, step) => {
    const pts = [], dir = Math.sign(x1 - x0);
    for (let x = x0; (x - x1) * dir <= 0; x += step * dir) pts.push({ x, y: ridge(x) + 2 + R.gauss(0, 1), w: R.range(0.45, 1.5) });
    return pts;
  };
  // contour: overlapping broken strokes of different load, never one continuous outline
  const segs = [[1820, 1668, 8, 1.05, 0.4], [1826, 1968, 9, 1.1, 0.34], [1688, 1540, 6, 0.55, 0.15], [1958, 2095, 7, 0.85, 0.25], [2084, 2240, 6, 0.55, 0.12], [1760, 1850, 4, 0.8, 0.2]];
  segs.forEach(([x0, x1, width, load, wet], i) => {
    stroke(line, along(front, x0, x1, 13), { width, load, wet, dryOut: 1.2, wobble: 0.7, pressure: i % 2 ? 'swell' : 'taper', t0: i * 0.05, t1: i * 0.05 + 0.2, seed: 200 + i });
  });
  stroke(line, along(back, 1925, 2070, 14), { width: 4, load: 0.4, wet: 0.2, dryOut: 1, pressure: 'swell', t0: 0.02, t1: 0.15, seed: 230 });
  SPURS.forEach((pts, i) => {
    const P = pts.map(([x, y]) => ({ x, y }));
    const half = P.slice(0, 3).map((p, j) => ({ x: p.x + R.gauss(0, 3), y: p.y + (j ? 0 : 10) }));
    stroke(line, half, { width: R.range(5, 8), load: 0.7, wet: 0.08, dryOut: 1.8, wobble: 0.9, pool: 0, t0: 0.2 + i * 0.06, t1: 0.34 + i * 0.06, seed: 250 + i });
    ctx.cunStrokes(line, P, { side: 1, count: [14, 11, 9, 8, 10, 6][i], len: [34, 42, 28, 30, 36, 24][i], width: 12, load: 0.6, spread: 14, t0: 0.35, t1: 0.75, seed: 300 + i });
  });
  const clumps = [[1652, 0, 14], [1778, 0, 8], [1826, 4, 18], [1897, 2, 9], [2026, 0, 13], [2140, 2, 9], [1545, 0, 7], [1760, 92, 11], [2040, 100, 8], [1872, 110, 9]];
  clumps.forEach(([mx, drop, n], i) => ctx.miDots(line, mx, front(mx) + drop + 4, { count: n, rx: 22, ry: 6, len: 13, thick: 4.6, load: 0.95, t0: 0.75, t1: 0.99, seed: 500 + i }));
  ctx.pineMarks(line, 1600, 340, { count: 5, rx: 30, height: 24, load: 0.85, base: (x) => front(x) + 26, seed: 9 });
  add('mtn-line', line, { seq: [0.3, 1], z: 404 });
}

/** f. gnarled old tea tree study, ~300 x 380 units. */
function tree({ createSheet, stroke, dab, spatter, washPoly, noise, rng }, add) {
  const R = rng(23);
  const rect = { x: 1520, y: 450, w: 540, h: 560 };
  const P = (a) => a.map(([x, y, w]) => ({ x, y, w }));
  const wood = createSheet('main', rect);
  const s = (pts, o) => stroke(wood, P(pts), { wobble: 0.9, dryOut: 0.6, wet: 0.3, load: 1, ...o });
  // trunk: broken contour strokes that swell at the burls
  s([[1722, 916, 1.3], [1752, 884, 1], [1750, 838, 0.7], [1732, 800, 1.2], [1742, 762, 0.8], [1772, 728, 1.1], [1774, 696, 0.8]], { width: 17, pressure: 'press', dryOut: 1, t1: 0.18, seed: 1 });
  s([[1862, 916, 1.3], [1828, 888, 1], [1822, 846, 0.8], [1834, 812, 1.2], [1818, 772, 0.7], [1836, 738, 1], [1828, 706, 0.7]], { width: 11, pressure: 'even', load: 0.9, dryOut: 1.2, t0: 0.06, t1: 0.22, seed: 2 });
  for (let i = 0; i < 70; i++) {
    // bark: long thin dry scrapes following the twist of the grain, dense on the shadow (left) side
    const u = R(), side = R.chance(0.72) ? R.range(-38, -2) : R.range(6, 32);
    const x = 1789 + side + 11 * Math.sin(u * 7.5), y = 898 - 192 * u;
    const len = R.range(18, 58);
    s([[x, y], [x + R.gauss(5, 4), y - len * 0.45], [x + R.gauss(1, 6), y - len]], { width: R.range(1.8, 7), load: R.range(0.45, 1.05) * (side < 0 ? 1 : 0.6), wet: R.range(0, 0.15), dryOut: 2.4, wobble: 1, pressure: 'taper', fuse: 0, pool: 0, t0: 0.18 + u * 0.15, t1: 0.24 + u * 0.15, seed: 40 + i });
  }
  // hollow: an irregular dark cleft, not an outline
  s([[1797, 836, 0.4], [1789, 816, 1.2], [1794, 798, 0.9], [1786, 778, 0.3]], { width: 17, pressure: 'swell', wet: 0.55, dryOut: 0.5, t0: 0.3, t1: 0.34, seed: 70 });
  s([[1806, 824], [1803, 800], [1794, 788]], { width: 4, wet: 0.2, dryOut: 1.4, t0: 0.32, t1: 0.35, seed: 69 });
  // roots gripping the ground
  s([[1746, 892], [1718, 916], [1676, 914], [1650, 928]], { width: 15, t0: 0.02, t1: 0.1, seed: 71 });
  s([[1838, 894], [1866, 918], [1914, 916], [1936, 926]], { width: 12, load: 0.85, t0: 0.05, t1: 0.12, seed: 72 });
  s([[1786, 896], [1776, 920], [1750, 932]], { width: 9, load: 0.7, t0: 0.08, t1: 0.14, seed: 73 });
  // branches: angular, thinning
  const branches = [
    [[[1770, 722], [1736, 690], [1712, 694], [1680, 654], [1640, 644]], 19],
    [[[1800, 718], [1786, 662], [1808, 630], [1790, 590], [1804, 556]], 20],
    [[[1822, 732], [1860, 696], [1868, 662], [1912, 648], [1944, 610]], 16],
    [[[1716, 692], [1714, 648], [1690, 622], [1690, 590]], 9],
    [[[1800, 630], [1840, 606], [1846, 572], [1878, 552]], 9],
    [[[1868, 662], [1908, 678], [1958, 668]], 7],
  ];
  branches.forEach(([pts, width], i) => s(pts, { width, pressure: 'taper', wet: 0.3, dryOut: 0.8, t0: 0.35 + i * 0.07, t1: 0.55 + i * 0.07, seed: 80 + i }));
  const tips = [[1640, 644], [1690, 590], [1804, 556], [1878, 552], [1944, 610], [1958, 668]];
  tips.forEach(([x, y], i) => {
    for (let j = -1; j <= 1; j += 2) {
      const reach = R.range(20, 36);
      s([[x, y], [x + j * reach * 0.35, y - reach * 0.6], [x + j * reach, y - reach * R.range(0.7, 1.1)]], { width: R.range(2.4, 4), t0: 0.85, t1: 0.98, seed: 120 + i * 4 + j });
    }
  });
  add('tree-wood', wood, { seq: [0, 0.55], z: 406 });

  const bark = createSheet('main', rect);
  washPoly(bark, [[1726, 914], [1752, 870], [1738, 800], [1774, 726], [1776, 700], [1826, 708], [1832, 742], [1820, 774], [1832, 816], [1822, 852], [1856, 912], [1794, 900]], {
    density: 0.46, spread: 0.2, bloom: 1.3, edge: 'soft', origin: { x: 1780, y: 910 }, seed: 135,
    grad: (x, y) => 1.5 - 1.25 * noise.smoothstep(1750, 1818, x + 14 * Math.sin(y / 23)),
  });
  add('tree-bark', bark, { seq: [0.1, 0.45], soft: 0.15, z: 405 });

  const pads = [[1650, 624, 68, 32], [1700, 570, 62, 32], [1806, 526, 82, 38], [1896, 544, 58, 30], [1950, 598, 66, 32], [1970, 662, 44, 22]];
  const tone = createSheet('main', rect);
  const moss = createSheet('main', rect);
  pads.forEach(([cx, cy, rx, ry], i) => {
    const poly = Array.from({ length: 11 }, (_, k) => {
      const a = (k / 11) * Math.PI * 2, j = R.range(0.6, 1.3);
      return [cx + Math.cos(a) * rx * j, cy + Math.sin(a) * ry * j * (Math.sin(a) > 0 ? 0.55 : 1)];
    });
    washPoly(tone, poly, { density: 0.27, edge: 'soft', spread: 0.3, t0: i * 0.1, t1: i * 0.1 + 0.4, seed: 140 + i });
    washPoly(moss, poly.map(([x, y]) => [x + R.gauss(6, 8), y + R.gauss(3, 6)]), { density: 0.3, edge: 'soft', spread: 0.3, t0: i * 0.1, t1: i * 0.1 + 0.4, seed: 160 + i });
  });
  washPoly(moss, [[1664, 920], [1730, 900], [1806, 912], [1874, 906], [1930, 926], [1806, 934], [1714, 932]], { density: 0.4, spread: 0.25, t0: 0.6, t1: 1, seed: 170 });
  add('tree-tone', tone, { seq: [0.4, 0.8], soft: 0.2, z: 404 });
  add('tree-moss', moss, { seq: [0.6, 1], soft: 0.2, tint: 'moss', z: 407 });

  const lv = createSheet('main', rect);
  let k = 0;
  for (const [cx, cy, rx, ry] of pads) {
    // rosettes of 4-7 leaves (how tea actually grows), not an even sprinkle
    for (let c = 0; c < Math.round(rx / 8.5); c++) {
      const ox = cx + R.gauss(0, rx * 0.52), oy = cy + R.gauss(0, ry * 0.45);
      const shade = oy < cy ? R.range(0.28, 0.6) : R.range(0.55, 1.05), n = R.int(3, 6), a0 = R.range(0, 6.28);
      for (let i = 0; i < n; i++, k++) {
        const a = a0 + (i / n) * 6.28 + R.gauss(0, 0.3), len = R.range(12, 25);
        dab(lv, ox + Math.cos(a) * len * 0.42, oy + Math.sin(a) * len * 0.28, {
          angle: a * 0.75 + 0.4, len, width: len * R.range(0.36, 0.52), load: shade * R.range(0.8, 1.15), wet: R.range(0.35, 0.85), t: k / 380, dur: 0.02, seed: 2000 + k,
        });
      }
    }
    spatter(lv, cx, cy, { radius: rx * 0.7, count: 6, size: 1.5, t: k / 380, seed: 3000 + k });
  }
  add('tree-leaves', lv, { seq: [0.55, 1], z: 408 });
}
