/**
 * Chapter 5, tree D: the tree the three tea pickers work with, a smaller sibling of the great tree.
 * Its geometry serves fixed figure anchors:
 *   standing on the right limb, feet ≈ (4740, 563)      -> STAND (level top edge y 562–563.5, x 4712..4790)
 *   reaching up from the ground at x 4850               -> short hanging spray, tip at (4886.5, 632.5)
 *   the standing figure reads against bare paper        -> POCKET, masked out of every sprite
 */
import * as O from '../motifs/oldtree.mjs';

export const group = 'people.tree';

const POCKET = { x0: 4695, x1: 4795, y0: 438, y1: 558 };

// back to front: the slighter stem, then the leaning main trunk
const TRUNK = [
  [[4630, 764, 14], [4612, 716, 13], [4626, 668, 12], [4648, 632, 11], [4664, 610, 10]],
  [[4658, 772, 31], [4678, 728, 26], [4652, 674, 23], [4660, 624, 21], [4668, 592, 18]],
];
// straight runs between hard elbows (O.angular)
const LIMBS = [
  [[4664, 618, 17], [4618, 576, 13.5], [4610, 516, 11], [4560, 470, 6]], // left limb
  [[4668, 616, 18], [4662, 552, 14], [4642, 482, 12.5], [4678, 394, 8], [4690, 300, 4.5]], // leader, bowing left of the pocket
];
// the standing limb: level where the picker stands, then elbowing and drooping to the hanging spray
const RIGHT = [[4662, 618, 15], [4692, 590, 11.5], [4714, 573.5, 9.3], [4750, 573, 9.4], [4788, 573, 9.4], [4812, 568, 9.5], [4838, 556, 9], [4864, 562, 7.5], [4884, 574, 5]];
const UPPER = [
  [[4828, 562, 8.5], [4844, 532, 7], [4874, 512, 5.5], [4886, 488, 3.5]],
  [[4646, 480, 8.5], [4628, 430, 6], [4590, 398, 3]], // side limb into the left mass
];
const ROOTS = [
  [[4648, 748, 18], [4620, 762, 11], [4592, 782, 4]],
  [[4672, 752, 18], [4702, 764, 10], [4732, 788, 3.5]],
  [[4640, 744, 11], [4606, 744, 6], [4578, 760, 3]],
];
const DROOP = [[4883, 573], [4893, 590], [4889, 610], [4887, 626]];
const MASSES = [
  { m: [4528, 466, 40, 24], from: [4560, 474], t: [0, 0.35] },
  { m: [4886, 474, 46, 30], from: [4884, 496], t: [0.08, 0.45] },
  { m: [4590, 396, 56, 34], from: [4600, 414], t: [0.18, 0.55] },
  { m: [4774, 398, 54, 30], from: [4674, 402], t: [0.3, 0.7] },
  { m: [4636, 350, 34, 22], from: [4660, 390], t: [0.4, 0.7] },
  { m: [4690, 304, 74, 42], from: [4684, 344], t: [0.55, 0.92] },
];
const ROCKS = [
  { poly: [[4556, 802], [4566, 768], [4596, 752], [4632, 764], [4648, 804]], shade: [[4600, 772], [4632, 764], [4648, 804], [4604, 806]] },
  { poly: [[4678, 808], [4692, 776], [4724, 766], [4752, 780], [4766, 810]], shade: [[4724, 780], [4752, 780], [4766, 810], [4718, 812]] },
];

