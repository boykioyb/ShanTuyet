/** Heat and sun: sao, sấy, phơi. */
import { studio, m, wash, sweep, oval, blade, pile, tray, twist, wisp, ground, ctx, P, smoothstep, fbm } from './parts.mjs';

export function sao() {
  const st = studio();
  const steam = st.sheet('mist');
  ground(st, 38, 236, 11);

  // ---- the clay stove ----
  const body = [[78, 124], [188, 124], [194, 146], [203, 179], [170, 182], [130, 183], [94, 182], [64, 179], [73, 146]];
  st.knock(body);
  const clay = st.sheet('inkSoft');
  wash(clay, body, { density: 0.25, spread: 0.1, bloom: 1.3, granulate: 2.6, seed: 101, origin: { x: 180, y: 150 },
    grad: (x, y) => (0.45 + 1.2 * smoothstep(96, 196, x + (fbm(x / 14, y / 14, 3, 3) - 0.5) * 30)) * (1 - 0.45 * smoothstep(168, 184, y)) });
  wash(clay, [[176, 132], [190, 134], [201, 177], [176, 179], [186, 158]], { density: 0.3, edge: 'soft', spread: 0.2, seed: 102 });
  const line = st.sheet();
  // the lump is turned in a few dry side-brush pulls; the lit flank stays broken
  m(line, [[80, 132, 2], [74, 148, 5.6], [68, 166, 4], [64, 180, 2]], { load: 0.66, dry: 2.2, split: 0.6, seed: 103 });
  m(line, [[187, 133, 3], [193, 149, 7], [198, 166, 5], [204, 180, 2]], { load: 0.92, wet: 0.28, dry: 1.6, split: 0.45, seed: 104 });
  m(line, [[62, 180, 1.6], [80, 184, 4], [103, 182.5, 1]], { load: 0.7, dry: 1.6, seed: 105 });
  m(line, [[157, 184, 1.4], [181, 182.5, 4.6], [206, 179, 1.4]], { load: 0.74, dry: 1.4, seed: 106 });
  m(clay, [[84, 148, 2], [82, 162, 13], [86, 175, 2]], { load: 0.3, dry: 2.8, split: 0.85, seed: 107 });

  // the stove mouth: soot, then fire
  const mouth = [[106, 182], [106, 168], [113, 158], [127, 153], [142, 157], [151, 167], [153, 182]];
  st.knock(mouth, 0.5);
  const soot = st.sheet();
  wash(soot, mouth, { density: 0.9, spread: 0.1, bloom: 1, granulate: 2, seed: 108, grad: (x, y) => 1.15 - 0.45 * smoothstep(163, 184, y) });
  m(soot, [[103, 182, 4], [104, 167, 8], [112, 156, 7], [128, 151, 5], [143, 155, 3.6], [154, 170, 2]], { load: 1, wet: 0.34, dry: 1.3, split: 0.3, seed: 109 });
  const fire = [[113, 182], [110, 171], [117, 165], [120, 173], [127, 158], [134, 169], [141, 163], [140, 173], [147, 174], [143, 182]];
  soot.mask((x, y) => 1 - 0.88 * smoothstep(21, 9, Math.hypot(x - 128, (y - 176) * 1.15) + (fbm(x / 5, y / 5, 8, 3) - 0.5) * 12));
  st.knock(fire, 0.9, 1.4);
  const gold = st.sheet('#C08A2E');
  wash(gold, fire, { density: 0.72, spread: 0.14, bloom: 1, granulate: 1.4, seed: 110, grad: (x, y) => 0.65 + 0.5 * smoothstep(160, 182, y) });
  const flame = st.sheet('#9A4B1F');
  const fl = (pts, o) => m(flame, pts, { load: 0.82, wet: 0.3, dry: 1.4, split: 0.4, wobble: 0.9, tipIn: 0.9, tipOut: 0.15, ...o });
  fl([[121, 182, 8], [117, 173, 5.6], [119.5, 164, 1]], { seed: 111 });
  fl([[133, 182, 7], [134, 171, 4.6], [128.5, 160, 1]], { seed: 112 });
  fl([[141, 182, 4.6], [144, 174, 3], [141, 167, 0.8]], { seed: 113, load: 0.7 });
  // two sticks of firewood pushed into the mouth: one loaded, splitting pull each
  const stick = (pts, seed, load) => {
    st.knock([[pts[0][0], pts[0][1] - 1.5], [pts[2][0], pts[2][1] - 4], [pts[2][0], pts[2][1] + 4], [pts[0][0], pts[0][1] + 1.5]], 0.75, 0.8);
    m(st.sheet(), pts, { load, wet: 0.2, dry: 1.4, split: 0.3, seed, tipIn: 1, tipOut: 0.95 });
  };
  stick([[122, 178, 3], [96, 183, 7], [64, 187, 8.4]], 130, 0.96);
  stick([[134, 180, 2.4], [115, 188, 5.4], [90, 193, 6.4]], 140, 0.72);

  // ---- the wok ----
  const cx = 133, cy = 108, rx = 83, ry = 22;
  const belly = [...sweep(cx, cy, rx, ry, P, P * 2, 1, 14).map(([x, y]) => [x, y]), [204, 123], [182, 137], [152, 145], [118, 145], [88, 138], [64, 124]];
  st.knock(belly, 0.98);
  const inner = st.sheet('inkSoft');
  wash(inner, oval(cx, cy, rx - 3, ry - 2), { density: 0.5, spread: 0.04, bloom: 0.9, granulate: 2, seed: 120,
    grad: (x, y) => 1.4 - 1.15 * smoothstep(cy - 14, cy + 9, y + (fbm(x / 12, y / 8, 4, 3) - 0.5) * 9) });
  const iron = st.sheet();
  // the iron belly: one broad loaded pull and a dry second one
  m(iron, [[55, 113, 5], [76, 127, 17], [112, 135, 21], [150, 134.5, 19], [186, 126, 13], [211, 112, 3]], { load: 1.08, wet: 0.42, dry: 0.9, split: 0.2, seed: 121, pool: 0.5, tipIn: 0.8 });
  m(iron, [[72, 132, 2], [101, 143, 7], [141, 144.5, 5], [175, 138, 1.4]], { load: 0.7, dry: 2.2, split: 0.7, seed: 122 });
  // front lip: a thin line of light is left between it and the belly
  iron.mask((x, y) => {
    const u = (x - cx) / (rx - 4);
    if (Math.abs(u) > 1) return 1;
    const d = y - (cy + (ry + 2.6) * Math.sqrt(1 - u * u)) + (fbm(x / 9, y / 3, 12, 3) - 0.5) * 1.6;
    return 1 - 0.85 * smoothstep(2, 0.5, Math.abs(d)) * smoothstep(1, 0.75, Math.abs(u));
  });
  const rim = st.sheet();
  m(rim, sweep(cx, cy, rx, ry, P * 1.03, P * -0.03, (u) => 2.6 + 5 * Math.sin(P * (0.08 + 0.84 * u)) ** 2, 16), { load: 1.15, wet: 0.45, dry: 0.5, seed: 123, pool: 0.3, tipOut: 0.3 });
  m(rim, sweep(cx, cy, rx, ry, P * 1.0, P * 1.62, (u) => 1.6 + 2.4 * Math.sin(P * u), 9), { load: 0.9, dry: 1.2, seed: 124 });
  m(rim, sweep(cx, cy - 0.5, rx, ry, P * 1.69, P * 2.03, (u) => 3.8 - 2 * u, 7), { load: 0.62, dry: 1.9, split: 0.4, seed: 125 });
  // lug handles
  m(rim, [[52, 105, 4], [44, 105, 6], [42, 112, 3], [50, 114, 2]], { load: 0.95, wet: 0.35, dry: 0.8, seed: 126 });
  m(rim, [[214, 105, 3], [224, 104, 6.4], [225, 111, 3.4], [216, 115, 2]], { load: 1, wet: 0.35, dry: 0.8, seed: 127 });

  // ---- the leaf in the pan ----
  const bed = st.sheet('#56643B');
  wash(bed, [[88, 112], [112, 101], [134, 98], [158, 103], [178, 113], [158, 119], [130, 121], [104, 118]], { density: 0.3, edge: 'soft', spread: 0.3, bloom: 1.2, granulate: 2, seed: 160 });
  const green = st.sheet('#46552C'), pale = st.sheet('#77834A');
  pile([[green, 3], [pale, 2]], { cx: cx + 2, cy: cy + 6, rx: 55, ry: 10, peak: 9, n: 36, len: [12, 20], seed: 5, gap: 1.1, spread: 0.9 });
  [[93, 84, -0.9, 13], [160, 76, -2.5, 12], [146, 91, 0.2, 10]].forEach(([x, y, a, l], i) => blade(i % 2 ? pale : green, x, y, a, l, { seed: 260 + i, ink: 1.6, wid: l * 0.34, bend: 0.25 }));

  // ---- steam: one tall breath, a second that gives up early ----
  wisp(steam, 122, 108, 23, { amp: 10, wid: 9, d: 0.52, lean: 16, seed: 31, phase: 2.6 });
  wisp(steam, 100, 110, 58, { amp: 6, wid: 8, d: 0.4, lean: -9, seed: 37, phase: 0.6 });
  wisp(steam, 164, 110, 50, { amp: 7, wid: 5.4, d: 0.42, lean: 10, seed: 41, phase: 3.4 });
  return st.sprites;
}

