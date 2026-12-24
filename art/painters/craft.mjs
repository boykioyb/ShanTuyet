/**
 * Chapter 6: one quiet courtyard, read left to right: wither, pan-fire, roll, finished tea.
 */
import { sheetAt, mark, wet, maskOut, softFill, knockFrom, under, clock, join, leaf, arc, ellipse, basket } from '../motifs/figure.mjs';
import { tray, leaves, curls } from '../motifs/craft.mjs';

export const group = 'craft';
const P = Math.PI;
const paper = { tint: 'paper', blend: 'knock' };

export function paint(ctx) {
  const out = [];
  const add = (group_, name, sheet, seq, z, extra = {}) => out.push({ id: `${group_.replace('.', '-')}-${name}`, group: group_, layer: 'main', tint: 'ink', z, seq, soft: 0.08, sheet, ...extra });
  house(ctx, out);
  trays(ctx, add);
  wok(ctx, add);
  roaster(ctx, add, out.filter((s) => s.id === 'craft-wok-line' || s.id === 'craft-wok-wash').map((s) => s.sheet));
  roller(ctx, add);
  tea(ctx, add);
  return out;
}

/** Ground under an object: one or two dry side-brush drags, never a ruled line. */
function ground(ctx, sheet, x, y, rx, { t = 0, seed = 1 } = {}) {
  mark(ctx, sheet, [[x - rx, y + 2, 1.5], [x - rx * 0.45, y + 4.5, 4.4], [x + rx * 0.1, y + 3, 1.2]], { load: 0.34, wet: 0.05, dry: 2.4, split: 0.8, t, dur: 0.1, seed });
  mark(ctx, sheet, [[x + rx * 0.4, y + 5.5, 1], [x + rx * 0.75, y + 4, 3], [x + rx * 1.12, y + 5, 0.8]], { load: 0.3, wet: 0.05, dry: 2.6, split: 0.8, t: t + 0.1, dur: 0.08, seed: seed + 1 });
}

/** Distant highland house: a few long dry strokes of roof, eaves lost in mist, hardly any walls. */
function house(ctx, out) {
  const rect = { x: 5350, y: 610, w: 320, h: 175 };
  const wash = sheetAt(ctx, rect, 1.5), ink = sheetAt(ctx, rect, 1.5);
  const { smoothstep, fbm } = ctx.noise;
  const fade = (x, y) => smoothstep(772, 718, y + (fbm(x / 34, y / 22, 9, 3) - 0.5) * 34);
  ctx.washPoly(wash, [[5392, 694], [5428, 668], [5450, 646], [5505, 648], [5560, 638], [5584, 664], [5624, 691], [5560, 684], [5500, 692], [5440, 688]], { density: 0.15, spread: 0.3, bloom: 1, granulate: 2.6, t0: 0, t1: 0.6, seed: 802, grad: (x, y) => (0.35 + 1.1 * smoothstep(690, 646, y)) * smoothstep(5385, 5440, x + (fbm(x / 9, y / 7, 3, 3) - 0.5) * 60) });
  softFill(ctx, wash, [[5434, 692], [5572, 688], [5566, 752], [5500, 760], [5436, 755]], { d: 0.1, feather: 5, tone: 1.4, t0: 0.4, t1: 0.8, grad: fade });
  const m = (pts, o) => mark(ctx, ink, pts, { wet: 0.2, dry: 0.7, split: 0.3, wobble: 0.6, load: 0.42, ...o });
  // ridge, two slopes, one broken eave: four long pulls
  m([[5434, 648, 2.5], [5468, 645, 7], [5522, 647, 5.4], [5574, 634, 2]], { t: 0, dur: 0.22, seed: 811, load: 0.5 });
  m([[5452, 647, 5], [5434, 665, 7], [5410, 685, 5], [5380, 700, 1.5]], { t: 0.22, dur: 0.18, seed: 812, load: 0.44 });
  m([[5556, 641, 5], [5578, 662, 7], [5602, 682, 4.6], [5636, 695, 1.2]], { t: 0.4, dur: 0.18, seed: 813, load: 0.4 });
  m([[5394, 696, 2], [5446, 690, 4.4], [5514, 694, 3], [5570, 687, 2.4], [5620, 691, 0.8]], { t: 0.58, dur: 0.18, seed: 814, load: 0.34 });
  m([[5490, 651, 2], [5478, 670, 8], [5468, 690, 2.5]], { t: 0.68, dur: 0.08, seed: 816, load: 0.24, dry: 1.4, split: 0.6 });
  // two posts dissolving downwards, and a stake or two of fence
  m([[5446, 698, 2.6], [5447, 722, 1.8], [5446, 742, 0.6]], { t: 0.76, dur: 0.08, seed: 818, load: 0.4 });
  m([[5550, 696, 2.4], [5549, 718, 1.6], [5551, 736, 0.5]], { t: 0.84, dur: 0.08, seed: 819, load: 0.36 });
  m([[5590, 746, 1.2], [5616, 741, 2], [5646, 744, 0.8]], { t: 0.9, dur: 0.06, seed: 820, load: 0.34 });
  m([[5604, 734, 1.6], [5602, 764, 0.8]], { t: 0.95, dur: 0.05, seed: 821, load: 0.36 });
  const under = sheetAt(ctx, rect, 1.5);
  softFill(ctx, under, [[5390, 696], [5446, 644], [5562, 637], [5622, 690], [5576, 698], [5572, 730], [5540, 752], [5450, 752], [5428, 698]], { d: 0.8, feather: 6, t0: 0, t1: 1, dir: [1, 0.4] });
  out.push({ id: 'craft-house-knock', group: 'craft.house', layer: 'near', z: 344, seq: [0, 0.6], soft: 0.15, sheet: under, ...paper });
  out.push({ id: 'craft-house-wash', group: 'craft.house', layer: 'near', z: 345, tint: 'mist', seq: [0, 0.75], soft: 0.15, sheet: wash });
  out.push({ id: 'craft-house-line', group: 'craft.house', layer: 'near', z: 346, tint: 'inkSoft', seq: [0.15, 1], soft: 0.08, sheet: ink });
}

