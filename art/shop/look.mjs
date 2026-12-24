#!/usr/bin/env node
/** Review sheets: baked images laid on the paper tile. node art/shop/look.mjs out.png 1|2 cols id... */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(fileURLToPath(import.meta.url));
const shop = path.resolve(root, '../../public/shop');
const [out, k, cols, ...ids] = process.argv.slice(2);
const sfx = k === '2' ? '@2x' : '';
const metas = [];
for (const id of ids) metas.push({ f: path.join(shop, `${id}${sfx}.webp`), ...(await sharp(path.join(shop, `${id}${sfx}.webp`)).metadata()) });
const cw = Math.max(...metas.map((m) => m.width)), ch = Math.max(...metas.map((m) => m.height));
const W = cw * Number(cols), H = ch * Math.ceil(ids.length / Number(cols));
const tile = await sharp(path.join(shop, `paper${sfx}.webp`)).png().toBuffer();
const ts = (await sharp(tile).metadata()).width;
const layers = [];
for (let y = 0; y < H; y += ts) for (let x = 0; x < W; x += ts) layers.push({ input: await sharp(tile).extract({ left: 0, top: 0, width: Math.min(ts, W - x), height: Math.min(ts, H - y) }).png().toBuffer(), left: x, top: y });
metas.forEach((m, i) => layers.push({ input: m.f, left: (i % Number(cols)) * cw, top: Math.floor(i / Number(cols)) * ch }));
await sharp({ create: { width: W, height: H, channels: 3, background: '#fff' } }).composite(layers).png().toFile(path.resolve(root, 'review', out));
console.log(path.resolve(root, 'review', out), `${W}x${H}`);
