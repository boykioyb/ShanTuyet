#!/usr/bin/env node
/** node art/ui/bake.mjs --proof && node art/ui/proof.mjs  ->  review/seeds-1x.png and -2x.png: every seed on the page paper, lettered. */
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { SHAPES } from './strokes.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const review = path.join(root, 'review');
const pub = path.resolve(root, '../../public');
const u = (f) => pathToFileURL(f).href;
const font = u(path.resolve(root, '../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-vietnamese-500-normal.woff2'));
const latin = u(path.resolve(root, '../../node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-normal.woff2'));

const names = readdirSync(review).filter((f) => /-s\d+\.webp$/.test(f)).map((f) => f.slice(0, -5)).sort();
const cell = (n) => {
  const [id, shape, seed] = n.split('-');
  const [w, h] = SHAPES[shape];
  return `<figure><div style="width:${w}px;height:${h}px;line-height:${h}px;font-size:${shape === 'wide' ? 22 : 18}px;color:${id === 'ink' ? '#F1EADB' : '#1B1A17'};background:image-set(url(${n}.webp) 1x,url(${n}@2x.webp) 2x) 0 0/100% 100%">${id === 'ink' ? 'Ghé cửa hàng' : 'Nghề trà'}</div><figcaption>${n}</figcaption></figure>`;
};
const html = path.join(review, 'seeds.html');
writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:C;src:url(${latin})}@font-face{font-family:C;src:url(${font});unicode-range:U+0102-0103,U+0110-0111,U+1EA0-1EF9,U+0300-0309,U+0323,U+1A0-1A1,U+1AF-1B0}
body{margin:0;padding:16px;width:868px;display:flex;flex-wrap:wrap;gap:16px;background:#f1eada url(${u(path.join(pub, 'shop/paper.webp'))}) 0 0/512px;font-family:C;text-align:center}
figure{margin:0;width:272px}figcaption{font:11px monospace;color:#727c7d}</style>${names.map(cell).join('')}`);

const browser = await chromium.launch();
for (const dpr of [1, 2]) {
  const page = await browser.newPage({ viewport: { width: 900, height: 200 }, deviceScaleFactor: dpr });
  await page.goto(u(html), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(review, `seeds-${dpr}x.png`);
  await page.screenshot({ path: file, fullPage: true });
  console.log(file);
  await page.close();
}
await browser.close();
rmSync(html);
for (const f of readdirSync(review)) if (f.endsWith('.webp')) rmSync(path.join(review, f));
