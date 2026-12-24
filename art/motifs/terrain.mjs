/**
 * Terrain vocabulary for the ground and foreground painters: banks (contour + face), hatching,
 * stone families, grass clumps, ferns, fallen leaves and young tea bushes.
 */

/** Smooth curve y(x) through [x, dy] points, laid on top of the ground profile. */
export function crestOf(ctx, p) {
  const { groundY, noise } = ctx;
  return (x) => {
    let i = 0;
    while (i < p.length - 2 && x > p[i + 1][0]) i++;
    const [x0, a] = p[i], [x1, b] = p[i + 1];
    const t = noise.smoothstep(0, 1, noise.clamp((x - x0) / (x1 - x0)));
    return groundY(x) + a + (b - a) * t;
  };
}

/**
 * One long contour stroke: wet dark attack, thinning body, dry flying-white release.
 * A second, drier pass drags beside the tail so the release reads as split hairs.
 */
export function contour(ctx, sheet, p, o) {
  const { stroke, noise, rng } = ctx;
  const { width = 13, load = 0.8, wet = 0.45, time, seed, rough = 3, q = () => 1, accent = false } = o;
  const R = rng(seed);
  const y = crestOf(ctx, p), x0 = p[0][0], x1 = p.at(-1)[0];
  const n = Math.max(6, Math.round((x1 - x0) / 18));
  const P = [];
  for (let i = 0; i <= n; i++) {
    const x = noise.lerp(x0, x1, i / n);
    P.push({
      x, y: y(x) + (noise.fbm(x / 34, 1.3, seed, 3) - 0.5) * rough * 2.4,
      w: (0.3 + 1.4 * noise.smoothstep(0.3, 0.72, noise.fbm(x / 46, 4.1, seed + 3, 3))) * (0.45 + 0.55 * q(x)),
    });
  }
  const press = (s) => (s < 0.16 ? noise.lerp(0.18, 0.92, Math.sqrt(s / 0.16)) : noise.lerp(0.92, 0.14, Math.pow((s - 0.16) / 0.84, 0.85)));
  // the hand lifts once on a long stroke and lands again a little lower
  const cut = x1 - x0 > 280 ? Math.floor(P.length * R.range(0.5, 0.68)) : P.length;
  const head = P.slice(0, cut);
  // the reservoir must outlast the pull: long strokes start fuller, so the dry release comes near the end
  const starve = Math.min(0.9, 230 / (x1 - x0));
  stroke(sheet, head, { width, load, wet, dryOut: starve, wobble: 1, pool: 0.2, split: 0.45, pressure: press, t0: time(x0), t1: time(head.at(-1).x), seed });
  if (cut < P.length - 3) {
    const rest = P.slice(cut + (x1 - x0 > 340 ? R.int(2, 3) : 0)).map((q) => ({ x: q.x, y: q.y + R.range(3, 7), w: q.w }));
    stroke(sheet, rest, { width: width * 0.62, load: load * 0.72, wet: 0.14, dryOut: 1.1, wobble: 1, pool: 0, split: 0.5, pressure: 'swell', t0: time(rest[0].x), t1: time(x1), seed: seed + 2 });
  }
  // one short burnt accent where the loaded brush first touched
  if (accent) {
    const e = x0 + R.range(70, 100);
    stroke(sheet, [x0 + 14, (x0 + 14 + e) / 2, e].map((x) => ({ x, y: y(x) + 1 })), { width: width * 0.6, load: 1.15 * q(x0 + 40), wet: 0.3, dryOut: 0.9, wobble: 0.8, pool: 0, pressure: 'swell', t0: time(x0), t1: time(e), seed: seed + 9 });
  }
  // dry drag beside the body so the release reads as split hairs
  const from = Math.floor(head.length * R.range(0.6, 0.72));
  const drag = R.chance(0.5);
  const tail = head.slice(from).map((q) => ({ x: q.x + 8, y: q.y + R.range(4, 8), w: q.w }));
  if (drag && tail.length > 2) {
    stroke(sheet, tail, { width: width * 0.9, load: load * 0.42, wet: 0, dryOut: 1.8, wobble: 1, pool: 0, pressure: 'swell', t0: time(tail[0].x), t1: time(tail.at(-1).x), seed: seed + 1 });
  }
}

