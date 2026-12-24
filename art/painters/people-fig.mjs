/**
 * Chapter 5: tea pickers of the northern highlands, each a handful of brush marks.
 * Anchors are shared with the tree painter.
 */
import { sheetAt, mark, wet, maskOut, knockFrom, under, clock, join, leaf, basket } from '../motifs/figure.mjs';

export const group = 'people.fig';

export function paint(ctx) {
  const out = [];
  const add = (id, sheet, extra) => out.push({ id: `people-${id}`, group, layer: 'main', tint: 'ink', soft: 0.08, sheet, ...extra });
  pickerTree(ctx, add);
  pickerGround(ctx, add);
  carrier(ctx, add);
  return out;
}

/** A figure's sheets: body (wet-merged tone), dark (head, sash), bas/basL (gùi), arm, buds. */
function sheets(ctx, rect) {
  const s = {};
  for (const k of ['body', 'dark', 'bas', 'basL', 'arm', 'buds']) s[k] = sheetAt(ctx, rect);
  return s;
}

/**
 * Register a figure's sprites. All its sheets are painted on ONE clock 0..1 (feet, skirt, torso, basket, head,
 * reaching arm), and `win` is the slice of the group schedule that clock occupies; each sprite's seq is the part
 * of the slice its own marks cover, so the figure is grounded from the first mark.
 */
function emit(ctx, add, id, s, win, extra = {}) {
  join(s.arm, s.body);
  if (s.arm.ink.some((v) => v > 0)) for (const t of [s.body, s.dark, s.basL, s.bas]) under(t, s.arm);
  const seq = (...sheets) => clock(win, sheets);
  add(`${id}-knock`, knockFrom(ctx, [s.body, s.dark]), { z: 438, seq: seq(s.body, s.dark), tint: 'paper', blend: 'knock' });
  add(`${id}-basket-knock`, knockFrom(ctx, [s.bas, s.basL]), { z: 438, seq: seq(s.bas, s.basL), tint: 'paper', blend: 'knock' });
  add(`${id}-basket`, s.bas, { z: 440, seq: seq(s.bas) });
  add(`${id}-wash`, s.body, { z: 441, seq: seq(s.body) });
  add(`${id}-line`, s.basL, { z: 445, seq: seq(s.basL) });
  add(`${id}-head`, s.dark, { z: 446, seq: seq(s.dark) });
  if (s.arm.ink.some((v) => v > 0)) add(`${id}-arm`, s.arm, { z: 446, seq: seq(s.arm), ...extra });
  add(`${id}-buds`, s.buds, { z: 447, seq: seq(s.buds), tint: 'moss' });
}

/** A headcloth wound high: two short swipes crossing, wider than tall; `tilt` follows the gaze. */
function turban(d, x, y, tilt, seed, t = 0, k = 1) {
  const c = Math.cos(tilt), n = Math.sin(tilt);
  const at = (u, v, w) => [x + c * u - n * v, y + n * u + c * v, w];
  d([at(-6.5, 2.2, 5), at(-0.5, 0.2, 8.6), at(6.5, 1.6, 3.6)], { load: 1.1, wet: 0.5, dry: 0.9, bleed: 0.3, t, dur: 0.22 * k, seed, tipIn: 0.85, tipOut: 0.6 });
  d([at(-4.8, -2.2, 3), at(0.8, -4.6, 5.4), at(6, -2.4, 2)], { load: 0.88, wet: 0.3, dry: 1.4, split: 0.4, t: t + 0.22 * k, dur: 0.18 * k, seed: seed + 5, tipIn: 0.8, tipOut: 0.5 });
}

