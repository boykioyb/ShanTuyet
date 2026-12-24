#!/usr/bin/env node
/**
 * Proof that the flat images sit on the page paper like the engine composite: headless Chromium, the CSS the page
 * uses, DPR 1 and 2, compared pixel by pixel with  decoded paper tile x engine transmittance.
 *   node art/shop/proof.mjs
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { composite, resample } from './flat.mjs';
import { REGISTRY } from './pictures.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const shop = path.resolve(root, '../../public/shop');
const u = (f) => pathToFileURL(path.join(shop, f)).href;
const ids = ['tea-luc', 'tea-quyt'];
const pics = ids.map((id) => REGISTRY.find((p) => p.id === id));
const html = path.join(root, 'review/proof.html');
writeFileSync(html, `<!doctype html><meta charset="utf-8"><style>
html{background-color:#f1eada;background-image:url(${u('paper.webp')});background-image:image-set(url(${u('paper.webp')}) 1x,url(${u('paper@2x.webp')}) 2x);background-size:512px 512px}
body{margin:0;display:flex;width:1280px;height:520px}img{display:block}
</style>${pics.map((p) => `<img src="${u(`${p.id}.webp`)}" srcset="${u(`${p.id}.webp`)} 1x, ${u(`${p.id}@2x.webp`)} 2x" width="${p.w}" height="${p.h}" alt="">`).join('')}`);

const raw = async (f) => (await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true }));
const browser = await chromium.launch();
const full = pics.map((p) => { const { camera, sprites } = p.paint(); return composite(sprites, camera); });
for (const dpr of [1, 2]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 520 }, deviceScaleFactor: dpr });
  await page.goto(pathToFileURL(html).href, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  const shot = path.join(root, `review/proof-${dpr}x.png`);
  await page.screenshot({ path: shot });
  await page.close();
  const got = await raw(shot);
  const tile = await raw(path.join(shop, `paper${dpr === 2 ? '@2x' : ''}.webp`));
  const W = 1280 * dpr, TS = tile.info.width;
  let emptyMax = 0, emptyN = 0, inkSum = 0, inkMax = 0, inkN = 0;
  const hist = new Array(256).fill(0);
  for (let k = 0; k < pics.length; k++) {
    const p = pics[k], w = p.w * dpr, h = p.h * dpr;
    const eng = resample(full[k], w, h);
    const a = await sharp(path.join(shop, `${p.id}${dpr === 2 ? '@2x' : ''}.webp`)).ensureAlpha().raw().toBuffer();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x + k * w, o = (y * W + X) * got.info.channels, b = ((y % TS) * TS + (X % TS)) * 3, i = y * w + x;
      const empty = Math.min(eng.T[i * 3], eng.T[i * 3 + 1], eng.T[i * 3 + 2]) >= 1 - 0.5 / 255; // bare by the ENGINE's account
      for (let c = 0; c < 3; c++) {
        const paper = tile.data[b + c];
        const d = Math.abs(got.data[o + c] - (empty ? paper : paper * eng.T[i * 3 + c]));
        if (empty) { emptyMax = Math.max(emptyMax, d); emptyN++; } else { inkSum += d; inkN++; inkMax = Math.max(inkMax, d); hist[Math.round(d)]++; }
      }
    }
  }
  let acc = 0, p99 = 0;
  for (; p99 < 255 && acc < inkN * 0.99; p99++) acc += hist[p99];
  console.log(`DPR ${dpr}: empty max diff ${emptyMax.toFixed(2)}/255 (${emptyN / 3} px) | inked mean ${(inkSum / inkN).toFixed(2)}/255, p99 ${p99}, max ${inkMax.toFixed(1)} (${inkN / 3} px)`);
}
await browser.close();