/** Wither: two trays of fresh leaves on a low bamboo rack, a full gùi beside them. */
function trays(ctx, add) {
  const g = 'craft.tray', rect = { x: 5625, y: 715, w: 220, h: 115 };
  const sheet = () => sheetAt(ctx, rect);
  const wash = sheet(), ink = sheet(), moss = sheet(), dark = sheet(), gw = sheet(), gl = sheet();
  basket(ctx, gw, gl, { x: 5684, y: 756, wt: 17, wb: 7.5, h: 48, lean: -0.22 }, { seed: 45 });
  const lower = ellipse(5764, 787, 42, 11), upper = ellipse(5736, 758, 44, 11);
  for (const s of [gw, gl]) maskOut(ctx, s, upper, 1.2);
  leaves(ctx, moss, 5683, 754, 14, 4, 13, { t: 0, span: 0.08, seed: 56, len: [7, 10] });
  tray(ctx, wash, ink, 5736, 758, 45, 11.5, { t: 0, seed: 41 });
  tray(ctx, wash, ink, 5765, 787, 43, 11, { t: 0.2, seed: 47 });
  // rack: a few splayed bamboo strokes
  const m = (pts, o) => mark(ctx, ink, pts, { wet: 0.2, dry: 1, load: 0.8, ...o });
  m([[5704, 767, 3.6], [5700, 788, 2.6], [5695, 809, 1.6]], { t: 0.9, dur: 0.05, seed: 425 });
  m([[5797, 795, 3.2], [5803, 803, 2.6], [5808, 810, 1.4]], { t: 0.93, dur: 0.04, seed: 422 });
  m([[5731, 796, 3], [5729, 809, 1.4]], { t: 0.95, dur: 0.03, seed: 423, load: 0.7 });
  m([[5698, 791, 1.2], [5710, 793, 2.4], [5724, 795, 0.8]], { t: 0.97, dur: 0.03, seed: 424, load: 0.55, dry: 1.8 });
  ground(ctx, ink, 5750, 805, 70, { t: 0.85, seed: 40 });
  leaves(ctx, moss, 5735, 756, 34, 7, 26, { t: 0.1, span: 0.4, seed: 51, len: [7, 11] });
  leaves(ctx, moss, 5765, 785, 32, 6.5, 24, { t: 0.5, span: 0.4, seed: 52, len: [7, 11] });
  leaves(ctx, moss, 5712, 807, 9, 2, 2, { t: 0.92, span: 0.05, seed: 53, len: [6, 8] });
  leaves(ctx, dark, 5737, 757, 28, 5, 6, { t: 0, span: 0.5, seed: 54, len: [6, 9], load: [0.4, 0.75] });
  leaves(ctx, dark, 5767, 786, 26, 5, 5, { t: 0.5, span: 0.5, seed: 55, len: [6, 9], load: [0.4, 0.75] });
  add(g, 'knock', knockFrom(ctx, [wash, ink, gw, gl], { polys: [upper, lower] }), [0, 0.3], 438, paper);
  add(g, 'gui-wash', gw, [0, 0.4], 440);
  add(g, 'gui-line', gl, [0.05, 0.5], 444);
  add(g, 'wash', wash, [0.02, 0.45], 441);
  add(g, 'line', ink, [0.1, 0.7], 445);
  add(g, 'leaves', moss, [0.5, 0.95], 447, { tint: 'mossDeep' });
  add(g, 'leaves-dark', dark, [0.65, 1], 448, { tint: 'inkSoft' });
}

