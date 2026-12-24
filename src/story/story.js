// The whole film as data. Everything on screen is a pure function of scroll progress p
// (evaluate), so scrubbing backwards restores earlier frames exactly.
import { gsap } from 'gsap';

// ---------------------------------------------------------------- schedule
// group prefix          from    to      (groups not listed are painted by the camera)
export const SCHEDULE = [
  ['seed.soil',          0.145,  0.185],
  ['seed.seed',          0.175,  0.205],
  ['seed.root',          0.205,  0.275],
  ['seed.sprout',        0.235,  0.300],
  ['tree.s2',            0.305,  0.350],
  ['tree.s3',            0.355,  0.400],
  ['tree.s4',            0.405,  0.455],
  ['tree.green',         0.420,  0.460],
  ['ancient.rock',       0.500,  0.535],
  ['ancient.root',       0.525,  0.555],
  ['ancient.trunk',      0.540,  0.590],
  ['ancient.branch',     0.575,  0.615],
  ['ancient.canopy',     0.600,  0.645],
  ['ancient.moss',       0.625,  0.655],
  ['ancient.bud',        0.640,  0.660],
  ['people.tree',        0.662,  0.702],
  ['people.fig',         0.690,  0.745],
  ['craft.house',        0.757,  0.792],
  ['craft.tray',         0.775,  0.810],
  ['craft.wok',          0.800,  0.840],
  ['craft.fig',          0.815,  0.855],
  ['craft.tea',          0.845,  0.875],
  ['essence.cup',        0.885,  0.925],
  ['essence.tea',        0.915,  0.935],
  ['essence.mountain',   0.930,  0.985],
];

// text window per chapter: fade in [a,b], fade out [c,d]; windows never overlap.
// hold = where the chapter rests (rail / capture): late, so the scene is nearly painted;, painted = fully painted state (reduced motion)
export const TIMING = [
  { from: 0.00, text: [-1, -1, 0.085, 0.100],        hold: 0.050, painted: 0.050 },
  { from: 0.13, text: [0.160, 0.178, 0.278, 0.295],  hold: 0.277, painted: 0.299 },
  { from: 0.30, text: [0.305, 0.323, 0.444, 0.460],  hold: 0.443, painted: 0.460 },
  { from: 0.49, text: [0.520, 0.538, 0.654, 0.664],  hold: 0.653, painted: 0.660 },
  { from: 0.66, text: [0.686, 0.702, 0.743, 0.757],  hold: 0.742, painted: 0.752 },
  { from: 0.76, text: [0.763, 0.781, 0.862, 0.877],  hold: 0.861, painted: 0.875 },
  { from: 0.88, text: [0.893, 0.910, 0.934, 0.949],  hold: 0.932, painted: 0.932 },
];
export const ENDING = { from: 0.945, in: [0.952, 0.978], painted: 1 };

export const INTRO = { // seconds after load: the first screen paints itself
  sky: [0.0, 1.6], far: [0.1, 1.9], mid: [0.9, 2.8], near: [1.7, 3.6], ground: [2.5, 4.3], main: [2.5, 4.3], fore: [3.0, 4.5],
  text: [1.6, 3.4], cue: [3.6, 4.5],
};

// camera: [p, x, y, zoom, extraY, relief]
// Screens wider than 16:9 magnify the world to fill their width, which crops top and bottom.
// extraY: extra tilt, on those screens (full value at 21:9) or, upright, on short phones.
// relief: share of that magnification given back (0..1), so a tall subject stays whole.
const CAMERA = {
  // chapters 2 and 3: the plant sits at ~38% from the left, the words on the right
  landscape: [
    [0.00, 1250, 545, 1.00], [0.10, 1500, 535, 1.00], [0.16, 2376, 811, 2.60, 20], [0.225, 2376, 811, 2.60, 20],
    [0.30, 2400, 760, 2.10, 30, 0.4], [0.46, 2437, 640, 1.40, 55, 0.4],
    [0.52, 3650, 480, 1.00, -37, 0.6], [0.66, 3900, 470, 0.96, -30, 0.6],
    [0.697, 4830, 560, 1.45, -22, 0.7], [0.76, 4855, 560, 1.45, -22, 0.7], [0.81, 5870, 625, 1.50], [0.88, 5940, 625, 1.50],
    [0.912, 7100, 700, 1.80], [1.00, 7100, 340, 1.00, 170],
  ],
  // the subject sits in the upper ~58%, the text in the lower block
  portrait: [
    [0.00, 1200, 750, 0.62], [0.10, 1350, 750, 0.62], [0.16, 2300, 902, 2.00], [0.225, 2300, 902, 2.00],
    [0.30, 2300, 862, 1.60], [0.46, 2308, 790, 1.05], [0.52, 3800, 700, 0.68], [0.66, 3825, 690, 0.70],
    [0.697, 4670, 700, 0.85], [0.76, 4690, 700, 0.85], [0.81, 5978, 780, 1.27], [0.88, 5984, 780, 1.27],
    [0.912, 7100, 870, 1.50], [1.00, 7100, 730, 0.62, 100], // short phones: the ground clears the lockup
  ],
};
// screens wider than this see no more of the world than a 16:9 screen does, except where a
// keyframe gives relief
export const MAX_ASPECT = 16 / 9;

// groups that drift over the paper: [prefix, [[p, dx, dy], …]] in world units
export const OFFSETS = [
  // the sun climbs out of the frame and never comes back
  ['sky.sun', [[0.08, 0, 0], [0.115, 14, -110], [0.16, 48, -470], [0.20, 70, -640]]],
  ['sky.warm', [[0.08, 0, 0], [0.20, 0, -130]]],
];

