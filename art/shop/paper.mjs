#!/usr/bin/env node
/** The page background: the engine's own dó paper (core/paper.mjs) with the home page's grain strength. node art/shop/paper.mjs */
import { mkdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { paperTile } from '../core/paper.mjs';
import { blur } from '../core/geom.mjs';
import { PAPER_RGB } from './flat.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(root, '../../public/shop');
const review = path.join(root, 'review');
mkdirSync(out, { recursive: true });
mkdirSync(review, { recursive: true });

const N = 1024, GRAIN = 0.35;
const src = paperTile();
// A page shows many repeats side by side, so take out the broad mottling that would betray the period
// (periodic high-pass: blur a 3x3 wrap of the tile) and keep tooth and fibres.
const P = 192, M = N + P * 2, wrap = new Float32Array(M * M);
for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) wrap[y * M + x] = src[((y - P + N) % N) * N + ((x - P + N) % N)];
const low = blur(wrap, M, M, 28);
const v = new Float32Array(N * N);
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const d = src[y * N + x] - 0.5 - 0.95 * (low[(y + P) * M + x + P] - 0.5);
  v[y * N + x] = 0.5 + Math.tanh(d / 0.13) * 0.13; // no single fibre loud enough to be counted twice
}
const rgbOf = (field, w) => {
  const b = Buffer.alloc(w * w * 3);
  for (let i = 0; i < w * w; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = Math.max(0, Math.min(255, Math.round(PAPER_RGB[c] * (1 + (field[i] - 0.5) * GRAIN))));
  return b;
};
const h = new Float32Array((N / 2) ** 2);
for (let y = 0; y < N / 2; y++) for (let x = 0; x < N / 2; x++) h[y * (N / 2) + x] = (v[2 * y * N + 2 * x] + v[2 * y * N + 2 * x + 1] + v[(2 * y + 1) * N + 2 * x] + v[(2 * y + 1) * N + 2 * x + 1]) / 4;
for (const [name, field, w] of [['paper.webp', h, N / 2], ['paper@2x.webp', v, N]]) {
  const f = path.join(out, name);
  await sharp(rgbOf(field, w), { raw: { width: w, height: w, channels: 3 } }).webp({ quality: 86, effort: 6, smartSubsample: true }).toFile(f);
  const st = await sharp(f).stats();
  const avg = st.channels.map((c) => Math.round(c.mean));
  console.log(name, `${w}px`, `${(statSync(f).size / 1000).toFixed(1)} kB`, 'average', `#${avg.map((c) => c.toString(16).padStart(2, '0')).join('')}`, 'min/max', st.channels[1].min, st.channels[1].max);
}
const one = await sharp(path.join(out, 'paper.webp')).png().toBuffer();
const tiled = [];
for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) tiled.push({ input: one, left: i * 512, top: j * 512 });
await sharp({ create: { width: 3072, height: 2048, channels: 3, background: '#000' } }).composite(tiled).png().toFile(path.join(review, 'paper-tiled-6x4.png'));
