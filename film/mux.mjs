// Put the two sound mixes on the silent picture.
// Usage: node film/mux.mjs [picture.mp4] [outDir]      (defaults: film/out/picture.mp4, film/out)
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { OUT, ffmpeg, loadTimeline, run } from "./lib.mjs";

function fail(msg) {
  console.error(`mux: ${msg}`);
  process.exit(1);
}

const { duration, fps = 30 } = loadTimeline();
const picture = resolve(process.argv[2] ?? join(OUT, "picture.mp4"));
const outDir = resolve(process.argv[3] ?? OUT);
const jobs = [
  { audio: join(OUT, "audio-music.wav"), out: join(outDir, "shanvi-gioi-thieu.mp4") },
  { audio: join(OUT, "audio-voice.wav"), out: join(outDir, "shanvi-gioi-thieu-chi-giong.mp4") },
];

// Check everything before writing anything.
for (const f of [picture, ...jobs.map((j) => j.audio)]) if (!existsSync(f)) fail(`missing input ${f}`);

const probe = (file, stream) => {
  let out;
  try {
    out = run("ffprobe", ["-v", "error", "-select_streams", stream, "-show_entries", "stream=duration",
      "-of", "csv=p=0", file]).stdout.toString().trim();
  } catch {
    fail(`cannot read ${file} (damaged, or still being written)`);
  }
  const d = parseFloat(out);
  if (!Number.isFinite(d)) fail(`no ${stream === "v:0" ? "video" : "audio"} stream with a duration in ${file}`);
  return d;
};
const frame = 1 / fps + 1e-4;
const pd = probe(picture, "v:0");
if (Math.abs(pd - duration) > frame) {
  fail(`picture lasts ${pd.toFixed(3)} s but the timeline says ${duration} s (more than one frame apart)`);
}
for (const { audio } of jobs) {
  const ad = probe(audio, "a:0");
  if (Math.abs(ad - duration) > frame) {
    fail(`${audio} lasts ${ad.toFixed(3)} s but the timeline says ${duration} s; run: node film/audio.mjs`);
  }
}

mkdirSync(outDir, { recursive: true });
for (const { audio, out } of jobs) {
  const tmp = out.replace(/\.mp4$/, ".tmp.mp4");
  try {
    ffmpeg(["-y", "-v", "error", "-i", picture, "-i", audio, "-map", "0:v:0", "-map", "1:a:0",
      "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2",
      "-movflags", "+faststart", tmp]);
    renameSync(tmp, out);
  } catch (e) {
    rmSync(tmp, { force: true });
    fail(e.message);
  }
  console.log(out);
}
