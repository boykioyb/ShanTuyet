/**
 * One half (or the whole) of a leaf as a single loaded-brush pull, rasterised in the leaf's own coordinates
 * (s along the spine, v across it), so that the hair tracks and the flying-white always run WITH the stroke.
 * The logic of motifs/tealeaf.mjs, for a leaf twenty times larger on a curved spine.
 */
import { resample } from '../core/geom.mjs';
import { fbm, noise2, smoothstep, clamp, lerp } from '../core/noise.mjs';
import { paperTooth } from '../core/paper.mjs';
import { rng } from '../core/rng.mjs';

/** Spine through `pts` ([x,y][]): arc-length samples plus at(s, d) -> world point d units to the right of travel. */
export function spineOf(pts) {
  const path = resample(pts.map(([x, y]) => ({ x, y })), 0.8), n = path.length;
  const tx = [], ty = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 3)], b = path[Math.min(n - 1, i + 3)], m = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    tx.push((b.x - a.x) / m); ty.push((b.y - a.y) / m);
  }
  const at = (s, d = 0) => {
    const i = Math.round(clamp(s) * (n - 1));
    return [path[i].x - ty[i] * d, path[i].y + tx[i] * d];
  };
  return { path, tx, ty, n, len: (n - 1) * 0.8, at };
}

/** Half-width factor 0..1: the brush lands, swells before the middle, and draws out to a point. */
export const profile = (s, belly = 0.4, point = 1.6) => (s <= 0 || s >= 1 ? 0 : s < belly
  ? Math.pow(Math.sin((s / belly) * Math.PI * 0.5), 0.85)
  : Math.pow(Math.max(0, 1 - Math.pow((s - belly) / (1 - belly), point)), 1.12));

/**
 * @param sheet target; @param sp spineOf(...)
 * @param o hw (half width, world units), side (+1 right of travel, -1 left), from/to (arc range of the spine used),
 *   ink (optical thickness at the landing), end (tone left at the tip, 0..1), dry (0..1 flying white),
 *   lap (how far the half crosses the spine), belly, point, rim (pigment edge), rag, seed.
 */
export function pull(sheet, sp, o) {
  const { hw, side = 1, ink = 1.4, end = 0.4, dry = 0.4, lap = 0.12, lapSoft = 0.07, belly = 0.4, point = 1.6, rim = 0.4, rag = 1, from = 0, to = 1, seed = 1 } = o;
  const R = rng(seed), S = (R() * 1e9) | 0, ppu = sheet.ppu;
  const { path, tx, ty, n } = sp, L = sp.len * (to - from), pad = hw * 1.3 + 4;
  const i0 = Math.round(from * (n - 1)), i1 = Math.round(to * (n - 1));
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let i = i0; i <= i1; i++) { const p = path[i]; bx0 = Math.min(bx0, p.x); by0 = Math.min(by0, p.y); bx1 = Math.max(bx1, p.x); by1 = Math.max(by1, p.y); }
  const x0 = Math.max(0, Math.floor((bx0 - pad) * ppu - sheet.px0)), x1 = Math.min(sheet.W, Math.ceil((bx1 + pad) * ppu - sheet.px0));
  const y0 = Math.max(0, Math.floor((by0 - pad) * ppu - sheet.py0)), y1 = Math.min(sheet.H, Math.ceil((by1 + pad) * ppu - sheet.py0));
  for (let py = y0; py < y1; py++) {
    const wy = (sheet.py0 + py + 0.5) / ppu;
    for (let px = x0; px < x1; px++) {
      const wx = (sheet.px0 + px + 0.5) / ppu;
      let best = i0, bd = Infinity;
      for (let i = i0; i <= i1; i += 4) { const d = (wx - path[i].x) ** 2 + (wy - path[i].y) ** 2; if (d < bd) { bd = d; best = i; } }
      if (bd > (pad + 4) ** 2) continue;
      for (let i = Math.max(i0, best - 3), e = Math.min(i1, best + 3); i <= e; i++) { const d = (wx - path[i].x) ** 2 + (wy - path[i].y) ** 2; if (d < bd) { bd = d; best = i; } }
      const ex = wx - path[best].x, ey = wy - path[best].y;
      const along = ex * tx[best] + ey * ty[best];
      const d = (ey * tx[best] - ex * ty[best]) * side; // + towards this half
      const sL = (best - i0) * 0.8 + along;
      const s = sL / L + (fbm(wx / 9, wy / 9, S + 1, 3) - 0.5) * 0.045 * rag;
      if (s <= 0 || s >= 1) continue;
      const w = Math.max(0.3, hw * profile(s, belly, point));
      const v = d / w;
      const tear = ((fbm(wx / 17, wy / 17, S + 2, 3) - 0.5) * 0.14 + (noise2(wx / 3.2, wy / 3.2, S + 3) - 0.5) * 0.06 * (0.2 + 1.4 * s)) * rag;
      const q = v + tear;
      let cov = smoothstep(1.03, 0.94, q);
      // the inner side of the half: a soft, wandering edge a little across the spine
      cov *= smoothstep(-lap - lapSoft, -lap + lapSoft, v + (noise2(sL / 24, 2.5, S + 4) - 0.5) * 0.16);
      if (cov <= 0) continue;
      // tone lives inside the stroke: wet and heavy where it lands, emptying to the point
      let tone = lerp(1.1, end, smoothstep(0.1, 0.92, s));
      tone += 0.4 * Math.exp(-(((s - 0.14) / 0.13) ** 2) - (((v - 0.4) / 0.6) ** 2));
      tone *= 0.62 + 0.76 * fbm(wx / 24, wy / 24, S + 5, 3);
      // hairs of the brush: long soft striations
      tone *= 0.82 + 0.36 * noise2(sL / 40, d / 2.6, S + 6);
      // pigment dries along the outer edge of the wet end, and in one or two water marks
      tone *= 1 + rim * smoothstep(0.68, 0.93, q) * (1 - smoothstep(0.45, 0.85, s));
      const back = fbm(wx / 20, wy / 20, S + 7, 4);
      tone *= 1 + (0.3 * Math.exp(-(((back - 0.57) / 0.014) ** 2)) - 0.16 * smoothstep(0.575, 0.6, back) * (1 - smoothstep(0.62, 0.7, back))) * (1 - s);
      // flying white: the brush runs dry towards the lift and along the outer flank
      const thr = dry * 0.96 * smoothstep(0.36, 0.95, s) + dry * 0.58 * smoothstep(0.35, 1.0, v) * smoothstep(0.2, 0.62, s);
      if (thr > 0.02) {
        const streak = noise2(sL / 70, d / 2.1, S + 8) * 0.68 + noise2(sL / 18, d / 1.1, S + 9) * 0.2 + paperTooth(wx, wy) * 0.2 - 0.04;
        cov *= 1 - 0.95 * (1 - smoothstep(thr - 0.07, thr + 0.09, streak));
      }
      const g = 1 + (0.5 - paperTooth(wx, wy)) * 0.34 + (noise2(wx / 3, wy / 3, S + 10) - 0.5) * 0.14;
      const val = ink * tone * cov * g;
      if (val <= 0.006) continue;
      const i = py * sheet.W + px, old = sheet.ink[i];
      sheet.ink[i] = Math.max(old, val) + 0.14 * Math.min(old, val);
      sheet.time[i] = 0;
    }
  }
  return sheet;
}
