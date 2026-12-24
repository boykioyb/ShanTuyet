/**
 * The two calls to action of the ending, painted: a loaded horizontal stroke that carries its lettering, and a quick
 * underline beneath lettering left on the paper. World units are CSS px of the button box.
 */
import { ctx } from '../shop/ctx.mjs';

export const PPU = 4;
// the two button boxes: wide screens, and phones or short landscape screens
export const SHAPES = { wide: [264, 66], compact: [172, 56] };
// the focus mark has a strip of its own under either button
export const FOCUS = [264, 12];
const { smoothstep, lerp, fbm } = ctx.noise;

const sheet = (w, h) => new ctx.Sheet({ x: 0, y: 0, w, h, ppu: PPU });
const pts = (list) => list.map(([x, y, w = 1]) => ({ x, y, w }));

/** Lands heavy and swollen, keeps an even body, lifts late. */
const loaded = (s) => (s < 0.05 ? lerp(0.82, 1.1, s / 0.05) : s < 0.2 ? lerp(1.1, 0.96, smoothstep(0.05, 0.2, s)) : lerp(0.96, 0.74, smoothstep(0.55, 1, s)));

/** The primary: its body stays dense under the whole label; all the texture is at the edges and in the tail. */
export function ink(w, h, seed) {
  const body = sheet(w, h), core = sheet(w, h), flecks = sheet(w, h);
  const y = h / 2;
  // the shorter stroke carries the same word, so its body runs further along it
  const short = w <= SHAPES.compact[0];
  // the dry pass: bristle edges and the split tail with the paper showing through
  ctx.stroke(body, pts([[13, y + 2], [w * 0.3, y], [w * 0.62, y - 0.6], [w - 12, y - 2.4]]), {
    width: h * 0.7, pressure: loaded, load: 1.12, wet: 0.14, dryOut: 1.1, wobble: 0.45, split: 0.55, pool: 0, fuse: 0.08, seed,
  });
  // the last of the ink: a few hairs dragged on past the body
  ctx.stroke(body, pts([[w * 0.66, y], [w * 0.82, y - 1.3], [w - 13, y - 2.8]]), {
    width: h * 0.6, pressure: (u) => lerp(1, 0.7, u), load: 1.05, wet: 0.04, dryOut: 1.3, wobble: 0.5, split: 0.85, pool: 0, fuse: 0.3, seed: seed + 4,
  });
  // the wet head, where the brush pressed down and the ink stood
  ctx.stroke(body, pts([[16, y + 2.2], [w * 0.14, y + 1], [w * 0.25, y + 0.4]]), {
    width: h * 0.68, pressure: (s) => lerp(0.9, 0.66, s * s), load: 1.05, wet: 0.72, dryOut: 0.05, wobble: 0.3, pool: 0.55, bleed: 0.14, seed: seed + 1,
  });
  // the body under the lettering: dense as far as the word goes, no further
  ctx.stroke(core, pts([[20, y + 1.3], [w * 0.36, y], [w * 0.58, y - 0.5], [w * (short ? 0.87 : 0.79), y - 1]]), {
    width: h * (short ? 0.6 : 0.54), pressure: (s) => (s < 0.86 ? 1 : lerp(1, 0.4, (s - 0.86) / 0.14)), load: 1.2, wet: 0.42, dryOut: 0.05, wobble: 0.3, pool: 0, bleed: 0, fuse: 0.85, seed: seed + 2,
  });
  // a second pull along the same path closes the hairs' gaps, so nothing pale lies behind a letter
  ctx.stroke(core, pts([[w * 0.14, y + 0.8], [w * 0.4, y - 0.2], [w * 0.6, y - 0.6], [w * (short ? 0.87 : 0.8), y - 1]]), {
    width: h * (short ? 0.57 : 0.5), pressure: (s) => (s < 0.88 ? 1 : lerp(1, 0.4, (s - 0.88) / 0.12)), load: 1.2, wet: 0.6, dryOut: 0, wobble: 0.2, split: 0, pool: 0, bleed: 0, fuse: 1, seed: seed + 5,
  });
  // flying white: past the word the hairs part, in long lengthwise gaps that open towards the lift
  const from = w * (short ? 0.85 : 0.79);
  const parted = (x, y) => {
    const open = smoothstep(from, w - 12, x + (fbm(x / 9, y / 5, seed, 3) - 0.5) * 14);
    const gap = smoothstep(0.66 - open * 0.21, 0.72 - open * 0.21, fbm(x / 30, y / 2.6, seed + 7, 3)) * smoothstep(0, 0.2, open);
    return (1 - gap) ** 5; // the ink is thick: a gap has to take nearly all of it to show the paper
  };
  // the short stroke has little room past its word: a few dry hairs trail out to the frame
  const trail = sheet(w, h);
  if (short) {
    ctx.stroke(trail, pts([[w * 0.78, y - 1], [w * 0.87, y - 1.6], [w - 12, y - 2.6]]), {
      width: h * 0.5, pressure: (u) => lerp(1, 0.7, u), load: 1.1, wet: 0.04, dryOut: 1.2, wobble: 0.3, split: 0.85, pool: 0, fuse: 0.2, seed: seed + 6,
    });
  }
  // neither pull ends in the round of a brush tip: hair by hair the ink gives out, each at its own length
  const hairs = (at, spread, k) => (x, y) => parted(x, y) * (1 - smoothstep(-3, 3, x - Math.max(from - 3, at + (fbm(x / 60, y / 2.4, seed + k, 3) - 0.5) * spread)));
  body.mask(hairs(from + w * 0.07, 60, 11));
  core.mask(hairs(from - w * 0.01, 90, 13));
  ctx.spatter(flecks, w - 24, y + h * 0.2, { radius: 4, count: 3, size: 0.9, load: 0.9, seed: seed + 3 });
  return [{ sheet: body }, { sheet: core }, { sheet: trail }, { sheet: flecks }];
}

