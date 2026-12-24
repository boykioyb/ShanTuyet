/**
 * Landscape builders for the background painters: mountain massifs, trees, grass.
 * Every camera-painted sprite gets an explicit left-to-right time map (keepTime) so that all sprites of one
 * massif advance together along the right edge of the screen.
 */
import { fbm, ridged, smoothstep, clamp, lerp } from './noise.mjs';
import { rng } from './rng.mjs';

/** Jagged crest function y(x) through hand-placed points. */
export function crestFn(pts, rough = 20, seed = 1, scale = 46) {
  return (x) => {
    let i = 0;
    while (i < pts.length - 2 && x > pts[i + 1][0]) i++;
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    const t = clamp((x - x0) / (x1 - x0));
    return lerp(y0, y1, lerp(t, t * t * (3 - 2 * t), 0.35))
      + (ridged(x / scale, 0.5, seed, 4) - 0.55) * rough + (fbm(x / (scale * 0.28), 2.5, seed + 1, 3) - 0.5) * rough * 0.35;
  };
}

/** Left-to-right reveal time over [x0,x1]. */
export const sweep = (x0, x1) => (x) => clamp((x - x0) / (x1 - x0));

/** Soft horizontal ends with a slightly drifting boundary. */
const endsFn = (x0, x1, f0, f1) => (x, y) => {
  const w = x + (fbm(x / 90, y / 70, 913, 3) - 0.5) * Math.min(f0, f1) * 0.9;
  return smoothstep(x0, x0 + f0, w) * smoothstep(x1, x1 - f1, w);
};

/** Turns a list of [x,y] into points usable by stroke(). */
export const pts = (a) => a.map(([x, y, w]) => ({ x, y, w }));

/**
 * One mountain mass. Returns up to four sprites: knock (paper), wash, bones, dots.
 *
 * spec: { id, layer, z, tint, seed,
 *   crest:[[x,y]..] (first/last x = extent), rough, ends:[fadeLeft, fadeRight],
 *   base (y where the mist has swallowed the foot), mist (height of the dissolve above base),
 *   wash:{ edge, depth, body, spur }   densities / depth of the under-crest wash
 *   spurs:[{ p:[[x,y]..], w, side, cun, spine }]
 *   line:{ width, load, cover (0..1), from, to } contour along the crest
 *   flanks:[[[x,y]..]..] broad side-brush strokes
 *   dots:[[x, drop, n, rx]] mi-dot clumps sitting on the crest (+drop)
 *   pines:[[x, drop, n, height, rx]]
 *   knock: boolean, group (defaults to id), time: (x,y) => 0..1 (instead of the left-to-right sweep) }
 */
