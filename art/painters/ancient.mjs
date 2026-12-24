/**
 * Chapter 4, the ancient Shan Tuyết trees: tree A (hero, layer main), tree B (further back, layer near),
 * boulders, roots, sapling. Groups follow the runtime schedule ancient.rock → … → ancient.bud.
 */
import * as O from '../motifs/oldtree.mjs';

export const group = 'ancient';

// ---------------------------------------------------------------- tree A geometry [x, y, radius]
// back to front: rear stem, left stem, the great main stem, broken stub
const TRUNK = [
  [[3876, 752, 31], [3892, 692, 26], [3884, 622, 23], [3908, 556, 23], [3946, 502, 21]],
  [[3800, 750, 28], [3768, 694, 24], [3754, 640, 24], [3718, 592, 23], [3724, 534, 21], [3700, 488, 19]],
  [[3830, 760, 58], [3810, 702, 45], [3799, 634, 40], [3821, 564, 36], [3818, 494, 31], [3790, 432, 26]],
  [[3834, 604, 14], [3868, 578, 10], [3872, 546, 8]],
];
const TRUNK_T = [[0.06, 0.88], [0.1, 0.92], [0, 0.9], [0.55, 0.7]];
// Limbs as straight runs between elbows [x, y, radius], secondaries first (behind), the three great ones last.
const WOOD = [
  [[3704, 508, 18], [3676, 420, 15], [3694, 360, 13], [3638, 314, 9.5], [3630, 250, 5.5]], // 0 upper left
  [[4010, 478, 17], [3970, 410, 13], [3992, 316, 11], [3950, 246, 5.5]], //                  1 upper right
  [[3824, 300, 12], [3818, 222, 9], [3778, 166, 5]], //                                      2 leader's left fork
  [[3684, 368, 8], [3712, 350, 6], [3740, 326, 3.5]], //                                     3 spur, left of leader
  [[3974, 414, 9], [3936, 394, 6], [3916, 364, 4]], //                                       4 spur, right of leader
  [[3734, 592, 28], [3668, 530, 29], [3566, 508, 18], [3546, 450, 11], [3578, 400, 5.5]], // 5 the low left primary
  [[3920, 540, 24], [4016, 476, 27], [4032, 402, 17], [4064, 344, 6]], //                    6 the rising right primary
  [[3794, 458, 31], [3780, 370, 27], [3828, 300, 22], [3818, 214, 13], [3854, 122, 5]], //   7 leader
];
const LIMB_T = [[0.3, 0.82], [0.34, 0.86], [0.55, 1], [0.4, 0.72], [0.42, 0.72], [0.04, 0.68], [0.08, 0.72], [0, 1]];
const ROOTS = [
  [[3794, 722, 22], [3750, 722, 16], [3712, 716, 12], [3684, 738, 9], [3668, 774, 6], [3652, 808, 3]],
  [[3816, 736, 22], [3794, 766, 14], [3762, 778, 9], [3746, 812, 3.5]],
  [[3868, 730, 24], [3914, 732, 17], [3954, 718, 13], [3992, 732, 9], [4010, 772, 6], [4036, 808, 3]],
  [[3844, 742, 17], [3866, 774, 11], [3894, 794, 6], [3924, 810, 3]],
];
// [cx, cy, rx, ry], entry point of the limb, time window
const CROWN = [
  { m: [3590, 390, 58, 36], from: [3566, 420], t: [0, 0.28] },
  { m: [3636, 368, 34, 28], from: [3552, 456], t: [0.04, 0.3], bare: true },
  { m: [4050, 330, 56, 38], from: [4054, 366], t: [0.04, 0.32] },
  { m: [4006, 356, 34, 24], from: [4034, 398], t: [0.1, 0.34], bare: true },
  { m: [3744, 326, 56, 33], from: [3724, 338], t: [0.14, 0.38] },
  { m: [3920, 374, 52, 30], from: [3920, 372], t: [0.18, 0.42] },
  { m: [3592, 244, 68, 40], from: [3636, 290], t: [0.26, 0.6] },
  { m: [3668, 206, 74, 48], from: [3632, 254], t: [0.32, 0.66] },
  { m: [3618, 190, 40, 30], from: [3628, 248], t: [0.4, 0.68], bare: true },
  { m: [3940, 196, 80, 54], from: [3958, 254], t: [0.34, 0.68] },
  { m: [4030, 240, 62, 38], from: [3988, 312], t: [0.4, 0.74] },
  { m: [3776, 138, 80, 48], from: [3790, 172], t: [0.5, 0.86] },
  { m: [3872, 100, 76, 50], from: [3852, 130], t: [0.56, 0.9] },
  { m: [3904, 160, 52, 32], from: [3834, 196], t: [0.6, 0.92], bare: true },
];
const PIVOT = [3830, 560], SWAY = 0.2;

