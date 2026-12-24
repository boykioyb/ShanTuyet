// node sheet.mjs out.jpg cols cellW file1 file2 ...
import sharp from 'sharp';
const [out, cols, cellW, ...files] = process.argv.slice(2);
const C = +cols, W = +cellW;
const imgs = [];
for (const f of files) { const b = await sharp(f).resize({ width: W }).toBuffer({ resolveWithObject: true }); imgs.push(b); }
const H = Math.max(...imgs.map((i) => i.info.height));
const rows = Math.ceil(imgs.length / C);
await sharp({ create: { width: C * W + (C - 1) * 6, height: rows * H + (rows - 1) * 6, channels: 3, background: '#777' } })
  .composite(imgs.map((im, i) => ({ input: im.data, left: (i % C) * (W + 6), top: Math.floor(i / C) * (H + 6) })))
  .jpeg({ quality: 84 }).toFile(out);
console.log(out);
