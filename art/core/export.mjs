/**
 * Density / time -> WebP writers, tiling, 1x downsample, manifest entries.
 *
 * Reveal contract (runtime and preview must match). For global group progress r and a sprite:
 *   local = clamp((r - seq0) / (seq1 - seq0), 0, 1)
 *   e     = local * (1 + soft)
 *   mask  = 1 - smoothstep(e - soft, e, T)          (T = time map sample, 0..1)
 * so the sprite is empty at local=0 and complete at local=1. Visible ink = D * mask.
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { fillNearest } from './geom.mjs';
import { inkDensity } from './sheet.mjs';
import { hash2 } from './rng.mjs';

export const MAX_TILE = 2048;

export function writeGray(file, data, w, h, webp) {
  return sharp(data, { raw: { width: w, height: h, channels: 1 } }).webp({ effort: 4, ...webp }).toFile(file);
}

/** The time map is LOSSLESS: the reveal edge is only ~15 of the 255 levels wide, so the few levels of error
 * of lossy WebP (even q92) show up as square blocks along the advancing front. */
const TIME_WEBP = { lossless: true };

/** Quantise density with +-0.5 LSB dither; true zeros stay zero (no visible sprite rectangles). */
function quantD(d, w, h, seed) {
  const out = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = d[y * w + x] * 255;
      out[y * w + x] = v < 0.5 ? 0 : Math.max(0, Math.min(255, Math.round(v + hash2(x, y, seed) - 0.5)));
    }
  }
  return out;
}

/** Half-size box filter; time is weighted by ink so empty pixels never pollute stroke edges. */
function half(d, t, w, h) {
  const nw = w >> 1, nh = h >> 1;
  const nd = new Float32Array(nw * nh), nt = new Float32Array(nw * nh).fill(Infinity);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      let sd = 0, st = 0, sw = 0;
      for (const i of [2 * y * w + 2 * x, 2 * y * w + 2 * x + 1, (2 * y + 1) * w + 2 * x, (2 * y + 1) * w + 2 * x + 1]) {
        sd += d[i];
        if (t[i] !== Infinity) { const k = d[i] + 0.002; st += t[i] * k; sw += k; }
      }
      nd[y * nw + x] = sd / 4;
      if (sw > 0) nt[y * nw + x] = st / sw;
    }
  }
  return { d: nd, t: nt, w: nw, h: nh };
}

function quantT(t, w, h) {
  const tt = Float32Array.from(t);
  fillNearest(tt, w, h, 6); // guard band against bilinear / lossy bleed of the 255 background
  const out = Buffer.alloc(w * h, 255);
  for (let i = 0; i < out.length; i++) {
    // no dither: the paper-grain jitter added in Sheet.finish already breaks up the 255-level steps
    if (tt[i] !== Infinity) out[i] = Math.max(0, Math.min(254, Math.round(tt[i] * 254)));
  }
  return out;
}

/**
 * Finish + trim the sprite's sheet and write its files (tiling if wider than 2048px).
 * @returns {Promise<object[]>} manifest entries.
 */
export async function exportSprite(sprite, outDir, layers) {
  const { id, group, layer, tint, sheet, seq = [0, 1], soft = 0.06, pivot, sway, finish, blend } = sprite;
  sheet.finish(finish).trim();
  mkdirSync(path.join(outDir, '2x'), { recursive: true });
  mkdirSync(path.join(outDir, '1x'), { recursive: true });
  const D = new Float32Array(sheet.W * sheet.H);
  for (let i = 0; i < D.length; i++) D[i] = inkDensity(sheet.ink[i]);
  const z = sprite.z ?? layers[layer]?.z ?? 0;
  const tiles = Math.ceil(sheet.W / MAX_TILE);
  const tileW = Math.ceil(sheet.W / tiles / 4) * 4;
  const entries = [];
  for (let k = 0; k < tiles; k++) {
    const x0 = k * tileW, w = Math.min(tileW, sheet.W - x0), h = sheet.H;
    const d = new Float32Array(w * h), t = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      d.set(D.subarray(y * sheet.W + x0, y * sheet.W + x0 + w), y * w);
      t.set(sheet.time.subarray(y * sheet.W + x0, y * sheet.W + x0 + w), y * w);
    }
    const tid = tiles > 1 ? `${id}~${k}` : id;
    const full = { d, t, w, h }, h1 = half(d, t, w, h), h2 = half(h1.d, h1.t, h1.w, h1.h);
    const save = (dir, dm, tm, seed) => Promise.all([
      writeGray(path.join(outDir, dir, `${tid}.d.webp`), quantD(dm.d, dm.w, dm.h, seed), dm.w, dm.h, { quality: 90 }),
      writeGray(path.join(outDir, dir, `${tid}.t.webp`), quantT(tm.t, tm.w, tm.h), tm.w, tm.h, TIME_WEBP),
    ]);
    await save('2x', full, h1, 1);
    await save('1x', h1, h2, 2);
    const e = {
      id: tid, group, layer, z,
      x: (sheet.px0 + x0) / sheet.ppu, y: sheet.py0 / sheet.ppu, w: w / sheet.ppu, h: h / sheet.ppu,
      d: `${tid}.d.webp`, t: `${tid}.t.webp`, dw: w, dh: h,
      tint: tint ?? 'ink', seq, soft,
    };
    if (pivot) e.pivot = pivot;
    if (sway) e.sway = sway;
    if (blend) e.blend = blend; // 'knock' = paints bare PAPER over whatever is behind (occlusion)
    if (tiles > 1 || sheet.seam) e.seam = true;
    entries.push(e);
  }
  return entries;
}
