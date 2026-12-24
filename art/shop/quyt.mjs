/**
 * Hồng trà quýt: a small wild tangerine, hollowed and sun-dried, packed with black tea; its cut-off lid leans
 * against it and a second one, still closed, stands behind. Each fruit is knocked out of what lies behind it.
 */
import { mark, sheetAt } from '../motifs/figure.mjs';
import { fillPoly, blur } from '../core/geom.mjs';
import { ctx } from './ctx.mjs';
import { PPU } from './cup.mjs';
import { chip, spine, twist, over, P } from './leaves.mjs';

const RECT = { x: 7150, y: 690, w: 200, h: 140 };
const sheet = () => sheetAt(ctx, RECT, PPU);
const PEEL = { orange: '#AC601A', brown: '#453C18', dark: '#2B1E0D', pith: '#A28249' };
const LEAF = { ink: '#1E1611', gold: '#96662A' };

function coverage(s, poly, feather = 0.5) {
  const flat = [];
  for (const [x, y] of poly) flat.push(x * s.ppu - s.px0, y * s.ppu - s.py0);
  const buf = new Float32Array(s.W * s.H);
  fillPoly(buf, s.W, s.H, flat, 1);
  return blur(buf, s.W, s.H, feather * s.ppu);
}
const each = (s, fn) => { for (let y = 0; y < s.H; y++) for (let x = 0; x < s.W; x++) fn(y * s.W + x, (s.px0 + x + 0.5) / s.ppu, (s.py0 + y + 0.5) / s.ppu); };

/**
 * The skin: two tints pooled unevenly over a lit ball, pitted and rubbed, the light side almost paper.
 * @param poly the silhouette; (cx, cy, rx, ry) the ball it belongs to.
 */
function skin(poly, cx, cy, rx, ry, seed) {
  const { fbm, noise2, smoothstep, clamp } = ctx.noise;
  const knock = sheet(), orange = sheet(), brown = sheet(), dry = sheet(), ink = sheet();
  const cov = coverage(knock, poly, 0.5);
  each(knock, (i, x, y) => {
    const a = clamp(cov[i] * (1 + (noise2(x / 2.2, y / 2.2, seed) - 0.5) * 0.7));
    if (a < 0.01) return;
    knock.deposit(i, 3.8 * a, 0);
    const u = (x - cx) / rx, v = (y - cy) / ry, z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const light = clamp(-0.52 * u - 0.6 * v + 0.6 * z);
    const shade = 1 - light;
    // the thick rough rind: pits and swellings a few millimetres across
    const pit = fbm(x / 3.4, y / 3.4, seed + 3, 3), lump = fbm(x / 11, y / 9, seed + 5, 3);
    const grain = 1 + (pit - 0.5) * 1.5 + (lump - 0.5) * 0.9;
    orange.deposit(i, a * Math.max(0, 0.82 + 0.7 * smoothstep(0.02, 0.7, shade) + (fbm(x / 15, y / 12, seed + 7, 3) - 0.5) * 1.3) * grain * (1 - 0.5 * smoothstep(0.76, 0.98, light)), 0);
    brown.deposit(i, a * Math.max(0, -0.2 + 1.8 * smoothstep(0.3, 0.95, shade) + (fbm(x / 9, y / 8, seed + 9, 4) - 0.5) * 1.9) * grain, 0);
  });
  // dry brush dragged round the form
  const R = ctx.rng(seed + 20);
  for (let i = 0; i < 4; i++) {
    const v = R.range(-0.35, 0.85), half = Math.sqrt(1 - v * v), u0 = R.range(-0.9, 0.2), u1 = Math.min(0.95, u0 + R.range(0.5, 1));
    const pt = (u) => [cx + u * half * rx, cy + v * ry + Math.sqrt(Math.max(0, 1 - u * u)) * ry * 0.34];
    mark(ctx, dry, [[...pt(u0), 1], [...pt((u0 + u1) / 2), R.range(3.5, 7)], [...pt(u1), 1]], { wet: 0.04, dry: 2.6, split: 0.7, load: R.range(0.28, 0.56) * (0.6 + 0.5 * smoothstep(-0.4, 0.8, (u0 + u1) / 2 + v * 0.5)), wobble: 0.9, seed: seed * 31 + i });
  }
  // oil pits and puckers: short blunt touches of uneven size, gathered where the rind turns away
  for (let i = 0; i < 22; i++) {
    const a = R() * P * 2, r = Math.sqrt(R()) * 0.9, x = cx + Math.cos(a) * rx * r, y = cy + Math.sin(a) * ry * r;
    const turned = clamp(0.5 + 0.5 * Math.cos(a - 0.8) * r), len = R.range(0.8, 3.6), t = R.range(-0.9, 0.9);
    mark(ctx, dry, [[x - Math.cos(t) * len, y - Math.sin(t) * len, 0.6], [x, y, R.range(1, 3.2) * (0.6 + 0.6 * turned)], [x + Math.cos(t) * len, y + Math.sin(t) * len, 0.5]], { wet: 0.3, dry: 1.2, load: R.range(0.2, 0.46) * (0.5 + turned), seed: seed * 57 + i });
  }
  for (let i = 0; i < dry.ink.length; i++) dry.ink[i] *= clamp(cov[i]);
  return { knock, orange, brown, dry, ink };
}