// atmosphere tracks: [p, value]; the mist thickens while it rains
const MIST = [
  [[0, 0.80], [0.16, 0.55], [0.315, 0.60], [0.345, 1.00], [0.372, 1.00], [0.43, 0.55], [0.66, 0.60], [0.90, 0.70], [1, 1.00]],
  [[0, 0.70], [0.20, 0.35], [0.315, 0.45], [0.345, 0.95], [0.372, 0.95], [0.44, 0.35], [0.70, 0.50], [0.88, 0.40], [1, 0.95]],
  [[0, 0.45], [0.16, 0.12], [0.315, 0.20], [0.345, 0.55], [0.372, 0.55], [0.43, 0.12], [0.90, 0.18], [1, 0.60]],
];
const RAIN = [[0.320, 0], [0.343, 1], [0.362, 1], [0.385, 0]];
// steam rising from the wok and from the cup: where, how tall, and when
export const STEAM_SOURCES = [
  { anchor: [5895, 735], height: 430, track: [[0.820, 0], [0.860, 1], [0.884, 1], [0.905, 0]] },
  { anchor: [7100, 694], height: 520, track: [[0.920, 0], [0.945, 1], [0.970, 0.9], [1, 0.55]] },
];
// multiplies the paper; kept within 3% of 1 so the sheet stays the same ivory
const LIGHT = [
  [0, [1, 1, 1]], [0.31, [1, 1, 1]], [0.345, [0.970, 0.978, 0.988]], [0.370, [0.972, 0.980, 0.988]],
  [0.420, [1, 0.992, 0.976]], [0.52, [1, 0.998, 0.992]], [0.88, [1, 0.998, 0.992]], [0.95, [1, 0.990, 0.972]],
];

// ---------------------------------------------------------------- evaluation
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ramp = (v, a, b) => (b <= a ? (v >= b ? 1 : 0) : clamp01((v - a) / (b - a)));
const ease = gsap.parseEase('sine.inOut');

function segment(keys, p) {
  if (p <= keys[0][0]) return [0, 0, 0];
  const last = keys.length - 1;
  if (p >= keys[last][0]) return [last, last, 0];
  let i = 0;
  while (p > keys[i + 1][0]) i++;
  return [i, i + 1, ease((p - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))];
}
function track(keys, p) {
  const [a, b, k] = segment(keys, p);
  return keys[a][1] + (keys[b][1] - keys[a][1]) * k;
}

// 0..1: how squat an upright screen is, between tall phones and tablets
const shortPhone = (aspect) => ramp(aspect, 0.47, 0.55) * (1 - ramp(aspect, 0.64, 0.74));

// `view` is the shape of the screen: { portrait, aspect }
export function cameraAt(p, view) {
  const keys = view.portrait ? CAMERA.portrait : CAMERA.landscape;
  const [a, b, k] = segment(keys, p);
  const A = keys[a], B = keys[b];
  const lerp = (i) => (A[i] ?? 0) + ((B[i] ?? 0) - (A[i] ?? 0)) * k;
  const wide = view.portrait ? 1 : Math.max(1, view.aspect / MAX_ASPECT);
  return {
    x: lerp(1),
    y: lerp(2) + lerp(4) * (view.portrait ? shortPhone(view.aspect) : clamp01((wide - 1) * 3)),
    zoom: Math.exp(Math.log(A[3]) + (Math.log(B[3]) - Math.log(A[3])) * k),
    fit: 1 + (wide - 1) * (1 - lerp(5)), // magnifies every layer alike (see layerScale)
  };
}

export function offsetAt(keys, p) {
  const [a, b, k] = segment(keys, p);
  return [1, 2].map((i) => keys[a][i] + (keys[b][i] - keys[a][i]) * k);
}

export function chapterAt(p) {
  let i = TIMING.length - 1;
  while (i > 0 && p < TIMING[i].from) i--;
  return i;
}

const textAt = (p, [a, b, c, d]) => ramp(p, a, b) * (1 - ramp(p, c, d));

export function evaluate(p, view) {
  const g = {};
  for (const [key, a, b] of SCHEDULE) g[key] = ramp(p, a, b);
  const [la, lb, lk] = segment(LIGHT, p);
  return {
    p,
    cam: cameraAt(p, view),
    g,
    off: Object.fromEntries(OFFSETS.map(([prefix, keys]) => [prefix, offsetAt(keys, p)])),
    mist: MIST.map((m) => track(m, p)),
    rain: track(RAIN, p),
    steam: STEAM_SOURCES.map((s) => track(s.track, p)),
    light: LIGHT[la][1].map((v, i) => v + (LIGHT[lb][1][i] - v) * lk),
    text: TIMING.map((c) => textAt(p, c.text)),
    end: ramp(p, ...ENDING.in),
    chapter: chapterAt(p),
  };
}

// Reduced motion: jump between fully painted chapter states (index 7 = ending).
export function restState(index, view) {
  const ending = index >= TIMING.length;
  const s = evaluate(ending ? ENDING.painted : TIMING[index].painted, view);
  s.text = TIMING.map((_, i) => (i === index ? 1 : 0));
  s.end = ending ? 1 : 0;
  s.rain = 0;
  if (index === 6) for (const k of Object.keys(s.g)) if (k.startsWith('essence.')) s.g[k] = 1;
  return s;
}
export const restIndex = (p) => (p >= ENDING.from ? TIMING.length : chapterAt(p));

// master timeline: a single linear 0..1 clock that ScrollTrigger scrubs
export function createClock() {
  const clock = { p: 0 };
  const timeline = gsap.to(clock, { p: 1, duration: 1, ease: 'none', paused: true });
  return { clock, timeline };
}
