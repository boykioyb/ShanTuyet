/** Chapter 7: the one cup everything converges into, on a rough stone. */
import { sheetAt, mark, maskOut, softFill, knockFrom } from '../motifs/figure.mjs';
import { CUP_BODY, LIP_FRONT, LIP_FAR, SURFACE } from '../motifs/cup.mjs';

export const group = 'essence.cup';

export function paint(ctx) {
  const out = [];
  const add = (name, sheet, seq, z, extra = {}) => out.push({ id: `essence-cup-${name}`, group, layer: 'main', tint: 'ink', z, seq, soft: 0.08, sheet, ...extra });
  slab(ctx, add);
  cup(ctx, add);
  return out;
}

/** A rough stone: separate broken washes and dry side-brush drags, both ends lost in the paper. */
function slab(ctx, add) {
  const rect = { x: 6925, y: 735, w: 355, h: 115 };
  const sheet = () => sheetAt(ctx, rect, 4);
  const wash = sheet(), ink = sheet(), bits = sheet();
  const { smoothstep, fbm } = ctx.noise;
  const ends = (x, y) => smoothstep(6952, 7012, x + (fbm(x / 16, y / 7, 4, 3) - 0.5) * 56) * smoothstep(7256, 7192, x + (fbm(x / 15, y / 8, 5, 3) - 0.5) * 56);
  // the foot of each patch fades into the paper
  const low = (y0, y1) => (x, y) => ends(x, y) * (1.25 - 1.1 * smoothstep(y0, y1, y + (fbm(x / 10, y / 10, 8, 3) - 0.5) * 14));
  const patch = (poly, density, t0, seed, grad) => ctx.washPoly(wash, poly, { density, spread: 0.2, bloom: 1, granulate: 3.2, t0, t1: t0 + 0.3, seed, grad });
  // one wet, uneven breath under the whole stone, then broad dry side-brush drags that build its faces
  ctx.washPoly(wash, [[6968, 783], [7030, 790], [7100, 788], [7170, 789], [7238, 773], [7224, 797], [7180, 808], [7110, 804], [7040, 811], [6988, 801]], {
    density: 0.34, edge: 'soft', spread: 0.2, bloom: 0.9, granulate: 2, t0: 0, t1: 0.5, seed: 701, grad: low(794, 816),
  });
  const side = (pts, o) => mark(ctx, wash, pts, { wet: 0.08, dry: 1.8, split: 0.75, wobble: 0.8, load: 0.5, dur: 0.2, tipIn: 0.9, tipOut: 0.5, ...o });
  side([[6966, 788, 9], [6996, 799, 22], [7048, 801, 12], [7064, 797, 4]], { t: 0.2, seed: 702, load: 0.36, wet: 0.3, dry: 1.4 });
  side([[7236, 776, 6], [7204, 794, 22], [7162, 800, 14], [7140, 797, 4]], { t: 0.45, seed: 703, load: 0.4, wet: 0.3, dry: 1.4 });
  side([[7056, 797, 4], [7092, 801, 13], [7140, 800, 7]], { t: 0.62, seed: 704, load: 0.36 });
  // the weight of the stone lies under the cup
  side([[7056, 789, 5], [7096, 796, 17], [7140, 793, 12], [7168, 787, 3]], { t: 0.6, seed: 709, load: 0.44, wet: 0.3, dry: 1.2 });
  ctx.washPoly(wash, [[7052, 787], [7100, 791], [7160, 786], [7146, 801], [7108, 806], [7070, 801]], { density: 0.28, spread: 0.2, bloom: 1, granulate: 2, t0: 0.4, t1: 0.8, seed: 710, grad: low(794, 809) });
  // a pooled patch under the lip on either side gives the stone its weight
  ctx.washPoly(wash, [[6972, 786], [7004, 790], [7044, 793], [7036, 803], [7004, 806], [6980, 797]], { density: 0.3, spread: 0.2, bloom: 1, granulate: 2, t0: 0.3, t1: 0.7, seed: 707, grad: low(794, 810) });
  ctx.washPoly(wash, [[7152, 790], [7196, 785], [7236, 776], [7222, 793], [7196, 804], [7164, 800]], { density: 0.34, spread: 0.2, bloom: 1, granulate: 2, t0: 0.5, t1: 0.9, seed: 708, grad: low(792, 810) });
  // the top: only a breath of tone at the back
  side([[6980, 773, 3], [7016, 768, 9], [7062, 769, 2]], { t: 0.7, seed: 705, load: 0.24 });
  side([[7146, 764, 2], [7190, 766, 9], [7232, 772, 3]], { t: 0.78, seed: 706, load: 0.26 });

  const m = (pts, o) => mark(ctx, ink, pts, { wet: 0.12, dry: 1.6, split: 0.55, wobble: 0.8, load: 0.8, t: 0, dur: 0.12, ...o });
  // front lip: three drags which never join
  m([[6962, 779, 2], [6984, 786, 8], [7018, 788, 5], [7052, 791, 1.5]], { load: 0.66, t: 0, seed: 711, dry: 2 });
  m([[7058, 790, 1.2], [7090, 792.5, 3.6], [7124, 789.5, 1.2]], { load: 0.5, t: 0.16, seed: 712, dry: 2 });
  m([[7144, 789, 2], [7172, 786.5, 6.5], [7206, 783, 4.6], [7246, 773, 1]], { load: 0.62, t: 0.28, seed: 713, dry: 2 });
  // back edge, barely found
  m([[6990, 768, 1], [7012, 763.5, 2.6], [7038, 762, 0.8]], { load: 0.55, t: 0.4, seed: 714 });
  m([[7168, 760, 0.8], [7196, 760.5, 2.6], [7228, 768, 1]], { load: 0.5, t: 0.46, seed: 715 });
  // a few bone-dry drags down the faces
  [[[6986, 792, 1], [6992, 800, 3.6], [7004, 807, 0.8]], [[7170, 791, 1], [7177, 798, 3.4], [7186, 806, 0.8]], [[7204, 787, 0.8], [7212, 792, 3], [7224, 795, 0.6]]]
    .forEach((p, i) => m(p, { load: 0.42, t: 0.55 + i * 0.1, dur: 0.07, seed: 720 + i, dry: 2.6, split: 0.8 }));
  m([[7036, 798, 0.8], [7042, 806, 3], [7040, 811, 0.6]], { load: 0.66, t: 0.9, dur: 0.05, seed: 727, split: 0 });
  // the shade the cup throws: two dry pulls under its foot, toward the right
  m([[7076, 782, 2], [7110, 784.5, 7], [7150, 780.5, 4], [7178, 778, 1]], { load: 0.58, wet: 0.3, dry: 1.4, t: 0.72, seed: 728 });
  m([[7118, 776, 2], [7138, 775, 6], [7160, 773, 1.4]], { load: 0.4, wet: 0.45, dry: 1.2, t: 0.82, seed: 729 });
  ctx.spatter(ink, 7188, 801, { radius: 26, count: 11, size: 1.3, load: 0.7, t: 0.95, seed: 731 });
  ctx.spatter(ink, 7002, 802, { radius: 18, count: 7, size: 1.1, load: 0.6, t: 0.97, seed: 732 });
  // a few dry leaves left beside the cup
  [[7194, 779, -0.42, 17, 0.9], [7213, 784, 0.5, 13, 0.62], [6999, 778, 0.22, 14, 0.75]].forEach(([x, y, angle, len, load], i) => {
    ctx.dab(bits, x, y, { angle, len, width: len * 0.34, load, wet: 0.2, bend: i === 1 ? -0.7 : 0.8, t: i * 0.35, dur: 0.25, seed: 741 + i });
    mark(ctx, bits, [[x - Math.cos(angle) * len * 0.45, y - Math.sin(angle) * len * 0.45, 1.1], [x - Math.cos(angle) * len * 0.8, y - Math.sin(angle) * len * 0.8 - 1, 0.6]], { t: i * 0.35 + 0.2, dur: 0.05, seed: 744 + i, load: 0.8 });
  });
  wash.mask(ends);
  ink.mask(ends);
  add('slab-knock', knockFrom(ctx, [wash], { grow: 5, d: 0.85 }).mask(ends), [0, 0.22], 438, { tint: 'paper', blend: 'knock' });
  add('slab-wash', wash, [0.02, 0.34], 439);
  add('slab-line', ink, [0.1, 0.46], 444);
  add('slab-leaves', bits, [0.86, 1], 447);
}