const ROCKS = [ // back to front
  { // the great stone
    poly: [[3900, 820], [3896, 752], [3940, 704], [3996, 692], [4044, 662], [4110, 676], [4140, 724], [4150, 770], [4176, 820]],
    shade: [[3952, 744], [4018, 732], [4060, 696], [4110, 676], [4140, 724], [4150, 770], [4176, 820], [3996, 822], [3982, 782]],
  },
  { // left shoulder stone
    poly: [[3568, 808], [3578, 752], [3612, 718], [3668, 704], [3718, 716], [3752, 752], [3772, 812]],
    shade: [[3628, 752], [3684, 742], [3718, 716], [3752, 752], [3772, 812], [3656, 814], [3650, 780]],
  },
  { poly: [[4132, 822], [4146, 764], [4186, 736], [4230, 746], [4260, 782], [4276, 820]], shade: [[4180, 768], [4230, 746], [4260, 782], [4276, 820], [4196, 822]] },
  { poly: [[3546, 806], [3556, 780], [3580, 768], [3602, 781], [3614, 806]], shade: [[3574, 787], [3602, 781], [3614, 806], [3576, 808]] },
  { poly: [[3764, 834], [3778, 800], [3818, 786], [3862, 796], [3890, 830]], shade: [[3806, 808], [3862, 796], [3890, 830], [3804, 832]] },
];

// ---------------------------------------------------------------- tree B
const B_WOOD = [
  [[4438, 722, 14], [4482, 638, 13], [4474, 554, 11], [4522, 486, 9], [4544, 416, 4.5]],
  [[4406, 510, 11], [4350, 458, 8], [4318, 392, 4]],
  [[4424, 756, 27], [4406, 678, 22], [4432, 590, 19], [4402, 500, 15], [4424, 428, 10], [4412, 336, 4.5]],
  [[4470, 552, 8], [4522, 542, 6], [4564, 486, 3.5]],
  [[4356, 462, 6], [4316, 450, 4.5], [4270, 440, 3]],
];
const B_CROWN = [
  { m: [4318, 378, 58, 31], from: [4324, 410], t: [0.1, 0.55] },
  { m: [4266, 436, 24, 16], from: [4290, 420], t: [0, 0.3] },
  { m: [4528, 394, 62, 34], from: [4536, 430], t: [0.25, 0.7] },
  { m: [4570, 474, 26, 18], from: [4560, 492], t: [0.05, 0.35] },
  { m: [4412, 322, 72, 38], from: [4416, 362], t: [0.45, 0.95] },
];

