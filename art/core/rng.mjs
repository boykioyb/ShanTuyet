/** Deterministic randomness. Everything in the engine derives from an integer (or string) seed. */

/** FNV-1a hash of a string/number to uint32. */
export function hashSeed(s) {
  let h = 0x811c9dc5;
  const str = String(s);
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/**
 * mulberry32 generator.
 * @returns {(() => number) & {range(a,b):number, int(a,b):number, gauss(mean?,sd?):number, pick(arr):any, chance(p):boolean, fork(tag):object}}
 */
export function rng(seed = 1) {
  let a = typeof seed === 'number' ? (seed >>> 0) : hashSeed(seed);
  const r = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const base = a;
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1));
  r.gauss = (mean = 0, sd = 1) => mean + sd * Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.fork = (tag) => rng(hashSeed(`${base}:${tag}`));
  return r;
}

/** Integer lattice hash to [0,1). */
export function hash2(ix, iy, seed) {
  let h = (Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
