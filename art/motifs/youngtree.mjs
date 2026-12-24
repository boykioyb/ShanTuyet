/**
 * The one skeleton of the young Shan tea tree (seed.mjs and tree.mjs share it). World units, y down.
 * The finished tree is designed first; every earlier stage is a prefix of it, so growth is purely additive.
 *
 * Composition: a dominant mass high on the right, a smaller one at the top, a low heavy one on the left,
 * and one bough that drops out of the silhouette to the lower right. Bare paper between them.
 */
import { rng } from '../core/rng.mjs';

export const AXIS = 2300;
export const BASE = [2300, 781];
export const SEED = { x: 2300, y: 842, rx: 13.6, ry: 12.6 };
export const PIVOT = [2300, 781];
export const SWAY = 0.35;

/** The shoot: out of the seed, a hooked hypocotyl through the soil, then straight up to the bud. */
export const SPROUT = [[2300, 831], [2307.5, 820], [2309, 806], [2304, 793], [2298.5, 781], [2297, 766], [2298.5, 750], [2301, 736], [2300, 727]];
/** First two leaves (base, angle, length) and the bud. */
export const SPROUT_LEAVES = [
  { x: 2299, y: 737, angle: Math.PI + 0.45, len: 27, wid: 12.5 },
  { x: 2301, y: 731, angle: -0.62, len: 24, wid: 10.5 },
];
export const BUD = { x: 2300, y: 729, angle: -Math.PI / 2 + 0.08, len: 14, wid: 4.6 };

/**
 * Wood. Straight short runs and elbows. `from`: [parent, node index]; w: width at root and tip when grown;
 * reach: last node drawn by the end of each stage (0 = not yet there).
 */
export const PATHS = {
  trunk: { pts: [[2300, 781], [2295, 752], [2304, 722], [2298, 694], [2290, 668], [2295, 638], [2284, 608], [2286, 574], [2275, 543], [2277, 513], [2267, 488], [2271, 466]], w: [21, 1.6], reach: { s2: 4, s3: 7, s4: 11 } },
  left: { from: ['trunk', 3], pts: [[2298, 694], [2271, 679], [2255, 651], [2226, 643], [2213, 615], [2190, 603], [2171, 589]], w: [10.5, 1.5], reach: { s3: 5, s4: 6 } },
  c1: { from: ['left', 2], pts: [[2255, 651], [2253, 624], [2241, 603], [2244, 576]], w: [4.6, 1.2], reach: { s4: 3 } },
  c2: { from: ['left', 4], pts: [[2213, 615], [2197, 625], [2172, 621]], w: [3.2, 1.1], reach: { s4: 2 } },
  right: { from: ['trunk', 2], pts: [[2304, 722], [2327, 701], [2330, 670], [2353, 647], [2350, 615], [2369, 590], [2365, 557], [2389, 533], [2385, 507]], w: [12, 1.5], reach: { s3: 5, s4: 8 } },
  a1: { from: ['right', 4], pts: [[2350, 615], [2331, 592], [2329, 564], [2313, 547]], w: [4.6, 1.2], reach: { s4: 3 } },
  a2: { from: ['right', 6], pts: [[2365, 557], [2393, 560], [2421, 554]], w: [3.4, 1.1], reach: { s4: 2 } },
  a3: { from: ['right', 5], pts: [[2369, 590], [2394, 586], [2403, 565], [2424, 548]], w: [4.4, 1.2], reach: { s3: 1, s4: 3 } },
  low: { from: ['right', 2], pts: [[2330, 670], [2356, 666], [2378, 676], [2400, 674], [2421, 668], [2441, 655]], w: [5, 1.2], reach: { s4: 5 } },
};

/** Leaf clusters: [x, y, rx, ry, leaves, stage time, tone bias]. */
export const CLUSTERS = {
  s3: [
    [2208, 604, 34, 20, 11, 0.45, 0.08], [2180, 590, 22, 14, 5, 0.5, -0.1],
    [2390, 586, 34, 19, 10, 0.5, 0.0], [2360, 599, 21, 13, 4, 0.45, -0.5],
    [2284, 569, 22, 16, 8, 0.55, -0.05],
    [2257, 645, 20, 12, 5, 0.42, -0.2], [2347, 636, 19, 12, 5, 0.46, -0.1],
  ],
  s4: [
    // the dominant mass, upper right: one broad cloud, not a row of tufts
    [2366, 540, 40, 25, 15, 0.34, 0.2], [2408, 539, 36, 22, 11, 0.4, 0.06], [2342, 517, 32, 20, 9, 0.46, -0.16], [2386, 506, 36, 20, 11, 0.52, 0.02], [2424, 566, 28, 16, 7, 0.46, -0.08], [2326, 550, 25, 16, 6, 0.4, -0.22],
    // the crest
    [2270, 490, 38, 22, 12, 0.5, 0.12], [2296, 474, 25, 15, 6, 0.56, -0.14], [2247, 512, 27, 17, 7, 0.42, -0.22],
    // the low heavy side
    [2200, 578, 38, 22, 12, 0.3, 0.3], [2236, 590, 27, 17, 7, 0.36, -0.06], [2176, 618, 25, 15, 6, 0.4, -0.16], [2226, 562, 24, 15, 6, 0.44, -0.24],
    // the bough that escapes
    [2436, 656, 24, 14, 7, 0.5, 0.06], [2412, 672, 19, 11, 4, 0.45, -0.2],
  ],
};

