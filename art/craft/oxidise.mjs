/** Lên men. */
import { studio, m, wash, sweep, oval, blade, pile, ground, P, smoothstep, fbm } from './parts.mjs';

const xy = (pts) => pts.map(([x, y]) => [x, y]);

/** Lên men: a deep basket of coppery leaf, a damp cloth thrown half over it. */
export function lenmen() {
  const st = studio();
  ground(st, 36, 238, 81);
  const cx = 132, top = 100, rx = 80, ry = 24, base = 179, brx = 56;
  const belly = [...xy(sweep(cx, top, rx, ry, P, P * 2, 1, 12)), [cx + rx - 4, top + 24], [cx + rx - 12, top + 56], [cx + brx, base - 2], [cx + 18, base + 5], [cx - 18, base + 5], [cx - brx, base - 2], [cx - rx + 12, top + 56], [cx - rx + 4, top + 24]];
  st.knock(belly, 0.98);
  const tone = st.sheet('#6E5A36');
  wash(tone, belly, { density: 0.3, spread: 0.04, bloom: 1.2, granulate: 2.6, seed: 801, origin: { x: cx + 50, y: 160 }, grad: (x, y) => 0.4 + 1.3 * smoothstep(cx - 40, cx + 70, x + (fbm(x / 12, y / 20, 2, 3) - 0.5) * 30) });
  wash(tone, oval(cx, top, rx - 5, ry - 3), { density: 0.6, spread: 0.04, seed: 802 });
  const line = st.sheet();
  // a plaited body: two broken bindings, a few leaning staves, gaps left to the paper
  [[131, rx - 9, 0.74, 5.6, 810], [155, rx - 19, 0.62, 4.6, 811]].forEach(([y, half, load, w, seed]) => {
    m(line, sweep(cx, y, half, 12, P * 0.99, P * 0.5, (u) => w * (0.4 + 0.8 * Math.sin(P * u)), 9, seed), { load, dry: 1.9, split: 0.55, seed });
    m(line, sweep(cx, y + 2, half, 12, P * 0.55, P * 0.01, (u) => w * 1.2 * (0.4 + 0.8 * Math.sin(P * u)), 9, seed + 2), { load: load + 0.2, dry: 1.6, split: 0.4, seed: seed + 2 });
  });
  [[-0.7, 0.5, 4], [-0.44, 0.38, 3], [-0.14, 0.36, 3.4], [0.2, 0.46, 3.6], [0.52, 0.6, 4.6], [0.76, 0.75, 5]].forEach(([u, load, w], i) =>
    m(line, [[cx + u * rx * 0.98, top + 24, w * 0.6], [cx + u * (rx - 9), top + 46, w * 1.3], [cx + u * brx * 0.98, base - 3, w * 0.5]], { load, dry: 2.4, split: 0.65, seed: 830 + i }));
  m(line, [[cx - rx + 1, top + 3, 4], [cx - rx + 8, top + 40, 8], [cx - brx - 5, base - 12, 6], [cx - brx + 4, base, 2]], { load: 0.88, dry: 1.6, split: 0.4, seed: 803 });
  m(line, [[cx + rx - 1, top + 3, 6], [cx + rx - 8, top + 40, 12], [cx + brx + 5, base - 12, 9], [cx + brx - 4, base, 3]], { load: 1.1, wet: 0.3, dry: 1, seed: 804 });
  m(line, sweep(cx, base - 8, brx + 1, 12, P * 0.96, P * 0.04, (u) => 2.4 + 5 * Math.sin(P * u), 12), { load: 1, dry: 1.2, split: 0.2, seed: 805 });
  m(line, sweep(cx, top, rx, ry, P * 1.02, P * 1.98, (u) => 2 + 2.6 * Math.sin(P * u), 14), { load: 0.76, dry: 1.6, split: 0.3, seed: 806 });
  // copper leaf, heaped
  const bed = st.sheet('#7A3A1C');
  wash(bed, [[cx - 66, top + 3], [cx - 40, top - 18], [cx - 6, top - 28], [cx + 30, top - 18], [cx + 66, top], [cx + 30, top + 17], [cx - 30, top + 16]], { density: 0.55, spread: 0.16, bloom: 1.3, seed: 807 });
  const c1 = st.sheet('#9A4A1E'), c2 = st.sheet('#6E2F18'), c3 = st.sheet('#A8702A');
  pile([[c1, 3], [c2, 2], [c3, 1.4]], { cx: cx - 3, cy: top + 3, rx: rx - 17, ry: 13, peak: 24, n: 74, len: [14, 22], ink: [1.4, 2.8], seed: 82, spread: 1.5 });
  const lip = sweep(cx, top, rx + 1, ry, P * 1.02, P * -0.02, (u) => 3 + 8 * Math.sin(P * (0.08 + 0.84 * u)) ** 1.5, 16);
  st.knock([...lip.map(([x, y, w]) => [x, y - w * 0.3]), ...lip.map(([x, y, w]) => [x, y + w * 0.3]).reverse()], 0.9, 0.5);
  const lp = st.sheet();
  m(lp, lip, { load: 1.12, wet: 0.4, dry: 0.8, split: 0.2, pool: 0.4, seed: 808, tipOut: 0.3 });
  m(lp, sweep(cx, top + 9, rx - 3, ry, P * 0.93, P * 0.1, (u) => 1.6 + 2.4 * Math.sin(P * u), 12), { load: 0.68, dry: 2, split: 0.4, seed: 809 });

  // the damp cloth, thrown across the right half and hanging down the front
  const drape = [[134, 76], [150, 68], [176, 73], [202, 86], [218, 99], [220, 118], [216, 146], [222, 162], [204, 156], [192, 168], [182, 148], [170, 154], [164, 134], [156, 118], [142, 104], [130, 88]];
  st.knock(drape, 0.98, 0.6);
  const damp = st.sheet('#565B57');
  wash(damp, drape, { density: 0.3, spread: 0.07, bloom: 1.5, granulate: 2.4, seed: 820, origin: { x: 200, y: 150 }, grad: (x, y) => 0.55 + 0.9 * smoothstep(80, 160, y + (x - 180) * 0.6) });
  wash(damp, [[158, 92], [172, 112], [178, 146], [188, 120], [176, 96]], { density: 0.34, edge: 'soft', spread: 0.2, seed: 821 });
  wash(damp, [[192, 98], [204, 122], [204, 154], [212, 128], [208, 104]], { density: 0.34, edge: 'soft', spread: 0.2, seed: 822 });
  const c = st.sheet();
  const s = (pts, o) => m(c, pts, { load: 0.85, wet: 0.24, dry: 1.3, split: 0.3, ...o });
  s([[134, 77, 2], [152, 68, 5], [180, 74, 4.4], [208, 89, 6], [219, 102, 4], [216, 140, 5], [222, 162, 2]], { seed: 823, load: 1 });
  s([[132, 87, 1.4], [144, 106, 4], [162, 124, 3.6], [170, 152, 2]], { seed: 824, load: 0.75 });
  s([[170, 154, 2], [182, 148, 3], [192, 168, 4], [204, 156, 2.6], [220, 162, 1.4]], { seed: 825 });
  s([[152, 82, 1], [170, 100, 6], [179, 126, 4], [181, 144, 0.8]], { seed: 826, load: 0.6, dry: 2 });
  s([[190, 88, 1], [203, 108, 5], [204, 138, 3], [199, 152, 0.8]], { seed: 827, load: 0.55, dry: 2.2 });
  const f = st.sheet('#9A4A1E');
  [[58, 178, -0.4, 17], [214, 186, 2.8, 13]].forEach(([x, y, a, l], i) => blade(f, x, y, a, l, { seed: 830 + i, ink: 2 }));
  return st.sprites;
}
