// Placeholder art that follows the manifest contract, for developing the runtime.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const WORLD = JSON.parse(readFileSync('shared/world.json', 'utf8'));
const OUT = 'public/art-stub';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/2x`, { recursive: true });
mkdirSync(`${OUT}/1x`, { recursive: true });

// ---------- noise ----------
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = smooth(x - xi), yf = smooth(y - yi);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf;
}
const fbm = (x, y) => vnoise(x, y) * 0.57 + vnoise(x * 2.3, y * 2.3) * 0.29 + vnoise(x * 5.1, y * 5.1) * 0.14;

// ---------- primitives (world units) ----------
// Each returns { box:[x0,y0,x1,y1], sample(x,y) -> [density, time] | null }
function blob(cx, cy, rx, ry, dens, t0, t1, dir = 'x') {
  return {
    box: [cx - rx * 1.3, cy - ry * 1.3, cx + rx * 1.3, cy + ry * 1.3],
    sample(x, y) {
      const n = fbm(x / 34, y / 34);
      const r = Math.hypot((x - cx) / rx, (y - cy) / ry) + (n - 0.5) * 0.55;
      if (r >= 1) return null;
      const d = dens * clamp((1 - r) * 3.5) * (0.7 + 0.6 * fbm(x / 11, y / 11));
      const u = dir === 'y' ? (y - (cy - ry)) / (2 * ry) : dir === 'up' ? (cy + ry - y) / (2 * ry)
        : dir === 'r' ? r : (x - (cx - rx)) / (2 * rx);
      return [clamp(d), t0 + (t1 - t0) * clamp(u)];
    },
  };
}
// polyline brush stroke with width tapering w0 -> w1, time along the arc
function stroke(pts, w0, w1, dens, t0, t1) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ ax, ay, dx: bx - ax, dy: by - ay, len, s: total });
    total += len;
  }
  const wm = Math.max(w0, w1);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return {
    box: [Math.min(...xs) - wm, Math.min(...ys) - wm, Math.max(...xs) + wm, Math.max(...ys) + wm],
    sample(x, y) {
      let best = null;
      for (const g of segs) {
        const k = clamp(((x - g.ax) * g.dx + (y - g.ay) * g.dy) / (g.len * g.len || 1));
        const dist = Math.hypot(x - g.ax - g.dx * k, y - g.ay - g.dy * k);
        const u = (g.s + g.len * k) / total;
        const half = (w0 + (w1 - w0) * u) / 2;
        const e = dist / half + (fbm(x / 9, y / 9) - 0.5) * 0.7;
        if (e < 1 && (!best || e < best.e)) best = { e, u };
      }
      if (!best) return null;
      const dry = 0.55 + 0.65 * vnoise(x / 4, y / 4);
      return [clamp(dens * clamp((1 - best.e) * 4) * dry), t0 + (t1 - t0) * best.u];
    },
  };
}
// mountain: everything below a ridge line, fading downward; painted left to right
function ridge(fn, x0, x1, depth, dens, seed = 0) {
  return {
    box: [x0, 0, x1, 1000],
    top: (x) => fn(x) + (fbm(x / 60 + seed, seed) - 0.5) * 60,
    sample(x, y) {
      const top = this.top(x);
      const d = y - top;
      if (d < 0 || d > depth) return null;
      const edge = clamp(d / 4) * (1 - smooth(clamp(d / depth)));
      const wash = 0.55 + 0.9 * fbm(x / 90 + seed, y / 45);
      const ends = clamp((x - x0) / 160) * clamp((x1 - x) / 160);
      const v = dens * edge * wash * ends + dens * 0.5 * Math.exp(-d / 9) * ends;
      if (v < 0.012) return null;
      return [clamp(v), clamp(((x - x0) / (x1 - x0)) * 0.82 + (d / depth) * 0.18)];
    },
  };
}

// ---------- rasteriser ----------
const sprites = [];
async function sprite({ id, group, layer, x, y, w, h, tint = 'ink', seq = [0, 1], soft = 0.08, pivot, sway, seam, z }, prims) {
  const ppu = WORLD.layers[layer].ppu;
  const dw = Math.max(4, Math.round((w * ppu) / 4) * 4);
  const dh = Math.max(4, Math.round((h * ppu) / 4) * 4);
  const D = new Float32Array(dw * dh);
  const T = new Float32Array(dw * dh).fill(2);
  for (const p of prims) {
    const px0 = clamp(Math.floor(((p.box[0] - x) / w) * dw), 0, dw), px1 = clamp(Math.ceil(((p.box[2] - x) / w) * dw), 0, dw);
    const py0 = clamp(Math.floor(((p.box[1] - y) / h) * dh), 0, dh), py1 = clamp(Math.ceil(((p.box[3] - y) / h) * dh), 0, dh);
    for (let j = py0; j < py1; j++) {
      const wy = y + ((j + 0.5) / dh) * h;
      for (let i = px0; i < px1; i++) {
        const r = p.sample(x + ((i + 0.5) / dw) * w, wy);
        if (!r || r[0] < 0.01) continue;
        const k = j * dw + i;
        D[k] = Math.max(D[k], r[0]);
        T[k] = Math.min(T[k], r[1]);
      }
    }
  }
  const tw = dw / 2, th = dh / 2;
  const t = Buffer.alloc(tw * th, 255);
  for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
    let m = 2;
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) m = Math.min(m, T[(2 * j + b) * dw + 2 * i + a]);
    if (m <= 1) t[j * tw + i] = Math.round(m * 254);
  }
  const d = Buffer.from(Uint8Array.from(D, (v) => Math.round(v * 255)));
  const raw = (b, W, H) => sharp(b, { raw: { width: W, height: H, channels: 1 } });
  const dName = `${id}.d.webp`, tName = `${id}.t.webp`;
  await raw(d, dw, dh).webp({ quality: 88 }).toFile(`${OUT}/2x/${dName}`);
  await raw(t, tw, th).webp({ lossless: true }).toFile(`${OUT}/2x/${tName}`);
  await raw(d, dw, dh).resize(dw / 2, dh / 2).webp({ quality: 88 }).toFile(`${OUT}/1x/${dName}`);
  await raw(t, tw, th).resize(Math.max(1, tw >> 1), Math.max(1, th >> 1), { kernel: 'nearest' })
    .webp({ lossless: true }).toFile(`${OUT}/1x/${tName}`);
  sprites.push({ id, group, layer, z: z ?? WORLD.layers[layer].z, x, y, w, h, d: dName, t: tName, dw, dh, tint, seq, soft,
    ...(pivot && { pivot, sway }), ...(seam && { seam }) });
}

// a wide band cut into tiles that share one time map
async function tiled(base, meta, prim, x0, x1, y, h, tileW) {
  let n = 0;
  for (let x = x0; x < x1; x += tileW) {
    await sprite({ ...meta, id: `${base}~${n++}`, x, y, w: Math.min(tileW, x1 - x), h, seam: true }, [prim]);
  }
}

const peaks = (base, list) => (x) =>
  list.reduce((acc, [px, ph, pw]) => Math.min(acc, base - ph * Math.exp(-(((x - px) / pw) ** 2))), base);

// ---- sky ----
for (const [i, [cx, cy, rx]] of [[900, 170, 420], [2900, 130, 500], [5200, 190, 460], [7300, 150, 420]].entries()) {
  await sprite({ id: `sky-wash-${i}`, group: 'sky.wash', layer: 'sky', x: cx - rx * 1.4, y: cy - 110, w: rx * 2.8, h: 220, tint: 'mist', soft: 0.5 },
    [blob(cx, cy, rx, 62, 0.13, 0, 1)]);
}
// ---- far / mid ranges, tiled ----
await tiled('far', { group: 'far.ridge', layer: 'far', tint: 'mist', soft: 0.1 },
  ridge(peaks(600, [[500, 190, 300], [1250, 300, 260], [1900, 150, 300], [3100, 210, 380], [4500, 170, 420], [5600, 130, 300], [6700, 230, 360], [7600, 200, 300]]), -200, 8200, 260, 0.34, 1),
  -200, 8000, 150, 640, 1400); // stops at the world edge, like real art may
await tiled('mid', { group: 'mid.ridge', layer: 'mid', tint: 'inkSoft', soft: 0.1 },
  ridge(peaks(700, [[250, 180, 260], [1500, 160, 230], [2700, 110, 340], [4300, 120, 300], [5300, 90, 260], [6300, 140, 300], [7800, 150, 260]]), -200, 8200, 190, 0.46, 7),
  -200, 8000, 420, 500, 1400);
for (const [i, [a, b, pk]] of [[60, 1000, [430, 130, 220]], [1500, 2250, [1850, 90, 200]], [4200, 5500, [4900, 80, 320]], [6300, 7000, [6600, 90, 200]]].entries()) {
  await sprite({ id: `near-ridge-${i}`, group: 'near.ridge', layer: 'near', x: a, y: 560, w: b - a, h: 380, tint: 'ink', soft: 0.1 },
    [ridge(peaks(780, [pk]), a, b, 130, 0.62, 20 + i)]);
}
// pines on the vista
for (const [i, [px, py, s]] of [[760, 700, 1], [880, 725, 0.7], [1750, 735, 0.85], [2000, 745, 0.55]].entries()) {
  const prims = [stroke([[px, py + 60], [px + 6 * s, py], [px - 4 * s, py - 90 * s]], 16 * s, 4 * s, 0.9, 0, 0.4)];
  for (let k = 0; k < 5; k++) prims.push(blob(px + (k % 2 ? 12 : -10) * s, py - (90 - k * 20) * s, (22 + k * 9) * s, 12 * s, 0.8, 0.35 + k * 0.1, 0.6 + k * 0.08));
  await sprite({ id: `near-pine-${i}`, group: 'near.pine', layer: 'near', x: px - 110, y: py - 130, w: 220, h: 220, pivot: [px, py + 60], sway: 0.5 }, prims);
}
// ---- ground ----
const gy = (x) => {
  const g = WORLD.groundProfile;
  for (let i = 0; i < g.length - 1; i++) if (x <= g[i + 1][0]) return g[i][1] + ((x - g[i][0]) / (g[i + 1][0] - g[i][0])) * (g[i + 1][1] - g[i][1]);
  return g[g.length - 1][1];
};
const groundPts = [];
for (let x = 0; x <= 8000; x += 100) groundPts.push([x, gy(x) + (hash(x, 3) - 0.5) * 8]);
await tiled('ground', { group: 'ground.line', layer: 'main', tint: 'inkSoft' }, stroke(groundPts, 13, 13, 0.7, 0, 1), 0, 8000, 720, 120, 1000);

// ---- seed ----
await sprite({ id: 'seed-soil', group: 'seed.soil', layer: 'main', x: 1980, y: 740, w: 660, h: 220, tint: 'inkSoft' },
  [blob(2300, 850, 250, 75, 0.34, 0, 1), blob(2220, 800, 90, 14, 0.5, 0.2, 0.7), blob(2420, 806, 110, 16, 0.5, 0.4, 1)]);
await sprite({ id: 'seed-seed', group: 'seed.seed', layer: 'main', x: 2260, y: 790, w: 80, h: 60, tint: 'bronze' },
  [blob(2300, 818, 22, 17, 1, 0, 1, 'r')]);
await sprite({ id: 'seed-root', group: 'seed.root', layer: 'main', x: 2160, y: 810, w: 280, h: 160 },
  [stroke([[2300, 826], [2296, 868], [2308, 905], [2300, 945]], 9, 2, 0.9, 0, 0.7),
    stroke([[2298, 860], [2260, 882], [2215, 892]], 5, 1.5, 0.85, 0.3, 0.9),
    stroke([[2304, 885], [2345, 905], [2385, 935]], 5, 1.5, 0.85, 0.45, 1)]);
await sprite({ id: 'seed-sprout', group: 'seed.sprout', layer: 'main', x: 2230, y: 700, w: 140, h: 120, tint: 'mossDeep', pivot: [2300, 812], sway: 0.6 },
  [stroke([[2300, 810], [2295, 778], [2304, 742]], 7, 3, 0.95, 0, 0.6), blob(2283, 742, 22, 11, 0.9, 0.55, 0.8), blob(2325, 733, 25, 12, 0.9, 0.75, 1)]);

// ---- growing tree ----
async function tree(id, group, base, top, spread, tintT, tint, layer = 'main', opts = {}) {
  const H = base[1] - top;
  const [bx, by] = base;
  const prims = [
    stroke([[bx, by], [bx - H * 0.05, by - H * 0.35], [bx + H * 0.06, by - H * 0.65], [bx, top + H * 0.1]], H * 0.09, H * 0.025, 0.92, 0, 0.55),
    stroke([[bx - H * 0.02, by - H * 0.42], [bx - spread * 0.55, by - H * 0.62], [bx - spread * 0.8, by - H * 0.6]], H * 0.035, H * 0.008, 0.85, 0.35, 0.65),
    stroke([[bx + H * 0.04, by - H * 0.55], [bx + spread * 0.5, by - H * 0.75], [bx + spread * 0.78, by - H * 0.74]], H * 0.03, H * 0.008, 0.85, 0.45, 0.75),
  ];
  const clumps = [[0, 0.02, 0.6], [-0.72, 0.34, 0.42], [0.72, 0.22, 0.45], [-0.3, 0.14, 0.45], [0.33, 0.1, 0.42]];
  clumps.forEach(([cx, cy, r], i) => prims.push(blob(bx + cx * spread, top + H * cy + H * 0.08, spread * r * 0.62, H * r * 0.2, tintT, 0.6 + i * 0.06, 0.75 + i * 0.06)));
  await sprite({ id, group, layer, x: bx - spread * 1.3, y: top - H * 0.12, w: spread * 2.6, h: H * 1.2, tint, pivot: base, sway: 0.25, ...opts }, prims);
}
await tree('tree-s2', 'tree.s2', [2335, 786], 690, 60, 0.75, 'ink');
await tree('tree-s3', 'tree.s3', [2350, 784], 590, 120, 0.7, 'ink');
await tree('tree-s4', 'tree.s4', [2375, 782], 470, 200, 0.6, 'ink');
await sprite({ id: 'tree-green', group: 'tree.green', layer: 'main', x: 2130, y: 450, w: 490, h: 190, tint: 'moss', soft: 0.6 },
  [blob(2375, 510, 120, 36, 0.55, 0, 1), blob(2250, 575, 80, 26, 0.5, 0.2, 0.8), blob(2510, 540, 85, 26, 0.5, 0.3, 1)]);

// ---- ancient tree ----
await sprite({ id: 'anc-rock', group: 'ancient.rock', layer: 'main', x: 3440, y: 660, w: 720, h: 200, tint: 'inkSoft' },
  [blob(3680, 772, 150, 62, 0.55, 0, 0.7), blob(3930, 775, 140, 45, 0.45, 0.3, 1)]);
await sprite({ id: 'anc-root', group: 'ancient.root', layer: 'main', x: 3540, y: 660, w: 520, h: 170 },
  [stroke([[3790, 690], [3740, 735], [3660, 738], [3590, 790]], 46, 6, 0.9, 0, 0.8),
    stroke([[3820, 695], [3870, 740], [3950, 745], [4010, 790]], 40, 5, 0.9, 0.2, 1)]);
await sprite({ id: 'anc-trunk', group: 'ancient.trunk', layer: 'main', x: 3650, y: 330, w: 320, h: 410, pivot: [3800, 730], sway: 0.15 },
  [stroke([[3805, 718], [3785, 620], [3840, 540], [3790, 450], [3800, 360]], 92, 34, 0.92, 0, 1),
    stroke([[3785, 700], [3760, 620], [3800, 560]], 34, 12, 0.7, 0.2, 0.6)]);
await sprite({ id: 'anc-branch', group: 'ancient.branch', layer: 'main', x: 3440, y: 200, w: 760, h: 380, pivot: [3800, 730], sway: 0.2 },
  [stroke([[3805, 540], [3690, 470], [3600, 440], [3500, 380]], 30, 5, 0.9, 0, 0.7),
    stroke([[3815, 470], [3920, 400], [4050, 380], [4140, 320]], 30, 5, 0.9, 0.2, 0.9),
    stroke([[3800, 370], [3740, 300], [3660, 265]], 24, 4, 0.9, 0.4, 1)]);
await sprite({ id: 'anc-canopy', group: 'ancient.canopy', layer: 'main', x: 3300, y: 130, w: 1040, h: 360, tint: 'ink', soft: 0.14, pivot: [3800, 730], sway: 0.3 },
  [[3540, 360, 150, 50], [3670, 255, 170, 58], [3830, 225, 190, 62], [4010, 295, 160, 55], [4140, 325, 110, 40], [3900, 380, 130, 42]]
    .map(([cx, cy, rx, ry], i) => blob(cx, cy, rx, ry, 0.66, i * 0.13, i * 0.13 + 0.35)));
await sprite({ id: 'anc-moss', group: 'ancient.moss', layer: 'main', x: 3660, y: 420, w: 280, h: 340, tint: 'moss', soft: 0.6 },
  [blob(3790, 660, 26, 60, 0.7, 0, 0.5), blob(3822, 530, 18, 40, 0.65, 0.3, 0.8), blob(3700, 752, 60, 18, 0.6, 0.5, 1)]);
await sprite({ id: 'anc-bud', group: 'ancient.bud', layer: 'main', x: 3420, y: 160, w: 820, h: 260, tint: 'mossDeep' },
  Array.from({ length: 40 }, (_, i) => blob(3480 + hash(i, 1) * 700, 200 + hash(i, 2) * 180, 9, 6, 0.95, (i / 40) * 0.8, (i / 40) * 0.8 + 0.2)));

// ---- people ----
await tree('people-tree-0', 'people.tree', [4520, 770], 470, 160, 0.55, 'inkSoft', 'main', { seq: [0, 0.6] });
await tree('people-tree-1', 'people.tree', [4990, 778], 420, 210, 0.6, 'ink', 'main', { seq: [0.25, 0.85] });
await tree('people-tree-2', 'people.tree', [5330, 788], 540, 120, 0.5, 'inkSoft', 'main', { seq: [0.5, 1] });
const figure = (x, y, s, t0, t1) => [
  blob(x, y - 108 * s, 13 * s, 14 * s, 0.95, t0, t0 + 0.1, 'r'),
  stroke([[x - 26 * s, y - 118 * s], [x, y - 132 * s], [x + 26 * s, y - 116 * s]], 8 * s, 6 * s, 0.9, t0 + 0.05, t0 + 0.2),
  stroke([[x, y - 94 * s], [x - 8 * s, y - 55 * s], [x - 4 * s, y - 38 * s]], 34 * s, 26 * s, 0.85, t0 + 0.15, t1 - 0.15),
  stroke([[x - 4 * s, y - 40 * s], [x - 16 * s, y]], 11 * s, 7 * s, 0.9, t1 - 0.2, t1),
  stroke([[x - 2 * s, y - 40 * s], [x + 14 * s, y]], 11 * s, 7 * s, 0.9, t1 - 0.2, t1),
  stroke([[x - 2 * s, y - 80 * s], [x + 28 * s, y - 92 * s], [x + 48 * s, y - 112 * s]], 9 * s, 4 * s, 0.9, t0 + 0.3, t1),
];
await sprite({ id: 'people-fig', group: 'people.fig', layer: 'main', x: 4620, y: 500, w: 340, h: 290 },
  [...figure(4680, 770, 1.15, 0, 0.6), ...figure(4850, 640, 0.9, 0.4, 1), stroke([[4790, 650], [4900, 640]], 12, 4, 0.8, 0.3, 0.5)]);

// ---- craft ----
await sprite({ id: 'craft-house', group: 'craft.house', layer: 'main', x: 5480, y: 480, w: 780, h: 340, tint: 'inkSoft' },
  [stroke([[5520, 625], [5700, 540], [5880, 620]], 34, 30, 0.75, 0, 0.45),
    stroke([[5580, 610], [5576, 790]], 14, 12, 0.7, 0.4, 0.75), stroke([[5825, 610], [5828, 800]], 14, 12, 0.7, 0.5, 0.85),
    stroke([[5560, 800], [6150, 810]], 9, 5, 0.6, 0.7, 1), blob(5700, 590, 150, 30, 0.3, 0.2, 0.6)]);
await sprite({ id: 'craft-tray', group: 'craft.tray', layer: 'main', x: 5580, y: 680, w: 220, h: 130, tint: 'bronze' },
  [stroke([[5610, 750], [5660, 735], [5730, 736], [5770, 752], [5720, 768], [5650, 768], [5610, 750]], 8, 8, 0.85, 0, 0.8),
    blob(5690, 750, 62, 12, 0.5, 0.5, 1), stroke([[5640, 766], [5630, 800]], 7, 4, 0.8, 0.8, 1), stroke([[5740, 766], [5750, 800]], 7, 4, 0.8, 0.8, 1)]);
await sprite({ id: 'craft-wok', group: 'craft.wok', layer: 'main', x: 5750, y: 650, w: 200, h: 170 },
  [stroke([[5785, 705], [5800, 735], [5850, 750], [5900, 735], [5915, 705]], 16, 16, 0.95, 0, 0.55),
    stroke([[5785, 704], [5915, 704]], 6, 6, 0.8, 0.5, 0.7), blob(5850, 780, 60, 28, 0.6, 0.65, 1), blob(5850, 700, 45, 10, 0.5, 0.6, 0.9)]);
await sprite({ id: 'craft-fig', group: 'craft.fig', layer: 'main', x: 5930, y: 590, w: 170, h: 220 },
  [...figure(6000, 800, 1.05, 0, 0.8), stroke([[5995, 712], [5940, 700], [5905, 708]], 9, 4, 0.9, 0.6, 1)]);
await sprite({ id: 'craft-tea', group: 'craft.tea', layer: 'main', x: 6070, y: 700, w: 200, h: 120, tint: 'mossDeep' },
  Array.from({ length: 26 }, (_, i) => blob(6110 + hash(i, 5) * 120, 760 + hash(i, 6) * 34, 13, 6, 0.8, i / 30, i / 30 + 0.15)));

// ---- essence ----
await sprite({ id: 'essence-cup', group: 'essence.cup', layer: 'main', x: 7000, y: 690, w: 200, h: 130 },
  [stroke([[7040, 735], [7052, 775], [7080, 790], [7120, 790], [7148, 775], [7160, 735]], 9, 9, 0.95, 0, 0.6),
    stroke([[7040, 735], [7070, 724], [7130, 724], [7160, 735], [7130, 746], [7070, 746], [7040, 735]], 5, 5, 0.9, 0.5, 0.85),
    stroke([[7015, 800], [7100, 808], [7185, 800]], 6, 3, 0.7, 0.8, 1)]);
await sprite({ id: 'essence-tea', group: 'essence.tea', layer: 'main', z: 401, x: 7040, y: 720, w: 120, h: 34, tint: 'gold', soft: 0.6 },
  [blob(7100, 736, 50, 9, 0.85, 0, 1, 'r')]);
await sprite({ id: 'essence-mountain', group: 'essence.mountain', layer: 'main', z: 399, x: 6500, y: 150, w: 1200, h: 460, tint: 'inkSoft', soft: 0.18 },
  [{ ...ridge(peaks(600, [[7100, 330, 230], [6760, 170, 150], [7480, 200, 170]]), 6500, 7700, 210, 0.55, 40),
    sample(x, y) {
      const top = this.top(x), d = y - top;
      const fade = clamp((590 - y) / 70);
      if (d < 0 || fade <= 0) return null;
      const v = (0.5 * (1 - smooth(clamp(d / 260))) * (0.55 + 0.9 * fbm(x / 80, y / 40)) + 0.28 * Math.exp(-d / 10)) * fade * clamp((x - 6500) / 200) * clamp((7700 - x) / 200);
      return v < 0.012 ? null : [clamp(v), clamp((y - 180) / -440 + 1)];
    } }]);
// ---- foreground ----
for (const [i, px] of [320, 3150, 5250, 7650].entries()) {
  const prims = [];
  for (let k = 0; k < 14; k++) {
    const x = px + (k - 7) * 18, h = 50 + hash(k, i) * 90;
    prims.push(stroke([[x, 990], [x + 10 * (hash(k, 9) - 0.5), 990 - h * 0.6], [x + 60 * (hash(k, i + 3) - 0.5), 990 - h]], 10, 1.5, 0.6, k / 20, k / 20 + 0.3));
  }
  await sprite({ id: `fore-grass-${i}`, group: 'fore.grass', layer: 'fore', x: px - 200, y: 830, w: 400, h: 180, tint: 'inkSoft', pivot: [px, 990], sway: 0.9 }, prims);
}

// ---- paper: seamless tile, mean ≈ 0.5 ----
{
  const N = 1024;
  const per = (x, y, cells) => {
    const s = cells / N, xi = Math.floor(x * s), yi = Math.floor(y * s);
    const xf = smooth(x * s - xi), yf = smooth(y * s - yi);
    const h = (a, b) => hash(((a % cells) + cells) % cells, (((b % cells) + cells) % cells) + cells);
    return (h(xi, yi) * (1 - xf) + h(xi + 1, yi) * xf) * (1 - yf) + (h(xi, yi + 1) * (1 - xf) + h(xi + 1, yi + 1) * xf) * yf;
  };
  const p = Buffer.alloc(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = 0.5 + (per(x, y, 8) - 0.5) * 0.25 + (per(x, y, 64) - 0.5) * 0.28 + (per(x, y, 256) - 0.5) * 0.3 + (hash(x, y) - 0.5) * 0.3;
    p[y * N + x] = Math.round(clamp(v) * 255);
  }
  await sharp(p, { raw: { width: N, height: N, channels: 1 } }).webp({ quality: 86 }).toFile(`${OUT}/paper.webp`);
}

writeFileSync(`${OUT}/manifest.json`, JSON.stringify({ world: { w: WORLD.world.w, h: WORLD.world.h }, paper: { src: 'paper.webp', size: 1024 }, sprites }, null, 1));
console.log(`${sprites.length} stub sprites in ${OUT}`);
