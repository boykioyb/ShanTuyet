/** Geometry and raster helpers. */

/**
 * Centripetal Catmull-Rom through `pts` ({x,y,w?}), resampled at even arc length.
 * @returns {{x:number,y:number,w:number}[]} spacing ~`step` (input units).
 */
export function resample(pts, step) {
  const P = pts.map((p) => ({ x: p.x, y: p.y, w: p.w ?? 1 }));
  if (P.length === 1) P.push({ ...P[0], x: P[0].x + 0.01 });
  const ext = (a, b) => ({ x: 2 * a.x - b.x, y: 2 * a.y - b.y, w: a.w });
  const C = [ext(P[0], P[1]), ...P, ext(P[P.length - 1], P[P.length - 2])];
  const dense = [P[0]];
  for (let i = 1; i < C.length - 2; i++) {
    const p0 = C[i - 1], p1 = C[i], p2 = C[i + 1], p3 = C[i + 2];
    const knot = (a, b) => Math.max(1e-4, Math.sqrt(Math.hypot(b.x - a.x, b.y - a.y)));
    const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    const n = Math.max(4, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / step) * 2);
    for (let k = 1; k <= n; k++) {
      const u = k / n, t = t1 + (t2 - t1) * u;
      const mix = (a, b, ta, tb) => ({ x: a.x + ((b.x - a.x) * (t - ta)) / (tb - ta), y: a.y + ((b.y - a.y) * (t - ta)) / (tb - ta) });
      const A1 = mix(p0, p1, 0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3);
      const B1 = mix(A1, A2, 0, t2), B2 = mix(A2, A3, t1, t3);
      const C0 = mix(B1, B2, t1, t2);
      dense.push({ x: C0.x, y: C0.y, w: p1.w + (p2.w - p1.w) * u });
    }
  }
  const out = [dense[0]];
  let acc = 0;
  for (let i = 1; i < dense.length; i++) {
    let a = dense[i - 1];
    const b = dense[i];
    let d = Math.hypot(b.x - a.x, b.y - a.y);
    while (acc + d >= step) {
      const f = (step - acc) / d;
      a = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, w: a.w + (b.w - a.w) * f };
      out.push(a);
      d = Math.hypot(b.x - a.x, b.y - a.y);
      acc = 0;
    }
    acc += d;
  }
  if (out.length < 2) out.push(dense[dense.length - 1]);
  return out;
}

/** Closed uniform Catmull-Rom through `pts` with `n` samples per segment. */
export function roundClosed(pts, n = 3) {
  const L = pts.length, out = [];
  for (let i = 0; i < L; i++) {
    const p0 = pts[(i - 1 + L) % L], p1 = pts[i], p2 = pts[(i + 1) % L], p3 = pts[(i + 2) % L];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  return out;
}

/** Bounding box of points. */
export function bbox(pts, pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) {
    const x = p.x ?? p[0], y = p.y ?? p[1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
}

/**
 * Anti-aliased scanline fill: adds `amp * coverage` of polygon (flat [x,y,x,y...] in pixel coords) into buf.
 */
export function fillPoly(buf, W, H, poly, amp = 1) {
  const n = poly.length / 2;
  const SUB = 2;
  const rows = Array.from({ length: H * SUB }, () => null);
  for (let i = 0; i < n; i++) {
    let ax = poly[i * 2], ay = poly[i * 2 + 1];
    let bx = poly[((i + 1) % n) * 2], by = poly[((i + 1) % n) * 2 + 1];
    if (ay === by) continue;
    if (ay > by) { [ax, bx] = [bx, ax]; [ay, by] = [by, ay]; }
    const r0 = Math.max(0, Math.ceil(ay * SUB - 0.5)), r1 = Math.min(H * SUB, Math.ceil(by * SUB - 0.5));
    for (let r = r0; r < r1; r++) {
      const y = (r + 0.5) / SUB;
      (rows[r] ||= []).push(ax + ((bx - ax) * (y - ay)) / (by - ay));
    }
  }
  const a = amp / SUB;
  for (let r = 0; r < H * SUB; r++) {
    const xs = rows[r];
    if (!xs) continue;
    xs.sort((p, q) => p - q);
    const base = ((r / SUB) | 0) * W;
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const x0 = Math.max(0, xs[k]), x1 = Math.min(W, xs[k + 1]);
      if (x1 <= x0) continue;
      const i0 = x0 | 0, i1 = x1 | 0;
      if (i0 === i1) { buf[base + i0] += a * (x1 - x0); continue; }
      buf[base + i0] += a * (i0 + 1 - x0);
      for (let i = i0 + 1; i < i1; i++) buf[base + i] += a;
      if (i1 < W) buf[base + i1] += a * (x1 - i1);
    }
  }
}

/** Gaussian-like blur (3 box passes, sigma in px). Returns a new buffer; zero outside the image. */
export function blur(src, W, H, sigma) {
  const out = Float32Array.from(src);
  if (sigma < 0.3) return out;
  const tmp = new Float32Array(W * H);
  // fractional box radius so small sigmas still do something
  const r = Math.max(0, (Math.sqrt(4 * sigma * sigma + 1) - 1) / 2);
  const ri = Math.floor(r), frac = r - ri, norm = 1 / (2 * ri + 1 + 2 * frac);
  const pass = (a, b, len, lines, stride, lineStride) => {
    for (let l = 0; l < lines; l++) {
      const o = l * lineStride;
      let sum = 0;
      for (let i = 0; i <= ri && i < len; i++) sum += a[o + i * stride];
      for (let i = 0; i < len; i++) {
        const e0 = i - ri - 1, e1 = i + ri + 1;
        const v0 = e0 >= 0 ? a[o + e0 * stride] : 0, v1 = e1 < len ? a[o + e1 * stride] : 0;
        b[o + i * stride] = (sum + frac * (v0 + v1)) * norm;
        sum += v1;
        if (i - ri >= 0) sum -= a[o + (i - ri) * stride];
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    pass(out, tmp, W, H, 1, W);
    pass(tmp, out, H, W, W, 1);
  }
  return out;
}

/** Multi-source flood: gives non-finite cells the value of the nearest finite cell, up to maxSteps px. */
export function fillNearest(t, W, H, maxSteps = Infinity) {
  let front = [];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (t[i] === Infinity) continue;
      if ((x > 0 && t[i - 1] === Infinity) || (x < W - 1 && t[i + 1] === Infinity)
        || (y > 0 && t[i - W] === Infinity) || (y < H - 1 && t[i + W] === Infinity)) front.push(i);
    }
  }
  for (let s = 0; s < maxSteps && front.length; s++) {
    const next = [];
    for (const i of front) {
      const x = i % W, v = t[i];
      if (x > 0 && t[i - 1] === Infinity) { t[i - 1] = v; next.push(i - 1); }
      if (x < W - 1 && t[i + 1] === Infinity) { t[i + 1] = v; next.push(i + 1); }
      if (i >= W && t[i - W] === Infinity) { t[i - W] = v; next.push(i - W); }
      if (i < W * (H - 1) && t[i + W] === Infinity) { t[i + W] = v; next.push(i + W); }
    }
    front = next;
  }
}
