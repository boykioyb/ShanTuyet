/** The living leaf: hái, làm héo, vò. */
import { studio, m, wash, sweep, oval, blade, shoot, pile, twist, tray, ground, ctx, P, smoothstep, fbm } from './parts.mjs';

/** Hái: the back-basket heaped with shoots, a few more laid beside it. */
export function hai() {
  const st = studio();
  ground(st, 40, 236, 21);
  const cx = 114, top = 86, rx = 52, ry = 14, base = 181, brx = 30;
  // shoulder strap hanging off the lit side, behind the basket
  const strap = st.sheet();
  m(strap, [[cx - rx + 6, top + 6, 3], [cx - rx - 16, top + 30, 6], [cx - rx - 13, top + 62, 5], [cx - brx - 4, base - 14, 2]], { load: 0.8, dry: 1.8, split: 0.5, seed: 201 });
  const belly = [...sweep(cx, top, rx, ry, P, P * 2, 1, 12).map(([x, y]) => [x, y]), [cx + rx - 5, top + 30], [cx + brx + 7, top + 62], [cx + brx, base - 4], [cx + 8, base + 1], [cx - brx, base - 4], [cx - brx - 7, top + 62], [cx - rx + 5, top + 30]];
  st.knock(belly, 0.98);
  const tone = st.sheet('#6E5A36');
  wash(tone, belly, { density: 0.26, spread: 0.05, bloom: 1.2, granulate: 2.6, seed: 202, origin: { x: cx + 30, y: top + 30 }, grad: (x, y) => 0.4 + 1.3 * smoothstep(cx - 30, cx + 48, x + (fbm(x / 12, y / 20, 2, 3) - 0.5) * 26) });
  const inside = st.sheet('#3D4A2B');
  wash(inside, oval(cx, top, rx - 4, ry - 2), { density: 0.62, spread: 0.06, bloom: 1.3, seed: 203, grad: (x, y) => 1.3 - 0.6 * smoothstep(top - 8, top + 10, y) });
  const line = st.sheet();
  // staves: a few dry pulls, leaning into the foot
  [[-0.66, 0.5, 2], [-0.26, 0.42, 1.6], [0.18, 0.5, 2.2], [0.6, 0.72, 4]].forEach(([u, load, w], i) =>
    m(line, [[cx + u * rx, top + 16, w * 0.8], [cx + u * (rx + brx) * 0.47, top + 52, w * 1.5], [cx + u * brx, base - 5, w * 0.7]], { load, dry: 2.2, split: 0.6, seed: 210 + i }));
  // three bindings, each a broken arc
  const band = (y, r, seed, load, w) => m(line, sweep(cx, y, r, ry * 0.72, P * 0.99, P * 0.01, (u) => w * (0.45 + 0.75 * Math.sin(P * u)), 12, seed), { load, dry: 1.7, split: 0.4, seed });
  band(top + 36, rx - 10, 220, 0.82, 6);
  band(top + 62, brx + 9, 221, 0.7, 5);
  band(base - 7, brx + 0.5, 222, 1.02, 6.4);
  // the weave between the bindings, only hinted
  [[-30, 136], [-14, 141], [3, 143], [22, 140], [-21, 162], [-4, 166], [14, 165]].forEach(([dx, y], i) => m(line, [[cx + dx - 4, y - 5, 1], [cx + dx + 1, y + 1, 3.4], [cx + dx + 6, y + 6, 0.8]], { load: 0.42, dry: 2, seed: 230 + i }));
  m(line, [[cx - rx, top + 2, 3], [cx - rx + 7, top + 34, 7], [cx - brx - 5, top + 66, 6], [cx - brx + 1, base - 2, 2.4]], { load: 0.85, dry: 1.6, split: 0.4, seed: 204 });
  m(line, [[cx + rx, top + 2, 5], [cx + rx - 7, top + 33, 10], [cx + brx + 6, top + 65, 8], [cx + brx - 1, base - 2, 3]], { load: 1.08, wet: 0.3, dry: 1, split: 0.2, seed: 205 });
  m(line, sweep(cx, top, rx, ry, P * 1.02, P * 1.98, (u) => 2 + 1.8 * Math.sin(P * u), 12), { load: 0.7, dry: 1.6, seed: 206 });

  // the harvest heaped above the rim
  const deep = st.sheet('#3D4A2B'), green = st.sheet('#56643B'), pale = st.sheet('#7E8A4E');
  pile([[deep, 2], [green, 3]], { cx, cy: top - 4, rx: rx - 15, ry: 7, peak: 17, n: 36, len: [17, 26], ink: [1.2, 2.2], seed: 22, spread: 1.6 });
  const stems = st.sheet('#3D4A2B'), cut = [deep, green, pale];
  [[cx - 20, top - 8, -1.95, 30], [cx + 6, top - 20, -1.45, 32], [cx + 27, top - 7, -0.95, 29], [cx - 37, top + 1, -2.6, 24], [cx + 42, top + 3, -0.3, 23]].forEach(([x, y, a, z], i) => shoot(i % 2 ? pale : green, stems, x, y, a, z, { seed: 240 + i * 7, cut }));
  // the front lip goes over the leaf
  const lip = st.sheet();
  const front = sweep(cx, top, rx + 1, ry, P * 1.02, P * -0.02, (u) => 3 + 6 * Math.sin(P * (0.08 + 0.84 * u)) ** 1.5, 15);
  st.knock([...front.map(([x, y, w]) => [x, y - w * 0.3]), ...front.map(([x, y, w]) => [x, y + w * 0.3]).reverse()], 0.9, 0.5);
  const lip2 = st.sheet();
  m(lip2, front, { load: 1.1, wet: 0.4, dry: 0.8, split: 0.2, pool: 0.4, seed: 207, tipOut: 0.3 });
  m(lip2, sweep(cx, top + 7, rx - 2, ry, P * 0.9, P * 0.12, (u) => 1.4 + 2 * Math.sin(P * u), 10), { load: 0.66, dry: 2, seed: 208 });
  void lip;

  // three shoots beside the basket
  const g2 = st.sheet('#56643B'), d2 = st.sheet('#3D4A2B'), s2 = st.sheet('#3D4A2B');
  shoot(g2, s2, 181, 183, -0.62, 36, { seed: 270, cut: [d2] });
  shoot(d2, s2, 204, 188, -0.12, 32, { seed: 280, cut: [g2], ink: 1.7 });
  shoot(g2, s2, 180, 189, 0.12, 24, { seed: 290, cut: [d2] });
  return st.sprites;
}