const PAN = { x: 5895, y: 735, rx: 55, ry: 13 };

/** Pan-fire: a lump of earth, a black iron pan, a little fire half hidden in the mouth. */
function wok(ctx, add) {
  const g = 'craft.wok', rect = { x: 5805, y: 700, w: 185, h: 135 };
  const sheet = () => sheetAt(ctx, rect);
  const wash = sheet(), clay = sheet(), ink = sheet(), moss = sheet(), gold = sheet(), bronze = sheet();
  const { x, y, rx, ry } = PAN;
  const m = (s, pts, o) => mark(ctx, s, pts, { wet: 0.2, dry: 1.3, wobble: 0.7, load: 0.8, ...o });
  const mouth = [[5864, 806], [5866, 787], [5877, 778], [5891, 779], [5901, 790], [5903, 806]];

  // the earth: one patchy wash, darker to the lit-less left, pooled and granular
  const body = [[5846, 744], [5872, 752], [5916, 753], [5944, 744], [5948, 776], [5958, 807], [5914, 811], [5868, 808], [5834, 809], [5843, 780]];
  ctx.washPoly(clay, body, { density: 0.27, spread: 0.2, bloom: 1, granulate: 2, t0: 0, t1: 0.7, seed: 61, grad: (px, py) => (1.55 - 1.05 * ctx.noise.smoothstep(5848, 5938, px)) * (1 - 0.95 * ctx.noise.smoothstep(788, 812, py + (ctx.noise.fbm(px / 11, py / 11, 6, 3) - 0.5) * 22)) });
  m(clay, [[5843, 760, 3], [5839, 782, 12], [5846, 802, 3]], { load: 0.34, dry: 2.4, split: 0.8, t: 0.7, dur: 0.1, seed: 62 });
  m(clay, [[5914, 763, 2], [5932, 768, 9], [5946, 782, 2]], { load: 0.28, dry: 2.6, split: 0.8, t: 0.82, dur: 0.1, seed: 63 });
  maskOut(ctx, clay, mouth, 1);
  // two dry strokes make the lump
  m(ink, [[5846, 746, 1.6], [5841, 768, 4.4], [5836, 789, 3], [5833, 808, 1]], { t: 0, dur: 0.18, seed: 64, load: 0.72, split: 0.4 });
  m(ink, [[5944, 750, 1], [5948, 773, 3.4], [5956, 800, 1.6]], { t: 0.18, dur: 0.14, seed: 65, load: 0.55, dry: 1.8 });
  // the mouth: an uneven pool of soot, open only low down just above the sticks
  const soot = sheet();
  ctx.washPoly(soot, [[5864, 808], [5862, 794], [5870, 782], [5884, 777], [5896, 783], [5901, 795], [5903, 808]], { density: 0.76, spread: 0.16, bloom: 1, granulate: 2.4, t0: 0.36, t1: 0.6, seed: 66, grad: (px, py) => 1.15 - 0.55 * ctx.noise.smoothstep(5878, 5902, px) });
  maskOut(ctx, soot, [[5869, 810], [5871, 795], [5880, 786], [5893, 788], [5901, 797], [5902, 810]], 2, 0.92);
  for (let i = 0; i < ink.ink.length; i++) {
    ink.ink[i] += soot.ink[i];
    if (soot.ink[i] > 0.004 && soot.time[i] < ink.time[i]) ink.time[i] = soot.time[i];
  }
  m(ink, [[5862, 802, 2], [5865, 788, 5.5], [5875, 779, 4], [5892, 777, 1.4]], { load: 0.95, wet: 0.35, dry: 1.6, t: 0.6, dur: 0.08, seed: 67, split: 0.5 });
  // two sticks of wood fed in
  m(ink, [[5883, 802, 1.6], [5858, 809, 4], [5836, 816, 5.4]], { load: 0.75, dry: 1.6, t: 0.66, dur: 0.08, seed: 68, tipOut: 0.9 });
  m(ink, [[5891, 804, 1.4], [5872, 813, 3], [5858, 820, 4]], { load: 0.55, dry: 1.8, t: 0.74, dur: 0.07, seed: 69, tipOut: 0.9 });
  ground(ctx, ink, 5896, 809, 76, { t: 0.85, seed: 60 });

  // inside the pan: far wall in shade, floor pale
  ctx.washPoly(wash, arc(x, y, rx - 4, ry - 2, 0, P * 1.85, 12, 0.04, 3), { density: 0.3, spread: 0.06, bloom: 0.7, granulate: 1.8, t0: 0, t1: 0.35, seed: 70, grad: (px, py) => 1.5 - 1.2 * ctx.noise.smoothstep(y - 8, y + 4, py) });
  // the one bold dark arc
  m(ink, arc(x, y, rx, ry, P * 1.06, P * -0.08, 16, 0.02, 3).map(([px, py], i) => [px, py + Math.sin(i * 1.3) * 0.4, 2.6 + 8.4 * Math.pow(Math.sin((P * (i + 0.6)) / 17.4), 1.4)]), { load: 1.14, wet: 0.5, dry: 0.55, pool: 0.3, t: 0.42, dur: 0.2, seed: 71, tipOut: 0.3 });
  // its iron belly, hanging into the stove
  m(wash, [[5850, 744, 3], [5872, 752, 9], [5900, 754, 10], [5926, 750, 6], [5942, 743, 1.5]], { load: 0.66, wet: 0.5, dry: 1, t: 0.4, dur: 0.18, seed: 72 });
  m(ink, arc(x, y, rx - 1, ry, P * 1.1, P * 1.5, 7).map(([px, py]) => [px, py, 1.8]), { t: 0.62, dur: 0.07, seed: 73, load: 0.7 });
  m(ink, arc(x, y, rx - 1.5, ry, P * 1.66, P * 1.95, 6).map(([px, py]) => [px, py, 1.4]), { t: 0.7, dur: 0.07, seed: 74, load: 0.5 });

  leaves(ctx, moss, 5893, 735.5, 33, 6, 20, { t: 0, span: 0.8, seed: 73, len: [6, 10], load: [0.6, 1.1] });
  [[5883, 724, -0.9], [5905, 720, -2.3], [5894, 715, -0.2]].forEach(([a, b, c], i) => leaf(ctx, moss, a, b, c, 6.5, { t: 0.85 + i * 0.05, seed: 74 + i }));
  // fire: three small loose flicks and one ember
  const flick = (s, pts, o) => mark(ctx, s, pts, { load: 0.9, wet: 0.25, dry: 1.6, split: 0.55, wobble: 1, dur: 0.2, tipIn: 0.9, tipOut: 0.2, ...o });
  flick(gold, [[5881, 806, 6.6], [5884, 798, 5.4], [5880.5, 790, 1.6]], { t: 0, seed: 75 });
  flick(gold, [[5890, 806, 5.4], [5895, 800, 4.4], [5893.5, 793.5, 1.2]], { t: 0.4, seed: 76, dry: 1.2 });
  ctx.dab(bronze, 5886, 804, { angle: 0.12, len: 14, width: 4.4, load: 0.9, wet: 0.8, seed: 78 });

  add(g, 'knock', knockFrom(ctx, [wash, ink], { polys: [body, ellipse(x, y, rx, ry)] }), [0, 0.2], 438, paper);
  add(g, 'clay', clay, [0.02, 0.45], 440);
  add(g, 'wash', wash, [0.05, 0.55], 441);
  add(g, 'line', ink, [0.12, 0.75], 445);
  add(g, 'leaves', moss, [0.65, 0.9], 447, { tint: 'mossDeep' });
  add(g, 'fire', gold, [0.78, 0.96], 447, { tint: 'gold' });
  add(g, 'ember', bronze, [0.82, 1], 448, { tint: 'bronze' });
}