export function paint(ctx) {
  const { stroke, dab, spatter, washPoly, noise, rng } = ctx;
  const { clamp, smoothstep, fbm } = noise;
  const sprites = [];
  const add = (id, sub, sheet, z, seq, extra = {}) => sprites.push({ id: `ancient-${id}`, group: `ancient.${sub}`, layer: 'main', tint: 'ink', z, seq, soft: 0.08, sheet, ...extra });

  const roots = O.buildBody(ctx, ROOTS, { seed: 61, burl: 0.36, times: [[0, 0.9], [0.05, 0.8], [0.1, 1], [0.15, 0.85]] });
  const trunk = O.buildBody(ctx, TRUNK, { seed: 41, burl: 0.2, hide: [roots], times: TRUNK_T });
  const limbs = O.buildBody(ctx, WOOD.map((st) => O.angular(st)), { seed: 52, burl: 0.14, hide: [trunk], times: LIMB_T });
  const rocks = ROCKS.map((p, i) => O.rockShape(ctx, p, { seed: 300 + i * 7 }));

  // ---------------------------------------------------------------- rocks
  const all = ROCKS.flatMap((r) => r.poly);
  const rk = O.sheetFor(ctx, all, 40), rw = O.sheetFor(ctx, all, 40), rl = O.sheetFor(ctx, all, 40);
  rocks.forEach((r, i) => {
    O.rockKnock(ctx, rk, r, { t0: i * 0.08, t1: i * 0.08 + 0.5, origin: { x: r.left, y: r.bot } });
    const hidden = (x, y) => (rocks.slice(i + 1).some((f) => f.has(x, y) && f.fade(x, y) > 0.3) ? 0.05 : 1);
    for (const [target, draw] of [
      [rw, (sh) => O.rockWash(ctx, sh, r, { seed: 310 + i, t0: i * 0.1, t1: i * 0.1 + 0.45, density: i > 2 ? 0.8 : 1 })],
      [rl, (sh) => O.rockLines(ctx, sh, r, { seed: 320 + i, t0: i * 0.11, t1: i * 0.11 + 0.4, load: i > 2 ? 0.8 : 1 })],
    ]) {
      const tmp = O.sheetFor(ctx, all, 40);
      draw(tmp);
      tmp.mask(hidden);
      O.mergeInto(target, tmp);
    }
  });
  add('rock-knock', 'rock', rk, 398, [0, 0.55], { blend: 'knock' });
  add('rock-wash', 'rock', rw, 402, [0.12, 0.8]);
  add('rock-lines', 'rock', rl, 404, [0, 1]);

  // grass that seats the stones on the slope
  const gr = O.sheetFor(ctx, [[3548, 750], [4310, 840]], 30);
  const R = rng(77);
  [[3580, 808], [3664, 812], [3762, 820], [3906, 820], [4140, 818], [4262, 816]].forEach(([x, y], i) => {
    for (let j = 0; j < 8; j++) {
      const lean = R.gauss(0, 14), h = R.range(12, 36), bx = x + R.gauss(0, 10);
      stroke(gr, [{ x: bx, y: y + R.gauss(0, 3) }, { x: bx + lean * 0.3, y: y - h * 0.65 }, { x: bx + lean, y: y - h }], { width: R.range(2.2, 4.4), load: R.range(0.6, 1.15), wet: 0.2, dryOut: 0.9, pool: 0, pressure: 'taper', t0: i / 9, t1: (i + 1) / 9, seed: 700 + i * 10 + j });
    }
    spatter(gr, x + R.gauss(0, 20), y + 2, { radius: 18, count: 9, size: 2.2, load: 0.9, t: (i + 1) / 9, seed: 780 + i });
  });
  add('rock-grass', 'rock', gr, 406, [0.35, 1]);

  // ---------------------------------------------------------------- roots
  const rootKnock = O.bodySheet(ctx, roots);
  O.knock(ctx, rootKnock, roots);
  add('root-knock', 'root', rootKnock, 407, [0, 0.8], { blend: 'knock' });
  const rootWash = O.bodySheet(ctx, roots);
  O.flank(ctx, rootWash, roots, { density: 0.62, reach: 12, seed: 660 });
  add('root-wash', 'root', rootWash, 408, [0.15, 0.95]);
  const rootLines = O.bodySheet(ctx, roots);
  O.bones(ctx, rootLines, roots, 0, { seed: 62, shadow: [[0.16, 0.56], [0.6, 0.96]], lit: [[0.12, 0.4], [0.48, 0.78]] });
  O.bones(ctx, rootLines, roots, 1, { seed: 63, shadow: [[0.14, 0.98]], lit: [[0.2, 0.62]] });
  O.bones(ctx, rootLines, roots, 2, { seed: 64, shadow: [[0.14, 0.46], [0.52, 0.98]], lit: [[0.1, 0.34], [0.44, 0.7]] });
  O.bones(ctx, rootLines, roots, 3, { seed: 65, shadow: [[0.18, 0.96]], lit: [[0.25, 0.6]] });
  for (let i = 0; i < 4; i++) O.fissures(ctx, rootLines, roots, i, { seed: 640 + i, count: 4 });
  add('root-lines', 'root', rootLines, 408, [0.04, 0.9]);
  const rootBark = O.bodySheet(ctx, roots);
  for (let i = 0; i < 4; i++) O.bark(ctx, rootBark, roots, i, { seed: 660 + i, count: 7, load: 0.95 });
  // wet shadow where the roots meet stone and soil
  O.accents(ctx, rootBark, [
    [[3686, 752], [3674, 778], [3666, 796], 5, 0.7],
    [[3800, 776], [3780, 786], [3764, 796], 9, 0.6],
    [[3846, 758], [3858, 784], [3882, 802], 11, 0.65],
    [[3996, 750], [4012, 778], [4022, 798], 5, 0.8],
    [[3830, 752], [3838, 764], [3842, 782], 9, 0.4],
  ], { seed: 67 });
  add('root-bark', 'root', rootBark, 409, [0.3, 1]);

  // ---------------------------------------------------------------- trunk
  const tk = O.bodySheet(ctx, trunk);
  O.knock(ctx, tk, trunk, { fade: (x, y) => smoothstep(772, 748, y) });
  add('a-trunk-knock', 'trunk', tk, 407, [0, 0.66], { blend: 'knock' });

  const tw = O.bodySheet(ctx, trunk);
  O.pools(ctx, tw, trunk, [
    [3846, 690, 13, 66, 0.38, 0.15], [3848, 744, 52, 14, 0.42, 0], [3846, 572, 14, 34, 0.34, 0.55],
  ], { seed: 411 });
  O.flank(ctx, tw, trunk, { density: 0.42, reach: 22, seed: 412, fade: (x, y) => smoothstep(772, 744, y) });
  // no tone at the top of the great stem: the wood runs on into the leader
  tw.mask((x, y) => (x > 3750 && x < 3840 ? smoothstep(436, 486, y) : 1));
  // nor on the round end of a stem that runs on inside a limb (it reads as a ball)
  tw.mask((x, y) => (smoothstep(-6, 4, limbs.sd(x, y)) * 0.85 + (y > 560 ? 0.15 : 0))
    * [[3948, 494], [3698, 486]].reduce((k, [cx, cy]) => k * smoothstep(20, 40, Math.hypot(x - cx, y - cy)), 1));
  add('a-trunk-wash', 'trunk', tw, 410, [0.14, 0.86]);

  const tc = O.bodySheet(ctx, trunk);
  // the outer edges leave the roots lightly and take their weight above them
  const lifted = (s) => (s < 0.3 ? 0.28 + 0.72 * (s / 0.3) : 1 - 0.5 * ((s - 0.3) / 0.7));
  [
    [[3744, 690], [3738, 708], [3722, 714], [3700, 722]],
    [[3912, 692], [3920, 710], [3936, 716], [3962, 718]],
  ].forEach((p, i) => stroke(tc, p.map(([x, y]) => ({ x, y })), { width: 11, load: 1.1, wet: 0.24, dryOut: 1.1, pressure: 'taper', pool: 0, t0: 0.04 + i * 0.04, t1: 0.14 + i * 0.04, seed: 484 + i }));
  // the silhouette of the whole base first: few, heavy pulls. The seams between the stems stay quiet.
  O.pull(ctx, tc, trunk, 0, 0.03, 0.56, 0.9, { width: 20, load: 1.3, wet: 0.42, dryOut: 0.55, pressure: lifted, pool: 0, seed: 481 });
  O.pull(ctx, tc, trunk, 0, 0.54, 0.99, 0.9, { width: 16, load: 1.22, wet: 0.26, dryOut: 0.9, split: 0.4, pressure: 'swell', seed: 482 });
  O.pull(ctx, tc, trunk, 1, 0.02, 0.6, -0.92, { width: 18, load: 1.26, wet: 0.36, dryOut: 0.6, pressure: lifted, pool: 0, fuse: 0.3, seed: 475 });
  O.pull(ctx, tc, trunk, 1, 0.57, 0.99, -0.92, { width: 14, load: 1.16, wet: 0.18, dryOut: 1.1, split: 0.4, pressure: 'swell', seed: 483 });
  O.bones(ctx, tc, trunk, 1, { seed: 44, shadow: [[0.42, 0.66, 0.6]], drag: false });
  O.bones(ctx, tc, trunk, 2, { seed: 45, shadow: [[0.75, 0.99, 0.8]], lit: [[0.3, 0.5]], drag: false });
  O.bones(ctx, tc, trunk, 3, { seed: 46, shadow: [[0.3, 1]], lit: [[0.35, 0.9]], drag: false });
  // the two great strokes that carry the whole tree: the heavy shadow side and the dry lit side of the main stem
  O.pull(ctx, tc, trunk, 2, 0.0, 0.33, 0.9, { width: 25, load: 1.28, wet: 0.4, dryOut: 0.6, split: 0.4, u1: 0.82, pressure: 'press', seed: 471 });
  O.pull(ctx, tc, trunk, 2, 0.45, 0.74, 0.86, { width: 17, load: 1.2, wet: 0.3, dryOut: 0.8, split: 0.5, pressure: 'swell', pool: 0, seed: 472 });
  O.pull(ctx, tc, trunk, 2, 0.02, 0.4, -0.9, { width: 10, load: 0.95, wet: 0.14, dryOut: 1.2, u1: -0.95, pressure: 'press', fuse: 0.2, seed: 473 });
  O.pull(ctx, tc, trunk, 2, 0.58, 0.93, -0.9, { width: 8, load: 0.95, wet: 0.12, dryOut: 1.4, pressure: 'taper', fuse: 0.2, seed: 474 });
  add('a-trunk-contour', 'trunk', tc, 412, [0.02, 0.74]);

  const tb = O.bodySheet(ctx, trunk);
  [[0, 3], [1, 3], [2, 4], [3, 1]].forEach(([i, n]) => O.bark(ctx, tb, trunk, i, { seed: 440 + i, count: n, load: 0.95 }));
  [[0, 1], [1, 1], [2, 2]].forEach(([i, n]) => O.fissures(ctx, tb, trunk, i, { seed: 450 + i, count: n }));
  // two long splits spiralling up the great stem
  O.pull(ctx, tb, trunk, 2, 0.03, 0.42, 0.34, { width: 6.5, load: 1.2, wet: 0.14, dryOut: 1.4, split: 0.6, u1: -0.2, pressure: 'swell', seed: 461 });
  O.pull(ctx, tb, trunk, 2, 0.4, 0.82, 0.5, { width: 5, load: 1.15, wet: 0.1, dryOut: 1.6, split: 0.4, u1: -0.35, pressure: 'taper', seed: 462 });
  add('a-trunk-bark', 'trunk', tb, 414, [0.22, 0.92]);

  const td = O.bodySheet(ctx, trunk);
  // the blacks sit in three places only: the hollow, under the great fork, the crotch of the roots
  O.hollow(ctx, td, { x: 3812, y: 668, h: 72, w: 25, tilt: 0.14, t: 0.35 }, { seed: 46 });
  O.accents(ctx, td, [
    [[3846, 582], [3855, 600], [3859, 626], 18, 0.6],
    [[3824, 736], [3829, 754], [3832, 780], 14, 0.05],
  ], { seed: 49 });
  // jagged broken end of the old stub
  stroke(td, [{ x: 3864, y: 546 }, { x: 3874, y: 540 }, { x: 3880, y: 547 }], { width: 7, load: 1.2, wet: 0.15, dryOut: 1.8, split: 0.9, pool: 0, t0: 0.66, t1: 0.7, seed: 495 });
  add('a-trunk-dark', 'trunk', td, 415, [0.42, 1]);

  const tl = O.bodySheet(ctx, trunk);
  O.lichen(ctx, tl, trunk, [
    [3786, 662, 10], [3808, 590, 12], [3892, 590, 7], [3830, 724, 11], [3800, 466, 9],
  ], { seed: 45 });
  add('a-trunk-lichen', 'trunk', tl, 415, [0.55, 1]);

  // ---------------------------------------------------------------- limbs
  const lk = O.bodySheet(ctx, limbs);
  O.knock(ctx, lk, limbs);
  add('a-limb-knock', 'branch', lk, 397, [0, 0.72], { blend: 'knock' });
  const lw = O.bodySheet(ctx, limbs);
  O.flank(ctx, lw, limbs, { density: 0.55, reach: 11, seed: 512 });
  // no tone on the round butt of a limb where it leaves the trunk (it reads as a hoop)
  lw.mask((x, y) => smoothstep(-9, 3, trunk.sd(x, y)));
  add('a-limb-wash', 'branch', lw, 416, [0.08, 0.86]);
  const lc = O.bodySheet(ctx, limbs);
  WOOD.forEach((st, i) => O.bones(ctx, lc, limbs, i, { seed: 530 + i, ...O.elbowRuns(st, { lit: i % 2 }) }));
  // the leader's lit edge carries straight on from the great stem
  O.pull(ctx, lc, limbs, 7, 0, 0.3, -0.86, { width: 9, load: 1.05, wet: 0.16, dryOut: 0.8, pressure: 'press', fuse: 0.2, seed: 539 });
  // a few short dead spurs, dry
  [
    [[3598, 520], [3584, 544], [3564, 546]],
    [[3784, 372], [3752, 360], [3750, 340]], [[3684, 420], [3708, 408], [3712, 390]],
  ].forEach(([a, b, c], i) => {
    // dead wood breaks, it does not curl: two straight pieces and one hard kink
    const near = (q) => [b[0] + (q[0] - b[0]) * 0.12, b[1] + (q[1] - b[1]) * 0.12];
    O.twig(ctx, lc, [a, near(a), b, near(c), c], { width: 5.5 - (i % 2), load: 1, t0: 0.5 + i * 0.08, t1: 0.62 + i * 0.08, seed: 570 + i });
  });
  add('a-limb-contour', 'branch', lc, 417, [0.02, 0.8]);
  const lb = O.bodySheet(ctx, limbs);
  [3, 3, 2, 1, 1, 4, 4, 5].forEach((n, i) => {
    O.bark(ctx, lb, limbs, i, { seed: 540 + i, count: n, load: 0.95 });
    O.fissures(ctx, lb, limbs, i, { seed: 550 + i, count: i > 4 ? 4 : 2 });
  });
  // burnt wedges under the forks and in the crook of the elbows
  O.accents(ctx, lb, [
    [[3694, 540], [3672, 540], [3650, 530], 13, 0.2],
    [[4002, 490], [4022, 482], [4030, 462], 12, 0.3],
    [[3786, 384], [3790, 368], [3804, 352], 9, 0.45],
    [[3816, 316], [3830, 308], [3828, 286], 9, 0.55],
    [[3570, 514], [3562, 500], [3548, 488], 8, 0.45],
    [[3676, 430], [3686, 420], [3684, 402], 7, 0.5],
    [[3978, 432], [3984, 418], [3980, 402], 7, 0.5],
  ], { seed: 57 });
  add('a-limb-bark', 'branch', lb, 418, [0.25, 1]);

  // ---------------------------------------------------------------- crown
  const cpts = [[3430, 0], [4200, 550]];
  const mk = () => O.sheetFor(ctx, cpts, 10);
  const c = { pale: mk(), mid: mk(), dark: mk(), moss: mk(), wash: mk(), green: mk() };
  const twigs = mk();
  const tips = [];
  CROWN.forEach((k, i) => {
    if (!k.bare) O.fan(ctx, twigs, k.from, k.m, { seed: 560 + i, t0: k.t[0], t1: k.t[0] + 0.2, count: k.m[2] > 70 ? 2 : 1, width: k.m[2] > 70 ? 6 : 4.6 });
    O.mass(ctx, c, k.m, { seed: 1000 + i * 13, t0: k.t[0], t1: k.t[1] + 0.08, from: k.from, size: 1, tips, open: 0.6 });
  });
  // short sprays escaping the masses, so that no outline closes
  const escapes = [
    [[3540, 402], [3522, 396], [3508, 404]], [[3700, 196], [3722, 172], [3724, 156]], [[3914, 150], [3938, 136], [3946, 118]],
    [[3560, 256], [3538, 258], [3526, 270]], [[4056, 250], [4080, 256], [4092, 272]], [[3836, 130], [3830, 80], [3846, 60]],
  ];
  escapes.forEach((p, i) => {
    O.twig(ctx, twigs, p, { width: 4, t0: 0.6, t1: 0.75, seed: 590 + i });
    const [x, y] = p[2], Q = rng(600 + i);
    for (let k = 0; k < 4; k++) {
      const a = Math.atan2(y - p[1][1], x - p[1][0]) + (k - 1.5) * 0.75 + Q.gauss(0, 0.2);
      const len = Q.range(19, 29);
      O.leaf(ctx, k % 2 ? c.mid : c.dark, x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.45 + 2, { angle: a, len, width: len * 0.4, load: k % 2 ? 0.75 : 1.1, wet: 0.28, t: 0.75 + i * 0.03, seed: 610 + i * 5 + k });
    }
  });
  // twigs sink into the foliage: thinned wherever the leaves are already dense
  twigs.mask((x, y) => {
    let s = 0;
    for (const sh of [c.mid, c.dark]) {
      const px = Math.round(x * sh.ppu - sh.px0), py = Math.round(y * sh.ppu - sh.py0);
      if (px >= 0 && py >= 0 && px < sh.W && py < sh.H) s += sh.ink[py * sh.W + px];
    }
    return 1 - 0.7 * smoothstep(0.3, 1.6, s);
  });
  const ex = { pivot: PIVOT, sway: SWAY };
  add('a-twigs', 'canopy', twigs, 419, [0, 0.45], ex);
  add('a-crownwash', 'canopy', c.wash, 420, [0.08, 0.65], ex);
  add('a-leaf-pale', 'canopy', c.pale, 424, [0.14, 0.75], { ...ex, tint: 'inkSoft' });
  add('a-leaf-mid', 'canopy', c.mid, 425, [0.24, 0.86], ex);
  add('a-leaf-moss', 'canopy', c.moss, 426, [0.28, 0.9], { ...ex, tint: 'mossDeep' });
  add('a-leaf-dark', 'canopy', c.dark, 428, [0.36, 1], ex);
  add('a-crownmoss', 'moss', c.green, 430, [0.05, 0.85], { ...ex, tint: 'moss', soft: 0.2 });

  // ---------------------------------------------------------------- sapling
  const sap = O.sheetFor(ctx, [[3548, 640], [3620, 782]], 30), sapL = O.sheetFor(ctx, [[3548, 640], [3620, 782]], 30);
  O.twig(ctx, sap, [[3574, 772], [3566, 742], [3576, 720], [3564, 694]], { width: 6, t0: 0, t1: 0.6, seed: 801 });
  O.twig(ctx, sap, [[3570, 736], [3590, 722], [3598, 704]], { width: 3.4, t0: 0.3, t1: 0.7, seed: 802 });
  O.twig(ctx, sap, [[3574, 718], [3554, 710], [3548, 696]], { width: 3, t0: 0.4, t1: 0.8, seed: 803 });
  const Rs = rng(810);
  [[3564, 690], [3600, 702], [3550, 694]].forEach(([x, y], i) => {
    for (let k = 0; k < 7; k++) {
      const a = -Math.PI / 2 + (k - 3) * 0.72 + Rs.gauss(0, 0.2), len = Rs.range(14, 22);
      O.leaf(ctx, sapL, x + Math.cos(a) * len * 0.5, y + Math.sin(a) * len * 0.42 + 2, { angle: a, len, width: len * 0.42, load: Rs.range(0.6, 1.1), wet: 0.3, t: i * 0.3 + k * 0.03, seed: 820 + i * 9 + k });
    }
  });
  add('sapling-wood', 'branch', sap, 418, [0.3, 0.8]);
  add('sapling-leaves', 'canopy', sapL, 427, [0.4, 1], { pivot: [3574, 772], sway: 0.25 });

  // ---------------------------------------------------------------- moss on wood and stone
  const ms = O.sheetFor(ctx, [[3560, 420], [4200, 800]], 45), md = O.sheetFor(ctx, [[3560, 420], [4200, 800]], 45);
  const Rm = rng(88);
  // [x, y, rx, ry] — north (upper-left) faces of stems and stones
  [[3782, 694, 17, 42], [3788, 580, 20, 26], [3876, 628, 11, 32], [3800, 736, 34, 15], [3668, 520, 24, 10], [3990, 482, 24, 9], [3790, 470, 16, 22],
    [3620, 724, 34, 12], [3672, 712, 30, 8], [3950, 706, 30, 11], [4050, 670, 34, 9], [4176, 744, 28, 9], [3800, 794, 28, 7], [3568, 774, 18, 7]].forEach(([x, y, rx, ry], i) => {
    const poly = Array.from({ length: 11 }, (_, k) => { const a = (k / 11) * 6.283, j = Rm.range(0.25, 1.5); return [x + Math.cos(a) * rx * j, y + Math.sin(a) * ry * j]; });
    washPoly(ms, poly, { density: Rm.range(0.22, 0.4), edge: i % 2 ? 'hard' : 'soft', spread: 0.3, bloom: 1, layers: 20, t0: i / 16, t1: (i + 3) / 17, seed: 900 + i });
    for (let k = 0; k < 9; k++) {
      const hx = x + ((k % 3) - 1) * rx * 0.55, hy = y - ry * 0.35 + ((k % 3) === 1 ? -ry * 0.2 : ry * 0.15);
      const px = hx + Rm.gauss(0, 6), py = hy + Rm.gauss(0, 4), l = Rm.range(2, 9) * Rm.range(0.5, 1), a = Rm.gauss(0, 0.4);
      dab(md, px, py, { angle: a, len: l, width: l * 0.65, load: Rm.range(0.65, 1.05), wet: 0.7, t: (i + k / 18) / 15, dur: 0.02, seed: 950 + i * 20 + k });
    }
  });
  // moss only where there is wood or stone to grow on
  const solid = (x, y) => Math.max(smoothstep(3, -3, Math.min(trunk.sd(x, y), limbs.sd(x, y), roots.sd(x, y))), rocks.some((r) => r.has(x, y + 2)) ? 1 : 0);
  ms.mask(solid);
  md.mask(solid);
  add('moss-wash', 'moss', ms, 431, [0, 0.8], { tint: 'moss', soft: 0.2 });
  add('moss-dots', 'moss', md, 433, [0.35, 1], { tint: 'mossDeep' });

  // ---------------------------------------------------------------- buds
  const bd = mk();
  const dense = (x, y) => {
    let s = 0;
    for (const sh of [c.pale, c.mid, c.dark, c.moss]) {
      for (const [dx, dy] of [[0, 0], [-4, -5], [4, -5]]) {
        const px = Math.round((x + dx) * sh.ppu - sh.px0), py = Math.round((y + dy) * sh.ppu - sh.py0);
        if (px >= 0 && py >= 0 && px < sh.W && py < sh.H) s += sh.ink[py * sh.W + px] / 3;
      }
    }
    return s;
  };
  O.buds(ctx, bd, tips, { seed: 334, count: 42, dense, size: 1.05 });
  add('a-buds', 'bud', bd, 436, [0, 1], { tint: 'gold', ...ex });

  treeB(ctx, sprites);
  return sprites;
}