/** Short slope strokes hugging the form just under a crest, in one uneven bunch. */
export function hatch(ctx, sheet, p, at, o) {
  const { stroke, rng } = ctx;
  const { n = 6, len = 18, load = 0.45, time, seed, dir = -1 } = o;
  const R = rng(seed), y = crestOf(ctx, p);
  let x = at;
  for (let i = 0; i < n; i++) {
    const l = len * R.range(0.55, 1.5), y0 = y(x) + R.range(5, 11) + (i % 3) * R.range(1, 6);
    const dx = dir * l * R.range(0.55, 0.9), dy = l * R.range(0.34, 0.62);
    stroke(sheet, [{ x, y: y0 }, { x: x + dx * 0.55, y: y0 + dy * 0.42 }, { x: x + dx, y: y0 + dy }], {
      width: R.range(3, 7.5), load: load * R.range(0.6, 1.25), wet: R.range(0.02, 0.2), dryOut: R.range(1.2, 2.4), wobble: 0.6,
      pool: 0, bleed: 0, pressure: R.pick(['taper', 'swell']), t0: time(x), t1: time(x) + 0.02, seed: seed * 17 + i,
    });
    x += R.chance(0.22) ? R.range(18, 34) : R.range(4, 12);
  }
}

/** Curved blades from a shared root; `bend` > 0 blows them to the right and lets the tips droop. */
export function tuft(ctx, sheet, x, y, o) {
  const { stroke, rng } = ctx;
  const { n = 9, h = 40, bend = 0.25, load = 0.8, width = 3, t = 0, seed = 1 } = o;
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const bx = x + R.gauss(0, h * 0.13), dir = R.gauss(bend, 0.42), l = h * (i === 0 ? 1.25 : R.range(0.3, 1.05));
    const droop = R.chance(0.3) ? R.range(0.25, 0.5) : 0;
    stroke(sheet, [
      { x: bx, y: y + R.range(-2, 3) },
      { x: bx + dir * l * 0.22, y: y - l * 0.55 },
      { x: bx + dir * l * 0.62, y: y - l * (0.88 - droop * 0.2) },
      { x: bx + dir * l * R.range(0.95, 1.25), y: y - l * (0.94 - droop) },
    ], { width: width * R.range(0.65, 1.35), load: load * R.range(0.45, 1.2), wet: R.range(0.12, 0.45), dryOut: 0.6, wobble: 0.45, pool: 0, pressure: 'taper', t0: t, t1: Math.min(1, t + 0.02), seed: R.int(1, 1e9) });
  }
}

/** A fern frond: arching rib, leaflets shrinking to the tip. side = +1 right, -1 left. */
export function frond(ctx, sheet, x, y, o) {
  const { stroke, dab, rng } = ctx;
  const { side = 1, len = 90, rise = 0.7, load = 0.9, t = 0, seed = 1 } = o;
  const R = rng(seed);
  const p0 = { x, y }, p1 = { x: x + side * len * 0.35, y: y - len * rise }, p2 = { x: x + side * len, y: y - len * rise * R.range(0.45, 0.7) };
  stroke(sheet, [p0, p1, p2], { width: len * 0.034, load, wet: 0.3, dryOut: 0.5, pool: 0, pressure: 'taper', t0: t, t1: t + 0.02, seed: seed + 1 });
  const N = 15;
  for (let k = 1; k < N; k++) {
    const u = k / N, q = 1 - u;
    const px = q * q * p0.x + 2 * q * u * p1.x + u * u * p2.x, py = q * q * p0.y + 2 * q * u * p1.y + u * u * p2.y;
    const tx = 2 * q * (p1.x - p0.x) + 2 * u * (p2.x - p1.x), ty = 2 * q * (p1.y - p0.y) + 2 * u * (p2.y - p1.y);
    const a = Math.atan2(ty, tx), l = len * 0.2 * (1 - u * 0.72) * R.range(0.75, 1.15);
    for (const d of [-1, 1]) {
      const b = a + d * R.range(0.8, 1.15);
      dab(sheet, px + Math.cos(b) * l * 0.5, py + Math.sin(b) * l * 0.5 + 1, { angle: b, len: l, width: l * 0.24, load: load * R.range(0.45, 1.1) * (d < 0 ? 1 : 0.75), wet: 0.5, t: t + u * 0.03, seed: seed * 13 + k * 2 + d });
    }
  }
}

