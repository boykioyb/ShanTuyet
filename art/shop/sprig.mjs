/**
 * "Một tôm hai lá": a closed downy bud, two young leaves set alternately below it, an older turned leaf lower
 * down, on a short twig that climbs from the lower left. 1 world unit = 1 css px.
 */
import { sheetAt, mark } from '../motifs/figure.mjs';
import { ctx } from './ctx.mjs';
import { over } from './leaves.mjs';
import { spineOf, pull, profile } from './blade.mjs';

const PPU = 3;
export const camera = { x: 0, y: 0, w: 760, h: 560, ppu: PPU };
const sheet = () => sheetAt(ctx, { x: 0, y: 0, w: 760, h: 560 }, PPU);

/** A brush line along a leaf: [s, offset in world units, width] */
const along = (s, sp, pts, o) => mark(ctx, s, pts.map(([u, d, w]) => [...sp.at(u, d), w]), { wet: 0.3, dry: 1, wobble: 0.45, tipIn: 0.8, tipOut: 0.3, ...o });

export function sprig() {
  const air = sheet();
  const oldG = sheet(), oldI = sheet();
  const youngG = sheet(), youngI = sheet(), rib = sheet(), twig = sheet();
  const budK = sheet(), budG = sheet(), budL = sheet(), budH = sheet();

  // a breath of mist behind the bud, so that its white has something to stand against
  ctx.washPoly(air, [[300, 186], [380, 150], [470, 134], [580, 142], [668, 156], [640, 182], [540, 192], [452, 208], [360, 212]], { density: 0.055, edge: 'soft', spread: 0.22, bloom: 0.35, granulate: 0.7, seed: 803 });

  // ---- the older leaf: lowest, broad, darkest green, its far half foreshortened and its tip turned over ----
  const O = spineOf([[292, 386], [350, 372], [424, 385], [486, 412], [524, 442], [540, 476]]);
  pull(oldG, O, { hw: 56, side: 1, ink: 1.7, end: 0.55, dry: 0.56, belly: 0.42, lap: 0.04, seed: 811, to: 0.985, point: 1.7 });
  pull(oldG, O, { hw: 30, side: -1, ink: 1.05, end: 0.5, dry: 0.58, belly: 0.36, lap: 0.02, seed: 812, from: 0.035, to: 0.9 });
  pull(oldI, O, { hw: 40, side: 1, ink: 1.25, end: 0.05, dry: 0.5, belly: 0.3, lap: 0.06, rim: 0.5, seed: 813, to: 0.62 });
  along(rib, O, [[0, 0, 4], [0.2, -1, 2.6], [0.45, 0, 1.7], [0.66, 1, 1.2], [0.86, 0, 0.4]], { load: 0.9, wet: 0.3, dry: 1.5, seed: 822 });
  along(oldG, O, [[0.86, 1, 4], [0.94, 0, 2.4], [1.01, 1, 0.5]], { load: 0.6, dry: 1.3, seed: 826 });
  // side veins, on this leaf only
  along(rib, O, [[0.22, 1, 1.9], [0.32, 17, 1.4], [0.45, 33, 0.4]], { load: 0.66, dry: 1.6, seed: 823 });
  along(rib, O, [[0.36, 1, 1.8], [0.45, 15, 1.2], [0.56, 29, 0.4]], { load: 0.58, dry: 1.8, seed: 824 });
  along(rib, O, [[0.34, -1, 1.4], [0.43, -11, 1], [0.54, -20, 0.3]], { load: 0.48, dry: 1.8, seed: 825 });
  // serration: a few dry ticks along one edge
  for (let i = 0; i < 7; i++) {
    const u = 0.14 + i * 0.05 + (i % 3) * 0.008, d = 56 * profile(u / 0.985, 0.42, 1.7) * 0.95;
    along(rib, O, [[u, d - 1.5, 2.2], [u + 0.022, d + 1.8, 1.2], [u + 0.04, d + 1, 0.4]], { load: 0.62 - i * 0.02, dry: 1.5, seed: 830 + i });
  }

  // ---- first young leaf: up and to the left, open to us ----
  const A = spineOf([[346, 322], [302, 300], [260, 264], [228, 222], [190, 190]]);
  pull(youngG, A, { hw: 35, side: -1, ink: 1.3, end: 0.4, dry: 0.66, belly: 0.4, lap: 0.1, seed: 841 });
  pull(youngG, A, { hw: 30, side: 1, ink: 0.66, end: 0.45, dry: 0.74, belly: 0.46, lap: -0.04, seed: 842, from: 0.05, to: 0.95 });
  pull(youngI, A, { hw: 24, side: -1, ink: 0.7, end: 0, dry: 0.4, belly: 0.3, lap: 0.12, rim: 0.55, seed: 843, to: 0.56 });
  along(rib, A, [[0, 0, 3.4], [0.22, 1, 2.4], [0.5, 0, 1.5], [0.76, -1, 0.4]], { load: 0.72, wet: 0.3, dry: 1.3, seed: 844 });
  for (let i = 0; i < 4; i++) {
    const u = 0.28 + i * 0.085, d = -35 * profile(u, 0.4) * 0.92;
    along(rib, A, [[u, d + 1, 1.6], [u + 0.025, d - 1.4, 0.9], [u + 0.04, d - 0.8, 0.3]], { load: 0.5, dry: 1.5, seed: 850 + i });
  }

  // ---- second young leaf: still half folded, seen from its side ----
  const B = spineOf([[392, 266], [428, 266], [478, 252], [520, 222], [556, 208]]);
  pull(youngG, B, { hw: 27, side: 1, ink: 1.55, end: 0.36, dry: 0.64, belly: 0.36, lap: 0.04, rim: 0.55, seed: 861 });
  pull(youngG, B, { hw: 10, side: -1, ink: 0.5, end: 0.55, dry: 0.6, belly: 0.5, lap: 0, seed: 862, from: 0.1, to: 0.9 });
  pull(youngI, B, { hw: 17, side: 1, ink: 0.55, end: 0, dry: 0.4, belly: 0.32, lap: 0.08, seed: 863, to: 0.52 });
  along(rib, B, [[0, 1, 2.6], [0.3, 0, 1.6], [0.52, -2, 1], [0.7, -2, 0.3]], { load: 0.66, wet: 0.3, dry: 1.4, seed: 864 });

  along(youngG, A, [[0.74, -2, 4], [0.88, -1, 2.4], [1.01, 1, 0.5]], { load: 0.62, dry: 1.3, seed: 866 });
  along(youngG, B, [[0.74, 2, 3.4], [0.88, 1, 2], [1.01, -1, 0.5]], { load: 0.66, dry: 1.3, seed: 867 });

  // ---- the bud: slender, closed, mostly bare paper ----
  const C = spineOf([[403, 240], [415, 204], [436, 164], [466, 130], [492, 100]]);
  for (const side of [1, -1]) pull(budK, C, { hw: 14, side, ink: 7, end: 1, dry: 0, rag: 0.3, belly: 0.36, lap: 0.2, seed: 870 + side });
  // the shadow side: one pale grey-green pull, and a paler breath inside it
  pull(budG, C, { hw: 14.5, side: 1, ink: 0.95, end: 0.6, dry: 0.3, belly: 0.36, lap: 0.05, lapSoft: 0.6, rim: 0.7, rag: 0.6, seed: 873 });
  // the sheath wraps once round it
  along(budL, C, [[0.02, -7, 1], [0.24, -2.5, 1.8], [0.48, 3, 1.2], [0.72, 4, 0.4]], { load: 0.5, dry: 1.2, seed: 875 });
  // a broken lit edge, and the point
  along(budL, C, [[0.08, -8, 0.6], [0.2, -12.5, 1.5], [0.36, -13.6, 0.5]], { load: 0.46, dry: 1.4, seed: 876 });
  along(budL, C, [[0.58, -8.6, 0.4], [0.74, -5.8, 1.3], [0.9, -2, 1], [1, 0, 0.3]], { load: 0.4, dry: 1.4, seed: 877 });
  along(budL, C, [[0.72, 6.2, 0.6], [0.88, 2.8, 1.6], [1, 0.4, 0.4]], { load: 0.36, dry: 1.2, seed: 878 });
  // white down: fine dry hairs lying towards the tip, a few standing off the edge
  const R = ctx.rng(880);
  for (let i = 0; i < 56; i++) {
    const stray = i >= 16, u = R.range(0.08, 0.9), half = 14 * profile(u, 0.36);
    const side = R.chance(0.5) ? 1 : -1;
    const d = stray ? side * half * R.range(0.92, 1.02) : R.range(-0.75, 0.7) * half;
    along(budH, C, [[u, d, 0.9], [u + 0.035, d + (stray ? side * R.range(1, 2.4) : -d * 0.08), 0.6], [u + R.range(0.06, 0.09), d + (stray ? side * R.range(1.8, 3.8) : -d * 0.16), 0.3]],
      { load: stray ? R.range(0.18, 0.3) : R.range(0.26, 0.44), wet: 0.12, dry: 1.4, seed: 900 + i });
  }

  // ---- the twig: one dry pull from a broken tail to the foot of the bud, knuckles only where a leaf joins ----
  const m = (pts, o) => mark(ctx, twig, pts, { wet: 0.3, dry: 1.1, load: 1.05, wobble: 0.6, tipIn: 0.9, tipOut: 0.75, ...o });
  m([[282, 388, 12], [254, 418, 11.5], [222, 452, 10], [194, 480, 7]], { seed: 931, dry: 1.15, split: 0.3, tipIn: 0.9, tipOut: 0.6, wet: 0.3 });
  m([[280, 390, 11.5], [312, 352, 9], [343, 324, 9.5]], { seed: 932, wet: 0.4 });
  m([[343, 326, 8.5], [368, 298, 6.6], [388, 270, 7]], { seed: 933 });
  m([[388, 272, 6], [398, 254, 4.4], [405, 236, 5.4]], { seed: 934, load: 0.86, wet: 0.4 });
  // the broken tail
  m([[212, 462, 7], [192, 482, 5], [168, 500, 2]], { seed: 935, load: 0.75, dry: 3, split: 1, wet: 0.04 });
  m([[228, 456, 1.6], [258, 424, 2.6], [276, 398, 1]], { seed: 937, load: 0.5, dry: 2.6, wet: 0.1 });
  m([[405, 240, 4], [402, 228, 2.8], [405, 215, 0.6]], { seed: 947, load: 0.32, dry: 0.8 });
  m([[406, 238, 3.6], [415, 228, 2.4], [419, 216, 0.6]], { seed: 948, load: 0.3, dry: 0.8 });
  // knuckles and stalks
  m([[274, 394, 7], [284, 384, 11], [292, 384, 5]], { seed: 940, pool: 0.5, wet: 0.45 });
  m([[284, 386, 6], [294, 388, 4.4], [308, 383, 3]], { seed: 941, dry: 0.3 });
  m([[338, 330, 6], [345, 322, 12], [345, 315, 4]], { seed: 942, pool: 0.4, wet: 0.45 });
  m([[345, 321, 4.6], [338, 317, 3.4], [330, 313, 2]], { seed: 943, dry: 0.3 });
  m([[384, 276, 5], [389, 268, 9.5], [388, 262, 3]], { seed: 944, pool: 0.4, wet: 0.45 });
  m([[389, 268, 3.8], [397, 265, 2.8], [406, 265, 1.6]], { seed: 945, dry: 0.3 });

  for (let i = 0; i < air.ink.length; i++) if (budK.ink[i] > 0) air.ink[i] *= 1 - Math.min(1, budK.ink[i] / 4);

  return {
    camera,
    sprites: [
      { sheet: air, tint: 'mist' },
      { sheet: oldG, tint: '#34402A' }, { sheet: oldI, tint: '#1D211A' },
      { sheet: youngG, tint: '#515C35' }, { sheet: youngI, tint: '#262D1C' },
      { sheet: rib, tint: '#1B2016' },
      { sheet: budG, tint: '#6F7862' }, { sheet: budL, tint: 'inkSoft' }, { sheet: budH, tint: 'inkSoft' },
      { sheet: twig },
    ],
  };
}