export function massif(ctx, spec) {
  const {
    id, layer, z, tint = 'ink', seed = 1, crest: C, rough = 18, ends = [150, 150], base, mist = 110,
    wash = {}, spurs = [], line, flanks = [], dots = [], pines = [], knock = false, soft = 0.14, group = id, time,
  } = spec;
  const { createSheet, washFn, stroke, miDots, pineMarks, cunStrokes, LAYERS } = ctx;
  const { edge = 0.4, depth = 55, body = 0.1, spur = 0.45, seq, tone: shape } = wash;
  const R = rng(seed);
  const x0 = C[0][0], x1 = C.at(-1)[0];
  const crest = crestFn(C, rough, seed + 3);
  const minY = Math.min(...C.map((p) => p[1])) - rough - 16;
  const rect = { x: x0 - 24, y: minY, w: x1 - x0 + 48, h: base + 120 - minY };
  const T = sweep(x0, x1);
  const end = endsFn(x0, x1, ends[0], ends[1]);
  const scale = clamp(depth / 55, 0.6, 1.5);
  const foot = (x, y) => smoothstep(base + 36, base - mist, y + (fbm(x / 160, y / 70, seed + 71, 4) - 0.5) * mist * 1.3);
  const sprites = [];
  const add = (suffix, sheet, dz, sq, extra = {}) => sprites.push({
    id: `${id}.${suffix}`, group, layer, z: z + dz, tint, seq: sq, soft, sheet, finish: { keepTime: true }, ...extra,
  });
  const box = { x: x0, y: minY, w: x1 - x0, h: base + 110 - minY };
  const wt = (x, y) => clamp((time ? time(x, y) : T(x) * 0.88 + 0.08 * clamp((y - minY) / (base - minY))) + (fbm(x / 40, y / 40, seed + 9, 3) - 0.5) * 0.12);
  const at = (x, y = crest(x)) => (time ? time(x, y) : T(x)); // reveal time of a brush mark

  if (knock) {
    const k = createSheet(layer, rect, { ppu: LAYERS[layer].ppu * 0.5 });
    washFn(k, box, (x, y) => {
      const d = y - crest(x);
      if (d < 0) return 0;
      return 0.985 * smoothstep(0, 6, d) * smoothstep(0, 0.55, end(x, y)) * smoothstep(0, 0.6, foot(x, y));
    }, { time: wt, granulate: 0, seed });
    add('knock', k, 0, [0, 0.5], { blend: 'knock' });
  }

  // spur centre lines x(y)
  const sx = spurs.map(({ p }) => (y) => {
    if (y <= p[0][1] || y >= p.at(-1)[1]) return null;
    let i = 0;
    while (y > p[i + 1][1]) i++;
    const [ax, ay] = p[i], [bx, by] = p[i + 1];
    return lerp(ax, bx, (y - ay) / (by - ay)) + (fbm(y / 19, ax / 9, seed + 44, 3) - 0.5) * 24;
  });
  const w = createSheet(layer, rect);
  washFn(w, box, (x, y) => {
    const d = y - crest(x);
    if (d < -5) return 0;
    const wob = (fbm(x / 26, y / 26, seed + 62, 4) - 0.5) * 30 * scale;
    let v = edge * Math.exp(-Math.pow(Math.max(0, d) / (depth * (0.45 + 1.1 * fbm(x / 80, 1, seed + 63, 3))), 1.2));
    for (let i = 0; i < spurs.length; i++) {
      const c = sx[i](y);
      if (c === null) continue;
      const { p, w: sw = 55, side = 1 } = spurs[i];
      const u = (x - c) * side + wob * 0.4;
      if (u < -6) continue;
      const age = (y - p[0][1]) / (p.at(-1)[1] - p[0][1]);
      const wide = sw * (0.25 + 0.75 * Math.sin(Math.PI * clamp(age * 0.85 + 0.1)));
      v = Math.max(v, spur * smoothstep(-4, 4, u) * Math.exp(-Math.max(0, u) / wide) * smoothstep(1, 0.55, age) * smoothstep(0, 0.1, age));
    }
    v += body * Math.exp(-Math.max(0, d) / (depth * 3.4));
    const tone = 0.4 + 1.25 * smoothstep(0.3, 0.72, fbm((x + wob * 2) / (36 * scale) + (y / 90), (y + wob) / (52 * scale), seed + 64, 4));
    return clamp(v * (shape ? shape(x, y) : 1) * tone * smoothstep(-2.5, 1.8, d + (fbm(x / 7, y / 7, seed + 65, 3) - 0.5) * 5) * end(x, y) * foot(x, y), 0, 0.9);
  }, { time: wt, seed: seed + 2 });
  add('wash', w, 1, seq ?? [0, 0.65]);

  const needLine = line || flanks.length || spurs.some((s) => s.cun || s.spine);
  if (needLine) {
    const l = createSheet(layer, rect);
    flanks.forEach((f, i) => {
      const p = pts(f);
      stroke(l, p, {
        width: R.range(26, 46) * scale, load: R.range(0.24, 0.38), wet: R.range(0.55, 0.78), dryOut: 1.1, wobble: 0.8, pool: 0, split: 0,
        pressure: 'press', t0: at(p[0].x, p[0].y) * 0.95, t1: clamp(at(p.at(-1).x, p.at(-1).y) + 0.05), seed: seed + 400 + i,
      });
    });
    if (line) {
      // contour: separate strokes of different weight with real gaps, never one outline
      const { width = 6, load = 0.7, cover = 0.7, from = x0 + ends[0] * 0.6, to = x1 - ends[1] * 0.6 } = line;
      let x = from + R.range(0, 30), i = 0;
      while (x < to - 30) {
        const len = R.range(60, 190), xe = Math.min(to, x + len);
        if (R() < cover) {
          const p = [];
          const n = Math.max(3, Math.round((xe - x) / 13));
          for (let k = 0; k <= n; k++) {
            const xx = lerp(x, xe, k / n);
            p.push({ x: xx, y: crest(xx) + 1.5 + R.gauss(0, 0.9), w: R.range(0.5, 1.45) });
          }
          const rev = p.at(-1).y < p[0].y; // attack at the higher end
          if (rev) p.reverse();
          const hi = 1 - clamp((crest((x + xe) / 2) - minY) / (base - minY));
          stroke(l, p, {
            width: width * R.range(0.6, 1.35), load: load * R.range(0.55, 1.1) * (0.55 + 0.6 * hi), wet: R.range(0.08, 0.45), dryOut: R.range(0.8, 1.8), wobble: 0.8,
            pressure: R.pick(['taper', 'taper', 'swell', 'press']), pool: 0.4, t0: at(p[0].x, p[0].y), t1: at(p.at(-1).x, p.at(-1).y), seed: seed + 200 + i,
          });
        }
        x = xe + R.range(-12, 34);
        i++;
      }
    }
    spurs.forEach((s, i) => {
      const P = pts(s.p);
      if (s.spine) {
        const half = P.slice(0, Math.ceil(P.length * 0.6)).map((p, j) => ({ x: p.x + R.gauss(0, 3), y: p.y + (j ? 0 : 8) }));
        stroke(l, half, { width: s.spine, load: 0.65 * (line?.load ?? 0.8), wet: 0.1, dryOut: 1.8, wobble: 0.9, pool: 0, t0: at(P[0].x, P[0].y), t1: clamp(at(P[0].x, P[0].y) + 0.08), seed: seed + 250 + i });
      }
      if (s.cun) {
        cunStrokes(l, P, {
          side: s.side ?? 1, count: s.cun, len: 34 * scale, width: 11 * scale, load: s.load ?? 0.55, spread: 15 * scale,
          time: (x) => clamp(at(x, crest(x) + 60) + R.range(0, 0.08)), seed: seed + 300 + i,
        });
      }
    });
    // texture strokes never leave the silhouette or float out into the mist
    l.mask((x, y) => smoothstep(-19, -11, y - crest(x)) * smoothstep(0.02, 0.45, foot(x, y)));
    add('bones', l, 2, [0.22, 0.88]);
  }

  if (dots.length || pines.length) {
    const d = createSheet(layer, rect);
    dots.forEach(([x, drop, n, rx = 26, load = 0.9], i) => miDots(d, x, crest(x) + drop + 3, {
      count: n, rx: rx * 0.8, ry: rx * 0.1, len: 13 * scale, thick: 4.6 * scale, load, base: (xx) => crest(xx) + drop + 3, t0: at(x - rx, crest(x) + drop), t1: at(x + rx, crest(x) + drop), seed: seed + 500 + i,
    }));
    pines.forEach(([x, drop, n, h = 24, rx = 30], i) => pineMarks(d, x, crest(x) + drop, {
      count: n, rx, height: h, load: 0.82, base: (xx) => crest(xx) + drop, t0: at(x - rx, crest(x) + drop), t1: at(x + rx, crest(x) + drop), seed: seed + 700 + i,
    }));
    d.mask((x, y) => smoothstep(0.02, 0.45, foot(x, y)));
    add('dots', d, 3, [0.45, 1]);
  }
  return sprites;
}

