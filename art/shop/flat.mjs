/**
 * Flat exporter: composites painter sprites exactly as art/preview.mjs does (multiply, plus `knock`), with the paper
 * factored out as a per-channel transmittance T (1 = bare paper), then encodes T as a straight-alpha image:
 *   a = 1 - min(T)        C = paper * (T - (1 - a)) / a
 * so that  C*a + paper*(1-a) = paper*T,  and a == 0 (exactly invisible) wherever nothing was painted.
 */
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { PALETTE } from '../world.mjs';

export const rgb = (c) => {
  const h = (PALETTE[c] ?? c).slice(1);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
};
export const PAPER_RGB = rgb('paper');

/** @param camera {x,y,w,h,ppu} world rect of the picture. @returns {{T:Float32Array,W:number,H:number}} */
export function composite(sprites, camera) {
  const { ppu } = camera;
  const ox = Math.round(camera.x * ppu), oy = Math.round(camera.y * ppu);
  const W = Math.round(camera.w * ppu), H = Math.round(camera.h * ppu);
  const T = new Float32Array(W * H * 3).fill(1);
  for (const s of sprites) {
    const { sheet } = s;
    if (sheet.ppu !== ppu) throw new Error('sheet ppu differs from camera ppu');
    const tint = rgb(s.tint ?? 'ink').map((c) => c / 255);
    const dx = sheet.px0 - ox, dy = sheet.py0 - oy;
    for (let y = Math.max(0, -dy); y < sheet.H && y + dy < H; y++) {
      for (let x = Math.max(0, -dx); x < sheet.W && x + dx < W; x++) {
        const ink = sheet.ink[y * sheet.W + x];
        if (ink <= 0) continue;
        const D = 1 - Math.exp(-ink), o = ((y + dy) * W + x + dx) * 3;
        if (s.blend === 'knock') for (let c = 0; c < 3; c++) T[o + c] += (1 - T[o + c]) * D;
        else for (let c = 0; c < 3; c++) T[o + c] *= 1 + (tint[c] - 1) * D;
      }
    }
  }
  return { T, W, H };
}

/** Exact area-average resampling (downscale only). */
export function resample({ T, W, H }, nw, nh) {
  const axis = (n, N) => Array.from({ length: n }, (_, i) => {
    const a = (i * N) / n, b = ((i + 1) * N) / n, out = [];
    for (let j = Math.floor(a); j < Math.ceil(b) && j < N; j++) out.push([j, (Math.min(b, j + 1) - Math.max(a, j)) / (b - a)]);
    return out;
  });
  const ax = axis(nw, W), ay = axis(nh, H);
  const mid = new Float32Array(nw * H * 3), out = new Float32Array(nw * nh * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < nw; x++) for (const [j, k] of ax[x]) for (let c = 0; c < 3; c++) mid[(y * nw + x) * 3 + c] += T[(y * W + j) * 3 + c] * k;
  for (let y = 0; y < nh; y++) for (const [j, k] of ay[y]) for (let x = 0; x < nw * 3; x++) out[y * nw * 3 + x] += mid[j * nw * 3 + x] * k;
  return { T: out, W: nw, H: nh };
}

export function toRGBA({ T, W, H }) {
  const out = Buffer.alloc(W * H * 4);
  const ink = rgb('ink');
  for (let i = 0; i < W * H; i++) {
    const a = 1 - Math.min(T[i * 3], T[i * 3 + 1], T[i * 3 + 2]);
    const A = Math.round(a * 255);
    if (a * 255 < 0.9 || A === 0) { out[i * 4] = ink[0]; out[i * 4 + 1] = ink[1]; out[i * 4 + 2] = ink[2]; continue; }
    for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.max(0, Math.min(255, Math.round((PAPER_RGB[c] * (T[i * 3 + c] - (1 - a))) / a)));
    out[i * 4 + 3] = A;
  }
  return out;
}

/** Ink must never touch the frame: the outer `m` fraction of the picture has to be fully transparent. */
export function edgeInk(rgba, W, H, m = 0.035) {
  const mx = Math.round(W * m), my = Math.round(H * m);
  let worst = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < mx || y < my || x >= W - mx || y >= H - my) worst = Math.max(worst, rgba[y * W * 4 + x * 4 + 3]);
  return worst;
}

export async function writeFlat(file, img, { budget }) {
  const rgba = toRGBA(img);
  let buf, q = 90, aq = 100;
  for (;;) {
    buf = await sharp(rgba, { raw: { width: img.W, height: img.H, channels: 4 } }).webp({ quality: q, alphaQuality: aq, effort: 6, smartSubsample: true }).toBuffer();
    if (buf.length <= budget) break;
    if (q > 80) q -= 5; else if (aq > 70) aq -= 10; else break;
  }
  writeFileSync(file, buf);
  return { bytes: buf.length, q, aq, edge: edgeInk(rgba, img.W, img.H) };
}
