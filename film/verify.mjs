// Measurements on the built audio, plus review pictures.   Usage: node film/verify.mjs
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FILM, OUT, SR, ffmpeg, loadTimeline, run } from "./lib.mjs";

const { duration, voice } = loadTimeline();
const stems = join(OUT, "stems"), review = join(OUT, "review");
mkdirSync(review, { recursive: true });
const end = (v) => v.start + v.duration;
const RAMP = 0.3;

console.log(`timeline duration ${duration} s`);
for (const name of ["audio-voice.wav", "audio-music.wav"]) {
  const file = join(OUT, name);
  const probe = run("ffprobe", ["-v", "error", "-show_entries", "stream=sample_rate,channels,duration_ts,duration",
    "-of", "compact=p=0", file]).stdout.toString().trim();
  const eb = ffmpeg(["-i", file, "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"]);
  const sum = eb.slice(eb.lastIndexOf("Summary"));
  const get = (re) => re.exec(sum)?.[1];
  console.log(`\n${name}: ${probe}`);
  console.log(`  I ${get(/I:\s+(-?[\d.]+) LUFS/)} LUFS, LRA ${get(/LRA:\s+(-?[\d.]+) LU/)} LU, true peak ${get(/Peak:\s+(-?[\d.]+) dBFS/)} dBTP`);
  const st = ffmpeg(["-i", file, "-af", "astats=measure_perchannel=none", "-f", "null", "-"]);
  for (const key of ["DC offset", "Peak level dB", "Peak count", "Number of NaNs", "Number of Infs"]) {
    const m = new RegExp(`${key}: (\\S+)`).exec(st);
    if (m) console.log(`  ${key}: ${m[1]}`);
  }
}

// Loudness of a cut of a stem, measured by ffmpeg's ebur128 (integrated, or loudest momentary).
function cut(file, a, b) {
  const log = ffmpeg(["-i", file, "-af", `atrim=${a.toFixed(4)}:${b.toFixed(4)},ebur128=framelog=info`, "-f", "null", "-"]);
  const sum = log.slice(log.lastIndexOf("Summary"));
  const I = Number(/I:\s+(-?[\d.]+) LUFS/.exec(sum)?.[1]);
  const M = Math.max(...[...log.matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => +m[1]).filter((v) => v > -120));
  return { I, M };
}
const vs = join(stems, "mix-voice-stem.wav"), ms = join(stems, "mix-music-stem.wav");
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : "-").padStart(6);

console.log("\nUnder narration (stems at final-mix level, LUFS)");
console.log("line   window         voice  music  below  music maxM  below(maxM)");
const lineStats = voice.map((v) => {
  const a = cut(vs, v.start, end(v)), b = cut(ms, v.start, end(v));
  console.log(`${v.id.padEnd(5)} ${v.start.toFixed(2).padStart(5)}-${end(v).toFixed(2).padEnd(5)}  ${f1(a.I)} ${f1(b.I)} ${f1(a.I - b.I)} ${f1(b.M)}      ${f1(a.I - b.M)}`);
  return { v: a.I, below: a.I - b.I };
});
const quietest = Math.min(...lineStats.map((s) => s.v));
console.log(`smallest margin ${Math.min(...lineStats.map((s) => s.below)).toFixed(1)} LU (rule: >= 14)`);

console.log(`\nIn the gaps (ramps excluded); quietest line = ${quietest.toFixed(1)} LUFS`);
console.log("gap          window         music I  maxM   maxM below quietest line");
const gaps = [[0, voice[0].start], ...voice.map((v, i) => [end(v), voice[i + 1]?.start ?? duration])];
gaps.forEach(([a, b], i) => {
  const from = i ? a + RAMP : a, to = b < duration ? b - RAMP : b;
  const r = cut(ms, from, to);
  const label = `${i ? voice[i - 1].id : "open"}-${voice[i]?.id ?? "end"}`;
  console.log(`${label.padEnd(12)} ${from.toFixed(2).padStart(5)}-${to.toFixed(2).padEnd(5)}  ${f1(r.I)} ${f1(r.M)} ${f1(quietest - r.M)}`);
});

console.log("\nOnsets in audio-voice.wav (silencedetect -40 dB, 20 ms)");
const sd = (file) => [...ffmpeg(["-i", file, "-af", "silencedetect=noise=-40dB:d=0.02", "-f", "null", "-"])
  .matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
const ends = sd(join(OUT, "audio-voice.wav"));
console.log("line  start   onset   onset-start  source lead-in  onset-(start+lead-in)");
for (const v of voice) {
  const onset = ends.find((t) => t >= v.start - 0.15);
  const lead = sd(join(FILM, v.file))[0] ?? 0;
  console.log(`${v.id.padEnd(5)} ${v.start.toFixed(2).padStart(5)} ${onset.toFixed(3).padStart(7)} ${(onset - v.start).toFixed(3).padStart(9)} ${lead.toFixed(3).padStart(13)} ${(onset - v.start - lead).toFixed(3).padStart(17)}`);
}

const pic = (args) => ffmpeg(["-y", "-v", "error", ...args]);
for (const [src, png] of [[join(stems, "music-bed.wav"), "spectrogram-music-bed.png"], [join(OUT, "audio-music.wav"), "spectrogram-mix.png"]]) {
  pic(["-i", src, "-lavfi", "showspectrumpic=s=1920x720:mode=combined:fscale=log:scale=log:legend=0:start=30:stop=16000",
    "-frames:v", "1", join(review, png)]);
}
// Voice (top) and music (bottom) stems on one time axis, same vertical scale.
pic(["-i", vs, "-i", ms, "-filter_complex",
  "[0:a]aformat=channel_layouts=mono,showwavespic=s=1920x360:colors=0x222222:scale=sqrt[a];" +
  "[1:a]aformat=channel_layouts=mono,showwavespic=s=1920x360:colors=0x2f6f4f:scale=sqrt[b];" +
  "color=white:s=1920x724[bg];[a][b]vstack[s0];[s0]pad=1920:724:0:0:color=white@0[s];[bg][s]overlay=format=auto",
  "-frames:v", "1", join(review, "waveform-stems.png")]);
console.log(`\nreview images in ${review}; sample rate ${SR}`);
