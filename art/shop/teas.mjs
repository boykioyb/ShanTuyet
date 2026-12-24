/** The loose leaves. Each returns sprites laid over the ground, in the same place beside the cup. */
import { softFill, mark } from '../motifs/figure.mjs';
import { ctx } from './ctx.mjs';
import { canvas, chip, over, spine, twist, mound, HEAP, P } from './leaves.mjs';

const shadow = (seed, rx = 58, d = 0.19) => {
  const s = canvas(), { x, y } = HEAP;
  ctx.washPoly(s, [[x - rx, y + 1], [x - rx * 0.4, y - 7], [x + rx * 0.3, y - 8], [x + rx, y - 1], [x + rx * 0.6, y + 8], [x - rx * 0.2, y + 9]], {
    density: d, spread: 0.2, bloom: 1.2, granulate: 3, seed,
  });
  return s;
};

/** A soft body of tone under a heap, so that it sits as one mound and not as confetti. */
const body = (seed, rx, ry, d) => {
  const s = canvas(), { x, y } = HEAP;
  ctx.washPoly(s, [[x - rx, y + 1], [x - rx * 0.55, y - ry * 0.6], [x - rx * 0.05, y - ry], [x + rx * 0.45, y - ry * 0.65], [x + rx, y], [x + rx * 0.4, y + 5], [x - rx * 0.45, y + 5]], {
    density: d, edge: 'soft', spread: 0.2, bloom: 1, granulate: 2, seed,
  });
  return s;
};

/** Green tea: short, tightly rolled curls of deep moss. */
export function luc() {
  const green = canvas(), pale = canvas(), dark = canvas(), R = ctx.rng(130);
  const one = (x, y, angle, len, wid, i, { inkToo = false, load, light = false } = {}) => {
    const pts = spine(x, y, angle, len, R.range(0.7, 2.7) * (R.chance(0.5) ? 1 : -1), R.range(-0.7, 0.7), 9);
    const a = chip(x, y, len + 8);
    twist(a, pts, wid, { seed: 1000 + i, load: load ?? (light ? R.range(0.45, 0.62) : R.range(0.82, 1.2)), wet: R.range(0.16, 0.4), dry: R.range(0.7, 1.7), split: R.chance(0.25) ? 0.5 : 0 });
    cut(dark, a); cut(light ? green : pale, a);
    over(light ? pale : green, a, { gap: 0.7, k: 0.72 });
    if (inkToo) {
      const b = chip(x, y, len + 8);
      twist(b, pts.slice(1, -1).map(([px, py]) => [px + 0.4, py + 1.2]), wid * 0.34, { seed: 2000 + i, load: R.range(0.55, 0.92), dry: 1.8 });
      over(dark, b, { gap: 0 });
    }
  };
  mound(52, { rx: 52, ry: 40, seed: 121 }).forEach((p, i) => one(p.x, p.y, p.u * 0.8 + R.range(-1.2, 1.2) + (R.chance(0.45) ? P : 0), R.range(19, 33), R.range(3.2, 5.2), i, { inkToo: p.h < 0.2 || R.chance(0.2), light: p.h > 0.12 && R.chance(0.26) }));
  [[7178, 797, 0.3, 25], [7308, 787, -0.5, 28], [7320, 800, 2.6, 19], [7276, 804, 0.12, 20]].forEach(([x, y, a, l], i) => one(x, y, a, l, 4.6, 60 + i, { inkToo: true, load: 1.08 }));
  return [{ sheet: shadow(122) }, { sheet: body(123, 52, 36, 0.22), tint: 'mossDeep' }, { sheet: pale, tint: '#667238' }, { sheet: green, tint: '#384527' }, { sheet: dark }];
}