/** 1. Standing on the limb, feet (4740,563), leaning into the reach up and to the right. */
function pickerTree(ctx, add) {
  const s = sheets(ctx, { x: 4694, y: 425, w: 100, h: 160 });
  const b = wet(ctx, s.body), d = wet(ctx, s.dark), arm = wet(ctx, s.arm);

  basket(ctx, s.bas, s.basL, { x: 4723, y: 490, wt: 11.5, wb: 5.5, h: 33, lean: 0.2 }, { seed: 5, t: 0.48, span: 0.2 });
  const torso = [[4736, 481], [4752, 481], [4752, 500], [4746, 521], [4732, 520], [4731, 501]];
  maskOut(ctx, s.bas, torso, 1.3, 0.95); maskOut(ctx, s.basL, torso, 1.1, 0.95);

  // jacket
  b([[4748, 475.5, 6], [4744.5, 488, 15], [4739, 503, 13], [4738.5, 517, 10]], { load: 0.68, wet: 0.55, dry: 0.8, bleed: 0.35, pool: 0.7, t: 0.47, dur: -0.18, seed: 101, tipIn: 0.7, tipOut: 0.85 });
  b([[4741, 485, 3.5], [4735.5, 498, 5.4], [4734, 515, 3.4]], { load: 0.95, wet: 0.35, dry: 1.3, t: 0.48, dur: -0.08, seed: 102, tipIn: 0.6, tipOut: 0.7 });
  b([[4749.5, 471, 4.4], [4749, 476, 4.6]], { load: 0.36, wet: 0.45, t: 0.5, dur: -0.02, seed: 103, tipIn: 0.8, tipOut: 1 });
  // skirt: two overlapping fans to mid-calf, one wet body with a few pleats
  b([[4739, 520, 8], [4734.5, 533, 15], [4732, 547, 17]], { load: 0.8, wet: 0.46, dry: 0.9, split: 0.15, t: 0.27, dur: -0.14, seed: 104, tipIn: 0.95, tipOut: 0.9 });
  b([[4741, 520, 8], [4744.5, 533, 13], [4746.5, 545, 13]], { load: 0.62, wet: 0.48, dry: 0.9, split: 0.2, t: 0.31, dur: -0.13, seed: 105, tipIn: 0.95, tipOut: 0.9 });
  // leg wraps: one flick each, from under the hem to a press on the bough
  b([[4734.5, 543, 5.4], [4734, 553, 4.2], [4734.5, 560.5, 3], [4739, 562.6, 3.4]], { load: 0.74, wet: 0.35, dry: 0.8, t: 0.12, dur: -0.12, seed: 106, tipIn: 0.9, tipOut: 0.8 });
  b([[4745, 541, 5.4], [4748.5, 552, 4], [4749, 560, 2.8], [4754, 562.2, 3.2]], { load: 0.82, wet: 0.35, dry: 0.8, t: 0.16, dur: -0.12, seed: 107, tipIn: 0.9, tipOut: 0.8 });
  // head: turban wound high, the cloth's tail
  turban(d, 4746, 468, -0.1, 120, 0.68, 0.3);
  d([[4731.5, 518, 2.2], [4739, 521.5, 3.8], [4747, 518.5, 1.6]], { load: 1.1, wet: 0.3, dry: 1, t: 0.33, dur: 0.08, seed: 122 });
  d([[4733, 521, 2.4], [4729, 529, 1.8], [4728, 537, 0.8]], { load: 0.9, wet: 0.2, dry: 1.5, t: 0.38, dur: 0.06, seed: 123 });

  // the picking arm
  arm([[4746, 487, 5], [4755, 482.5, 8.4], [4762.5, 473.5, 6.4], [4766, 461.5, 3.6], [4768.5, 454, 2.8], [4771.6, 448.5, 4]], { load: 0.72, wet: 0.42, dry: 0.7, t: 0.8, dur: 0.18, seed: 160, tipIn: 0.7, tipOut: 0.75 });

  leaf(ctx, s.buds, 4775, 446.5, -0.8, 6, { t: 0.98, seed: 170, load: 0.9 });
  [[4717, 487, -2.2], [4723, 485.5, -1.4], [4729, 487.5, -0.7]].forEach(([x, y, a], i) => leaf(ctx, s.buds, x, y, a, 6.8, { t: 0.62 + i * 0.03, seed: 172 + i }));

  emit(ctx, add, 'p1', s, [0.04, 0.44], { pivot: [4747, 487], sway: 1.8 });
}