export function paint(ctx) {
  const { createSheet, stroke, dab, washPoly, noise, rng } = ctx;
  const { clamp, smoothstep, fbm } = noise;
  const sprites = [];
  const inPocket = (x, y) => {
    const dx = Math.max(POCKET.x0 - x, 0, x - POCKET.x1), dy = Math.max(POCKET.y0 - y, 0, y - POCKET.y1);
    return dx === 0 && dy === 0 ? 0 : smoothstep(0, 4.5, Math.hypot(dx, dy));
  };
  const add = (id, sheet, z, seq, extra = {}) => {
    sheet.mask(inPocket);
    sprites.push({ id: `people-tree-${id}`, group, layer: 'main', tint: 'ink', z, seq, soft: 0.08, sheet, ...extra });
  };
  const roots = O.buildBody(ctx, ROOTS, { seed: 161, burl: 0.3 });
  const trunk = O.buildBody(ctx, TRUNK, { seed: 141, burl: 0.22, hide: [roots], times: [[0.1, 0.9], [0, 1]] });
  const right = O.buildBody(ctx, [RIGHT], { seed: 151, burl: 0.035, hide: [trunk], times: [[0, 1]] });
  const WOOD = [...LIMBS.map((st) => O.angular(st, { pin: 8 })), UPPER[0], O.angular(UPPER[1], { pin: 8 })];
  const limbs = O.buildBody(ctx, WOOD, { seed: 152, burl: 0.18, hide: [trunk, right], times: [[0.05, 0.7], [0, 1], [0.5, 1], [0.5, 0.9]] });
  const footFade = (x, y) => smoothstep(782, 752, y + (fbm(x / 9, y / 9, 7, 3) - 0.5) * 18);

  // stones at the foot
  const rocks = ROCKS.map((p, i) => O.rockShape(ctx, p, { seed: 400 + i * 7 }));
  const all = ROCKS.flatMap((r) => r.poly);
  const rk = O.sheetFor(ctx, all, 30), rw = O.sheetFor(ctx, all, 30), rl = O.sheetFor(ctx, all, 30);
  rocks.forEach((r, i) => {
    O.rockKnock(ctx, rk, r, { t0: i * 0.2, t1: i * 0.2 + 0.6, origin: { x: r.left, y: r.bot } });
    O.rockWash(ctx, rw, r, { seed: 410 + i, t0: i * 0.2, t1: i * 0.2 + 0.6, density: 0.85 });
    O.rockLines(ctx, rl, r, { seed: 420 + i, t0: i * 0.2, t1: i * 0.2 + 0.7, load: 0.85 });
  });
  const R = rng(177);
  [[4560, 800], [4640, 802], [4686, 806], [4762, 806]].forEach(([x, y], i) => {
    for (let j = 0; j < 7; j++) {
      const lean = R.gauss(0, 10), h = R.range(10, 28), bx = x + R.gauss(0, 8);
      stroke(rl, [{ x: bx, y }, { x: bx + lean * 0.3, y: y - h * 0.65 }, { x: bx + lean, y: y - h }], { width: R.range(2, 3.8), load: R.range(0.55, 1.1), wet: 0.2, dryOut: 0.8, pool: 0, pressure: 'taper', t0: 0.6 + i * 0.09, t1: 0.7 + i * 0.07, seed: 470 + i * 10 + j });
    }
  });
  add('rock-knock', rk, 398, [0, 0.15], { blend: 'knock' });
  add('rock-wash', rw, 402, [0.02, 0.2]);
  add('rock-lines', rl, 404, [0, 0.22]);

  // roots
  const k0 = O.bodySheet(ctx, roots);
  O.knock(ctx, k0, roots);
  add('root-knock', k0, 407, [0.03, 0.2], { blend: 'knock' });
  const rootW = O.bodySheet(ctx, roots);
  O.flank(ctx, rootW, roots, { density: 0.6, reach: 9, seed: 161 });
  add('root-wash', rootW, 408, [0.05, 0.24]);
  const rootL = O.bodySheet(ctx, roots);
  [0, 1, 2].forEach((i) => O.bones(ctx, rootL, roots, i, { seed: 162 + i, shadow: [[0.18, 0.96]], lit: [[0.2, 0.62]] }));
  [0, 1].forEach((i) => O.bark(ctx, rootL, roots, i, { seed: 166 + i, count: 5, load: 0.9 }));
  add('root-lines', rootL, 408, [0.04, 0.22]);

  // trunk
  const k1 = O.bodySheet(ctx, trunk);
  O.knock(ctx, k1, trunk, { fade: footFade });
  add('trunk-knock', k1, 407, [0.04, 0.32], { blend: 'knock' });
  const w1 = O.bodySheet(ctx, trunk);
  O.pools(ctx, w1, trunk, [[4668, 716, 9, 34, 0.36, 0.1], [4646, 668, 7, 28, 0.3, 0.4], [4660, 750, 28, 10, 0.45, 0], [4664, 604, 14, 12, 0.34, 0.8]], { seed: 711 });
  O.flank(ctx, w1, trunk, { density: 0.52, reach: 15, seed: 143, fade: footFade });
  add('trunk-wash', w1, 410, [0.08, 0.38]);
  const c1 = O.bodySheet(ctx, trunk);
  O.bones(ctx, c1, trunk, 0, { seed: 143, shadow: [[0.04, 0.46], [0.54, 0.96]], lit: [[0.06, 0.34], [0.46, 0.72], [0.8, 0.98]], fade: footFade });
  O.bones(ctx, c1, trunk, 1, { seed: 144, shadow: [[0.02, 0.38], [0.44, 0.7], [0.76, 0.99]], lit: [[0.03, 0.3], [0.38, 0.62], [0.72, 0.92]], fade: footFade });
  add('trunk-contour', c1, 412, [0.04, 0.34]);
  const b1 = O.bodySheet(ctx, trunk);
  O.bark(ctx, b1, trunk, 0, { seed: 146, count: 4, load: 0.9, fade: footFade });
  O.bark(ctx, b1, trunk, 1, { seed: 147, count: 7, load: 0.95, fade: footFade });
  O.fissures(ctx, b1, trunk, 1, { seed: 148, count: 4, fade: footFade });
  add('trunk-bark', b1, 414, [0.16, 0.42]);
  const d1 = O.bodySheet(ctx, trunk);
  O.hollow(ctx, d1, { x: 4664, y: 696, h: 38, w: 10, tilt: -0.22, t: 0.3 }, { seed: 146 });
  O.accents(ctx, d1, [
    [[4640, 752], [4634, 724], [4624, 706], 7, 0.1],
    [[4654, 612], [4666, 622], [4678, 608], 8, 0.85],
    [[4662, 764], [4676, 750], [4690, 758], 8, 0],
  ], { seed: 149 });
  d1.mask((x, y) => smoothstep(3, -1, trunk.sd(x, y)));
  add('trunk-dark', d1, 415, [0.26, 0.48]);
  const l1 = O.bodySheet(ctx, trunk);
  O.lichen(ctx, l1, trunk, [[4652, 724, 7], [4648, 660, 7], [4668, 750, 7], [4658, 640, 5], [4620, 706, 5]], { seed: 145 });
  add('trunk-lichen', l1, 415, [0.3, 0.5]);

  // limbs; the standing limb gets its own sprites so it never sways and is complete early
  for (const [name, body, seq, seed] of [['stand', right, [0.34, 0.54], 153], ['limb', limbs, [0.35, 0.6], 155]]) {
    const k = O.bodySheet(ctx, body);
    O.knock(ctx, k, body);
    add(`${name}-knock`, k, 397, seq, { blend: 'knock' });
    const w = O.bodySheet(ctx, body);
    O.flank(ctx, w, body, { density: 0.55, reach: 8, seed: seed + 3 });
    add(`${name}-wash`, w, 416, [seq[0] + 0.06, seq[1] + 0.06]);
    const c = O.bodySheet(ctx, body);
    const b = O.bodySheet(ctx, body);
    if (name === 'stand') {
      // heavy underside only: the top edge belongs to one clear, level pull
      O.pull(ctx, c, body, 0, 0.02, 0.58, 0.74, { width: 7.5, load: 1.2, wet: 0.36, dryOut: 0.8, pressure: 'press', seed });
      O.pull(ctx, c, body, 0, 0.5, 0.99, 0.72, { width: 7, load: 1.15, wet: 0.3, dryOut: 1, pressure: 'swell', seed: seed + 1 });
      O.pull(ctx, c, body, 0, 0.7, 0.98, -0.72, { width: 4, load: 0.9, wet: 0.14, dryOut: 1.4, pressure: 'taper', seed: seed + 2 });
      stroke(c, [{ x: 4676, y: 601, w: 0.3 }, { x: 4694, y: 580, w: 0.7 }, { x: 4712, y: 565.7 }, { x: 4732, y: 565.6 }, { x: 4760, y: 564.7 }, { x: 4791, y: 564.6 }, { x: 4808, y: 562 }], { width: 4.8, load: 1.12, wet: 0.3, dryOut: 0.3, wobble: 0.05, pressure: 'even', pool: 0.3, t0: 0, t1: 0.75, seed: 157 });
      O.accents(ctx, b, [[[4802, 580], [4820, 576], [4834, 566], 7, 0.75], [[4672, 608], [4686, 600], [4696, 590], 7, 0.15]], { seed: 158 });
      O.bark(ctx, b, body, 0, { seed: seed + 4, count: 6, load: 0.85, litShare: 0 });
    } else {
      O.bones(ctx, c, body, 0, { seed: 531, ...O.elbowRuns(LIMBS[0]) });
      O.bones(ctx, c, body, 1, { seed: 532, ...O.elbowRuns(LIMBS[1], { lit: 1 }) });
      O.bones(ctx, c, body, 2, { seed: 533, shadow: [[0.05, 0.96]], lit: [[0.2, 0.6]] });
      O.bones(ctx, c, body, 3, { seed: 534, ...O.elbowRuns(UPPER[1]) });
      [0, 1].forEach((i) => {
        O.bark(ctx, b, body, i, { seed: 540 + i, count: 4, load: 0.9 });
        O.fissures(ctx, b, body, i, { seed: 550 + i, count: 2 });
      });
      O.lichen(ctx, b, body, [[4652, 540, 5], [4616, 556, 5]], { seed: 559 });
    }
    add(`${name}-contour`, c, 417, seq);
    add(`${name}-bark`, b, 418, [seq[0] + 0.1, seq[1] + 0.1]);
  }

  // twigs: elbowed, from the wood into the crown
  const tips = O.sheetFor(ctx, [[4490, 260], [4940, 540]], 20);
  MASSES.forEach((k, i) => O.fan(ctx, tips, k.from, k.m, { seed: 180 + i, t0: k.t[0], t1: k.t[0] + 0.25, count: k.m[2] > 60 ? 5 : 3, width: k.m[2] > 60 ? 5 : 4.2 }));
  const ex = { pivot: [4664, 600], sway: 0.2 };
  add('tips', tips, 418, [0.5, 0.72], ex);

  // the hanging spray: a short bough of leaves off the limb end, its lowest leaf at the reaching hand
  const sprayBox = [[4840, 560], [4935, 650]];
  const stem = O.sheetFor(ctx, sprayBox, 10), spray = O.sheetFor(ctx, sprayBox, 10), sprayD = O.sheetFor(ctx, sprayBox, 10);
  O.twig(ctx, stem, DROOP, { width: 3.8, load: 0.95, seed: 195 });
  const Rs = rng(199);
  [[4890, 584], [4893, 592], [4891, 602], [4889, 611]].forEach(([x, y], i) => {
    for (const side of [-1, 1]) {
      const a = Math.PI / 2 - side * Rs.range(0.5, 1.0);
      const len = Rs.range(17, 22);
      O.leaf(ctx, (i + side) % 3 ? sprayD : spray, x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.5, { angle: a, len, width: len * 0.42, load: Rs.range(0.75, 1.1), wet: 0.3, t: i / 5, dur: 0.1, bend: side * 0.5, seed: 1990 + i * 3 + side });
    }
  });
  // last three leaves hang straight down; the longest ends exactly at the hand
  [[4886.5, 634.5, 1.57, 22, sprayD], [4880.5, 627, 1.95, 15, spray], [4893, 626, 1.22, 14, spray]].forEach(([x, y, a, len, sh], i) => {
    O.leaf(ctx, sh, x - Math.cos(a) * len * 0.5, y - Math.sin(a) * len * 0.5, { angle: a, len, width: len * 0.36, load: 1.05, wet: 0.2, t: 0.8 + i * 0.05, dur: 0.1, bend: 0.1, seed: 2020 + i });
  });
  add('spray-stem', stem, 419, [0.68, 0.8]);
  add('spray', spray, 426, [0.72, 0.88], { tint: 'mossDeep' });
  add('spray-dark', sprayD, 428, [0.74, 0.9]);

  // crown
  const cpts = [[4440, 220], [4980, 540]];
  const mk = () => O.sheetFor(ctx, cpts, 10);
  const c = { pale: mk(), mid: mk(), dark: mk(), moss: mk(), wash: mk(), green: mk() };
  const keep = (x, y) => !(x > POCKET.x0 - 10 && x < POCKET.x1 + 10 && y > POCKET.y0 - 10 && y < POCKET.y1);
  const budTips = [];
  MASSES.forEach((k, i) => O.mass(ctx, c, k.m, { seed: 4000 + i * 13, t0: k.t[0], t1: k.t[1], from: k.from, size: 0.8, density: 0.82, strength: 0.95, keep, tips: budTips }));
  add('crownwash', c.wash, 420, [0.6, 0.82], ex);
  add('leaf-pale', c.pale, 424, [0.62, 0.88], { ...ex, tint: 'inkSoft' });
  add('leaf-mid', c.mid, 425, [0.66, 0.92], ex);
  add('leaf-moss', c.moss, 426, [0.68, 0.93], { ...ex, tint: 'mossDeep' });
  add('leaf-dark', c.dark, 428, [0.72, 0.97], ex);
  add('crownmoss', c.green, 430, [0.74, 0.96], { ...ex, tint: 'moss', soft: 0.2 });

  // moss on the shoulders
  const ms = O.sheetFor(ctx, [[4540, 560], [4760, 800]], 30), md = O.sheetFor(ctx, [[4540, 560], [4760, 800]], 30);
  const Rm = rng(188);
  [[4648, 724, 12, 30], [4652, 646, 9, 18], [4640, 756, 26, 10], [4600, 764, 22, 7], [4718, 772, 24, 8], [4578, 762, 18, 8], [4706, 772, 16, 7]].forEach(([x, y, rx, ry], i) => {
    const poly = Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * 6.283, j = Rm.range(0.25, 1.5); return [x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j]; });
    washPoly(ms, poly, { density: Rm.range(0.26, 0.42), edge: i % 2 ? 'hard' : 'soft', spread: 0.3, bloom: 1, layers: 20, t0: i / 9, t1: (i + 3) / 10, seed: 1900 + i });
    for (let k = 0; k < 8; k++) {
      const px = x + ((k % 3) - 1) * rx * 0.5 + Rm.gauss(0, 4), py = y - ry * 0.3 + Rm.gauss(0, 3.5), l = Rm.range(1.8, 6), a = Rm.gauss(0, 0.4);
      dab(md, px, py, { angle: a, len: l, width: l * 0.65, load: Rm.range(0.6, 1), wet: 0.7, t: (i + k / 8) / 7, dur: 0.02, seed: 1950 + i * 20 + k });
    }
  });
  const solid = (x, y) => Math.max(smoothstep(3, -3, Math.min(trunk.sd(x, y), roots.sd(x, y))), rocks.some((r) => r.has(x, y + 2)) ? 1 : 0);
  ms.mask(solid);
  md.mask(solid);
  add('moss-wash', ms, 431, [0.72, 0.92], { tint: 'moss', soft: 0.2 });
  add('moss-dots', md, 433, [0.78, 0.96], { tint: 'mossDeep' });

  // buds
  const bd = mk();
  const dense = (x, y) => {
    let s = 0;
    for (const sh of [c.pale, c.mid, c.dark, c.moss]) {
      const px = Math.round(x * sh.ppu - sh.px0), py = Math.round((y - 4) * sh.ppu - sh.py0);
      if (px >= 0 && py >= 0 && px < sh.W && py < sh.H) s += sh.ink[py * sh.W + px];
    }
    return s;
  };
  O.buds(ctx, bd, budTips.filter((p) => keep(p.x, p.y)), { seed: 534, count: 24, dense, size: 0.95 });
  add('buds', bd, 436, [0.92, 1], { tint: 'gold', ...ex });
  return sprites;
}