/**
 * An old forest tree in few strokes: crooked trunk, two or three limbs, flat foliage clumps (mi-dots).
 * (x,y) = foot. Trunk goes into `wood`, foliage into `leaf`, its pale mass into `shade` (optional).
 */
export function oldTree(ctx, { wood, leaf, shade }, x, y, o = {}) {
  const { h = 90, load = 0.85, lean = 0, t = 0, seed = 1 } = o;
  const { stroke, miDots, softMark } = ctx;
  const R = rng(seed);
  const P = (dx, dy) => ({ x: x + dx * h + lean * -dy * h, y: y + dy * h });
  const trunk = [P(R.gauss(0, 0.03), 0), P(R.gauss(0.03, 0.04), -0.3), P(R.gauss(-0.04, 0.05), -0.55), P(R.gauss(0.02, 0.06), -0.78)];
  stroke(wood, trunk, { width: h * 0.085, load, wet: 0.52, dryOut: 0.45, wobble: 0.9, pool: 0, pressure: 'press', t0: t, t1: t + 0.03, seed: R.int(1, 1e9) });
  const crowns = [[trunk[3].x, trunk[3].y - h * 0.08, 0.3]];
  const limbs = R.int(2, 3);
  for (let i = 0; i < limbs; i++) {
    const from = trunk[R.int(1, 2)], side = i % 2 ? 1 : -1;
    const ex = from.x + side * h * R.range(0.18, 0.38), ey = from.y - h * R.range(0.06, 0.26);
    stroke(wood, [from, { x: (from.x + ex) / 2, y: (from.y + ey) / 2 - h * R.range(-0.04, 0.09) }, { x: ex, y: ey }], {
      width: h * 0.038, load: load * 0.85, wet: 0.2, dryOut: 1.4, wobble: 1, pool: 0, t0: t + 0.01, t1: t + 0.04, seed: R.int(1, 1e9),
    });
    crowns.push([ex, ey - h * 0.04, R.range(0.17, 0.27)]);
  }
  crowns.forEach(([cx, cy, s], i) => {
    miDots(leaf, cx, cy, {
      count: Math.round(10 + s * 46), rx: h * s * 0.85, ry: h * s * 0.36, len: h * 0.14, thick: h * 0.05, load: load * R.range(0.65, 1.05),
      loadVar: 0.65, t0: t, t1: Math.min(1, t + 0.05), seed: seed * 31 + i,
    });
    if (shade) softMark(shade, cx + R.gauss(0, 4), cy + h * 0.02, { rx: h * s * 1.25, ry: h * s * 0.62, load: load * 0.27, soft: 0.95, t, seed: seed * 47 + i });
  });
}

/** A tuft of grass: thin curved blades flicked upward from one root. */
export function grass(ctx, sheet, x, y, o = {}) {
  const { n = 7, h = 34, load = 0.75, width = 3.2, t = 0, lean = 0.15, seed = 1 } = o;
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const bx = x + R.gauss(0, h * 0.14), dir = R.gauss(lean, 0.45), l = h * R.range(0.45, 1.25);
    ctx.stroke(sheet, [
      { x: bx, y: y + R.range(-2, 3) },
      { x: bx + dir * l * 0.3, y: y - l * 0.62 },
      { x: bx + dir * l * R.range(0.75, 1.15), y: y - l * R.range(0.72, 1) },
    ], { width: width * R.range(0.6, 1.3), load: load * R.range(0.5, 1.2), wet: R.range(0.15, 0.5), dryOut: 0.7, wobble: 0.5, pool: 0, pressure: 'taper', t0: t, t1: Math.min(1, t + 0.02), seed: R.int(1, 1e9) });
  }
}
