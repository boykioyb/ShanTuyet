/**
 * Sheet: the paint surface of one sprite.
 *
 * Two buffers: `ink` (accumulated optical thickness; final density D = 1 - exp(-ink), Beer-Lambert) and
 * `time` (when the pixel was FIRST painted; the runtime reveals pixels in this order).
 *
 * IMPORTANT for painters - time is the MINIMUM over all deposits. If you lay a wash at t=0.1 and then draw a
 * line on top at t=0.8, the line appears together with the wash. Therefore either
 *   (a) paint lines first and washes later inside one sheet, or
 *   (b) put them in separate sprites with different `seq` (preferred: wash sprite, line sprite, ...).
 * Compositing is multiply, so nothing occludes: use `sheet.mask()` to remove ink that should be hidden
 * behind another form (far ridge behind near ridge, branch behind trunk). One sprite has one tint.
 */
import { blur, fillNearest } from './geom.mjs';
import { paperTooth } from './paper.mjs';

export const inkDensity = (ink) => 1 - Math.exp(-ink);

export class Sheet {
  /**
   * @param {{x:number,y:number,w:number,h:number,ppu:number,seam?:boolean,name?:string}} o
   *   world rect (expanded to a 4px grid) and pixels per world unit. `seam:true` allows ink on the border.
   */
  constructor({ x, y, w, h, ppu, seam = false, name = '' }) {
    this.ppu = ppu;
    this.seam = seam;
    this.name = name;
    this.px0 = Math.floor((x * ppu) / 4) * 4;
    this.py0 = Math.floor((y * ppu) / 4) * 4;
    this.W = Math.ceil(((x + w) * ppu - this.px0) / 4) * 4;
    this.H = Math.ceil(((y + h) * ppu - this.py0) / 4) * 4;
    this.ink = new Float32Array(this.W * this.H);
    this.time = new Float32Array(this.W * this.H).fill(Infinity);
    this.finished = false;
  }

  get x() { return this.px0 / this.ppu; }
  get y() { return this.py0 / this.ppu; }
  get w() { return this.W / this.ppu; }
  get h() { return this.H / this.ppu; }

  /** Deposit optical thickness `a` at pixel index i at time t. */
  deposit(i, a, t) {
    this.ink[i] += a;
    if (a > 0.004 && t < this.time[i]) this.time[i] = t;
  }

  /** Merge a tile {ink,time,w,h,ox,oy} (ox/oy = pixel offset in this sheet). */
  merge(tile) {
    const { ink, time, w, h, ox, oy } = tile;
    for (let y = Math.max(0, -oy); y < h && y + oy < this.H; y++) {
      for (let x = Math.max(0, -ox); x < w && x + ox < this.W; x++) {
        const a = ink[y * w + x];
        if (a > 0.0005) this.deposit((y + oy) * this.W + x + ox, a, time[y * w + x]);
      }
    }
  }

  /**
   * Multiply ink by fn(worldX, worldY) in [0,1]; use it for occlusion and soft dissolves.
   * Occlusion is baked in, so reveal the occluder no later than the occluded sprite (`seq`), otherwise
   * the hidden area shows as a bite out of the far form while the near one is still unpainted.
   */
  mask(fn) {
    for (let y = 0; y < this.H; y++) {
      for (let x = 0; x < this.W; x++) {
        const i = y * this.W + x;
        if (this.ink[i] <= 0) continue;
        this.ink[i] *= fn((this.px0 + x + 0.5) / this.ppu, (this.py0 + y + 0.5) / this.ppu);
        if (this.ink[i] < 0.004) { this.ink[i] = 0; this.time[i] = Infinity; }
      }
    }
    return this;
  }

  /**
   * Seal the sheet: optional global edge darkening, time-map cleanup, normalisation of times to 0..1.
   * @param {{edge?:number, edgeRadius?:number, keepTime?:boolean}} [o] edgeRadius in world units;
   *   keepTime:true keeps the painter's absolute times (no remap).
   */
  finish({ edge = 0, edgeRadius = 3, keepTime = false } = {}) {
    if (this.finished) return this;
    const { W, H, ink, time } = this;
    if (edge > 0) {
      const b = blur(ink, W, H, edgeRadius * this.ppu);
      for (let i = 0; i < ink.length; i++) ink[i] += edge * Math.max(0, ink[i] - b[i]);
    }
    fillNearest(time, W, H, 24);
    const tw = new Float32Array(W * H), wt = new Float32Array(W * H);
    for (let i = 0; i < ink.length; i++) {
      if (ink[i] > 0.0005 && time[i] !== Infinity) {
        const k = Math.min(1, ink[i] * 8);
        wt[i] = k; tw[i] = time[i] * k;
      }
    }
    const bt = blur(tw, W, H, 1.0), bw = blur(wt, W, H, 1.0);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < ink.length; i++) {
      if (wt[i] > 0 && bw[i] > 1e-6) {
        time[i] = bt[i] / bw[i];
        if (ink[i] > 0.02) { if (time[i] < lo) lo = time[i]; if (time[i] > hi) hi = time[i]; }
      } else time[i] = Infinity;
    }
    if (!keepTime && hi > lo) {
      const k = 1 / (hi - lo);
      for (let i = 0; i < ink.length; i++) {
        if (time[i] !== Infinity) time[i] = Math.max(0, Math.min(1, (time[i] - lo) * k));
      }
    }
    // The reveal front creeps along the paper grain instead of advancing as a straight fade, which also
    // hides the 8-bit steps of the time map. Skipped when the painter owns the absolute times.
    if (!keepTime) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const i = y * W + x;
          if (time[i] === Infinity) continue;
          const wx = (this.px0 + x) / this.ppu, wy = (this.py0 + y) / this.ppu;
          const n = paperTooth(wx * 0.3, wy * 0.3) * 0.65 + paperTooth(wx * 0.9 + 31, wy * 0.9 + 7) * 0.35;
          time[i] = Math.max(0, Math.min(1, time[i] + (n - 0.5) * 0.045));
        }
      }
    }
    this.finished = true;
    return this;
  }

  /** True if visible ink touches the sheet border (a hard cut). */
  touchesBorder() {
    const { W, H, ink } = this;
    for (let x = 0; x < W; x++) if (ink[x] > 0.02 || ink[(H - 1) * W + x] > 0.02) return true;
    for (let y = 0; y < H; y++) if (ink[y * W] > 0.02 || ink[y * W + W - 1] > 0.02) return true;
    return false;
  }

  /** Crop to the non-empty bbox + 8px, snapped to the 4px grid. Updates the world rect. */
  trim() {
    const { W, H, ink } = this;
    if (!this.seam && this.touchesBorder()) console.warn(`  ! sheet "${this.name}" has ink on its border (hard cut)`);
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (ink[y * W + x] > 0.004) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = 3; y1 = 3; }
    x0 = Math.max(0, Math.floor((x0 - 8) / 4) * 4); y0 = Math.max(0, Math.floor((y0 - 8) / 4) * 4);
    x1 = Math.min(W, Math.ceil((x1 + 9) / 4) * 4); y1 = Math.min(H, Math.ceil((y1 + 9) / 4) * 4);
    const w = x1 - x0, h = y1 - y0;
    const ni = new Float32Array(w * h), nt = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      ni.set(ink.subarray((y + y0) * W + x0, (y + y0) * W + x1), y * w);
      nt.set(this.time.subarray((y + y0) * W + x0, (y + y0) * W + x1), y * w);
    }
    Object.assign(this, { ink: ni, time: nt, W: w, H: h, px0: this.px0 + x0, py0: this.py0 + y0 });
    return this;
  }
}