/** A headcloth wound high: two short swipes crossing. */
function turban(d, x, y, tilt, seed, t = 0, k = 1) {
  const c = Math.cos(tilt), n = Math.sin(tilt);
  const at = (u, v, w) => [x + (c * u - n * v) * 1.12, y + (n * u + c * v) * 1.12, w * 1.15];
  d([at(-7, 2.4, 5.6), at(-0.5, 0.2, 9.8), at(7, 1.8, 4)], { load: 1.1, wet: 0.5, dry: 0.9, bleed: 0.3, t, dur: 0.22 * k, seed, tipIn: 0.85, tipOut: 0.6 });
  d([at(-5.2, -2.4, 3.2), at(0.8, -5, 6), at(6.4, -2.6, 2.2)], { load: 0.88, wet: 0.3, dry: 1.4, split: 0.4, t: t + 0.22 * k, dur: 0.18 * k, seed: seed + 5, tipIn: 0.8, tipOut: 0.5 });
}

/** The roaster on a low stool, both forearms down into the pan. */
function roaster(ctx, add, pan) {
  const g = 'craft.fig', rect = { x: 5905, y: 690, w: 120, h: 135 };
  const sheet = () => sheetAt(ctx, rect);
  const body = sheet(), dark = sheet(), arm = sheet();
  const b = wet(ctx, body), d = wet(ctx, dark), a = wet(ctx, arm);
  // the bent back: one C of the brush from nape to seat
  b([[5973, 728, 7], [5991, 739, 20], [5999, 759, 20], [5991, 778, 13]], { load: 0.66, wet: 0.56, dry: 0.8, bleed: 0.35, pool: 0.7, t: 0.48, dur: -0.2, seed: 401, tipIn: 0.7, tipOut: 0.85 });
  b([[5988, 735, 4], [6003, 750, 7], [6004, 771, 4]], { load: 0.96, wet: 0.35, dry: 1.3, t: 0.47, dur: -0.09, seed: 402, tipIn: 0.6, tipOut: 0.7 });
  b([[5968, 724, 4.6], [5974, 729, 5.6]], { load: 0.38, wet: 0.45, t: 0.49, dur: -0.02, seed: 403, tipIn: 0.8, tipOut: 1 });
  // lap, knee and shin in one bent stroke
  b([[5995, 778, 14], [5978, 774, 17], [5965.5, 772, 11], [5961.5, 787, 5.6], [5962, 802, 3.6], [5954, 807, 4.2]], { load: 0.82, wet: 0.45, dry: 0.8, split: 0.15, t: 0.3, dur: -0.24, seed: 404, tipIn: 0.95, tipOut: 0.75 });
  b([[5987, 786, 8], [5978.5, 794, 6.4], [5978, 804, 3.4]], { load: 0.5, wet: 0.45, dry: 1, t: 0.16, dur: -0.08, seed: 408 });
  // stool: a seat flick and two legs
  b([[5981, 786, 2], [5996, 788, 4.6], [6011, 784.5, 1.8]], { load: 0.9, wet: 0.25, dry: 1.3, t: 0.08, dur: 0.06, seed: 409 });
  b([[5993, 790, 3.4], [5991, 807, 1.6]], { load: 0.8, wet: 0.2, dry: 1.2, t: 0.08, dur: -0.08, seed: 410 });
  b([[6005, 789, 3.2], [6010, 805, 1.4]], { load: 0.62, wet: 0.2, dry: 1.4, t: 0.1, dur: -0.08, seed: 411 });
  turban(d, 5967, 721.5, -0.5, 420, 0.52, 0.45);
  d([[5979, 775, 2], [5991, 778, 4.2], [6001, 773, 1.6]], { load: 1.08, wet: 0.3, dry: 1, t: 0.34, dur: 0.1, seed: 422 });
  // far arm paler and higher, near arm dark: shoulder to hand in one stroke each
  a([[5978, 737, 5], [5968, 741, 7], [5958, 741, 5], [5946, 731, 3.6], [5936, 726.5, 4.2]], { load: 0.5, wet: 0.4, dry: 0.9, t: 0.7, dur: 0.14, seed: 430, tipIn: 0.7, tipOut: 0.75 });
  a([[5983, 741, 6], [5975, 752, 10], [5963, 755, 7.4], [5949, 746, 4.4], [5937, 738.5, 3], [5930, 736, 4.6]], { load: 0.86, wet: 0.42, dry: 0.7, t: 0.8, dur: 0.2, seed: 431, tipIn: 0.7, tipOut: 0.75 });

  join(arm, body);
  for (const s of [body, dark]) under(s, arm);
  for (const s of pan) under(s, arm, 3);
  // one clock for the whole figure: stool and legs, back, head, then the arms
  const seq = (...sheets) => clock([0, 0.46], sheets);
  add(g, 'a-knock', knockFrom(ctx, [body, dark]), seq(body, dark), 438, paper);
  add(g, 'a-wash', body, seq(body), 442);
  add(g, 'a-head', dark, seq(dark), 446);
  add(g, 'a-arms', arm, seq(arm), 448, { pivot: [5979, 743], sway: 2.2 });
}