/** Làm héo: a thin layer of leaf on two broad trays. */
export function heo() {
  const st = studio();
  ground(st, 36, 238, 31);
  const layer = (cx, cy, rx, ry, seed, n) => {
    const green = st.sheet('#56643B'), pale = st.sheet('#8B9460'), grey = st.sheet('#6F7358');
    pile([[green, 3], [pale, 2], [grey, 1.4]], { cx, cy, rx: rx - 16, ry: ry - 7, n, len: [11, 18], fat: [0.24, 0.4], ink: [0.9, 1.9], seed, gap: 1, spread: 1.7 });
  };
  tray(st, 165, 108, 66, 27, { depth: 8, seed: 301, lip: 7 });
  layer(165, 107, 66, 27, 32, 36);
  tray(st, 111, 149, 76, 29, { depth: 10, seed: 311, lip: 9 });
  layer(111, 149, 76, 29, 33, 52);
  const g = st.sheet('#56643B');
  [[207, 178, 0.3, 13], [222, 185, -2.6, 10]].forEach(([x, y, a, l], i) => blade(g, x, y, a, l, { seed: 340 + i }));
  return st.sprites;
}

/** Vò: a tight dark ball of rolled leaf in the middle of the tray. */
export function vo() {
  const st = studio();
  ground(st, 36, 238, 41);
  const cx = 134, cy = 150, R = ctx.rng(42);
  tray(st, cx, cy, 88, 30, { depth: 11, seed: 401, lip: 9 });
  // where the ball was worked: a wet stain
  const stain = st.sheet('#3D4A2B');
  wash(stain, oval(cx + 3, cy + 4, 56, 15, 14, 0.2, 5), { density: 0.22, edge: 'soft', spread: 0.3, bloom: 1.4, granulate: 2.4, seed: 402 });
  // the ball
  const bx = cx - 2, by = 126, br = 36;
  const ball = oval(bx, by, br + 1, br * 0.84, 18, 0.07, 3);
  st.knock(ball, 0.92, 1.4);
  const mass = st.sheet('#323D22');
  wash(mass, ball, { density: 0.66, spread: 0.12, bloom: 1.2, granulate: 2.4, seed: 403, origin: { x: bx + 20, y: by + 18 }, grad: (x, y) => 0.45 + 0.95 * smoothstep(-30, 34, (x - bx) * 0.7 + (y - by)) });
  const olive = st.sheet('#4F5A2C'), deep = st.sheet('#2C361F'), ink = st.sheet();
  for (let i = 0; i < 74; i++) {
    const a = R.range(0, P * 2), d = Math.pow(R(), 0.6), x = bx + Math.cos(a) * d * (br - 5), y = by + Math.sin(a) * d * (br * 0.84 - 5);
    // the leaves wrap round the ball
    const dir = Math.atan2(y - by, x - bx) + P / 2 + R.gauss(0, 0.4);
    const light = (x - bx) * 0.7 + (y - by) < -6;
    const s = R.chance(light ? 0.6 : 0.25) ? olive : R.chance(0.4) ? ink : deep;
    twist(s, x, y, dir, R.range(13, 23), R.range(3.6, 6), { curl: R.range(0.6, 2), seed: 420 + i, load: light ? R.range(0.6, 0.85) : R.range(0.85, 1.15), cut: [olive, deep, ink], gap: 0.7 });
  }
  const edge = st.sheet();
  m(edge, sweep(bx, by, br + 1, br * 0.84, P * 0.98, P * 1.5, (u) => 1.4 + 2.4 * Math.sin(P * u), 9), { load: 0.7, dry: 2, split: 0.5, seed: 404 });
  m(edge, sweep(bx, by, br + 1, br * 0.84, P * -0.2, P * 0.72, (u) => 2 + 6 * Math.sin(P * u), 11), { load: 1.06, wet: 0.34, dry: 1.1, split: 0.25, seed: 405 });
  // twisted leaves shaken loose round it
  const loose = st.sheet('#39452A'), lk = st.sheet();
  [[62, 148, 0.4], [76, 163, -0.5], [92, 171, 0.15], [58, 160, 1.2], [180, 140, -0.9], [197, 151, 0.3], [178, 164, 2.3], [205, 163, -0.3], [158, 172, 0.6], [123, 174, -0.2], [187, 129, 0.7], [79, 136, -0.4], [218, 148, 1.5]].forEach(([x, y, a], i) => {
    twist(i % 3 ? loose : lk, x, y, a, R.range(14, 21), R.range(3.4, 5.4), { curl: R.range(1, 2.6) * (R.chance(0.5) ? 1 : -1), seed: 500 + i, load: R.range(0.8, 1.1), cut: [loose, lk] });
  });
  twist(loose, 217, 184, 0.3, 15, 4.4, { seed: 530 });
  twist(lk, 50, 181, -0.7, 13, 4, { seed: 531 });
  return st.sprites;
}
