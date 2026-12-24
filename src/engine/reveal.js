// Turns the manifest into paint units and answers "how far is this sprite painted?".
import { LAYERS, layerScale } from './camera.js';
import { SCHEDULE, OFFSETS, INTRO, cameraAt, ramp, clamp01 } from '../story/story.js';

const LUT = 2400; // fine enough that no reveal peak slips between two samples
// from here on everything the camera has reached is finished: the finale holds a completed painting
const FINISH = [0.93, 0.985];
const SCHEDULED_HEADS = new Set(SCHEDULE.map(([prefix]) => prefix.split('.')[0]));

// A group is one brush progress `g`: its wash, knock and line sprites share it and take
// their own slice through `seq`. Sway belongs to the sprite (by pivot), not to the group.
export function buildUnits(sprites) {
  const units = new Map();
  for (const s of sprites) {
    const key = `${s.group}|${s.layer}`;
    let u = units.get(key);
    if (!u) {
      const schedule = SCHEDULE.find(([prefix]) => s.group.startsWith(prefix))?.[0] ?? null;
      if (!schedule && SCHEDULED_HEADS.has(s.group.split('.')[0])) console.warn('[art] group without a schedule:', s.group);
      u = {
        group: s.group,
        layer: LAYERS[s.layer] || LAYERS.main,
        layerName: s.layer,
        schedule,
        offset: OFFSETS.find(([prefix]) => s.group.startsWith(prefix))?.[0] ?? null,
        x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity,
        lut: null,
        intro: null,
      };
      units.set(key, u);
    }
    u.x0 = Math.min(u.x0, s.x);
    u.y0 = Math.min(u.y0, s.y);
    u.x1 = Math.max(u.x1, s.x + s.w);
    u.y1 = Math.max(u.y1, s.y + s.h);
    s.unit = u;
    // everything hanging on one pivot moves as one: the phase comes from the pivot
    s.phase = hashPhase(s.pivot ? s.pivot.map(Math.round).join(',') : s.id);
  }
  return [...units.values()];
}

function hashPhase(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) / 4294967295) * Math.PI * 2;
}

// camera-driven progress: a narrow group paints while its left edge travels from 88% to
// 50% of the screen; a group wider than that paints along with the advancing paper edge.
function cameraReveal(u, cam, W, H) {
  const k = layerScale(u.layer, cam, H);
  const left = (u.x0 - cam.x) * k + W / 2;
  const span = (u.x1 - u.x0) * k;
  const front = span > W ? 1.0 : 0.88;
  return clamp01((front * W - left) / Math.max((front - 0.5) * W, span));
}

const introKey = (u) => {
  const head = u.group.split('.')[0];
  return INTRO[head] ? head : INTRO[u.layerName] ? u.layerName : 'main';
};

// Running maximum over p, so zooming in never un-paints what was already painted,
// while the value stays a pure function of p (rebuilt on resize).
export function prepareReveal(units, W, H, portrait) {
  const view = { portrait, aspect: W / H };
  const cams = Array.from({ length: LUT + 1 }, (_, i) => cameraAt(i / LUT, view));
  for (const u of units) {
    u.lut = null;
    u.intro = null;
    if (u.schedule) continue;
    const lut = new Float32Array(LUT + 1);
    let max = 0;
    for (let i = 0; i <= LUT; i++) lut[i] = max = Math.max(max, cameraReveal(u, cams[i], W, H));
    u.lut = lut;

    const cam = cams[0];
    const k = layerScale(u.layer, cam, H);
    const left = (u.x0 - cam.x) * k + W / 2;
    const right = (u.x1 - cam.x) * k + W / 2;
    const top = (u.y0 - cam.y) * k + H / 2;
    const bottom = (u.y1 - cam.y) * k + H / 2;
    if (right > 0 && left < W && bottom > 0 && top < H) {
      // part of the opening vista: the intro paints it up to the edge of the first screen
      const span = right - left;
      u.intro = { key: introKey(u), target: span > W ? clamp01((1.05 * W - left) / span) : 1 };
    }
  }
}

export function unitReveal(u, state, introT, W, H) {
  if (u.schedule) return state.g[u.schedule];
  const i = Math.floor(state.p * LUT);
  let v = Math.max(u.lut[i], cameraReveal(u, state.cam, W, H), ramp(state.p, ...FINISH));
  if (u.intro) {
    const [a, b] = INTRO[u.intro.key];
    const k = ramp(introT, a, b);
    v = Math.max(v, u.intro.target) * (k * k * (3 - 2 * k) * 0.4 + k * 0.6);
  }
  return v;
}

export const spriteReveal = (s, g) => {
  const [a, b] = s.seq || [0, 1];
  return ramp(g, a, b);
};