/** The roller, kneeling, leaning her weight down into a flat tray. */
function roller(ctx, add) {
  const g = 'craft.fig', rect = { x: 6000, y: 705, w: 175, h: 130 };
  const sheet = () => sheetAt(ctx, rect);
  const body = sheet(), dark = sheet(), arm = sheet(), moss = sheet(), trayW = sheet(), trayL = sheet();
  const b = wet(ctx, body), d = wet(ctx, dark), a = wet(ctx, arm);
  tray(ctx, trayW, trayL, 6057, 808, 39, 10.5, { t: 0, seed: 501 });
  ground(ctx, trayL, 6092, 815, 58, { t: 0.85, seed: 500 });
  // back pitched forward over the work
  b([[6089, 746, 7], [6108, 754, 19], [6120, 770, 18], [6121, 788, 13]], { load: 0.66, wet: 0.56, dry: 0.8, bleed: 0.35, pool: 0.7, t: 0.44, dur: -0.22, seed: 511, tipIn: 0.7, tipOut: 0.85 });
  b([[6105, 746, 4], [6122, 760, 7], [6128, 781, 4]], { load: 0.96, wet: 0.35, dry: 1.3, t: 0.44, dur: -0.1, seed: 512, tipIn: 0.6, tipOut: 0.7 });
  b([[6084, 741, 4.6], [6091, 746, 5.6]], { load: 0.38, wet: 0.45, t: 0.46, dur: -0.02, seed: 503, tipIn: 0.8, tipOut: 1 });
  // folded legs: the skirt pooled over her knees, one heel behind
  b([[6122, 786, 17], [6111, 800, 21], [6096, 808, 11]], { load: 0.82, wet: 0.48, dry: 0.9, split: 0.2, t: 0.2, dur: -0.18, seed: 513, tipIn: 0.95, tipOut: 0.85 });
  b([[6124, 789, 12], [6136, 801, 11], [6134, 809, 6], [6147, 809, 3.6]], { load: 0.7, wet: 0.45, dry: 1, t: 0.22, dur: -0.18, seed: 514, tipOut: 0.8 });
  b([[6094, 812, 1.6], [6106, 814, 3], [6122, 812, 1]], { load: 0.7, wet: 0.15, dry: 1.6, t: 0.07, dur: -0.07, seed: 516 });
  turban(d, 6083, 739.5, -0.3, 530, 0.5, 0.45);
  d([[6110, 785, 2], [6121, 790, 4.2], [6132, 785, 1.6]], { load: 1.08, wet: 0.3, dry: 1, t: 0.3, dur: 0.12, seed: 532 });
  // two straight arms, weight going down into the hands
  a([[6100, 755, 5], [6088, 763, 7], [6077, 775, 5], [6067, 790, 3.6], [6060, 797, 4.4]], { load: 0.5, wet: 0.4, dry: 0.9, t: 0.68, dur: 0.14, seed: 541, tipIn: 0.7, tipOut: 0.75 });
  a([[6103, 758, 6], [6096, 770, 10], [6091, 783, 7], [6081, 795, 4.2], [6071, 803, 3], [6064, 806, 4.8]], { load: 0.86, wet: 0.42, dry: 0.7, t: 0.76, dur: 0.18, seed: 542, tipIn: 0.7, tipOut: 0.75 });
  // the leaf being rolled, and loose ones
  leaves(ctx, moss, 6056, 807, 13, 4, 14, { t: 0.84, span: 0.1, seed: 550, len: [5, 8], load: [0.8, 1.2] });
  leaves(ctx, moss, 6041, 809, 16, 5, 7, { t: 0.9, span: 0.08, seed: 551, len: [6, 9] });
  curls(ctx, moss, 6058, 805, 12, 3.5, 9, { t: 0.88, span: 0.08, seed: 552 });

  join(arm, body);
  for (const s of [body, dark, trayL]) under(s, arm);
  add(g, 'b-tray-knock', knockFrom(ctx, [trayW, trayL], { polys: [ellipse(6057, 808, 37, 10)] }), [0.4, 0.52], 438, paper);
  add(g, 'b-tray-wash', trayW, [0.42, 0.62], 440);
  add(g, 'b-tray-line', trayL, [0.45, 0.7], 444);
  const seq = (...sheets) => clock([0.5, 0.94], sheets);
  add(g, 'b-knock', knockFrom(ctx, [body, dark]), seq(body, dark), 438, paper);
  add(g, 'b-wash', body, seq(body), 442);
  add(g, 'b-head', dark, seq(dark), 446);
  add(g, 'b-leaves', moss, seq(moss), 447, { tint: 'mossDeep' });
  add(g, 'b-arms', arm, seq(arm), 448, { pivot: [6101, 757], sway: 1.8 });
}