/**
 * Silhouettes in units of the half width: `top` runs left to right, the ridge drops from top[r] through `down`.
 */
const SHAPES = {
  peak: { top: [[-1.12, 0.06], [-0.86, -0.36], [-0.44, -0.86], [0.06, -0.7], [0.46, -0.98], [0.88, -0.4], [1.16, 0.08]], r: 4, down: [[0.3, -0.46], [0.42, -0.06], [0.22, 0.16]] },
  slab: { top: [[-1.4, 0.08], [-1.18, -0.3], [-0.5, -0.42], [0.2, -0.38], [0.82, -0.46], [1.2, -0.26], [1.42, 0.1]], r: 4, down: [[0.7, -0.22], [0.82, 0], [0.66, 0.18]] },
  boulder: { top: [[-1.0, 0.1], [-1.02, -0.46], [-0.64, -0.86], [-0.02, -0.98], [0.56, -0.82], [0.96, -0.42], [0.98, 0.1]], r: 3, down: [[0.34, -0.6], [0.26, -0.18], [0.48, 0.18]] },
  wedge: { top: [[-1.2, 0.08], [-0.6, -0.34], [0.0, -0.66], [0.66, -1.12], [0.98, -0.94], [0.92, -0.42], [1.14, 0.08]], r: 3, down: [[0.46, -0.62], [0.52, -0.2], [0.3, 0.16]] },
  split: { top: [[-1.16, 0.08], [-0.9, -0.62], [-0.3, -0.78], [-0.1, -0.24], [0.18, -0.58], [0.82, -0.5], [1.18, 0.1]], r: 3, down: [[-0.14, 0.02], [-0.3, 0.18]] },
};

/**
 * An angular stone: paper body (knock), a faint body tone, a side-brushed shadow face, broken bone strokes,
 * optional moss. (x, y) is the middle of its base, s its half width.
 */