/** Ink (optical thickness at the landing) of the five leaf tones: palest wash -> burnt black. */
export const TONE = [0.2, 0.42, 0.8, 1.55, 2.9];

/**
 * All leaves, stage by stage. Later stages respect the room taken by earlier ones.
 * leaf: {x,y (where the brush lands), angle, len, wid, tone, t (0..1 in its stage), cluster?}
 */
export function foliage() {
  const R = rng('shan-foliage-2');
  const taken = [];
  const centre = (l) => [l.x + Math.cos(l.angle) * l.len * 0.5, l.y + Math.sin(l.angle) * l.len * 0.5];
  const claim = (l) => taken.push({ c: centre(l), len: l.len });
  const free = (l, gap) => {
    const [cx, cy] = centre(l);
    return !taken.some((o) => Math.hypot(cx - o.c[0], (cy - o.c[1]) * 1.5) < (l.len + o.len) * 0.5 * gap);
  };
  SPROUT_LEAVES.forEach(claim);
  const mk = (x, y, angle, len, tone, extra = {}) => ({ x, y, angle, len, wid: len * R.range(0.38, 0.5), tone, ...extra });

  // s2: a few leaves held close to the young stem (the trunk will later stand among them)
  const s2 = [];
  [[2298, 753, -1, 0.5, 20, 2], [2302, 728, 1, 0.45, 23, 1], [2301, 708, -1, 0.55, 26, 3], [2298, 694, 1, 0.55, 25, 2], [2294, 682, -1, 0.85, 22, 1], [2290, 670, 1, 0.8, 21, 3]].forEach(([x, y, side, lift, len, tone], i) => {
    const angle = side > 0 ? -lift : -Math.PI + lift;
    s2.push(mk(x + Math.cos(angle) * 4, y + Math.sin(angle) * 4, angle, len, tone, { t: i / 7, stalk: [x, y] }));
  });
  s2.push(mk(2290, 668, -Math.PI / 2 - 0.06, 17, 2, { t: 0.92, young: true, stalk: [2289, 672] }));
  s2.push(mk(2290, 670, -Math.PI / 2 - 0.62, 13, 1, { t: 0.96, young: true, stalk: [2289, 672] }));
  s2.forEach(claim);

  const stages = { s2 };
  for (const stage of ['s3', 's4']) {
    const out = [];
    CLUSTERS[stage].forEach(([cx, cy, rx, ry, n, stageT, bias], cluster) => {
      let got = 0;
      const want = Math.max(3, Math.round(n * 0.8));
      for (let k = 0; k < n * 24 && got < want; k++) {
        const a = R.range(0, Math.PI * 2), d = Math.sqrt(R());
        const x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry;
        const side = x + R.gauss(0, rx * 0.35) > cx ? 1 : -1;
        // leaves stand out from the twig: the upper ones lift, the lower ones hang
        const droop = ((y - cy) / ry) * 0.5 + R.gauss(0.1, 0.52);
        const angle = side > 0 ? droop : Math.PI - droop;
        const len = R.range(18, 36) * (got < 2 ? 1.08 : 1) * (d > 0.85 ? 0.82 : 1);
        // the heart of a cluster and its underside carry the black, the rim goes pale
        const r = R() * 0.9 + ((y - cy) / ry) * 0.16 - d * 0.2 + bias + 0.08;
        const tone = r < 0.16 ? 0 : r < 0.33 ? 1 : r < 0.56 ? 2 : r < 0.76 ? 3 : 4;
        const l = mk(x - Math.cos(angle) * len * 0.5, y - Math.sin(angle) * len * 0.5, angle, len, tone, { t: stageT + d * 0.1 + R.range(0, 0.04), cluster });
        const tip = l.x + Math.cos(angle) * len;
        if (Math.min(l.x, tip) < 2144 || Math.max(l.x, tip) > 2466) continue; // the phone frame
        // the middle of a mass is left to the wash: fewer mid-tone leaves there
        if (stage === 's4' && (tone === 2 || tone === 3) && d < 0.7 && R.chance(0.6)) { got++; continue; }
        if (!free(l, k > n * 12 ? 0.2 : 0.3)) continue;
        out.push(l); claim(l); got++;
      }
      // one or two leaves standing clear of the mass, so that its edge is made of leaves and not of fog
      for (let k = 0, extra = 0; n > 6 && k < 12 && extra < (n > 10 ? 2 : 1); k++) {
        const a = R.range(-Math.PI, Math.PI), d = R.range(1.12, 1.35);
        const x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry, len = R.range(19, 27);
        const angle = Math.cos(a) > 0 ? R.gauss(0.1, 0.45) : Math.PI - R.gauss(0.1, 0.45);
        const l = mk(x - Math.cos(angle) * len * 0.3, y - Math.sin(angle) * len * 0.3, angle, len, R.chance(0.5) ? 3 : 2, { t: stageT + 0.12, cluster, stray: true });
        const tip = l.x + Math.cos(angle) * len;
        if (Math.min(l.x, tip) < 2144 || Math.max(l.x, tip) > 2466 || y < 452 || !free(l, 0.6)) continue;
        out.push(l); claim(l); extra++;
      }
    });
    stages[stage] = out;
  }
  return stages;
}

/** One-bud-two-leaves shoots standing upright at the outer tips. */
export const SHOOTS = [[2388, 490], [2430, 522], [2264, 461], [2300, 459], [2180, 568], [2452, 648], [2158, 610]];