/** Hover and focus: one more pull of the brush through the tail, which closes most of the white. */
export function inkPass(w, h, seed) {
  const s = sheet(w, h);
  const y = h / 2;
  ctx.stroke(s, pts([[w * 0.5, y + 1], [w * 0.74, y - 1], [w - 14, y - 3]]), {
    width: h * 0.7, pressure: (u) => (u < 0.12 ? lerp(0.5, 1, u / 0.12) : lerp(1, 0.62, smoothstep(0.5, 1, u))), load: 1.15, wet: 0.3, dryOut: 0.7, wobble: 0.45, split: 0.4, pool: 0, fuse: 0.45, seed,
  });
  return [{ sheet: s }];
}

/** The secondary: a thinner, quicker stroke under the word, tapering, rising a little, dry at its end. */
export function underline(w, h, seed) {
  const s = sheet(w, h);
  ctx.stroke(s, pts([[w * 0.16, h - 9], [w * 0.4, h - 9.4], [w * 0.66, h - 11], [w * 0.88, h - 14]]), {
    width: 7.5, pressure: (u) => (u < 0.1 ? lerp(0.85, 1.25, u / 0.1) : lerp(1.1, 0.22, smoothstep(0.25, 1, u))), load: 1.1, wet: 0.45, dryOut: 0.8, wobble: 0.55, split: 0.45, pool: 0.5, fuse: 0.45, seed,
  });
  return [{ sheet: s }];
}

/** Hover and focus: the line is pulled a second time. */
export function underlinePass(w, h, seed) {
  const s = sheet(w, h);
  ctx.stroke(s, pts([[w * 0.15, h - 8], [w * 0.45, h - 8.8], [w * 0.72, h - 9.8], [w * 0.95, h - 14]]), {
    width: 6.5, pressure: (u) => (u < 0.1 ? lerp(0.6, 1, u / 0.1) : lerp(1, 0.35, smoothstep(0.35, 1, u))), load: 0.95, wet: 0.35, dryOut: 1.2, wobble: 0.55, split: 0.5, pool: 0, fuse: 0.3, seed,
  });
  return [{ sheet: s }];
}

/** Keyboard focus: a bronze stroke under the whole box, in its own strip. */
export function focusMark(w, h, seed) {
  const s = sheet(w, h);
  ctx.stroke(s, pts([[w * 0.07, h / 2 + 0.6], [w * 0.45, h / 2], [w * 0.93, h / 2 - 1]]), {
    width: h * 0.5, pressure: (u) => (u < 0.08 ? lerp(0.7, 1.1, u / 0.08) : lerp(1, 0.45, smoothstep(0.5, 1, u))), load: 1.15, wet: 0.45, dryOut: 0.4, wobble: 0.35, split: 0.2, pool: 0.3, fuse: 0.7, seed,
  });
  return [{ sheet: s, tint: 'bronze' }];
}