const group = (g) => [
  { sheet: g.knock, tint: 'paper', blend: 'knock' }, { sheet: g.orange, tint: PEEL.orange }, { sheet: g.brown, tint: PEEL.brown },
  { sheet: g.dry, tint: PEEL.dark }, { sheet: g.ink },
];

/** broken arcs of the contour: only where the form turns from the light */
const arc = (s, cx, cy, rx, ry, a0, a1, widths, o) => mark(ctx, s, widths.map((w, i) => {
  const a = a0 + ((a1 - a0) * i) / (widths.length - 1);
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, w];
}), { wet: 0.22, dry: 1.6, split: 0.3, wobble: 0.9, load: 0.85, ...o });

/** the dried stalk scar: a small dark button in a puckered ring */
function scar(s, x, y, k, seed) {
  mark(ctx, s, [[x - 2.6 * k, y + 0.4 * k, 1.4 * k], [x, y - 0.6 * k, 4.6 * k], [x + 2.4 * k, y + 0.2 * k, 1.2 * k]], { wet: 0.4, dry: 0.6, load: 1, seed });
  [[-7, 2.4, -3.4, 0.8], [6.5, 1.8, 3.4, 0.6], [1, -5, 0.4, -2.4], [-4.5, -3.2, -2.4, -1.6]].forEach(([ax, ay, bx, by], i) => mark(ctx, s, [[x + ax * k, y + ay * k, 0.4], [x + bx * k, y + by * k, 1.4 * k]], { wet: 0.2, dry: 1.4, load: 0.6, seed: seed + 1 + i }));
}

/** ball outline with a rough edge, slightly flattened, hollow at the stalk */
const ball = (cx, cy, rx, ry, seed, dent = 0.15) => Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * P * 2 - P / 2, d = Math.abs(((i + 24) % 48) - 24) / 48;
  const k = 1 - dent * Math.exp(-((d / 0.07) ** 2)) + (ctx.noise.fbm(i / 3, 0.5, seed, 2) - 0.5) * 0.15;
  return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k];
});