/** A hand-thrown bowl: wobbling contours, one pooled wash on the shadow side, bare paper for the light. */
function cup(ctx, add) {
  const rect = { x: 6995, y: 650, w: 215, h: 155 };
  const sheet = () => sheetAt(ctx, rect, 4);
  const glaze = sheet(), shade = sheet(), ink = sheet(), accent = sheet();
  const { smoothstep, fbm } = ctx.noise;

  // the glaze pooled on the side turned from the light; its lit edge is ragged and backrun
  ctx.washPoly(glaze, [[7130, 714], [7146, 705], [7158, 699], [7172, 694], [7171, 716], [7162, 739], [7147, 757], [7128, 768], [7104, 771], [7112, 757], [7100, 746], [7120, 736], [7114, 722]], {
    density: 0.46, spread: 0.11, bloom: 1, granulate: 2.2, t0: 0, t1: 0.6, seed: 751, origin: { x: 7160, y: 705 },
    grad: (x, y) => 0.55 + 0.7 * smoothstep(7104, 7166, x + (fbm(x / 12, y / 12, 2, 3) - 0.5) * 24),
  });
  ctx.washPoly(glaze, [[7048, 742], [7074, 752], [7100, 748], [7128, 756], [7122, 771], [7094, 773], [7068, 766]], { density: 0.15, spread: 0.2, bloom: 1, granulate: 2,  t0: 0.4, t1: 0.8, seed: 752 });
  glaze.mask((x, y) => 0.28 + 0.72 * smoothstep(7108, 7146, x + (y - 735) * 0.3 + (fbm(x / 8, y / 8, 12, 3) - 0.5) * 22));
  maskOut(ctx, glaze, SURFACE, 1.2);
  // a few dry pulls turn the belly round
  const g = (pts, o) => mark(ctx, shade, pts, { wet: 0.12, dry: 1.8, split: 0.6, wobble: 0.7, load: 0.45, dur: 0.14, ...o });
  g([[7167, 704, 3], [7160, 731, 13], [7141, 756, 8], [7114, 771, 1.5]], { load: 0.62, t: 0, seed: 753 });
  g([[7038, 724, 1], [7047, 743, 6], [7064, 759, 4], [7086, 768, 1]], { load: 0.36, t: 0.25, seed: 754 });
  g([[7044, 717, 1], [7072, 722.5, 5], [7104, 721, 1]], { load: 0.22, t: 0.45, seed: 755, dry: 2.4 });
  // far inner wall, a pooled half moon above the tea
  ctx.washPoly(shade, [[7040, 683], [7070, 676], [7104, 674], [7140, 677], [7168, 686], [7150, 688], [7116, 683.5], [7084, 683], [7056, 687]], {
    density: 0.36, spread: 0.1, bloom: 1, granulate: 2.4, t0: 0.6, t1: 1, seed: 756, grad: (x) => 1.3 - 0.85 * smoothstep(7045, 7150, x),
  });

  const s = (pts, o) => mark(ctx, ink, pts, { wet: 0.36, dry: 0.8, wobble: 0.7, load: 1, ...o });
  // shadow contour: one heavy pull that starts below the lip and swells
  s([[7176, 690, 3], [7174, 710, 6], [7165, 735, 10.5], [7150, 754, 7.5], [7134, 767, 2]], { t: 0, dur: 0.16, seed: 761, load: 1.08, wet: 0.45, pool: 0.3 });
  // lit contour: dry, pale, and broken where the light catches it
  s([[7025.5, 690, 3.6], [7027, 706, 3.8], [7031, 721, 1]], { t: 0.18, dur: 0.07, seed: 762, load: 0.72, wet: 0.2, dry: 1.4 });
  s([[7037, 735, 1], [7048, 754, 3.6], [7065, 767, 2]], { t: 0.27, dur: 0.07, seed: 763, load: 0.68, wet: 0.2, dry: 1.6 });
  // foot ring, thrown in two touches
  s([[7063, 766, 2], [7066.5, 776, 3.6], [7078, 781, 1.4]], { t: 0.36, dur: 0.05, seed: 764, load: 0.82 });
  s([[7087, 781.5, 1.6], [7108, 782.5, 5.6], [7128, 779, 4.6], [7137, 769, 2]], { t: 0.43, dur: 0.1, seed: 765, load: 0.98 });
  // lip: the near edge is one confident pull with a skip, the far edge lighter and overshooting
  const P = (pts, widths) => pts.map(([x, y], i) => [x, y, widths[i]]);
  s(P(LIP_FRONT.slice(0, 6), [2.4, 4.6, 5.8, 4.4, 3, 1.4]), { t: 0.54, dur: 0.14, seed: 766, load: 0.98, dry: 0.9 });
  s(P(LIP_FRONT.slice(5), [1.2, 2.6, 4.6, 2.4]), { t: 0.68, dur: 0.07, seed: 767, load: 0.82 });
  s([...P(LIP_FAR.slice(0, 5), [2, 3.2, 2.6, 2, 1])], { t: 0.76, dur: 0.1, seed: 768, load: 0.8, wet: 0.25, dry: 1.1 });
  s(P(LIP_FAR.slice(5).concat([[7023, 694]]), [0.8, 1.8, 2.8, 2.4, 1]), { t: 0.86, dur: 0.08, seed: 769, load: 0.66, wet: 0.2, dry: 1.3 });
  // the lip has thickness
  s([[7036, 705, 0.8], [7056, 710.5, 1.8], [7088, 713, 1]], { t: 0.93, dur: 0.06, seed: 770, load: 0.45, dry: 1.6 });

  // iron specks in the clay
  const R = ctx.rng(772);
  for (let i = 0; i < 26; i++) {
    const x = R.range(7040, 7162), y = R.range(718, 768);
    ctx.spatter(accent, x, y, { radius: 1.5, count: 1, size: R.range(0.4, 1.2), load: R.range(0.5, 0.95), t: i / 27, seed: 773 + i });
  }

  const kn = sheet();
  softFill(ctx, kn, CUP_BODY, { d: 0.96, feather: 0.9, dir: [0.3, 1] });
  add('knock', kn, [0.34, 0.68], 440, { tint: 'paper', blend: 'knock' });
  add('glaze', glaze, [0.3, 0.68], 441);
  add('shade', shade, [0.42, 0.78], 442);
  add('line', ink, [0.46, 0.92], 445);
  add('specks', accent, [0.82, 1], 446);
}