/** Finished tea: a shallow basket of dark twisted leaf, a small jar, a little heap. */
function tea(ctx, add) {
  const g = 'craft.tea', rect = { x: 6145, y: 735, w: 180, h: 105 };
  const sheet = () => sheetAt(ctx, rect);
  const wash = sheet(), ink = sheet(), dry = sheet(), moss = sheet(), jw = sheet(), jl = sheet();
  const cx = 6195, cy = 800, rx = 37, ry = 11;
  const m = (s, pts, o) => mark(ctx, s, pts, { wet: 0.25, dry: 1.1, wobble: 0.6, load: 0.8, ...o });
  // jar, waiting behind
  const jar = [[6240, 764], [6254, 762], [6258, 768], [6267, 778], [6267, 790], [6259, 805], [6236, 805], [6228, 791], [6229, 778], [6238, 769]];
  ctx.washPoly(jw, jar, { density: 0.34, spread: 0.08, bloom: 1, granulate: 2.6, t0: 0, t1: 0.5, seed: 630, grad: (x) => 0.35 + 1.35 * ctx.noise.smoothstep(6234, 6264, x) });
  m(jl, [[6256, 766, 1.6], [6267, 778, 5], [6266, 792, 4], [6257, 806, 1.4]], { load: 1, wet: 0.45, t: 0, dur: 0.25, seed: 631 });
  m(jl, [[6239, 768, 1], [6228.5, 780, 2.6], [6231, 796, 1]], { load: 0.6, dry: 1.8, t: 0.25, dur: 0.18, seed: 632 });
  m(jl, [[6238, 763.5, 2], [6248, 765.5, 4], [6259, 762, 1.6]], { load: 1, t: 0.45, dur: 0.1, seed: 633 });
  m(jl, [[6240, 760, 1.4], [6247, 756.5, 5], [6258, 757.5, 1.6]], { load: 0.9, wet: 0.4, t: 0.58, dur: 0.1, seed: 634 });
  for (const s of [jw, jl]) maskOut(ctx, s, [[cx - rx, cy - 3], [cx, cy - 15], [cx + rx - 2, cy - 6], [cx + rx, cy + 16], [cx - rx, cy + 16]], 1);
  // shallow basket
  ctx.washPoly(wash, [[cx - rx + 2, cy + 3], [cx, cy + 10], [cx + rx - 2, cy + 3], [cx + 25, cy + 16], [cx, cy + 18], [cx - 27, cy + 15]], { density: 0.3, spread: 0.1, bloom: 1, granulate: 2.4, t0: 0.1, t1: 0.4, seed: 601 });
  m(ink, arc(cx, cy, rx, ry, P * 1.04, P * -0.05, 12).map(([x, y], i) => [x, y, 1.4 + 3.2 * Math.sin((P * (i + 0.5)) / 13)]), { load: 0.95, wet: 0.4, t: 0, dur: 0.18, seed: 602, tipOut: 0.35 });
  m(ink, arc(cx, cy, rx - 0.5, ry, P * 1.1, P * 1.55, 7).map(([x, y]) => [x, y, 1.2]), { load: 0.55, t: 0.2, dur: 0.08, seed: 603 });
  m(ink, [[cx - rx, cy + 2, 3], [cx - 28, cy + 14, 2.4], [cx - 8, cy + 18.5, 1]], { t: 0.3, dur: 0.1, seed: 604 });
  m(ink, [[cx + rx, cy + 2, 2], [cx + 27, cy + 14, 1.6], [cx + 8, cy + 18, 0.8]], { t: 0.4, dur: 0.1, seed: 605, load: 0.6 });
  m(ink, [[cx - 24, cy + 11, 0.8], [cx, cy + 14, 1.6], [cx + 24, cy + 10, 0.6]], { t: 0.5, dur: 0.1, seed: 606, load: 0.45, dry: 1.8 });
  ground(ctx, ink, 6212, 816, 62, { t: 0.85, seed: 600 });
  // the made tea
  softFill(ctx, dry, ellipse(cx, cy - 1, rx - 9, ry - 4), { d: 0.34, feather: 2.5, tone: 1.4, t0: 0, t1: 0.3, dir: [1, 0], seed: 603 });
  curls(ctx, dry, cx - 3, cy - 1.5, rx - 9, ry - 4, 62, { t: 0.05, span: 0.6, seed: 604, peak: 8 });
  softFill(ctx, dry, [[6258, 814], [6266, 808], [6275, 803], [6283, 808], [6294, 814], [6276, 817]], { d: 0.3, feather: 2, tone: 1.4, t0: 0.6, t1: 0.8, seed: 605 });
  curls(ctx, dry, 6274, 811, 14, 3.5, 28, { t: 0.65, span: 0.3, seed: 606, peak: 10 });
  [[6253, 815], [6298, 813], [6305, 817], [6152, 813]].forEach(([x, y], i) => curls(ctx, dry, x, y, 2.5, 1, 1, { t: 0.92, span: 0.05, seed: 610 + i }));
  [[6299, 806, -0.8], [6155, 810, -2.3]].forEach(([x, y, a], i) => leaf(ctx, moss, x, y, a, 8, { t: i * 0.5, seed: 620 + i }));

  add(g, 'knock', knockFrom(ctx, [wash, ink, jw, jl], { polys: [ellipse(cx, cy, rx - 2, ry), jar] }), [0, 0.25], 438, paper);
  add(g, 'jar-wash', jw, [0, 0.35], 439);
  add(g, 'jar-line', jl, [0.08, 0.5], 444);
  add(g, 'wash', wash, [0.02, 0.4], 441);
  add(g, 'line', ink, [0.1, 0.65], 445);
  add(g, 'leaf', dry, [0.45, 0.95], 447);
  add(g, 'fresh', moss, [0.85, 1], 448, { tint: 'mossDeep' });
}
