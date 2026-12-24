/** The tea itself: thin, uneven muted gold inside the lip, bronze at its edge, a sliver of sky left bare. */
import { sheetAt, mark } from '../motifs/figure.mjs';
import { SURFACE } from '../motifs/cup.mjs';

export const group = 'essence.tea';

export function paint(ctx) {
  const rect = { x: 7010, y: 660, w: 180, h: 65 };
  const gold = sheetAt(ctx, rect, 4), bronze = sheetAt(ctx, rect, 4);
  const { smoothstep, fbm } = ctx.noise;
  ctx.washPoly(gold, SURFACE, {
    density: 0.56, spread: 0.035, bloom: 1, granulate: 1.8, t0: 0, t1: 1, seed: 781, origin: { x: 7140, y: 698 },
    grad: (x, y) => 0.6 + 0.6 * smoothstep(7050, 7160, x + (fbm(x / 14, y / 5, 3, 3) - 0.5) * 40),
  });
  // reflection: a torn sliver of bare paper lying across the left of the surface
  gold.mask((x, y) => {
    const u = (x - 7077) / 31, v = (y - 690.6 - u * 1.6 + (fbm(x / 7, y / 3, 9, 3) - 0.5) * 2.2) / 2;
    return smoothstep(0.55, 1.1, u * u + v * v);
  });
  const m = (pts, o) => mark(ctx, bronze, pts, { wet: 0.5, dry: 0.5, wobble: 0.6, ...o });
  m([[7160, 696.5, 1], [7144, 701.5, 2.6], [7118, 704.2, 3.6], [7090, 704, 2.4], [7064, 702, 0.8]], { t: 0, dur: 0.5, load: 0.74, seed: 782 });
  m([[7040, 692, 0.8], [7056, 687, 1.8], [7078, 684.6, 0.8]], { t: 0.5, dur: 0.2, load: 0.52, seed: 783 });
  m([[7108, 683.6, 0.8], [7134, 685, 1.6], [7156, 689.6, 0.8]], { t: 0.65, dur: 0.2, load: 0.55, seed: 784 });
  m([[7114, 697.5, 0.6], [7129, 696.6, 1.5], [7143, 694.6, 0.5]], { t: 0.85, dur: 0.15, load: 0.48, seed: 785 });
  const at = { group, layer: 'main', soft: 0.12 };
  return [
    { id: 'essence-tea-gold', ...at, tint: 'gold', z: 447, seq: [0, 0.8], sheet: gold },
    { id: 'essence-tea-edge', ...at, tint: 'bronze', z: 448, seq: [0.35, 1], sheet: bronze },
  ];
}