/** 2. On the ground, feet (4850,773), on her toes, reaching up to the hanging spray (tip 4886.5,632.5). */
function pickerGround(ctx, add) {
  const s = sheets(ctx, { x: 4798, y: 615, w: 115, h: 180 });
  const b = wet(ctx, s.body), d = wet(ctx, s.dark), arm = wet(ctx, s.arm);

  basket(ctx, s.bas, s.basL, { x: 4833, y: 697, wt: 14, wb: 7, h: 39, lean: 0.14 }, { seed: 25, t: 0.48, span: 0.2 });
  const torso = [[4846, 688], [4862, 688], [4862, 712], [4853, 732], [4839, 731], [4838, 712]];
  maskOut(ctx, s.bas, torso, 1.4, 0.95); maskOut(ctx, s.basL, torso, 1.2, 0.95);

  // jacket: one fat wet stroke nape to hip, bowed by the reach, a darker drag down its back
  b([[4857, 682, 7], [4853.5, 697, 17], [4846, 713, 14], [4845.5, 728, 11.5]], { load: 0.66, wet: 0.55, dry: 0.8, bleed: 0.35, pool: 0.7, t: 0.47, dur: -0.18, seed: 201, tipIn: 0.7, tipOut: 0.85 });
  b([[4851, 691, 4], [4843.5, 706, 6], [4840.5, 726, 4]], { load: 0.95, wet: 0.35, dry: 1.3, t: 0.48, dur: -0.08, seed: 202, tipIn: 0.6, tipOut: 0.7 });
  // nape and cheek in the palest tone, so head sits on shoulders
  b([[4858.5, 677.5, 4.4], [4858.5, 682.5, 4.6]], { load: 0.38, wet: 0.45, t: 0.5, dur: -0.02, seed: 222, tipIn: 0.8, tipOut: 1 });
  // skirt: two overlapping fans to mid-calf
  b([[4845.5, 731, 9], [4841, 744, 16], [4839, 757, 18]], { load: 0.78, wet: 0.46, dry: 0.9, split: 0.15, t: 0.27, dur: -0.14, seed: 203, tipIn: 0.95, tipOut: 0.9 });
  b([[4848, 731, 8], [4852, 743, 13], [4854.5, 755, 14]], { load: 0.6, wet: 0.48, dry: 0.9, split: 0.2, t: 0.31, dur: -0.13, seed: 204, tipIn: 0.95, tipOut: 0.9 });
  // leg wraps: on her toes
  b([[4841.5, 753, 5.6], [4840.8, 763, 4.4], [4842.8, 771, 3], [4848, 773.4, 3.4]], { load: 0.76, wet: 0.35, dry: 0.8, t: 0.12, dur: -0.12, seed: 205, tipIn: 0.9, tipOut: 0.8 });
  b([[4852.5, 751, 5.6], [4856, 762, 4.2], [4859.5, 770.5, 2.8], [4865, 772.6, 3.2]], { load: 0.84, wet: 0.35, dry: 0.8, t: 0.16, dur: -0.12, seed: 206, tipIn: 0.9, tipOut: 0.8 });
  // the other arm follows, pale, below the first
  b([[4857, 700, 5], [4868, 699, 5], [4877, 688, 3.4], [4881, 674, 2.2]], { load: 0.42, wet: 0.4, dry: 0.7, t: 0.88, dur: 0.11, seed: 230, tipIn: 0.8, tipOut: 0.6 });

  // head: one dark turban mass tipped back, a pale sliver of cheek, the cloth's tail
  turban(d, 4853.5, 674, -0.42, 220, 0.68, 0.3);
  // sash: one quick dark pull, its end swinging free
  d([[4838, 729, 2.2], [4846, 732.5, 4], [4854, 729.5, 1.6]], { load: 1.1, wet: 0.3, dry: 1, t: 0.33, dur: 0.08, seed: 223 });
  d([[4840, 731, 2.6], [4835, 739, 2], [4834, 747, 0.8]], { load: 0.9, wet: 0.2, dry: 1.5, t: 0.38, dur: 0.06, seed: 224 });

  // the picking arm: one stroke from shoulder to hand, thin where it leaves the jacket
  arm([[4854, 693, 5], [4863, 685.5, 9], [4871.5, 675, 6.8], [4877, 659.5, 4.2], [4881, 646, 3], [4885.8, 634.5, 4.4]], { load: 0.72, wet: 0.42, dry: 0.7, t: 0.8, dur: 0.18, seed: 240, tipIn: 0.7, tipOut: 0.75 });
  [[4825, 693, -2.2], [4831, 691, -1.5], [4838, 693, -0.6]].forEach(([x, y, a], i) => leaf(ctx, s.buds, x, y, a, 7.5, { t: 0.62 + i * 0.03, seed: 256 + i }));

  emit(ctx, add, 'p2', s, [0.28, 0.72], { pivot: [4854, 695], sway: 1.8 });
}

