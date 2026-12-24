/** Finale: the last great range, risen like steam from where the cup will stand (story driven). */
import { massif } from '../core/landscape.mjs';

export const group = 'essence';

const GROUP = 'essence.mountain';
const clamp = (v) => Math.max(0, Math.min(1, v));
/** One shared clock for the whole range: bottom-up, radiating from (7100, 620). */
const rise = (x, y) => clamp((((700 - y) / 600) * 0.72 + (Math.abs(x - 7100) / 820) * 0.34 - 0.2) / 0.56);

const RANGES = [
  { id: 'essence.back', layer: 'far', z: 130, tint: 'mist', seed: 101, ends: [300, 300], base: 610, mist: 190, rough: 22, seq: [0, 0.74],
    crest: [[6260, 570], [6420, 476], [6560, 396], [6700, 330], [6810, 356], [6950, 250], [7052, 200], [7146, 142], [7218, 184], [7300, 262], [7398, 232], [7520, 322], [7650, 362], [7780, 458], [7910, 540]],
    wash: { edge: 0.54, depth: 68, body: 0.075, spur: 0.48 },
    spurs: [
      { p: [[7146, 146], [7122, 222], [7070, 276], [7066, 350], [7020, 430]], w: 76, side: -1, cun: 15, load: 0.46, spine: 6 },
      { p: [[7148, 148], [7204, 236], [7190, 300], [7246, 370], [7240, 420]], w: 58, side: 1, cun: 11, load: 0.42, spine: 4 },
      { p: [[6700, 334], [6676, 400], [6690, 480], [6650, 540]], w: 60, side: -1, cun: 8, load: 0.38 },
      { p: [[7398, 236], [7380, 310], [7424, 380], [7418, 460]], w: 56, side: 1, cun: 9, load: 0.4, spine: 4.5 },
    ],
    line: { width: 7, load: 1, cover: 0.85, from: 6540, to: 7640 },
    dots: [[6704, 6, 9, 30, 0.45], [7000, 34, 7, 24, 0.42], [7400, 2, 10, 30, 0.5], [7530, 16, 6, 24, 0.4]] },
  { id: 'essence.left', layer: 'mid', z: 230, tint: 'inkSoft', seed: 103, ends: [220, 150], base: 668, mist: 150, rough: 20, seq: [0.04, 0.76],
    crest: [[6340, 650], [6466, 520], [6552, 448], [6620, 434], [6690, 500], [6772, 478], [6860, 576], [6990, 664]],
    wash: { edge: 0.42, depth: 46, body: 0.08, spur: 0.38 },
    spurs: [{ p: [[6620, 438], [6596, 520], [6606, 600], [6560, 660]], w: 52, side: -1, cun: 8, load: 0.45, spine: 4.5 }, { p: [[6772, 482], [6750, 560], [6764, 640]], w: 36, side: -1, cun: 4 }],
    line: { width: 6, load: 0.85, cover: 0.8, from: 6480, to: 6860 },
    dots: [[6622, -1, 12, 30, 0.75], [6772, 2, 8, 24, 0.6], [6530, 30, 7, 24, 0.55]],
    pines: [[6500, 30, 5, 22, 30], [6690, 24, 4, 18, 22]] },
  { id: 'essence.right', layer: 'mid', z: 234, tint: 'inkSoft', seed: 107, ends: [150, 240], base: 668, mist: 160, rough: 20, seq: [0.06, 0.78],
    crest: [[7220, 684], [7360, 622], [7480, 558], [7560, 566], [7648, 512], [7716, 528], [7800, 600], [7930, 662]],
    wash: { edge: 0.46, depth: 48, body: 0.08, spur: 0.42 },
    spurs: [{ p: [[7648, 516], [7636, 560], [7668, 610], [7650, 670]], w: 54, side: 1, cun: 9, load: 0.45, spine: 4.5 }, { p: [[7480, 562], [7466, 600], [7480, 660]], w: 40, side: 1, cun: 5 }],
    line: { width: 6, load: 0.88, cover: 0.8, from: 7330, to: 7780 },
    dots: [[7650, 0, 13, 30, 0.8], [7482, 1, 9, 26, 0.65], [7390, 34, 7, 24, 0.5]],
    pines: [[7570, 24, 6, 22, 34], [7740, 40, 4, 18, 22]] },
];

export function paint(ctx) {
  const { smoothstep } = ctx.noise;
  const sprites = RANGES.flatMap(({ seq, ...r }) => massif(ctx, { ...r, group: GROUP, time: rise, knock: r.layer === 'mid', wash: { ...r.wash, seq } }));
  for (const s of sprites) {
    // the cup and its steam stand here
    s.sheet.mask((x, y) => 1 - 0.96 * smoothstep(6830, 6965, x + (ctx.noise.fbm(x / 80, y / 80, 5, 3) - 0.5) * 90)
      * smoothstep(7390, 7240, x) * smoothstep(360, 480, y + (ctx.noise.fbm(x / 90, y / 60, 6, 4) - 0.5) * 120));
    if (s.id.endsWith('.bones')) s.seq = [0.3, 0.94];
    if (s.id.endsWith('.dots')) s.seq = [0.55, 1];
  }
  return sprites;
}