/** Sấy: a waisted bamboo cage over a low charcoal brazier, the tea on top. */
export function say() {
  const st = studio();
  ground(st, 40, 236, 51);
  const cx = 130, top = 74, trx = 68, waist = 126, wrx = 42, foot = 180, frx = 62;
  // the brazier and its charcoal, seen between the legs
  const bowl = [...sweep(cx, 164, 40, 9, P, P * 2, 1, 10).map(([x, y]) => [x, y]), [cx + 34, 176], [cx + 20, 183], [cx - 20, 183], [cx - 34, 176]];
  const glow = st.sheet('#C08A2E');
  wash(glow, oval(cx, 158, 34, 17), { density: 0.34, edge: 'soft', spread: 0.3, bloom: 1, seed: 501 });
  st.knock(bowl, 0.9);
  const clay = st.sheet('inkSoft');
  wash(clay, bowl, { density: 0.44, spread: 0.08, seed: 502, grad: (x) => 0.45 + 1.1 * smoothstep(cx - 30, cx + 40, x) });
  const embers = st.sheet('#C27F25');
  wash(embers, oval(cx, 162, 32, 7.5), { density: 0.82, spread: 0.2, seed: 503 });
  const red = st.sheet('#8E3A18');
  [[-14, 163], [6, 160], [17, 164], [-2, 166]].forEach(([dx, y], i) => m(red, [[cx + dx - 6, y, 2], [cx + dx, y - 2, 5], [cx + dx + 6, y + 1, 1.6]], { load: 0.85, wet: 0.45, dry: 0.6, seed: 504 + i }));
  const coal = st.sheet();
  [[-22, 161, 0.3], [-7, 157, -0.4], [11, 156, 0.2], [24, 160, -0.2], [2, 162, 0.6], [-13, 167, -0.1], [18, 167, 0.3]].forEach(([dx, y, a], i) =>
    m(coal, [[cx + dx - 6 * Math.cos(a), y - 6 * Math.sin(a), 3.4], [cx + dx, y, 6], [cx + dx + 6 * Math.cos(a), y + 6 * Math.sin(a), 2.4]], { load: i % 3 ? 1 : 0.6, wet: 0.2, dry: 1.4, split: 0.3, seed: 510 + i }));
  m(coal, sweep(cx, 164, 40, 9, P * 0.98, P * 0.02, (u) => 2.4 + 4 * Math.sin(P * u), 12), { load: 1.05, wet: 0.36, dry: 0.9, seed: 520 });
  m(coal, [[cx - 38, 167, 3], [cx - 30, 178, 3.4], [cx - 16, 183, 1.4]], { load: 0.8, seed: 521 });
  m(coal, [[cx + 39, 166, 4.6], [cx + 31, 178, 4], [cx + 16, 183.5, 1.4]], { load: 1, seed: 522 });

  // the cage: paper only where the bamboo goes, so the fire shows through the foot
  const skirt = [[cx - trx + 8, top + 6], [cx + trx - 8, top + 6], [cx + wrx + 6, 108], [cx + wrx, waist], [cx + 46, 146], [cx, 150], [cx - 46, 146], [cx - wrx, waist], [cx - wrx - 6, 108]];
  st.knock(skirt, 0.95);
  const bamboo = st.sheet('#6E5A36');
  wash(bamboo, skirt, { density: 0.27, spread: 0.05, bloom: 1.2, granulate: 2.6, seed: 530, grad: (x) => 0.4 + 1.3 * smoothstep(cx - 30, cx + 60, x + (fbm(x / 10, 3, 3, 3) - 0.5) * 20) });
  const line = st.sheet();
  const rib = (u, load, w, seed) => m(line, [[cx + u * (trx - 8), top + 9, w * 0.8], [cx + u * (wrx + 3), 110, w], [cx + u * wrx, waist + 4, w * 0.9], [cx + u * frx, foot, w * 0.7]], { load, dry: 1.7, split: 0.4, seed });
  rib(-1, 0.86, 6.4, 531); rib(1, 1.08, 8.6, 532);
  rib(-0.6, 0.5, 3.4, 533); rib(-0.2, 0.38, 2.8, 534); rib(0.26, 0.45, 3, 535); rib(0.66, 0.68, 4.2, 536);
  const leg = (pts, load, seed) => m(line, pts, { load, wet: 0.24, dry: 0.9, split: 0.2, seed, tipIn: 0.9, tipOut: 0.8 });
  leg([[cx - wrx - 1, waist, 5], [cx - 50, 152, 5.4], [cx - frx - 1, foot + 3, 4]], 0.85, 541);
  leg([[cx + wrx + 1, waist, 7], [cx + 51, 152, 7.4], [cx + frx + 1, foot + 3, 5]], 1.08, 542);
  leg([[cx - 24, 144, 2.6], [cx - 42, 162, 3], [cx - 48, 180, 2]], 0.5, 543);
  leg([[cx + 26, 144, 2.6], [cx + 43, 162, 3], [cx + 49, 180, 2]], 0.6, 544);
  m(line, sweep(cx, waist, wrx + 2, 9, P, 0, (u) => 3 + 4 * Math.sin(P * u), 12), { load: 0.95, dry: 1.2, split: 0.25, seed: 537 });
  m(line, sweep(cx, waist + 8, wrx + 3, 9, P * 0.96, P * 0.04, (u) => 1.4 + 2 * Math.sin(P * u), 10), { load: 0.62, dry: 2, seed: 538 });
  m(line, sweep(cx, 148, 49, 8, P * 0.93, P * 0.1, (u) => 1.2 + 2.4 * Math.sin(P * u), 10), { load: 0.6, dry: 2.2, seed: 539 });
  // criss-cross hint under the tray
  [[-36, 1], [-12, -1], [12, 1], [36, -1]].forEach(([dx, d], i) => m(line, [[cx + dx - 10 * d, 88, 1], [cx + dx, 98, 2.4], [cx + dx + 8 * d, 108, 0.8]], { load: 0.45, dry: 2, seed: 540 + i }));

  // the top tray and the tea on it
  tray(st, cx, top, trx + 8, 17, { depth: 9, seed: 560, lip: 8 });
  const bed = st.sheet('#3D4A2B');
  wash(bed, [[cx - 50, top + 3], [cx - 30, top - 10], [cx - 2, top - 17], [cx + 28, top - 11], [cx + 52, top + 2], [cx + 24, top + 10], [cx - 24, top + 9]], { density: 0.45, edge: 'soft', spread: 0.3, bloom: 1.2, seed: 561 });
  const a = st.sheet('#3D4A2B'), b = st.sheet(), c = st.sheet('#5E6438'), R = ctx.rng(57);
  for (let i = 0; i < 90; i++) {
    const u = R.range(-1, 1), x = cx + u * 49, y = top + 5 - R() * 21 * (1 - u * u) + R.range(-3, 4);
    twist([a, b, c][i % 3], x, y, R.range(-1.1, 1.1) + (R.chance(0.5) ? P : 0), R.range(11, 19), R.range(2.8, 4.6), { curl: R.range(0.6, 2.4) * (R.chance(0.5) ? 1 : -1), seed: 570 + i, load: R.range(0.7, 1.05), cut: [a, b, c], gap: 0.6 });
  }
  const warm = st.sheet('mist');
  wisp(warm, 108, 60, 22, { amp: 7, wid: 8, d: 0.44, lean: -6, seed: 58, phase: 0.8 });
  wisp(warm, 152, 58, 30, { amp: 6, wid: 6.6, d: 0.36, lean: 8, seed: 59, phase: 3 });
  return st.sprites;
}