/** White tea: plump downy needles. The body stays paper; a shadow side, a stub and dry hairs draw it. */
export function bach() {
  const grey = canvas(), moss = canvas(), line = canvas(), knock = canvas(), R = ctx.rng(220);
  const halo = canvas();
  ctx.washPoly(halo, [[7184, 790], [7200, 768], [7236, 750], [7272, 762], [7306, 782], [7284, 798], [7220, 802]], { density: 0.33, edge: 'soft', spread: 0.3, bloom: 1, granulate: 2.6, seed: 221 });
  const bud = (x, y, angle, len, wid, i) => {
    const ca = Math.cos(angle), sa = Math.sin(angle), bend = R.range(-0.09, 0.09);
    const at = (a, b) => [x + ca * (a - 0.5) * len - sa * (b * wid + Math.sin(a * P) * bend * len), y + sa * (a - 0.5) * len + ca * (b * wid + Math.sin(a * P) * bend * len)];
    const body = [at(0, 0.06), at(0.16, 0.42), at(0.4, 0.5), at(0.68, 0.34), at(1, 0), at(0.68, -0.3), at(0.4, -0.48), at(0.16, -0.38), at(0, -0.06)];
    const k = chip(x, y, len + 8);
    softFill(ctx, k, body, { d: 0.97, feather: 0.7 });
    // clear what lies behind, then paint into the cleared shape
    for (const s of [grey, moss, line]) cut(s, k);
    over(knock, k, { gap: 0 });
    // which flank is turned from the light (light from upper left)
    const side = -sa * 0.45 + ca * 0.9 > 0 ? 1 : -1;
    const g = chip(x, y, len + 8);
    mark(ctx, g, [[...at(0.04, side * 0.18), wid * 0.25], [...at(0.34, side * 0.27), wid * 0.56], [...at(0.66, side * 0.18), wid * 0.37], [...at(0.95, side * 0.02), wid * 0.08]], { wet: 0.34, dry: 0.8, load: 0.63, split: 0.25, seed: 3000 + i });
    over(moss, g, { gap: 0 });
    const l = chip(x, y, len + 8);
    mark(ctx, l, [[...at(0.02, side * 0.14), 1.2], [...at(0.2, side * 0.44), 2], [...at(0.55, side * 0.44), 1.3], [...at(1.02, 0), 0.5]], { wet: 0.14, dry: 1.9, load: R.range(0.8, 1.0), split: 0.25, seed: 4000 + i });
    mark(ctx, l, [[...at(0.12, -side * 0.36), 0.6], [...at(0.42, -side * 0.5), 1], [...at(0.66, -side * 0.34), 0.4]], { wet: 0.1, dry: 2.6, load: 0.62, split: 0.45, seed: 4500 + i });
    // the down: short dry hairs lying toward the tip
    for (let h = 0; h < 11; h++) {
      const a = R.range(0.1, 0.82), b = R.range(-0.42, 0.42);
      mark(ctx, l, [[...at(a, b), 0.7], [...at(a + 0.13, b * 0.86), 0.35]], { wet: 0.08, dry: 2, load: R.range(0.3, 0.52), seed: 5000 + i * 20 + h });
    }
    if (R.chance(0.7)) mark(ctx, l, [[...at(-0.07, R.range(-0.08, 0.08)), 2], [...at(0.05, 0.04), 1]], { wet: 0.3, load: R.range(0.5, 0.76), seed: 6000 + i }); // the stub, where it shows
    over(line, l, { gap: 0 });
  };
  [[7226, 752, -0.62, 46, 9.6], [7260, 757, -2.45, 43, 9], [7206, 767, -0.12, 50, 10.2], [7266, 771, 0.5, 48, 9.8], [7236, 762, -1.3, 44, 9.8],
    [7240, 776, 2.9, 52, 10.8], [7208, 784, 0.34, 46, 9.8], [7276, 786, -0.34, 49, 10], [7240, 789, 0.04, 52, 11.2]].forEach((b, i) => bud(...b, i));
  [[7184, 800, -0.6, 38, 8], [7308, 796, 0.8, 42, 8.6], [7262, 805, -0.1, 34, 7.4]].forEach((b, i) => bud(...b, 20 + i));
  return [{ sheet: shadow(222, 62, 0.23) }, { sheet: halo, tint: 'mist' }, { sheet: knock, tint: 'paper', blend: 'knock' }, { sheet: moss, tint: '#626A4E' }, { sheet: grey, tint: 'mist' }, { sheet: line, tint: 'inkSoft' }];
}

/** Remove from `dst` the ink under the coverage of `src`. */
function cut(dst, src) {
  const dx = src.px0 - dst.px0, dy = src.py0 - dst.py0;
  for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
    const X = x + dx, Y = y + dy;
    if (X >= 0 && Y >= 0 && X < dst.W && Y < dst.H) dst.ink[Y * dst.W + X] *= 1 - Math.min(1, src.ink[y * src.W + x] / 3);
  }
}

/** Black tea: fine wiry near-black strands in an open tangle, a few golden tips. */
export function hong() {
  const black = canvas(), tips = canvas(), R = ctx.rng(420);
  const one = (x, y, angle, len, wid, i, gilt) => {
    const pts = spine(x, y, angle, len, R.range(0.4, 2.6) * (R.chance(0.5) ? 1 : -1), R.range(-0.45, 0.45));
    const a = chip(x, y, len + 8);
    twist(a, pts, wid, { seed: 1000 + i, load: R.range(0.9, 1.25), wet: R.range(0.16, 0.34), dry: R.range(0.8, 1.9) });
    over(black, a, { gap: 0.65, k: 0.75 });
    cut(tips, a);
    if (gilt) {
      const t = chip(x, y, len + 8);
      mark(ctx, t, pts.slice(-3).map(([px, py], j) => [px, py, wid * [0.9, 0.95, 0.4][j]]), { wet: 0.3, dry: 0.8, load: 1.15, seed: 1500 + i });
      cut(black, t);
      over(tips, t, { gap: 0 });
    }
  };
  mound(64, { rx: 52, ry: 34, seed: 421 }).forEach((p, i) => one(p.x, p.y, p.u * 0.3 + R.range(-0.75, 0.75) + (R.chance(0.45) ? P : 0), R.range(26, 45), R.range(2.1, 3.4), i, p.h > 0.1 && i % 5 === 2));
  [[7182, 796, -0.15, 36], [7308, 788, 0.5, 40], [7316, 802, -0.25, 24], [7264, 806, 3.0, 32]].forEach(([x, y, a, l], i) => one(x, y, a, l, 2.8, 80 + i, i === 1));
  return [{ sheet: shadow(422) }, { sheet: body(423, 50, 27, 0.18), tint: '#2A170C' }, { sheet: black, tint: '#1E1611' }, { sheet: tips, tint: '#B07A2A' }];
}
