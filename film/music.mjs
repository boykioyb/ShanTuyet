// Original music bed for the Shanvi film, synthesised from scratch (no samples, no quoted melody).
// Deterministic: every random choice comes from a seeded generator.
// Usage: node film/music.mjs [out.wav]      (audio.mjs also imports renderMusic())
//
// Layers: a D drone and slow-breathing pad (additive sines), sparse plucked "zither" notes
// (additive partials with individual decays, pitch bends and grace notes), and a generated
// stereo noise impulse response for the reverb tail. D minor pentatonic: D F G A C.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OUT, SR, biquad, loadTimeline, writeWav } from "./lib.mjs";

const TAU = Math.PI * 2;
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function rng(seedText) {
  let h = 2166136261;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));

// ---------- pad ----------
// One held note that swells in over `att` s and out over `rel` s, breathing slowly.
function padNote([L, R], midi, from, to, amp, rand, att = 3.5, rel = 4.5) {
  const f = hz(midi);
  const i0 = Math.max(0, Math.round(from * SR));
  const i1 = Math.min(L.length, Math.round((to + rel) * SR));
  const harm = [1, 0.32, 0.12, 0.05];
  const breathRate = 0.07 + rand() * 0.06, breathPhase = rand() * TAU;
  for (const [buf, cents] of [[L, -3.5], [R, 3.5]]) {
    const voices = [cents, cents * -0.35].map((c) => ({ f: f * 2 ** (c / 1200), p: rand() * TAU }));
    for (let i = i0; i < i1; i++) {
      const t = i / SR;
      const env = smooth((t - from) / att) * (1 - smooth((t - to) / rel));
      const breath = 1 + 0.22 * Math.sin(TAU * breathRate * t + breathPhase);
      let s = 0;
      for (const v of voices) {
        const ph = v.p + TAU * v.f * (t - from);
        for (let k = 0; k < harm.length; k++) s += harm[k] * Math.sin(ph * (k + 1));
      }
      buf[i] += amp * env * breath * s * 0.5;
    }
  }
}

// ---------- plucked string ----------
// bend: semitones the pitch starts away from the target (slides in), press: late upward press.
function pluck([L, R], midi, at, amp, pan, rand, { bend = 0, press = 0, decay = 2.6, len = 6 } = {}) {
  const f0 = hz(midi);
  const i0 = Math.round(at * SR);
  const n = Math.min(Math.round(len * SR), L.length - i0);
  if (n <= 0) return;
  const partials = [];
  const pos = 0.16 + rand() * 0.05; // pluck position shapes the spectrum
  for (let k = 1; k <= 24; k++) {
    const stretch = Math.sqrt(1 + 0.00008 * k * k);
    if (f0 * k * stretch > 11000) break;
    partials.push({
      ratio: k * stretch,
      a: Math.sin(Math.PI * k * pos) / k ** 1.25,
      tau: decay / (1 + 0.45 * (k - 1) ** 1.15),
    });
  }
  const env = partials.map(() => 1);
  const step = partials.map((p) => Math.exp(-1 / (p.tau * SR)));
  const gl = Math.cos(((pan + 1) * Math.PI) / 4), gr = Math.sin(((pan + 1) * Math.PI) / 4);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const vib = smooth((t - 0.45) / 0.8) * 0.09 * Math.sin(TAU * 4.6 * t); // semitones
    const semis = bend * Math.exp(-t / 0.09) + press * smooth((t - 0.35) / 0.3) + vib;
    ph += (TAU * f0 * 2 ** (semis / 12)) / SR;
    let s = 0;
    for (let k = 0; k < partials.length; k++) {
      s += partials[k].a * env[k] * Math.sin(ph * partials[k].ratio);
      env[k] *= step[k];
    }
    const edge = smooth(t / 0.006) * (1 - smooth((t - (n / SR - 0.4)) / 0.4)); // no clicks
    L[i0 + i] += s * edge * amp * gl;
    R[i0 + i] += s * edge * amp * gr;
  }
}

// ---------- reverb ----------
function fft(re, im, inverse) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 1 : -1) * TAU) / len;
    for (let k = 0; k < len / 2; k++) {
      const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
      for (let a = k; a < n; a += len) {
        const b = a + len / 2;
        const tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
      }
    }
  }
}

function convolve(x, ir) {
  const size = 1 << 19, block = size - ir.length + 1;
  const hr = new Float64Array(size), hi = new Float64Array(size);
  hr.set(ir);
  fft(hr, hi, false);
  const out = new Float32Array(x.length);
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let s = 0; s < x.length; s += block) {
    re.fill(0); im.fill(0);
    re.set(x.subarray(s, s + block));
    fft(re, im, false);
    for (let i = 0; i < size; i++) {
      const r = re[i] * hr[i] - im[i] * hi[i];
      im[i] = re[i] * hi[i] + im[i] * hr[i];
      re[i] = r;
    }
    fft(re, im, true);
    for (let i = 0; i < size && s + i < x.length; i++) out[s + i] += re[i] / size;
  }
  return out;
}

// Exponentially decaying noise whose top end dies faster than its body. Unit energy.
function impulse(seed, t60 = 3.6) {
  const rand = rng(seed);
  const n = Math.round(t60 * SR), pre = Math.round(0.028 * SR);
  const ir = new Float64Array(n + pre);
  let lp = 0, energy = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const coef = 0.65 * Math.exp(-t / 0.9) + 0.08; // one-pole low-pass closing over time
    lp += coef * (rand() * 2 - 1 - lp);
    const v = lp * Math.exp((-6.91 * t) / t60) * smooth(t / 0.02);
    ir[pre + i] = v;
    energy += v * v;
  }
  return ir.map((v) => v / Math.sqrt(energy));
}

