#!/usr/bin/env node
/**
 * CPU compositor mirroring the runtime.
 *   node preview.mjs [--group test] [--crop x,y,w,h] [--scale px/unit] [--reveal 0..1] [--sheet] [--out f.png]
 * The paper tile is world anchored at 2 texels per unit.
 */
import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { PALETTE } from './world.mjs';
import { smoothstep, clamp } from './core/noise.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const art = path.resolve(root, '../public/art');
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : d);

const manifest = JSON.parse(readFileSync(path.join(art, 'manifest.json'), 'utf8'));
const group = opt('group', '');
const sprites = manifest.sprites.filter((s) => s.group.startsWith(group)).sort((a, b) => a.z - b.z);
if (!sprites.length) throw new Error(`no sprites for group "${group}"`);

let crop;
if (args.includes('--crop')) {
  const [x, y, w, h] = opt('crop').split(',').map(Number);
  crop = { x, y, w, h };
} else {
  const x = Math.min(...sprites.map((s) => s.x)) - 30, y = Math.min(...sprites.map((s) => s.y)) - 30;
  crop = { x, y, w: Math.max(...sprites.map((s) => s.x + s.w)) + 30 - x, h: Math.max(...sprites.map((s) => s.y + s.h)) + 30 - y };
}
const scale = Number(opt('scale', 1));
const W = Math.round(crop.w * scale), H = Math.round(crop.h * scale);

const load = async (f) => {
  const { data, info } = await sharp(f).extractChannel(0).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};
const hex = (c) => {
  const h = (PALETTE[c] ?? c).slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
const sample = (img, u, v) => { // u,v in 0..1, clamped bilinear
  const x = clamp(u * img.w - 0.5, 0, img.w - 1), y = clamp(v * img.h - 0.5, 0, img.h - 1);
  const x0 = x | 0, y0 = y | 0, x1 = Math.min(img.w - 1, x0 + 1), y1 = Math.min(img.h - 1, y0 + 1), fx = x - x0, fy = y - y0;
  const d = img.data, a = d[y0 * img.w + x0] * (1 - fx) + d[y0 * img.w + x1] * fx;
  const b = d[y1 * img.w + x0] * (1 - fx) + d[y1 * img.w + x1] * fx;
  return (a * (1 - fy) + b * fy) / 255;
};

const loaded = [];
for (const s of sprites) loaded.push({ s, d: await load(path.join(art, '2x', s.d)), t: await load(path.join(art, '2x', s.t)) });
const paper = await load(path.join(art, manifest.paper.src));
const tile = (x, y) => {
  const u = (((Math.floor(x * 2) % 1024) + 1024) % 1024), v = (((Math.floor(y * 2) % 1024) + 1024) % 1024);
  return paper.data[v * 1024 + u] / 255;
};

function render(reveal) {
  const img = new Float32Array(W * H * 3);
  const base = hex('paper');
  for (let i = 0; i < W * H; i++) img.set(base, i * 3);
  for (const { s, d, t } of loaded) {
    const tint = hex(s.tint).map((c) => c / 255);
    const local = reveal === null ? 1 : clamp((reveal - s.seq[0]) / (s.seq[1] - s.seq[0] || 1e-6));
    if (local <= 0) continue;
    const e = local * (1 + s.soft);
    const taps = Math.max(1, Math.min(4, Math.round(s.dw / s.w / scale)));
    const x0 = Math.max(0, Math.floor((s.x - crop.x) * scale)), x1 = Math.min(W, Math.ceil((s.x + s.w - crop.x) * scale));
    const y0 = Math.max(0, Math.floor((s.y - crop.y) * scale)), y1 = Math.min(H, Math.ceil((s.y + s.h - crop.y) * scale));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        let a = 0;
        for (let j = 0; j < taps; j++) {
          for (let i = 0; i < taps; i++) {
            const u = (crop.x + (x + (i + 0.5) / taps) / scale - s.x) / s.w, v = (crop.y + (y + (j + 0.5) / taps) / scale - s.y) / s.h;
            if (u < 0 || v < 0 || u > 1 || v > 1) continue;
            const D = sample(d, u, v);
            if (D <= 0) continue;
            a += reveal === null || local >= 1 ? D : D * (1 - smoothstep(e - s.soft, e, sample(t, u, v)));
          }
        }
        if (a <= 0) continue;
        a /= taps * taps;
        const o = (y * W + x) * 3;
        if (s.blend === 'knock') for (let c = 0; c < 3; c++) img[o + c] += (base[c] - img[o + c]) * Math.min(1, a);
        else for (let c = 0; c < 3; c++) img[o + c] *= 1 + (tint[c] - 1) * a;
      }
    }
  }
  const out = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const wx = crop.x + (x + 0.5) / scale, wy = crop.y + (y + 0.5) / scale;
      const ex = (x / W - 0.5) * 2, ey = (y / H - 0.5) * 2;
      const k = (1 + (tile(wx, wy) - 0.5) * 0.35) * (1 - 0.06 * smoothstep(0.55, 1.35, Math.hypot(ex, ey)));
      const o = (y * W + x) * 3;
      for (let c = 0; c < 3; c++) out[o + c] = clamp(Math.round(img[o + c] * k), 0, 255);
    }
  }
  return out;
}

const file = path.resolve(opt('out', path.join(root, 'review/preview.png')));
mkdirSync(path.dirname(file), { recursive: true });
if (args.includes('--sheet')) {
  const parts = [0.25, 0.5, 0.75, 1].map((r, i) => ({ input: render(r), raw: { width: W, height: H, channels: 3 }, left: (i % 2) * (W + 8), top: Math.floor(i / 2) * (H + 8) }));
  await sharp({ create: { width: W * 2 + 8, height: H * 2 + 8, channels: 3, background: '#8a8478' } }).composite(parts).png().toFile(file);
} else {
  const r = args.includes('--reveal') ? Number(opt('reveal')) : null;
  await sharp(render(r), { raw: { width: W, height: H, channels: 3 } }).png().toFile(file);
}
console.log(file, `${args.includes('--sheet') ? W * 2 + 8 : W}x${args.includes('--sheet') ? H * 2 + 8 : H}`);
