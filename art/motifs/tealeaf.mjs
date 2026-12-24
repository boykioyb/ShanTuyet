/**
 * A tea leaf in ink is ONE press-and-lift of a loaded brush: blunt, dark and wet where it lands, paler and
 * drier where it lifts, ragged all round. Rasterised here (not with `stroke`) because neighbouring leaves
 * must fuse wet-into-wet: ink is combined by "darkest wins, plus a little", never summed into lenses.
 */
import { fbm, noise2, smoothstep, clamp, lerp } from '../core/noise.mjs';
import { paperTooth } from '../core/paper.mjs';
import { rng } from '../core/rng.mjs';

/**
 * @param {import('../core/sheet.mjs').Sheet} sheet
 * @param {object} o x,y (where the brush lands), angle, len, wid, ink (optical thickness at the landing;
 *   0.2 pale .. 3.5 burnt black), bend, dry (0 wet .. 1 broken), rib (bare-paper midrib), soft (0 crisp ..
 *   1 wet-in-wet blur), t, dur, seed.
 */
export function leaf(sheet, o) {
  const { x, y, angle, len, wid = len * 0.42, ink = 1, t = 0, dur = 0.08, seed = 1, rib = false, soft = 0 } = o;
  const R = rng(seed), S = (R() * 1e9) | 0, ppu = sheet.ppu;
  const bend = o.bend ?? R.range(-0.14, 0.14);
  const dry = o.dry ?? R.range(0.1, 0.55);
  const belly = R.range(0.34, 0.48);
  const skew = R.range(-0.12, 0.12); // one flank fuller than the other
  const c = Math.cos(angle), s = Math.sin(angle);
  const m = wid + 4 + soft * wid;
  const xs = [x - c * 2, x + c * (len + 2)], ys = [y - s * 2, y + s * (len + 2)];
  const x0 = Math.max(0, Math.floor((Math.min(...xs) - m) * ppu - sheet.px0)), x1 = Math.min(sheet.W, Math.ceil((Math.max(...xs) + m) * ppu - sheet.px0));
  const y0 = Math.max(0, Math.floor((Math.min(...ys) - m) * ppu - sheet.py0)), y1 = Math.min(sheet.H, Math.ceil((Math.max(...ys) + m) * ppu - sheet.py0));
  const aa = 0.8 / Math.max(1, (wid / 2) * ppu);

  for (let py = y0; py < y1; py++) {
    const wy = (sheet.py0 + py + 0.5) / ppu;
    for (let px = x0; px < x1; px++) {
      const wx = (sheet.px0 + px + 0.5) / ppu;
      const dx = wx - x, dy = wy - y;
      const a0 = (dx * c + dy * s) / len;
      if (a0 < -0.12 || a0 > 1.14) continue;
      const a = a0 + (fbm(wx / 4, wy / 4, S + 1, 3) - 0.5) * 0.07; // ragged ends
      if (a <= 0 || a >= 1) continue;
      const b = dy * c - dx * s - bend * len * Math.sin(Math.PI * clamp(a));
      // round heel where the brush lands, long drawn-out point where it leaves
      const u = (a - belly) / (1 - belly);
      const prof = a < belly
        ? Math.pow(Math.sin((a / belly) * Math.PI * 0.5), 0.62)
        : 0.03 + 0.97 * Math.pow(Math.max(0, 1 - Math.pow(u, 1.55)), 1.12);
      const hw = Math.max(0.25, (wid / 2) * prof * (1 + (b > 0 ? skew : -skew)));
      const rag = (fbm(wx / 6, wy / 6, S + 2, 3) - 0.5) * 0.46 + (noise2(wx / 1.3, wy / 1.3, S + 3) - 0.5) * 0.13;
      const q = Math.abs(b) / hw + rag * (1 - soft * 0.5);
      let v = smoothstep(1.06 + aa + soft * 0.5, 0.86 - aa - soft * 0.6, q);
      if (v <= 0) continue;

      // tone: heavy landing, emptying brush
      let tone = lerp(1.12, 0.36, smoothstep(0.12, 0.95, a));
      tone += 0.45 * Math.exp(-(((a - 0.2) / 0.2) ** 2) - (((b / hw + 0.3 * Math.sign(skew || 1)) / 0.65) ** 2));
      tone *= 0.7 + 0.6 * fbm(wx / 10, wy / 10, S + 4, 3);
      // the hairs of the brush leave long soft striations
      tone *= 0.76 + 0.48 * noise2((a * len) / 16, b / 1.15, S + 11);
      // pigment dries along the wet end only, on one flank
      if (!soft) tone *= 1 + 0.3 * smoothstep(0.55, 0.85, q) * (1 - smoothstep(0.3, 0.7, a)) * (b * skew > 0 ? 1 : 0.25);

      // dry brush: hair tracks of bare paper, drawn out along the travel, towards the lift
      const thr = dry * smoothstep(0.3, 0.98, a) + dry * 0.35 * smoothstep(0.35, 1, (b / hw) * Math.sign(skew || 1));
      if (thr > 0.02) {
        const streak = noise2((a * len) / 11, b / 0.75, S + 5) * 0.62 + noise2(wx / 1.3, wy / 1.3, S + 6) * 0.2 + paperTooth(wx, wy, 1) * 0.3 - 0.08;
        v *= 1 - 0.94 * (1 - smoothstep(thr - 0.1, thr + 0.12, streak * 1.15));
      }
      if (rib && a > 0.1 && a < 0.93) {
        // the bare seam between two touches: thin, broken, never a ruled white line
        const rw = 0.22 + wid * 0.038 * Math.sin(Math.PI * a) * (0.4 + 1.2 * noise2((a * len) / 4, 1.3, S + 8));
        const off = b - (noise2((a * len) / 7, 3.7, S + 7) - 0.5) * 1.5;
        v *= 1 - 0.8 * (1 - smoothstep(rw * 0.35, rw * 1.5, Math.abs(off))) * smoothstep(0.18, 0.38, a) * (1 - smoothstep(0.6, 0.85, a)) * smoothstep(0.2, 0.45, noise2((a * len) / 6, 5.5, S + 12));
      }
      const g = 1 + (0.5 - paperTooth(wx, wy, 1)) * 0.3 + (noise2(wx / 2, wy / 2, S + 9) - 0.5) * 0.22;
      const val = ink * tone * v * g;
      if (val <= 0.006) continue;
      const i = py * sheet.W + px;
      const old = sheet.ink[i];
      sheet.ink[i] = Math.max(old, val) + 0.16 * Math.min(old, val);
      const tt = t + dur * clamp(a0);
      if (tt < sheet.time[i]) sheet.time[i] = tt;
    }
  }
}