/** Tree B: the same hand further off; paler, simpler, soft-footed (the walking figure passes in front). */
function treeB(ctx, sprites) {
  const { smoothstep, fbm } = ctx.noise;
  const add = (id, sub, sheet, z, seq, extra = {}) => sprites.push({ id: `ancient-b-${id}`, group: `ancient.${sub}`, layer: 'near', tint: 'inkSoft', z, seq, soft: 0.1, sheet, ...extra });
  const foot = (x, y) => smoothstep(766, 684, y + (fbm(x / 22, y / 22, 9, 3) - 0.5) * 44);
  const body = O.buildBody(ctx, B_WOOD.map((st) => st.map(([x, y, r]) => [x, y, r > 6 ? r * 1.25 : r])), { seed: 71, burl: 0.32, times: [[0.2, 0.9], [0.45, 0.9], [0, 1], [0.4, 0.8], [0.6, 0.9]] });
  const k = O.bodySheet(ctx, body, 30, 'near');
  O.knock(ctx, k, body, { opacity: 0.94, fade: foot });
  add('knock', 'trunk', k, 302, [0, 0.7], { blend: 'knock' });
  const w = O.bodySheet(ctx, body, 30, 'near');
  O.pools(ctx, w, body, [[4418, 640, 12, 46, 0.34, 0.2], [4420, 520, 9, 30, 0.34, 0.5], [4482, 600, 7, 34, 0.26, 0.4], [4416, 436, 9, 20, 0.34, 0.75]], { seed: 711 });
  O.flank(ctx, w, body, { density: 0.5, reach: 17, seed: 712, fade: foot });
  add('wash', 'trunk', w, 310, [0.2, 0.85]);
  const c = O.bodySheet(ctx, body, 30, 'near');
  const o = { load: 0.7, scale: 1.05, fade: foot };
  O.bones(ctx, c, body, 0, { seed: 72, shadow: [[0.1, 0.46], [0.54, 0.98]], lit: [[0.3, 0.6]], ...o });
  O.bones(ctx, c, body, 1, { seed: 73, shadow: [[0.04, 0.98]], lit: [[0.3, 0.7]], ...o });
  O.bones(ctx, c, body, 2, { seed: 74, shadow: [[0.02, 0.34], [0.4, 0.66], [0.72, 0.99]], lit: [[0.1, 0.3], [0.45, 0.72]], ...o });
  O.bones(ctx, c, body, 3, { seed: 75, shadow: [[0.04, 0.96]], ...o });
  O.bones(ctx, c, body, 4, { seed: 77, shadow: [[0.02, 0.98]], ...o });
  [[0, 4], [2, 10]].forEach(([i, n]) => {
    O.bark(ctx, c, body, i, { seed: 730 + i, count: n, load: 0.55, fade: foot });
    O.fissures(ctx, c, body, i, { seed: 735 + i, count: 4, load: 0.7, fade: foot });
  });
  O.hollow(ctx, c, { x: 4417, y: 628, h: 30, w: 7, tilt: -0.2, t: 0.3 }, { seed: 76 });
  c.mask((x, y) => foot(x, y));
  add('lines', 'trunk', c, 312, [0.05, 0.9]);

  const mk = () => O.sheetFor(ctx, [[4200, 250], [4640, 520]], 10, 'near');
  const cr = { pale: mk(), mid: mk(), dark: mk(), moss: mk(), wash: mk(), green: mk() };
  const twigs = mk();
  B_CROWN.forEach((q, i) => {
    O.fan(ctx, twigs, q.from, q.m, { seed: 760 + i, t0: q.t[0], t1: q.t[0] + 0.2, count: q.m[2] > 40 ? 4 : 2, width: 4.5 });
    O.mass(ctx, cr, q.m, { seed: 3000 + i * 13, t0: q.t[0], t1: q.t[1], from: q.from, size: 0.82, density: 0.9, strength: 0.75, layer: 'near' });
  });
  const ex = { pivot: [4420, 560], sway: 0.25 };
  add('twigs', 'canopy', twigs, 314, [0, 0.55], { ...ex, tint: 'mist' });
  add('crownwash', 'canopy', cr.wash, 320, [0.1, 0.7], { ...ex, tint: 'mist' });
  add('leaves', 'canopy', cr.pale, 324, [0.2, 0.8], { ...ex, tint: 'mist' });
  add('leaves-mid', 'canopy', cr.mid, 326, [0.3, 0.9], { ...ex, tint: 'mist' });
  add('leaves-moss', 'canopy', cr.moss, 327, [0.3, 0.9], { ...ex, tint: 'mist' });
  add('leaves-dark', 'canopy', cr.dark, 328, [0.45, 1], { ...ex, tint: 'mist' });
  add('moss', 'moss', cr.green, 332, [0, 1], { ...ex, tint: 'moss', soft: 0.2 });
}
