#!/usr/bin/env node
/** Review sheets: baked images laid on the page paper. node art/craft/look.mjs out.png <tile css width> <dpr> <cols> [--guides] id... */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(fileURLToPath(import.meta.url));
const craft = path.resolve(root, '../../public/craft');
const shop = path.resolve(root, '../../public/shop');
const argv = process.argv.slice(2);
const guides = argv.includes('--guides');
const [out, width, dpr, cols, ...ids] = argv.filter((a) => a !== '--guides');
const cw = Number(width) * Number(dpr), ch = Math.round((cw * 300) / 360);
const W = cw * Number(cols), H = ch * Math.ceil(ids.length / Number(cols));
const tile = await sharp(path.join(shop, `paper${dpr === '2' ? '@2x' : ''}.webp`)).png().toBuffer();
const layers = [{ input: tile, tile: true, left: 0, top: 0 }];
for (const [i, id] of ids.entries()) {
  const input = await sharp(path.join(craft, `${id}${dpr === '2' ? '@2x' : ''}.webp`)).resize(cw, ch).png().toBuffer();
  layers.push({ input, left: (i % Number(cols)) * cw, top: Math.floor(i / Number(cols)) * ch });
}
if (guides) for (let r = 0; r < H / ch; r++) layers.push({ input: { create: { width: W, height: 1, channels: 4, background: { r: 200, g: 0, b: 0, alpha: 1 } } }, left: 0, top: r * ch + Math.round((ch * 182) / 225) });
const base = await sharp({ create: { width: Math.max(W, 1024), height: Math.max(H, 1024), channels: 3, background: '#f1eada' } }).composite(layers).png().toBuffer();
await sharp(base).extract({ left: 0, top: 0, width: W, height: H }).png().toFile(path.join(root, 'review', out));
console.log(path.join(root, 'review', out), `${W}x${H}`);
