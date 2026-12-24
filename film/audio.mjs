// Narration placement, music ducking, loudness normalisation and subtitles.
// Reads film/timeline.json on every run.   Usage: node film/audio.mjs
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  FILM, OUT, SR, decode, ffmpeg, fit, kMeter, loadTimeline, maxMomentary, run, writeWav,
} from "./lib.mjs";
import { renderMusic } from "./music.mjs";

const TARGET_I = -16, TARGET_TP = -1.5;
const DUCK_BELOW = 16;   // LU under the quietest narration line (requirement: at least 14)
const GAP_BELOW = 7;     // vs the ungated line level; about 8.5 LU under the quietest line as ebur128 reads it
const RAMP = 0.3;

const timeline = loadTimeline();
const { duration, voice } = timeline;
const N = Math.round(duration * SR);
const stems = join(OUT, "stems");
mkdirSync(stems, { recursive: true });
const end = (v) => v.start + v.duration;

// ---------- narration ----------
const narration = [new Float32Array(N), new Float32Array(N)];
const fade = Math.round(0.01 * SR);
for (const v of voice) {
  const [pcm] = decode(join(FILM, v.file), 1, "highpass=f=70");
  if (Math.abs(pcm.length / SR - v.duration) > 0.1) {
    throw new Error(`${v.id}: file is ${(pcm.length / SR).toFixed(2)} s, timeline says ${v.duration} s`);
  }
  const at = Math.round(v.start * SR);
  for (let i = 0; i < pcm.length && at + i < N; i++) {
    const g = Math.min(1, i / fade, (pcm.length - 1 - i) / fade);
    narration[0][at + i] = narration[1][at + i] = pcm[i] * g;
  }
}

// ---------- music level and ducking ----------
const { mix: bed, notes } = renderMusic(timeline);
writeWav(join(stems, "music-bed.wav"), bed, 32);

const vm = kMeter(narration), mm = kMeter(bed);
const quietest = Math.min(...voice.map((v) => vm(v.start, end(v))));
const gaps = [[0, voice[0].start], ...voice.map((v, i) => [end(v), voice[i + 1]?.start ?? duration])];

const duckGain = 10 ** (Math.min(...voice.map((v) => quietest - DUCK_BELOW - mm(v.start, end(v)))) / 20);
// In gaps the loudest moment of the raw bed (away from the ramps) sets the gain.
const gapPeak = Math.max(...gaps.map(([a, b]) => maxMomentary(mm, a + RAMP, b - (b < duration ? RAMP : 0))));
const gapGain = Math.max(duckGain, 10 ** ((quietest - GAP_BELOW - gapPeak) / 20));

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * x));
const depth = new Float32Array(N); // 0 = gap level, 1 = fully ducked
for (const v of voice) {
  const a = Math.max(0, Math.floor((v.start - RAMP) * SR)), b = Math.min(N, Math.ceil((end(v) + RAMP) * SR));
  for (let i = a; i < b; i++) {
    const t = i / SR;
    const d = Math.min(smooth((t - (v.start - RAMP)) / RAMP), smooth((end(v) + RAMP - t) / RAMP));
    depth[i] = Math.max(depth[i], d);
  }
}
const gapDb = 20 * Math.log10(gapGain), duckDb = 20 * Math.log10(duckGain);
// A gentle lift for the four-teas line, applied after the gains are derived so no other line moves.
const teas = voice.find((v) => v.id === "s8");
const LIFT_DB = 3, LIFT_RAMP = 1.5;
const liftDb = (t) => (teas ? LIFT_DB * smooth((t - teas.start) / LIFT_RAMP) * smooth((end(teas) - t) / LIFT_RAMP) : 0);
const ducked = bed.map((c) => c.map((x, i) => x * 10 ** ((gapDb + (duckDb - gapDb) * depth[i] + liftDb(i / SR)) / 20)));

// ---------- true-peak limiter (only trims the few peaks that would block linear loudnorm) ----------
function truePeaks(chans) {
  const taps = 24, phases = [1, 2, 3].map((p) => {
    const h = [];
    for (let k = -taps / 2 + 1; k <= taps / 2; k++) {
      const x = k - p / 4;
      h.push((Math.sin(Math.PI * x) / (Math.PI * x)) * (0.5 + 0.5 * Math.cos((Math.PI * x) / (taps / 2))));
    }
    return h;
  });
  const peak = new Float32Array(N);
  for (const c of chans) {
    for (let i = 0; i < N; i++) {
      let m = Math.abs(c[i]);
      if (m > 0.05 || Math.abs(c[i + 1] ?? 0) > 0.05) {
        for (const h of phases) {
          let s = 0;
          for (let j = 0; j < taps; j++) s += h[j] * (c[i + j - taps / 2 + 1] ?? 0);
          m = Math.max(m, Math.abs(s));
        }
      }
      peak[i] = Math.max(peak[i], m);
    }
  }
  return peak;
}