export function stone(ctx, { knock, tone, line, moss }, x, y, s, o) {
  const { washPoly, stroke, softMark, rng, noise } = ctx;
  const { load = 0.9, flip = false, t = 0, seed = 1, tall = 1, body = 0, shape = 'peak' } = o;
  const R = rng(seed), f = flip ? -1 : 1;
  const { top: T, r, down } = SHAPES[shape];
  const P = ([u, v]) => [x + f * u * s + R.gauss(0, s * 0.05), y + v * s * tall + R.gauss(0, s * 0.04)];
  const top = T.map(P), ridge = down.map(P);
  const all = [...top, P([0.62, 0.2]), P([-0.1, 0.24]), P([-0.7, 0.18])];
  if (knock) washPoly(knock, all, { density: 0.98, spread: 0.05, bloom: 0, granulate: 0, t0: t, t1: t, seed: seed + 1 });
  // the whole stone holds a breath of tone, so the lit side does not vanish into the paper
  washPoly(tone, all, { density: body || 0.13, spread: 0.1, bloom: 1.2, t0: t, t1: t + 0.04, seed: seed + 4 });
  const shade = [...top.slice(r), ridge.at(-1), ...ridge.slice(0, -1).reverse()];
  washPoly(tone, shade, { density: 0.42 * load, spread: 0.16, bloom: 1, t0: t, t1: t + 0.04, seed: seed + 2 });
  const w = Math.max(2.6, s * (body ? 0.14 : 0.13));
  const S = (pts, k, l, wet, dry) => stroke(line, pts.map(([px, py]) => ({ x: px, y: py, w: R.range(0.5, 1.45) })), {
    width: w * k, load: l * load * 0.82, wet: wet * 0.6, dryOut: dry, wobble: 1, pool: 0, pressure: body ? 'even' : R.pick(['press', 'taper', 'swell']), t0: t, t1: t + 0.03, seed: R.int(1, 1e9),
  });
  // side brush down the shaded face, from the crest towards the foot
  const sh = top.slice(r);
  for (let i = 0; i < 6; i++) {
    const u = R.range(0, sh.length - 1.01), k = Math.floor(u), q = u - k;
    const ax = noise.lerp(sh[k][0], sh[k + 1][0], q), ay = noise.lerp(sh[k][1], sh[k + 1][1], q) + s * 0.06;
    const bx = noise.lerp(ax, ridge.at(-1)[0], R.range(0.3, 0.75)), by = noise.lerp(ay, y + s * 0.08, R.range(0.5, 0.9));
    S([[ax, ay], [(ax + bx) / 2 + R.gauss(0, s * 0.05), (ay + by) / 2], [bx, by]], R.range(1.1, 2.4), R.range(0.45, 0.85), 0, 1.8);
  }
  // broken outline: heavy at the lit shoulder, lifting over the crown
  S(top.slice(0, 2), 0.8, 0.9, 0.2, 1);
  S(top.slice(1, 3), 1.1, 1.05, 0.35, 1);
  S(top.slice(2, r + 1), 0.55, 0.75, 0.1, 1.5);
  S(top.slice(r, -1), 0.9, 1.1, 0.35, 0.8);
  S(top.slice(-2), 0.65, 0.8, 0.1, 1.4);
  S([top[r], ...ridge], 1, 0.9, 0.2, 1.5);
  S([P([-0.6, -0.3]), P([-0.36, -0.12]), P([-0.42, 0.08])], 0.55, 0.65, 0.05, 2);
  // near stones sit in grass and shadow: no ruled line under them
  if (!body) {
    S([P([-1.25, 0.14]), P([-0.6, 0.24]), P([-0.15, 0.2])], 1.5, 0.85, 0.55, 1.2);
    S([P([0.35, 0.18]), P([0.8, 0.12]), P([1.3, 0.16])], 1.1, 0.6, 0.2, 1.8);
  }
  const heightAt = (u) => {
    let i = 0;
    while (i < T.length - 2 && u > T[i + 1][0]) i++;
    return noise.lerp(T[i][1], T[i + 1][1], noise.clamp((u - T[i][0]) / (T[i + 1][0] - T[i][0])));
  };
  for (let i = 0; i < 7; i++) {
    const u = R.range(-0.7, 0.4);
    softMark(line, x + f * u * s, y + R.range(0.3, 0.75) * heightAt(u) * s * tall, { rx: R.range(0.04, 0.1) * s, ry: R.range(0.025, 0.055) * s, load: R.range(0.5, 1) * load, t: t + 0.04, seed: R.int(1, 1e9) });
  }
  if (moss) {
    for (let i = 0; i < 3; i++) {
      const u = R.range(-0.65, 0.2);
      softMark(moss, x + f * u * s, y + R.range(0.4, 0.7) * heightAt(u) * s * tall, { rx: R.range(0.22, 0.4) * s, ry: R.range(0.07, 0.12) * s, load: R.range(0.4, 0.65), soft: 0.8, angle: -0.25 * f, t: t + 0.05, seed: R.int(1, 1e9) });
    }
  }
}

/** A young tea bush: a wet round blob with a few leaf dabs breaking its crown. */
export function teaBush(ctx, { line, moss }, x, y, r, o) {
  const { softMark, dab, stroke, rng } = ctx;
  const { load = 0.55, t = 0, seed = 1, green = false } = o;
  const R = rng(seed);
  softMark(green ? moss : line, x, y - r * 0.55, { rx: r * R.range(0.9, 1.2), ry: r * R.range(0.58, 0.74), load: load * (green ? 0.85 : 0.55), soft: 0.7, t, seed: R.int(1, 1e9) });
  softMark(line, x + r * 0.3, y - r * 0.36, { rx: r * 0.7, ry: r * 0.36, load: load * 0.6, soft: 0.6, t, seed: R.int(1, 1e9) });
  const n = R.int(9, 14);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + R.range(-1.35, 1.35), q = R.range(0.55, 1.05);
    dab(line, x + Math.cos(a) * r * q, y - r * 0.55 + Math.sin(a) * r * 0.7 * q, { angle: a + R.gauss(0, 0.6), len: r * R.range(0.4, 0.65), width: r * R.range(0.18, 0.3), load: load * R.range(0.6, 1.4), t, seed: R.int(1, 1e9) });
  }
  stroke(line, [{ x: x - r * 0.8, y: y + 1 }, { x: x + r * 0.1, y: y + 2.5 }, { x: x + r * 1.15, y }], { width: r * 0.24, load: load * 0.9, wet: 0.2, dryOut: 1.4, pool: 0, t0: t, t1: t + 0.02, seed: R.int(1, 1e9) });
}
