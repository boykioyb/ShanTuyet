#!/usr/bin/env node
/** Median SEEN colour of each tea surface on flat paper, against its target. node art/shop/colour.mjs */
import { composite } from './flat.mjs';
import { PAPER_RGB, rgb } from './flat.mjs';
import { cup, PPU } from './cup.mjs';
import { LIQUOR } from './pictures.mjs';

const camera = { x: 6990, y: 645, w: 225, h: 165, ppu: PPU };
const hex = (a) => `#${a.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
for (const [k, [target, depth]] of Object.entries(LIQUOR)) {
  const sprites = cup(target, { depth });
  const tea = sprites[3].sheet; // the liquor wash
  const { T, W } = composite(sprites, camera);
  const dx = tea.px0 - camera.x * PPU, dy = tea.py0 - camera.y * PPU, px = [[], [], []];
  const full = 1 - Math.exp(-tea.ink.reduce((m, v) => Math.max(m, v), 0));
  for (let y = 0; y < tea.H; y++) for (let x = 0; x < tea.W; x++) {
    // body of the surface only: where the wash is, away from the reflection, the edge strokes and the ink lines
    if (1 - Math.exp(-tea.ink[y * tea.W + x]) < depth * 0.75) continue;
    const i = ((y + dy) * W + x + dx) * 3;
    for (let c = 0; c < 3; c++) px[c].push(PAPER_RGB[c] * T[i + c]);
  }
  const med = px.map((a) => a.sort((p, q) => p - q)[a.length >> 1]);
  console.log(`${k.padEnd(7)} target ${target}  seen ${hex(med)}  diff ${med.map((v, c) => Math.round(v - rgb(target)[c])).join(',')}  (${px[0].length} px, peak density ${full.toFixed(2)})`);
}
