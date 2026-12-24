/** Dawn sky of the first screen: pale gold sun, a breath of warm light on the horizon, a few birds. */
export const group = 'sky';

export function paint(ctx) {
  const { createSheet, washFn, stroke, noise, rng } = ctx;
  const { fbm, warped, smoothstep } = noise;

  const sun = createSheet('sky', { x: 1700, y: 130, w: 240, h: 240 }, { ppu: 1 });
  washFn(sun, { x: 1720, y: 150, w: 200, h: 200 }, (x, y) => {
    const dx = x - 1820, dy = y - 250, r = Math.hypot(dx, dy) + (fbm(x / 26, y / 26, 3, 4) - 0.5) * 9;
    const disc = smoothstep(74, 62, r);
    // a brush went round it: a touch heavier on the lower-left rim
    const rim = Math.exp(-(((r - 63) / 7) ** 2)) * smoothstep(-0.2, 1, (-dx + dy) / 90);
    const halo = 0.07 * smoothstep(100, 66, r);
    return disc * (0.19 + 0.2 * (fbm(x / 34, y / 34, 4, 3) - 0.5)) + rim * 0.17 + halo * 0.6;
  }, { time: { origin: { x: 1765, y: 290 } }, seed: 3 });

  const warm = createSheet('sky', { x: 160, y: 300, w: 2500, h: 420 });
  washFn(warm, { x: 200, y: 320, w: 2420, h: 380 }, (x, y) => {
    const band = Math.exp(-(((y - 486 - (fbm(x / 300, 0.5, 8, 3) - 0.5) * 90) / 62) ** 2));
    const streak = smoothstep(0.34, 0.72, warped(x / 260, y / 30, 9, 1.1, 4));
    const toward = 0.35 + 0.65 * Math.exp(-(((x - 1700) / 620) ** 2));
    return 0.2 * band * (0.4 + streak) * toward * smoothstep(230, 620, x) * smoothstep(2580, 2050, x);
  }, { time: (x) => smoothstep(200, 2620, x), granulate: 0.6, seed: 8 });

  const birds = createSheet('sky', { x: 920, y: 210, w: 260, h: 130 }, { ppu: 1.6 });
  const R = rng(12);
  [[982, 282, 15, 0.95], [1026, 262, 11, 0.8], [1062, 290, 9, 0.7], [1112, 246, 7, 0.55]].forEach(([x, y, s, load], i) => {
    const lift = R.range(0.35, 0.65);
    stroke(birds, [{ x: x - s, y: y - s * lift * 0.55 }, { x: x - s * 0.42, y: y - s * lift * 0.75 }, { x, y: y + 1 }], { width: s * 0.3, load, wet: 0.35, dryOut: 0.3, pool: 0, pressure: 'swell', t0: i * 0.24, t1: i * 0.24 + 0.1, seed: 60 + i });
    stroke(birds, [{ x, y: y + 1 }, { x: x + s * 0.45, y: y - s * lift * 0.85 }, { x: x + s * 1.1, y: y - s * lift * 0.35 + R.gauss(0, 1.5) }], { width: s * 0.26, load: load * 0.9, wet: 0.2, dryOut: 0.8, pool: 0, pressure: 'taper', t0: i * 0.24 + 0.1, t1: i * 0.24 + 0.2, seed: 70 + i });
  });

  const s = (id, grp, sheet, z, tint, seq, extra = {}) => ({ id, group: grp, layer: 'sky', z, tint, seq, soft: 0.2, sheet, ...extra });
  return [
    s('sky.warm', 'sky.warm', warm, 1, 'gold', [0, 1], { finish: { keepTime: true } }),
    s('sky.sun', 'sky.sun', sun, 2, 'gold', [0, 1]),
    // birds fly in front of the far massif
    s('sky.birds', 'sky.birds', birds, 196, 'inkSoft', [0.3, 1], { soft: 0.06 }),
  ];
}