/** Phơi nắng: two trays on a bamboo rack under a pale sun. */
export function phoi() {
  const st = studio();
  const sun = st.sheet('gold');
  const sx = 60, sy = 40, sr = 22;
  ctx.washFn(sun, { x: sx - 36, y: sy - 30, w: 66, h: 60 }, (x, y) => {
    const dx = x - sx, dy = y - sy, r = Math.hypot(dx, dy) + (fbm(x / 8, y / 8, 3, 4) - 0.5) * 3.2;
    const disc = smoothstep(sr + 2, sr - 2.5, r);
    const rim = Math.exp(-(((r - sr + 2.5) / 2.6) ** 2)) * smoothstep(-0.2, 1, (-dx + dy) / 30);
    return disc * (0.4 + 0.34 * (fbm(x / 11, y / 11, 4, 3) - 0.5)) + rim * 0.3;
  }, { seed: 3 });
  ground(st, 34, 238, 61);
  // back posts first
  const back = st.sheet('inkSoft');
  m(back, [[70, 72, 4], [66, 130, 4.4], [62, 178, 2]], { load: 0.62, dry: 2, split: 0.4, seed: 601 });
  m(back, [[178, 78, 4], [184, 130, 4.4], [190, 178, 2]], { load: 0.62, dry: 2, split: 0.4, seed: 602 });
  const tea = (cx, cy, rx, ry, seed) => {
    const bed = st.sheet('#56643B');
    wash(bed, oval(cx - 3, cy, rx * 0.66, ry * 0.52, 14, 0.2, seed), { density: 0.3, edge: 'soft', spread: 0.3, bloom: 1.3, seed });
    const a = st.sheet('#3D4A2B'), b = st.sheet(), c = st.sheet('#6B7240'), R = ctx.rng(seed);
    for (let i = 0; i < 74; i++) {
      const t = R.range(0, P * 2), d = Math.pow(R(), 0.55);
      twist([a, b, c][i % 3], cx + Math.cos(t) * d * (rx - 15), cy + Math.sin(t) * d * (ry - 6), R.range(-1, 1) + (R.chance(0.5) ? P : 0), R.range(9, 16), R.range(2.6, 4.2), { curl: R.range(0.6, 2.4) * (R.chance(0.5) ? 1 : -1), seed: seed + i, load: R.range(0.65, 1), cut: [a, b, c] });
    }
  };
  const pole = (s, pts, seed, load = 0.9) => m(s, pts, { load, wet: 0.2, dry: 1.3, split: 0.3, seed, tipIn: 0.9, tipOut: 0.7 });
  tray(st, 114, 92, 68, 20, { depth: 8, seed: 610, lip: 7 });
  tea(114, 91, 68, 20, 620);
  const r1 = st.sheet();
  pole(r1, [[38, 114, 4], [112, 119, 6], [196, 112, 3.4]], 603);
  tray(st, 140, 147, 76, 23, { depth: 9, seed: 630, lip: 8 });
  tea(140, 146, 76, 23, 640);
  const front = st.sheet();
  pole(front, [[46, 165, 3.6], [128, 177, 7], [222, 166, 4]], 604, 1);
  pole(front, [[54, 104, 5], [52, 144, 6], [46, 186, 3]], 605, 1.05);
  pole(front, [[214, 130, 4.4], [219, 158, 6], [225, 186, 3]], 606, 1.05);
  [[52, 165], [220, 167]].forEach(([x, y], i) => pole(front, [[x - 5, y - 4, 2], [x, y + 1, 3.4], [x + 6, y + 3, 1.4]], 607 + i, 0.95));
  return st.sprites;
}