/** 3. Walking home under a full gùi, feet around (4480,764), leaning on a staff. */
function carrier(ctx, add) {
  const s = sheets(ctx, { x: 4432, y: 640, w: 105, h: 145 });
  const b = wet(ctx, s.body), d = wet(ctx, s.dark);

  basket(ctx, s.bas, s.basL, { x: 4466, y: 682, wt: 17, wb: 8, h: 47, lean: 0.22 }, { seed: 45, t: 0.42, span: 0.22 });
  const torso = [[4486, 686], [4501, 688], [4496, 712], [4487, 732], [4474, 730], [4475, 710]];
  maskOut(ctx, s.bas, torso, 1.4, 0.95); maskOut(ctx, s.basL, torso, 1.2, 0.95);

  // the back bent under the load
  b([[4501, 679, 7], [4491, 693, 18], [4482, 712, 15], [4481, 729, 11.5]], { load: 0.68, wet: 0.55, dry: 0.8, bleed: 0.35, pool: 0.7, t: 0.39, dur: -0.18, seed: 301, tipIn: 0.7, tipOut: 0.85 });
  b([[4489, 690, 4], [4479, 703, 6], [4475.5, 724, 4]], { load: 0.95, wet: 0.35, dry: 1.3, t: 0.4, dur: -0.08, seed: 302, tipIn: 0.6, tipOut: 0.7 });
  b([[4507, 674.5, 4.4], [4505, 680, 5]], { load: 0.36, wet: 0.45, t: 0.42, dur: -0.02, seed: 303, tipIn: 0.8, tipOut: 1 });
  // legs: one bent stroke each, hip to toe, loose cloth thinning into the wraps
  b([[4480, 728, 11], [4473.5, 741, 9.4], [4468, 750, 5], [4463.5, 760.5, 3], [4469.5, 764.4, 3.8]], { load: 0.84, wet: 0.45, dry: 0.8, split: 0.15, t: 0.18, dur: -0.18, seed: 304, tipIn: 0.95, tipOut: 0.75 });
  b([[4484, 728, 10], [4492.5, 740, 9.4], [4496, 749, 5], [4498, 760, 3], [4505.5, 763.2, 3.6]], { load: 0.68, wet: 0.45, dry: 0.8, split: 0.15, t: 0.22, dur: -0.18, seed: 305, tipIn: 0.95, tipOut: 0.75 });
  // the forearm carried forward to the staff
  b([[4491, 697, 5.5], [4494.5, 708, 8], [4501, 714, 5], [4511.5, 711.5, 3.8]], { load: 0.95, wet: 0.4, dry: 0.7, t: 0.38, dur: 0.08, seed: 330, tipIn: 0.7, tipOut: 0.8 });

  // head pushed forward, eyes on the path
  turban(d, 4503.5, 671, 0.22, 320, 0.75, 0.3);
  d([[4474, 728, 2.2], [4482, 732.5, 4], [4490, 730, 1.6]], { load: 1.1, wet: 0.3, dry: 1, t: 0.24, dur: 0.1, seed: 322 });
  // shoulder strap and staff
  d([[4479.5, 688, 1.4], [4490, 688, 2.8], [4493, 699, 2.2], [4487, 712, 1]], { load: 0.85, wet: 0.2, dry: 1.7, t: 0.62, dur: 0.08, seed: 323 });
  mark(ctx, s.dark, [[4509.5, 701, 2.2], [4513.5, 720, 2.5], [4517, 744, 1.9], [4521, 764.5, 1.4]], { load: 0.9, wet: 0.2, dry: 1.1, t: 0.54, dur: -0.1, seed: 333 });

  // the heaped leaves of a good morning: a pale mound, then single leaves
  mark(ctx, s.bas, [[4454, 680, 5], [4465, 674.5, 11], [4478, 679.5, 5]], { load: 0.24, wet: 0.35, dry: 1.6, split: 0.5, t: 0.62, dur: 0.06, seed: 345 });
  const R = ctx.rng(346);
  for (let i = 0; i < 17; i++) {
    const u = R.range(-1, 1), x = 4466 + u * 14, y = 680 - R() * (8 - Math.abs(u) * 5);
    leaf(ctx, i % 4 === 0 ? s.basL : s.buds, x, y, R.range(-3.1, 0.3), R.range(6, 9.5), { t: 0.64 + i * 0.006, seed: 350 + i, load: i % 4 === 0 ? R.range(0.5, 0.8) : 0.85 });
  }

  emit(ctx, add, 'p3', s, [0.5, 1]);
}
