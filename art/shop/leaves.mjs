/**
 * Dry leaf. Every leaf is painted on its own little sheet and laid onto the heap with a hair of reserved paper
 * around it ("liu bai"), so a pile reads as separate leaves and never turns into one dark lens.
 */
import { sheetAt, mark } from '../motifs/figure.mjs';
import { blur } from '../core/geom.mjs';
import { ctx } from './ctx.mjs';
import { PPU } from './cup.mjs';

export const P = Math.PI;
/** Where the leaf lies in every tea picture: right of the cup, on the same ground line. */
export const HEAP = { x: 7240, y: 786 };
const RECT = { x: 7140, y: 660, w: 220, h: 170 };
export const canvas = () => sheetAt(ctx, RECT, PPU);

/** Lay `src` over `dst`; `gap` (world units) is the paper left around it, `k` how completely it hides what is under. */
export function over(dst, src, { gap = 0.9, k = 0.85 } = {}) {
  const dx = src.px0 - dst.px0, dy = src.py0 - dst.py0;
  if (gap > 0) {
    const cov = new Float32Array(src.W * src.H);
    for (let i = 0; i < cov.length; i++) cov[i] = Math.min(1, src.ink[i] * 2.2);
    const soft = blur(cov, src.W, src.H, gap * src.ppu);
    for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= dst.W || Y >= dst.H) continue;
      dst.ink[Y * dst.W + X] *= 1 - k * Math.min(1, soft[y * src.W + x] * 2.4);
    }
  }
  for (let y = 0; y < src.H; y++) for (let x = 0; x < src.W; x++) {
    const X = x + dx, Y = y + dy, i = y * src.W + x;
    if (src.ink[i] > 0 && X >= 0 && Y >= 0 && X < dst.W && Y < dst.H) dst.deposit(Y * dst.W + X, src.ink[i], 0);
  }
}

/** A small private sheet around a point. */
export const chip = (x, y, r) => sheetAt(ctx, { x: x - r, y: y - r, w: r * 2, h: r * 2 }, PPU);

/**
 * Centre line of one twisted leaf, centred on (x,y): the heading starts at `angle`, turns by `curl` radians over
 * the length and wriggles by `kink`.
 */
export function spine(x, y, angle, len, curl, kink = 0, n = 7) {
  const pts = [[0, 0]];
  for (let i = 1; i < n; i++) {
    const s = (i - 0.5) / (n - 1), h = angle + curl * (s - 0.5) * (0.5 + s) + kink * Math.sin(s * P * 2.3);
    pts.push([pts[i - 1][0] + (Math.cos(h) * len) / (n - 1), pts[i - 1][1] + (Math.sin(h) * len) / (n - 1)]);
  }
  const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
  return pts.map(([px, py]) => [x + px - mx, y + py - my]);
}

export function twist(sheet, pts, width, o = {}) {
  const w = (u) => 0.34 + 0.66 * Math.pow(Math.sin(P * (0.12 + 0.8 * u)), 1.2);
  return mark(ctx, sheet, pts.map(([x, y], i) => [x, y, width * w(i / (pts.length - 1))]), { wet: 0.24, dry: 0.9, wobble: 0.5, load: 0.95, tipIn: 0.8, tipOut: 0.3, ...o });
}

/**
 * Positions for a low mound: back to front, narrowing as it rises.
 * @returns {{x:number,y:number,u:number,h:number,i:number,R:any}[]}
 */
export function mound(n, { x = HEAP.x, y = HEAP.y, rx = 44, ry = 30, seed = 1 } = {}) {
  const R = ctx.rng(seed), out = [];
  for (let i = 0; i < n; i++) {
    const h = Math.pow(R(), 1.5); // 0 on the ground .. 1 at the top
    const u = R.range(-1, 1) * (1 - h * 0.75);
    out.push({ x: x + u * rx, y: y - h * ry + R.range(-3, 3), u, h, i });
  }
  return out.sort((a, b) => b.h - a.h || a.y - b.y);
}