export function quyt() {
  const R = ctx.rng(920), { smoothstep, fbm, clamp } = ctx.noise;

  // ---- one shadow for the group ----
  const shade = sheet();
  ctx.washPoly(shade, [[7188, 797], [7222, 787], [7266, 788], [7312, 776], [7322, 790], [7296, 808], [7252, 812], [7210, 808]], { density: 0.34, edge: 'soft', spread: 0.24, bloom: 1, granulate: 2.4, seed: 921 });

  // ---- the closed one, behind ----
  const B = { x: 7286, y: 760, rx: 33, ry: 25 };
  const back = skin(ball(B.x, B.y, B.rx, B.ry, 930), B.x, B.y, B.rx, B.ry, 930);
  arc(back.ink, B.x, B.y, B.rx, B.ry, -0.12 * P, 0.24 * P, [0.6, 3, 2.4], { seed: 931 });
  arc(back.ink, B.x, B.y, B.rx, B.ry, 0.3 * P, 0.56 * P, [1.6, 3.4, 0.6], { seed: 932, load: 0.9 });
  arc(back.ink, B.x, B.y, B.rx, B.ry, 1.64 * P, 1.86 * P, [0.4, 1.6, 0.4], { seed: 933, load: 0.5 });
  arc(back.ink, B.x, B.y, B.rx, B.ry, 1.06 * P, 1.26 * P, [0.3, 1.2, 0.3], { seed: 934, load: 0.42 });
  // where the lid was cut and set back: a ragged seam round the crown
  mark(ctx, back.ink, [[B.x - 22, B.y - 13, 0.4], [B.x - 10, B.y - 8, 1.3], [B.x + 5, B.y - 7.5, 0.6], [B.x + 14, B.y - 9.5, 1.4], [B.x + 23, B.y - 14, 0.4]], { wet: 0.12, dry: 2.6, split: 0.6, load: 0.5, wobble: 1, seed: 935 });
  scar(back.ink, B.x + 1, B.y - 19, 0.95, 940);

  [[-13, -15, -5, -18], [-9, -11, -3, -16], [3, -12, 2, -17], [13, -13, 6, -18], [17, -18, 8, -20]].forEach(([x0, y0, x1, y1], i) => mark(ctx, back.ink, [[B.x + x0, B.y + y0, 0.4], [B.x + (x0 + x1) / 2 + 0.8, B.y + (y0 + y1) / 2, 1.5], [B.x + x1, B.y + y1, 0.5]], { wet: 0.2, dry: 1.5, load: 0.55, seed: 945 + i }));

  // ---- the opened one ----
  const C = { x: 7228, y: 770, rx: 41, ry: 31 }, M = { x: 7227, y: 753, rx: 29, ry: 10 }; // ball, mouth
  const mouth = (a, k = 1, dy = 0) => [M.x + Math.cos(a) * M.rx * k, M.y + dy + Math.sin(a) * M.ry * k * (1 + 0.05 * Math.sin(a * 5))];
  const lower = Array.from({ length: 33 }, (_, i) => {
    const a = -0.2 * P + (i / 32) * 1.4 * P, k = 1 + (fbm(i / 3, 1.5, 951, 2) - 0.5) * 0.07;
    return [C.x + Math.cos(a) * C.rx * k, C.y + Math.sin(a) * C.ry * k];
  });
  const front = Array.from({ length: 13 }, (_, i) => mouth(P - (i / 12) * P, 1.04));
  const behind = Array.from({ length: 13 }, (_, i) => mouth(P + (i / 12) * P, 1.04));
  const vessel = skin([...lower, mouth(0, 1.04), ...behind.slice().reverse().slice(1, -1), mouth(P, 1.04)], C.x, C.y, C.rx, C.ry, 950);
  arc(vessel.ink, C.x, C.y, C.rx, C.ry, -0.14 * P, 0.2 * P, [0.6, 3.4, 2.6], { seed: 952 });
  arc(vessel.ink, C.x, C.y, C.rx, C.ry, 0.27 * P, 0.62 * P, [1.8, 4.4, 2.8, 0.7], { seed: 953, load: 0.95 });
  arc(vessel.ink, C.x, C.y, C.rx, C.ry, 0.76 * P, 0.94 * P, [0.4, 1.5, 0.4], { seed: 954, load: 0.46 });
  arc(vessel.ink, C.x, C.y, C.rx, C.ry, 1.03 * P, 1.14 * P, [0.3, 1.4, 0.3], { seed: 955, load: 0.5 });

  // the hollow: deep shade, then tea packed to the brim and heaped a little over it
  const inner = sheet(), pack = sheet(), gilt = sheet(), packK = sheet();
  const hole = [...front.slice().reverse(), ...behind];
  const hc = coverage(inner, hole, 0.5);
  each(inner, (i) => { if (hc[i] > 0.01) { packK.deposit(i, 3.8 * Math.min(1, hc[i]), 0); inner.deposit(i, 2.6 * Math.min(1, hc[i]), 0); } });
  const strand = (x, y, angle, len, wid, i, gold) => {
    const k = chip(x, y, len + 6);
    twist(k, spine(x, y, angle, len, R.range(0.5, 2.4) * (R.chance(0.5) ? 1 : -1), R.range(-0.5, 0.5)), wid, { seed: 9600 + i, load: gold ? 1 : R.range(0.5, 1.15), dry: R.range(0.8, 1.6), wet: 0.24 });
    for (const t of gold ? [pack] : [gilt]) for (let j = 0; j < 1; j++) over(t, k, { gap: 0.3, k: 0.6 });
    if (gold) over(gilt, k, { gap: 0 }); else over(pack, k, { gap: 0.7, k: 0.7 });
  };
  for (let i = 0; i < 120; i++) {
    const a = R() * P * 2, r = Math.sqrt(R()) * 0.94, x = M.x + Math.cos(a) * M.rx * r, y = M.y - 2.4 - 5 * (1 - r) + Math.sin(a) * M.ry * r * 0.62;
    strand(x, y, R.range(-0.7, 0.7) + (R.chance(0.45) ? P : 0), R.range(11, 21), R.range(1.7, 2.8), i, i % 11 === 4);
  }
  // the cut rim: the white pith of the rind, seen all round, thicker towards us
  const pithK = sheet(), pith = sheet(), lip = sheet();
  const ring = [...behind.map((p, i) => mouth(P + (i / 12) * P, 1.11, -0.7)), ...behind.slice().reverse()];
  const ringF = [...front, ...front.slice().reverse().map((p, i) => mouth((i / 12) * P, 1.07, 3.6))];
  for (const [poly, d] of [[ring, 0.62], [ringF, 0.55]]) {
    const c = coverage(pithK, poly, 0.4);
    each(pithK, (i, x, y) => {
      const a = clamp(c[i] * (1 + (ctx.noise.noise2(x / 3, y / 3, 961) - 0.5) * 1.4 + (fbm(x / 6, y / 6, 963, 2) - 0.5) * 2));
      if (a < 0.02) return;
      pithK.deposit(i, 3.8 * a, 0);
      pith.deposit(i, a * d * (0.3 + 1.6 * fbm(x / 6, y / 4, 962, 3)) * (0.6 + 0.8 * smoothstep(M.x - 30, M.x + 34, x)), 0);
    });
  }
  const lipLine = (from, to, k, dy, widths, o) => mark(ctx, lip, widths.map((w, i) => [...mouth(from + ((to - from) * i) / (widths.length - 1), k, dy), w]), { wet: 0.22, dry: 1.7, wobble: 1, load: 0.8, split: 0.25, ...o });
  lipLine(0.98 * P, 0.56 * P, 1.08, 3.7, [0.6, 1.8, 2, 0.8], { seed: 971, load: 0.7 });
  lipLine(0.5 * P, 0.02 * P, 1.08, 3.7, [1, 2.4, 1.6, 0.6], { seed: 972 });
  lipLine(0.82 * P, 0.22 * P, 1, 0.4, [0.4, 1.4, 1, 0.3], { seed: 973, load: 0.55 });
  lipLine(1.08 * P, 1.44 * P, 1.1, -0.8, [0.6, 2, 0.5], { seed: 974, load: 0.6 });
  lipLine(1.58 * P, 1.95 * P, 1.1, -0.8, [0.5, 2.2, 0.8], { seed: 975, load: 0.7 });
  // a few strands lie over the lip
  const loose = sheet(), looseG = sheet();
  [[7207, 757, 1.9, 15], [7246, 756, 0.9, 16], [7232, 744, -0.4, 16]].forEach(([x, y, a, l], i) => twist(loose, spine(x, y, a, l, 1.2 * (i % 2 ? -1 : 1), 0.3), 2.4, { seed: 980 + i, load: 1 }));

  // ---- the lid, leaning on it: a shallow cap with its stalk scar, the pith showing along the cut ----
  const L = { x: 7269, y: 788, a: 0.62 };
  const rot = (u, v) => [L.x + u * Math.cos(L.a) - v * Math.sin(L.a), L.y + u * Math.sin(L.a) + v * Math.cos(L.a)];
  const dome = [...Array.from({ length: 17 }, (_, i) => { const a = P + (i / 16) * P; return rot(Math.cos(a) * 24, Math.sin(a) * 17 + 2); }), ...Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * P; return rot(Math.cos(a) * 24, 2 + Math.sin(a) * 6.5); })];
  const lidShade = sheet();
  ctx.washPoly(lidShade, [[7250, 792], [7272, 802], [7296, 803], [7286, 810], [7262, 807]], { density: 0.4, edge: 'soft', spread: 0.2, seed: 990 });
  const [lx, ly] = rot(0, -3);
  const lid = skin(dome, lx, ly, 26, 19, 991);
  const under = sheet(), underK = sheet();
  const cutFace = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * P * 2; return rot(Math.cos(a) * 23, 3.5 + Math.sin(a) * 6); });
  const cf = coverage(underK, cutFace, 0.4);
  const hollow = coverage(underK, cutFace.map((_, i) => { const a = (i / 24) * P * 2; return rot(Math.cos(a) * 19.5 + 0.6, 3.1 + Math.sin(a) * 4.3); }), 0.5);
  const lidIn = sheet();
  each(underK, (i, x, y) => {
    if (cf[i] <= 0.02) return;
    const a = Math.min(1, cf[i]), deep = Math.min(1, hollow[i]);
    underK.deposit(i, 3.8 * a, 0);
    under.deposit(i, a * (1 - deep) * (0.35 + 1.1 * fbm(x / 4, y / 4, 992, 3)), 0);
    lidIn.deposit(i, deep * (0.35 + 1.5 * fbm(x / 8, y / 5, 993, 3) + 0.9 * smoothstep(792, 778, y)), 0);
  });
  const lidLine = sheet();
  const along = (pts, o) => mark(ctx, lidLine, pts.map(([u, v, w]) => [...rot(u, v), w]), { wet: 0.22, dry: 1.6, wobble: 0.9, load: 0.82, ...o });
  along([[-23, 4, 0.6], [-10, 9.5, 2.6], [8, 9.8, 2], [23, 4, 0.7]], { seed: 993 });
  along([[-19, 2.6, 0.4], [-4, -0.6, 1.4], [15, 0.4, 0.4]], { seed: 994, load: 0.6 });
  along([[9, -13.5, 0.6], [20, -7, 3], [24.5, 2, 1]], { seed: 995 });
  along([[-22, -4, 0.3], [-17, -10, 1.3], [-9, -14, 0.4]], { seed: 996, load: 0.5 });
  scar(lidLine, ...rot(-2, -9), 0.8, 997);

  // ---- a little of the tea, spilled ----
  const spill = sheet(), spillG = sheet();
  [[7192, 804, 0.2, 18], [7200, 809, -0.5, 14], [7186, 809, 2.6, 11], [7298, 806, -0.35, 17], [7308, 800, 0.9, 15], [7313, 809, 0.1, 13], [7290, 813, 2.9, 12], [7243, 810, -0.15, 13], [7318, 796, -1.1, 9]]
    .forEach(([x, y, a, l], i) => {
      twist(i === 3 || i === 6 ? spillG : spill, spine(x, y, a, l, R.range(0.8, 2.8) * (i % 2 ? 1 : -1), R.range(-0.6, 0.6), 9), R.range(1.7, 2.6), { seed: 9800 + i, load: R.range(0.85, 1.15) });
      if (i % 2 === 0) twist(spill, spine(x + R.range(-4, 4), y + R.range(-2, 2), a + R.range(0.7, 1.6), l * 0.75, R.range(-2.4, 2.4), 0.3, 9), R.range(1.4, 2.1), { seed: 9900 + i, load: R.range(0.7, 1.05) });
    });

  return [
    { sheet: shade },
    ...group(back), ...group(vessel),
    { sheet: packK, tint: 'paper', blend: 'knock' }, { sheet: inner, tint: PEEL.dark },
    { sheet: pithK, tint: 'paper', blend: 'knock' }, { sheet: pith, tint: PEEL.pith },
    { sheet: pack, tint: LEAF.ink }, { sheet: gilt, tint: LEAF.gold }, { sheet: lip, tint: PEEL.dark }, { sheet: loose, tint: LEAF.ink }, { sheet: looseG, tint: LEAF.gold },
    { sheet: lidShade }, ...group(lid), { sheet: underK, tint: 'paper', blend: 'knock' }, { sheet: under, tint: PEEL.pith }, { sheet: lidIn, tint: '#58370F' }, { sheet: lidLine },
    { sheet: spill, tint: LEAF.ink }, { sheet: spillG, tint: LEAF.gold },
  ];
}