// ---------- arrangement ----------
// MIDI: D2=38 A2=45 D3=50 F3=53 G3=55 A3=57 C4=60 D4=62 F4=65 G4=67 A4=69 C5=72 D5=74
const SCALE = [62, 65, 67, 69, 72, 74, 77];
const CHORDS = [ // upper pad voicing per narration line, cycled
  [57, 62, 65], // D F A
  [55, 62, 67], // D G (open)
  [57, 60, 65], // F A C over D
  [55, 60, 62], // G C D
];

export function renderMusic(timeline = loadTimeline()) {
  const { duration, voice } = timeline;
  const N = Math.round(duration * SR);
  const pad = [new Float32Array(N), new Float32Array(N)];
  const strings = [new Float32Array(N), new Float32Array(N)];
  const lift = voice.find((v) => v.id === "s8");
  const last = voice[voice.length - 1];
  const end = (v) => v.start + v.duration;

  // Drone for the whole film.
  const drone = rng("drone");
  padNote(pad, 38, 0, duration, 0.070, drone, 2.0);
  padNote(pad, 45, 0, duration, 0.048, drone, 2.5);
  padNote(pad, 50, 0, duration, 0.048, drone, 2.2);

  // Harmony changes slowly, shortly before each line.
  const marks = [0, ...voice.slice(1).map((v) => v.start - 2), duration];
  voice.forEach((v, i) => {
    const rand = rng(`pad-${v.id}`);
    const from = marks[i], to = marks[i + 1];
    let notes = CHORDS[i % CHORDS.length];
    if (v === lift) notes = [57, 60, 65, 69, 72]; // the four teas: fuller and higher
    if (v === last && voice.length > 1) notes = [57, 62, 69]; // home on open D
    notes.forEach((m) => padNote(pad, m, from, to, m >= 69 ? 0.018 : 0.035, rand));
  });

  // One phrase in each gap between lines; nothing before the first line.
  const notes = [];
  for (let i = 0; i < voice.length - 1; i++) {
    const rand = rng(`phrase-${voice[i].id}`);
    const from = end(voice[i]) + 0.35;
    const to = voice[i + 1].start - 1.0; // last attack
    if (to < from - 0.3) continue;
    const span = Math.max(0, to - from);
    const count = span < 0.5 ? 1 : Math.min(4, 1 + Math.round(span / 1.1));
    let idx = 1 + Math.floor(rand() * 4);
    for (let k = 0; k < count; k++) {
      const jitter = k && k < count - 1 ? (rand() - 0.5) * 0.22 : 0;
      const at = from + (count > 1 ? (span * k) / (count - 1) : 0) + jitter;
      if (k) idx += (rand() < 0.5 ? -1 : 1) * (rand() < 0.75 ? 1 : 2);
      idx = Math.max(0, Math.min(SCALE.length - 1, idx));
      const lifted = voice[i + 1] === lift || voice[i] === lift;
      const midi = SCALE[idx];
      const pan = -0.35 + rand() * 0.7;
      const grace = k === 0 && rand() < 0.6 && idx > 0;
      if (grace) pluck(strings, SCALE[idx - 1], at - 0.11, 0.07, pan, rand, { decay: 0.5, len: 1.2 });
      const bend = !grace && rand() < 0.3 ? -1 : 0;
      const press = k === count - 1 && rand() < 0.5 ? 0.18 : 0;
      pluck(strings, midi, at, 0.16 + rand() * 0.05, pan, rand, { bend, press });
      if (lifted && k === 0) pluck(strings, midi - 12, at + 0.04, 0.10, -pan, rand, { decay: 3.2 });
      notes.push({ at: +at.toFixed(2), midi, gapAfter: voice[i].id });
    }
  }

  // Final resolution: D rolled across three strings after the last line, left to ring.
  const at = Math.min(end(last) + 0.3, duration - 2.6);
  const rand = rng("final");
  pluck(strings, 50, at, 0.17, -0.2, rand, { decay: 4.5, len: 8 });
  pluck(strings, 57, at + 0.09, 0.12, 0.25, rand, { decay: 4, len: 8 });
  pluck(strings, 62, at + 0.19, 0.19, 0.0, rand, { decay: 4.5, len: 8, bend: -0.5 });
  notes.push({ at: +at.toFixed(2), midi: 62, gapAfter: last.id });

  // Reverb, sum, DC/sub-bass removal (2nd order high-pass near 35 Hz), film fades.
  const w = Math.tan((Math.PI * 35) / SR), q = Math.SQRT1_2, norm = 1 / (1 + w / q + w * w);
  const hp = [norm, -2 * norm, norm, 2 * (w * w - 1) * norm, (1 - w / q + w * w) * norm];
  const irs = [impulse("ir-left"), impulse("ir-right")];
  const mix = [0, 1].map((c) => {
    const send = new Float32Array(N);
    for (let i = 0; i < N; i++) send[i] = strings[c][i] + 0.35 * pad[c][i];
    const wet = convolve(send, irs[c]);
    const dry = new Float32Array(N);
    for (let i = 0; i < N; i++) dry[i] = 0.85 * pad[c][i] + 0.8 * strings[c][i] + 0.42 * wet[i];
    const out = biquad(dry, hp);
    for (let i = 0; i < N; i++) {
      const t = i / SR;
      out[i] *= smooth(t / 1.5) * smooth((duration - 1 / SR - t) / 2.5);
    }
    return out;
  });
  return { mix, notes };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(join(OUT, "stems"), { recursive: true });
  const file = process.argv[2] ?? join(OUT, "stems", "music-bed.wav");
  const { mix, notes } = renderMusic();
  writeWav(file, mix, 32);
  console.log(`${file}\npluck attacks (s): ${notes.map((n) => n.at).join(" ")}`);
}