function limiterGain(peaks, ceiling) {
  const look = Math.round(0.005 * SR);
  const need = peaks.map((p) => (p > ceiling ? ceiling / p : 1));
  const min = new Float32Array(N).fill(1);
  for (let i = 0; i < N; i++) {
    if (need[i] >= 1) continue;
    for (let j = Math.max(0, i - look); j < Math.min(N, i + look + 1); j++) min[j] = Math.min(min[j], need[i]);
  }
  const acc = new Float64Array(N + 1);
  for (let i = 0; i < N; i++) acc[i + 1] = acc[i] + min[i];
  const release = 1 - Math.exp(-1 / (0.08 * SR)), half = look >> 1;
  const g = new Float32Array(N);
  let prev = 1;
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - half), b = Math.min(N, i + half + 1);
    prev = Math.min((acc[b] - acc[a]) / (b - a), prev + (1 - prev) * release);
    g[i] = prev;
  }
  return g;
}

// ---------- two-pass loudnorm ----------
const lnBase = `loudnorm=I=${TARGET_I}:TP=${TARGET_TP}:LRA=20`;
const jsonOf = (log) => JSON.parse(log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1));

function normalise(parts, name) {
  const sum = [0, 1].map((c) => parts[0][c].map((x, i) => parts.reduce((s, p) => s + p[c][i], 0)));
  const peaks = truePeaks(sum);
  const tmp = join(stems, `${name}.pre.wav`), raw = join(stems, `${name}.f32`);
  writeWav(tmp, sum, 32);
  let m = jsonOf(ffmpeg(["-i", tmp, "-af", `${lnBase}:print_format=json`, "-f", "null", "-"]));
  let gain = new Float32Array(N).fill(1), input = sum;
  let ceilingDb = TARGET_TP - (TARGET_I - Number(m.input_i)) - 0.3;
  for (let tries = 0; Number(m.input_tp) + (TARGET_I - Number(m.input_i)) > TARGET_TP - 0.1; tries++) {
    if (tries > 8) throw new Error(`${name}: cannot make room for linear loudnorm`);
    gain = limiterGain(peaks, 10 ** (ceilingDb / 20));
    input = sum.map((c) => c.map((x, i) => x * gain[i]));
    writeWav(tmp, input, 32);
    m = jsonOf(ffmpeg(["-i", tmp, "-af", `${lnBase}:print_format=json`, "-f", "null", "-"]));
    ceilingDb -= 0.2;
  }
  const filter = `${lnBase}:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}`
    + `:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true:print_format=json`;
  const p2 = jsonOf(ffmpeg(["-y", "-i", tmp, "-af", filter, "-ar", String(SR), "-ac", "2", "-f", "f32le", raw]));
  if (p2.normalization_type !== "linear") throw new Error(`${name}: loudnorm fell back to ${p2.normalization_type}`);
  const buf = readFileSync(raw);
  const out = [0, 1].map((c) => {
    const a = new Float32Array(Math.floor(buf.length / 8));
    for (let i = 0; i < a.length; i++) a[i] = buf.readFloatLE(i * 8 + c * 4);
    return fit(a, N);
  });
  rmSync(tmp); rmSync(raw);
  writeWav(join(OUT, `${name}.wav`), out);
  // The linear gain loudnorm really applied (least squares), so stems can be saved at mix level.
  let xy = 0, xx = 0;
  for (let c = 0; c < 2; c++) for (let i = 0; i < N; i++) { xy += out[c][i] * input[c][i]; xx += input[c][i] ** 2; }
  const lin = xy / xx;
  const maxReductionDb = -20 * Math.log10(gain.reduce((a, b) => Math.min(a, b), 1));
  const limited = gain.reduce((n, g) => n + (g < 0.989 ? 1 : 0), 0) / SR;
  console.log(`${name}: loudnorm ${p2.normalization_type}, gain ${(20 * Math.log10(lin)).toFixed(2)} dB, `
    + `limiter max ${maxReductionDb.toFixed(2)} dB, >0.1 dB for ${limited.toFixed(2)} s`);
  return { gain, lin };
}

normalise([narration], "audio-voice");
const { gain, lin } = normalise([narration, ducked], "audio-music");
const atMix = (chans) => chans.map((c) => c.map((x, i) => x * gain[i] * lin));
writeWav(join(stems, "mix-voice-stem.wav"), atMix(narration), 32);
writeWav(join(stems, "mix-music-stem.wav"), atMix(ducked), 32);

// ---------- subtitles ----------
const lines = JSON.parse(readFileSync(join(FILM, "narration.json"), "utf8")).lines;
const stamp = (s) => {
  const ms = Math.round(s * 1000), p = (v, w = 2) => String(v).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
const srt = voice.map((v, i) => {
  const l = lines.find((x) => x.id === v.id);
  if (!l) throw new Error(`narration.json has no line ${v.id}`);
  return `${i + 1}\n${stamp(v.start)} --> ${stamp(end(v))}\n${(l.caption ?? l.say).normalize("NFC")}\n`;
}).join("\n");
writeFileSync(join(OUT, "shanvi-gioi-thieu.srt"), srt, "utf8");

writeFileSync(join(stems, "build.json"), JSON.stringify({
  duration, voice: voice.map((v) => [v.id, v.start, v.duration]),
  gapGainDb: +gapDb.toFixed(2), duckGainDb: +duckDb.toFixed(2), pluckAttacks: notes,
}, null, 2));
console.log(`music gain: gaps ${gapDb.toFixed(2)} dB, under voice ${duckDb.toFixed(2)} dB (depth ${(gapDb - duckDb).toFixed(2)} dB)`);
console.log(`pluck attacks (s): ${notes.map((n) => n.at).join(" ")}`);
