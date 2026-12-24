/**
 * The house cup (art/motifs/cup.mjs geometry, the strokes of painters/essence-cup.mjs re-laid for a still life seen
 * up close) with its tea. Everything but the liquor tint is identical from picture to picture.
 */
import { sheetAt, mark, maskOut, softFill } from '../motifs/figure.mjs';
import { CUP_BODY, LIP_FRONT, LIP_FAR, SURFACE } from '../motifs/cup.mjs';
import { ctx } from './ctx.mjs';
import { rgb, PAPER_RGB } from './flat.mjs';

export const PPU = 4;
const hex = (a) => `#${a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
/** Tint that, laid at ink density d on the paper, is SEEN as `target`. */
export const tintFor = (target, d) => hex(rgb(target).map((c, i) => 255 * (1 - (1 - c / PAPER_RGB[i]) / d)));

export function cup(liquor, { depth = 0.8 } = {}) {
  const rect = { x: 6990, y: 645, w: 225, h: 165 };
  const sheet = () => sheetAt(ctx, rect, PPU);
  const glaze = sheet(), shade = sheet(), ink = sheet(), specks = sheet(), kn = sheet(), tea = sheet(), edge = sheet();
  const { smoothstep, fbm } = ctx.noise;

  softFill(ctx, kn, CUP_BODY, { d: 0.985, feather: 0.8, dir: [0.3, 1] });

  // one breath of glaze on the side turned from the light
  ctx.washPoly(glaze, [[7128, 712], [7146, 705], [7160, 698], [7173, 694], [7171, 718], [7161, 741], [7146, 757], [7128, 767], [7108, 770], [7122, 757], [7137, 741], [7140, 724]], {
    density: 0.4, edge: 'soft', spread: 0.14, bloom: 0.8, granulate: 1.1, seed: 751, origin: { x: 7160, y: 705 },
    grad: (x, y) => 0.3 + 1.1 * smoothstep(7112, 7170, x + (fbm(x / 12, y / 12, 2, 3) - 0.5) * 22),
  });
  ctx.washPoly(glaze, [[7042, 726], [7056, 740], [7082, 750], [7112, 752], [7146, 744], [7136, 764], [7108, 771], [7072, 767], [7052, 752]], { density: 0.11, edge: 'soft', spread: 0.2, bloom: 1, granulate: 2, seed: 752 });
  glaze.mask((x, y) => 1 - smoothstep(760, 778, y + (fbm(x / 9, y / 9, 12, 3) - 0.5) * 16));
  maskOut(ctx, glaze, SURFACE, 1.2);

  const g = (pts, o) => mark(ctx, shade, pts, { wet: 0.1, dry: 2, split: 0.65, wobble: 0.7, load: 0.45, ...o });
  g([[7168, 702, 3], [7161, 729, 16], [7143, 753, 11], [7114, 771, 2]], { load: 0.56, seed: 753, wet: 0.14 });
  g([[7152, 710, 1.5], [7144, 734, 9], [7124, 759, 2]], { load: 0.44, seed: 757, dry: 2.8, split: 0.85 });
  g([[7038, 722, 1], [7047, 743, 6.5], [7064, 759, 4], [7088, 768, 1]], { load: 0.34, seed: 754 });
  // far inner wall above the tea
  ctx.washPoly(shade, [[7040, 683], [7070, 676], [7104, 674], [7140, 677], [7168, 686], [7150, 687], [7116, 682.8], [7084, 682.5], [7056, 686]], {
    density: 0.34, spread: 0.08, bloom: 1, granulate: 2.4, seed: 756, grad: (x) => 1.3 - 0.85 * smoothstep(7045, 7150, x),
  });

  const s = (pts, o) => mark(ctx, ink, pts, { wet: 0.36, dry: 0.8, wobble: 0.7, load: 1, ...o });
  // shadow contour: one heavy pull that starts below the lip and swells
  s([[7176, 690, 2.6], [7174, 710, 5.4], [7165, 735, 8.6], [7150, 754, 6], [7134, 767, 1.4]], { seed: 761, load: 1.08, wet: 0.45, pool: 0.35, dry: 1 });
  // lit contour: dry, pale, broken where the light catches it
  s([[7025.5, 689, 3.2], [7027, 706, 3.6], [7031.5, 722, 0.9]], { seed: 762, load: 0.74, wet: 0.2, dry: 1.4 });
  s([[7037, 735, 0.9], [7048, 754, 3.2], [7066, 767, 1.8]], { seed: 763, load: 0.68, wet: 0.2, dry: 1.7 });
  // foot ring, two touches
  s([[7063, 766, 1.8], [7066.5, 776, 3.2], [7078, 781, 1.2]], { seed: 764, load: 0.84 });
  s([[7085, 782, 1.4], [7108, 783, 4.8], [7128, 779.5, 3.8], [7137, 769, 1.6]], { seed: 765, load: 0.98 });
  // lip: the near edge one confident pull with a skip, the far edge lighter and overshooting
  const P = (pts, w) => pts.map(([x, y], i) => [x, y, w[i]]);
  s(P(LIP_FRONT.slice(0, 6), [1.8, 3.6, 4.6, 3.6, 2.4, 1]), { seed: 766, load: 1, dry: 1 });
  s(P(LIP_FRONT.slice(5), [0.9, 2.2, 3.8, 1.8]), { seed: 767, load: 0.85 });
  s(P(LIP_FAR.slice(0, 5), [1.6, 2.6, 2.1, 1.5, 0.8]), { seed: 768, load: 0.8, wet: 0.25, dry: 1.1 });
  s(P(LIP_FAR.slice(5).concat([[7022, 694]]), [0.6, 1.4, 2.2, 1.9, 0.8]), { seed: 769, load: 0.68, wet: 0.2, dry: 1.3 });
  s([[7040, 706, 0.6], [7058, 711, 1.4], [7090, 713.5, 0.7]], { seed: 770, load: 0.42, dry: 1.8 });
  const R = ctx.rng(772);
  for (let i = 0; i < 18; i++) ctx.spatter(specks, R.range(7044, 7158), R.range(720, 766), { radius: 1.5, count: 1, size: R.range(0.35, 1), load: R.range(0.45, 0.85), seed: 773 + i });

  // ---- the tea: the one colour ----
  ctx.washPoly(tea, SURFACE, {
    density: depth, spread: 0.03, bloom: 0.8, granulate: 1.5, seed: 781, origin: { x: 7140, y: 698 },
    grad: (x, y) => 0.84 + 0.3 * smoothstep(7050, 7160, x + (fbm(x / 14, y / 5, 3, 3) - 0.5) * 40),
  });
  tea.mask((x, y) => {
    const u = (x - 7074) / 26, v = (y - 691 - u * 1.3 + (fbm(x / 7, y / 3, 9, 3) - 0.5) * 2.2) / 1.7;
    return smoothstep(0.5, 1.15, u * u + v * v);
  });
  const m = (pts, o) => mark(ctx, edge, pts, { wet: 0.5, dry: 0.6, wobble: 0.6, ...o });
  m([[7160, 696.5, 0.8], [7144, 701.5, 2.2], [7118, 704.2, 3], [7090, 704, 2], [7064, 702, 0.7]], { load: 0.7, seed: 782 });
  m([[7040, 692, 0.6], [7056, 687, 1.6], [7078, 684.6, 0.6]], { load: 0.5, seed: 783 });
  m([[7108, 683.6, 0.6], [7134, 685, 1.4], [7156, 689.6, 0.6]], { load: 0.5, seed: 784 });
  m([[7114, 697.5, 0.4], [7129, 696.6, 1.2], [7143, 694.6, 0.4]], { load: 0.42, seed: 785 });

  const deep = hex(rgb(liquor).map((c, i) => c * [0.66, 0.56, 0.5][i]));
  return [
    { sheet: kn, tint: 'paper', blend: 'knock' },
    { sheet: glaze }, { sheet: shade },
    { sheet: tea, tint: tintFor(liquor, depth) },
    { sheet: edge, tint: deep },
    { sheet: ink }, { sheet: specks },
  ];
}

/** The ground: a short dry-brushed line with the faintest hint of a stone under it. x from x0 to x1. */
export function ground(x0, x1, { cupFoot = true } = {}) {
  const rect = { x: x0 - 30, y: 740, w: x1 - x0 + 60, h: 90 };
  const wash = sheetAt(ctx, rect, PPU), ink = sheetAt(ctx, rect, PPU);
  const { smoothstep, fbm } = ctx.noise;
  const w = x1 - x0, X = (u) => x0 + w * u;
  const ends = (x, y) => smoothstep(x0 - 6, x0 + w * 0.14, x + (fbm(x / 16, y / 7, 4, 3) - 0.5) * 36) * smoothstep(x1 + 6, x1 - w * 0.14, x + (fbm(x / 15, y / 8, 5, 3) - 0.5) * 36);
  // a hint of a stone slab: one wet uneven breath, denser where the things stand, gone before the ends
  ctx.washPoly(wash, [[X(0.06), 789], [X(0.2), 781], [X(0.38), 786], [X(0.6), 778], [X(0.78), 783], [X(0.95), 781], [X(0.88), 796], [X(0.64), 800], [X(0.45), 807], [X(0.22), 798]], {
    density: 0.23, edge: 'soft', spread: 0.34, bloom: 1.3, granulate: 3, seed: 701, grad: (x, y) => ends(x, y) * (1.3 - 0.9 * smoothstep(788, 808, y)),
  });
  // the cup throws its shade to the right
  if (cupFoot) ctx.washPoly(wash, [[7076, 780], [7120, 784], [7158, 777], [7192, 776], [7168, 787], [7120, 791], [7090, 788]], { density: 0.24, edge: 'soft', spread: 0.18, bloom: 0.9, granulate: 2, seed: 710 });
  const m = (pts, o) => mark(ctx, ink, pts, { wet: 0.2, dry: 1.4, split: 0.35, wobble: 0.6, load: 0.6, tipIn: 0.95, tipOut: 0.6, ...o });
  // the slab's edge, as on the home stone: short side-brush drags which curve up at the ends and never join
  const d = (pts, o) => m(pts.map(([x, y, w]) => [x, y, w * 1.35]), { wet: 0.24, dry: 1.6, split: 0.3, wobble: 0.8, tipIn: 0.7, tipOut: 0.4, ...o });
  d([[X(0.07), 792.5, 3.6], [X(0.13), 795, 5], [X(0.22), 796.5, 3.4], [X(0.34), 796.5, 0.9]], { load: 0.6, seed: 718, tipIn: 1, split: 0.15 });
  d([[X(0.39), 798.5, 1], [X(0.5), 801, 3.2], [X(0.61), 798.5, 0.9]], { load: 0.46, seed: 712 });
  d([[X(0.69), 799, 1.6], [X(0.81), 796.5, 6], [X(0.92), 793, 4], [X(1.01), 783, 0.9]], { load: 0.62, seed: 713 });
  d([[X(0.05), 776, 0.8], [X(0.11), 772.5, 2.2], [X(0.19), 772, 0.7]], { load: 0.44, seed: 714 });
  d([[X(0.86), 771, 0.7], [X(0.93), 771.5, 2], [X(0.98), 777, 0.8]], { load: 0.4, seed: 715 });
  d([[X(0.14), 800, 0.8], [X(0.17), 806, 2.8], [X(0.21), 810, 0.6]], { load: 0.42, dry: 2.6, seed: 716 });
  d([[X(0.83), 801, 0.8], [X(0.86), 806, 2.4], [X(0.9), 807, 0.6]], { load: 0.4, dry: 2.6, seed: 717 });
  if (cupFoot) m([[7082, 785, 1.4], [7114, 786.5, 5.4], [7150, 783, 2.6], [7174, 781, 0.6]], { load: 0.62, wet: 0.3, dry: 1.4, split: 0.3, seed: 728 });
  ctx.spatter(ink, X(0.86), 800, { radius: 14, count: 7, size: 1.1, load: 0.62, seed: 731 });
  wash.mask(ends);
  return [{ sheet: wash }, { sheet: ink }];
}
