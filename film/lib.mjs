// Shared helpers for music.mjs, audio.mjs, mux.mjs and verify.mjs. No dependencies.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const FILM = dirname(fileURLToPath(import.meta.url));
export const OUT = join(FILM, "out");
export const SR = 48000;

export function loadTimeline() {
  const t = JSON.parse(readFileSync(join(FILM, "timeline.json"), "utf8"));
  if (!(t.duration > 0) || !Array.isArray(t.voice) || !t.voice.length) {
    throw new Error("timeline.json: need a positive `duration` and a non-empty `voice[]`");
  }
  const voice = [...t.voice].sort((a, b) => a.start - b.start);
  voice.forEach((v, i) => {
    const end = v.start + v.duration;
    if (v.start < 0 || end > t.duration) throw new Error(`timeline.json: ${v.id} runs outside 0..${t.duration}`);
    if (i && v.start < voice[i - 1].start + voice[i - 1].duration) {
      throw new Error(`timeline.json: ${v.id} overlaps ${voice[i - 1].id}`);
    }
  });
  return { ...t, voice };
}

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { maxBuffer: 1 << 29, ...opts });
  if (r.error) throw r.error;
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")}\n${r.stderr}`);
  return r;
}
export const ffmpeg = (args) => run("ffmpeg", ["-hide_banner", "-nostats", ...args]).stderr.toString();

/** Decode any audio file to planar Float32 channels at 48 kHz. */
export function decode(file, channels, filter) {
  const args = ["-v", "error", "-i", file, ...(filter ? ["-af", filter] : []),
    "-ac", String(channels), "-ar", String(SR), "-f", "f32le", "-"];
  const buf = run("ffmpeg", args).stdout;
  const n = Math.floor(buf.length / 4 / channels);
  const out = Array.from({ length: channels }, () => new Float32Array(n));
  for (let i = 0; i < n; i++) for (let c = 0; c < channels; c++) out[c][i] = buf.readFloatLE((i * channels + c) * 4);
  return out;
}

/** Write a WAV; bits = 24 (PCM) or 32 (float). */
export function writeWav(file, chans, bits = 24) {
  const n = chans[0].length, ch = chans.length, bytes = bits / 8;
  const data = n * ch * bytes;
  const b = Buffer.alloc(44 + data);
  b.write("RIFF", 0); b.writeUInt32LE(36 + data, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(bits === 32 ? 3 : 1, 20); b.writeUInt16LE(ch, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * ch * bytes, 28); b.writeUInt16LE(ch * bytes, 32);
  b.writeUInt16LE(bits, 34); b.write("data", 36); b.writeUInt32LE(data, 40);
  let o = 44;
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) {
    const x = chans[c][i];
    if (!Number.isFinite(x)) throw new Error(`non-finite sample at ${i} writing ${file}`);
    if (bits === 32) b.writeFloatLE(x, o);
    else {
      if (Math.abs(x) >= 1) throw new Error(`clipping at sample ${i} writing ${file}`);
      b.writeIntLE(Math.round(x * 8388607), o, 3);
    }
    o += bytes;
  }
  writeFileSync(file, b);
}

export function fit(a, n) {
  const out = new Float32Array(n);
  out.set(a.subarray(0, Math.min(n, a.length)));
  return out;
}

/** RBJ-free direct form I biquad, in place on a copy. */
export function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/** BS.1770 K-weighting at 48 kHz; returns a function loudness(fromSec, toSec) in LUFS (ungated). */
export function kMeter(chans) {
  const s1 = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
  const s2 = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  const n = chans[0].length;
  const acc = new Float64Array(n + 1);
  const w = chans.map((c) => biquad(biquad(c, s1), s2));
  for (let i = 0; i < n; i++) {
    let p = 0;
    for (const c of w) p += c[i] * c[i];
    acc[i + 1] = acc[i] + p;
  }
  return (from, to) => {
    const a = Math.max(0, Math.round(from * SR)), z = Math.min(n, Math.round(to * SR));
    return -0.691 + 10 * Math.log10((acc[z] - acc[a]) / Math.max(1, z - a) + 1e-20);
  };
}

/** Loudest 400 ms (momentary) window fully inside [from, to]. */
export function maxMomentary(meter, from, to) {
  let m = -200;
  for (let t = from; t + 0.4 <= to + 1e-9; t += 0.05) m = Math.max(m, meter(t, t + 0.4));
  return m;
}
