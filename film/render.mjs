// Silent picture of the Shanvi brand film, rendered frame by frame from the home page's ?capture hook.
//
//   FILM_SITE=<frozen copy of dist> node film/render.mjs full               -> film/out/picture.mp4
//   FILM_SITE=<...> node film/render.mjs stills 2,8.8,71 [outDir]          -> PNG at those film times
//
// Every frame is a pure function of film time t (film/timeline.json), so reruns are identical.
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../scripts/browser.mjs';

const FILM = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(FILM);
const SITE = process.env.FILM_SITE;
if (!SITE) throw new Error('set FILM_SITE to a frozen copy of dist/');
const PORT = 4174;

const TL = JSON.parse(readFileSync(path.join(FILM, 'timeline.json'), 'utf8'));
const TEAS = JSON.parse(readFileSync(path.join(ROOT, 'shared/teas.json'), 'utf8')).types;
const [W, H] = TL.size;
const FPS = TL.fps;
const FRAMES = Math.round(TL.duration * FPS);
const voice = Object.fromEntries(TL.voice.map((v) => [v.id, v]));

// ------------------------------------------------------------------ film clock
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t, a, b) => { const x = clamp01((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeOut = (t, a, b) => 1 - (1 - clamp01((t - a) / (b - a))) ** 3;

// p(t) of chapters 1..7: monotone cubic (Fritsch-Carlson) through the ends of painting[] segments,
// so velocity is continuous at every join and p never runs backwards.
const knots = [[TL.painting[0].from, TL.painting[0].p[0]], ...TL.painting.map((s) => [s.to, s.p[1]])];
const secant = knots.slice(1).map(([t, p], i) => (p - knots[i][1]) / (t - knots[i][0]));
const slope = knots.map((_, i) => {
  if (i === 0) return 0;
  if (i === knots.length - 1) return secant[i - 1];
  const d0 = secant[i - 1], d1 = secant[i];
  if (d0 * d1 <= 0) return 0;
  const h0 = knots[i][0] - knots[i - 1][0], h1 = knots[i + 1][0] - knots[i][0];
  const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0;
  return (w0 + w1) / (w0 / d0 + w1 / d1);
});
const paintEnd = knots.at(-1);

// Within a travel the camera covers very uneven ground per unit of p (it zooms 2.6x in one short stretch),
// which would turn the move into a whip. Travels are therefore eased in on-screen distance S(p) and mapped
// back to p. S counts camera pan, zoom, and a floor so that p still advances while the camera stands.
const STEP = 0.0005, PAINT_WEIGHT = 3000; // px-equivalent per unit of p
const world = JSON.parse(readFileSync(path.join(ROOT, 'shared/world.json'), 'utf8'));
let S = null;
async function measureCamera({ page }) {
  const cams = await page.evaluate((step) =>
    Array.from({ length: Math.round(1 / step) + 1 }, (_, i) => window.__cine.camera(i * step)), STEP);
  const main = world.layers.main;
  S = [0];
  for (let i = 1; i < cams.length; i++) {
    const a = cams[i - 1], b = cams[i];
    const k = main.parallax * b.zoom ** main.zoomK * b.fit * (H / 1000);
    S.push(S[i - 1] + Math.hypot(b.x - a.x, b.y - a.y) * k + 900 * Math.abs(Math.log(b.zoom / a.zoom)) + PAINT_WEIGHT * STEP);
  }
}
const distance = (p) => {
  const i = Math.min(S.length - 2, Math.floor(p / STEP));
  return S[i] + (S[i + 1] - S[i]) * (p / STEP - i);
};
const progress = (d) => {
  let lo = 0, hi = S.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (S[mid] <= d) lo = mid; else hi = mid;
  }
  return (lo + (d - S[lo]) / (S[hi] - S[lo])) * STEP;
};
const hermite = (s, y0, y1, m0, m1) =>
  (2 * s ** 3 - 3 * s ** 2 + 1) * y0 + (s ** 3 - 2 * s ** 2 + s) * m0 + (-2 * s ** 3 + 3 * s ** 2) * y1 + (s ** 3 - s ** 2) * m1;

function paintingP(t) {
  // keeps painting under the dissolve; 0.934 is where chapter 7's words start to leave
  if (t >= paintEnd[0]) return Math.min(0.934, paintEnd[1] + slope.at(-1) * (t - paintEnd[0]));
  let i = 0;
  while (t > knots[i + 1][0]) i++;
  const [t0, p0] = knots[i], [t1, p1] = knots[i + 1];
  const h = t1 - t0, s = (t - t0) / h;
  if (TL.painting[i].move !== 'travel') return hermite(s, p0, p1, h * slope[i], h * slope[i + 1]);
  const d0 = distance(p0), d1 = distance(p1);
  // same p velocity at both joins as the drifts, expressed in distance; capped to stay monotone
  const end = (p, v) => Math.min(3 * (d1 - d0), ((distance(p + STEP) - distance(p - STEP)) / (2 * STEP)) * v * h);
  return progress(hermite(s, d0, d1, end(p0, slope[i]), end(p1, slope[i + 1])));
}

// The page paints its first screen by itself over 4.5 s and brings the title in at 1.6..3.4 s.
// Run that 1.75x faster so the title is complete before the first voice line, then ease back to real time.
const INTRO_RATE = 1.75, A = 2.6, B = 3.8; // rate is INTRO_RATE until A, 1 from B
function ambient(t) {
  if (t <= A) return t * INTRO_RATE;
  const u = Math.min(t, B) - A, d = B - A;
  const bent = INTRO_RATE * u - ((INTRO_RATE - 1) * u * u) / (2 * d);
  return A * INTRO_RATE + bent + Math.max(0, t - B);
}

// scene boundaries
const teasScene = TL.scenes.find((s) => s.id === 'teas');
const endScene = TL.scenes.find((s) => s.id === 'end-card');
const IN = [teasScene.from, teasScene.from + 1.2]; // painting -> paper
const ITEMS_OUT = [endScene.from, endScene.from + 0.6]; // teas -> paper
const LIFT = [ITEMS_OUT[1], teasScene.to + 0.3]; // paper -> end card
const FADE = [TL.duration - 1.0, TL.duration - 0.05];
const END_P = [0.981, 1.0];
const CRAFT_WORDS = [voice.s6.start - 0.75, voice.s6.start - 0.1];

// phrase onsets inside s8 (ffmpeg silencedetect / RMS envelope of film/voice/s8.mp3), seconds from its start
const ONSETS = [0.21, 0.86, 1.46, 2.2];
const LEAD = 0.25, ARRIVE = 0.7;

function frameAt(i) {
  const t = i / FPS;
  const card = t >= LIFT[0];
  const p = card ? END_P[0] + (END_P[1] - END_P[0]) * easeOut(t, LIFT[0], TL.duration) : paintingP(t);
  const sheet = Math.max(smooth(t, ...IN) * (1 - smooth(t, ...LIFT)), smooth(t, ...FADE));
  const out = 1 - smooth(t, ...ITEMS_OUT);
  const teas = ONSETS.map((o) => smooth(t, voice.s8.start + o - LEAD, voice.s8.start + o - LEAD + ARRIVE) * out);
  // chapter 6's words are due while the picking tree is still passing under them: hold them until it has left
  const craft = smooth(t, ...CRAFT_WORDS);
  // the tea board itself holds still once it is in: a slow zoom made the type shimmer (glyph snapping)
  return { i, t, p, at: ambient(t), sheet, teas, craft, card };
}

// ------------------------------------------------------------------ frozen site
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', json: 'application/json', webp: 'image/webp',
  png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff' };
async function serve() {
  const base = path.resolve(SITE);
  const server = createServer(async (req, res) => {
    let file = path.join(base, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(base)) return res.writeHead(403).end();
    if (file.endsWith('/')) file += 'index.html';
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': MIME[file.split('.').pop()] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  server.listen(PORT, '127.0.0.1');
  await once(server, 'listening');
  return server;
}

// ------------------------------------------------------------------ page
// 1440x810 CSS at 4/3: a desktop layout whose type stays readable in a 1080p video
const DSF = 4 / 3;
// end card: painting strength behind the lockup, and where (CSS px from the top) it returns to full for the cup
const GHOST = 0.33, GHOST_TO = 585, SOLID_FROM = 655;
const CSS = `
  html, body { overflow: hidden !important; }
  ::-webkit-scrollbar { display: none !important; }
  .masthead, .rail, .foot, .cue, .loader, .ending-links, .debug { display: none !important; }
  .copy::before { display: none !important; }        /* the mist that lies under the masthead */
  .ch-body { visibility: hidden !important; }        /* keeps the block's layout; the voice reads it */
  * { cursor: none !important; }
  /* end card: the home page's last screen receded to a pale ghost (the cup and ground stay at full strength),
     and its lockup set large in the middle, sized to be read on a phone. CSS px; the video is ${DSF.toFixed(3)}x. */
  .card .view { background: #f1eada url(/shop/paper@2x.webp) 0 0 / 384px 384px; }
  .card .paint { -webkit-mask-image: linear-gradient(rgb(0 0 0 / ${GHOST}) ${GHOST_TO}px, #000 ${SOLID_FROM}px);
                 mask-image: linear-gradient(rgb(0 0 0 / ${GHOST}) ${GHOST_TO}px, #000 ${SOLID_FROM}px); }
  .ending::before { display: none !important; }
  .ending { top: 207px !important; line-height: 1 !important; }
  .ending-logo { width: 270px !important; margin-bottom: 30px !important; }
  .ending-en { font-size: 22px !important; }
  .ending-vi { font-size: 36px; margin-top: 27px !important; }
  .ending-url { font-size: 27px; letter-spacing: .2em; margin: 28px -.2em 0 0; color: #684a25; }
  #film { position: fixed; left: 0; top: 0; width: ${W}px; height: ${H}px; transform: scale(${1 / DSF}); transform-origin: 0 0; z-index: 100; overflow: hidden; }
  #film .sheet { position: absolute; inset: 0; background: #f1eada url(/shop/paper@2x.webp) 0 0 / 512px 512px; opacity: 0; }
  #film .tea { position: absolute; top: 0; width: 432px; height: ${H}px; opacity: 0; }
  #film .tea img { position: absolute; display: block; max-width: none; }
  #film .tea p { position: absolute; left: 0; width: 100%; text-align: center; font: 500 60px/72px 'Cormorant Garamond', 'EB Garamond', serif; color: var(--ink); }
`;

// all four paintings share one frame (cup in the same place), so one crop keeps cups and ground on one line
const SCALE = 0.46, ART = { x: (234 + 1104) / 2, top: 308, bottom: 729 };
const PITCH = 432, MARGIN = (W - 4 * PITCH) / 2;
const ART_TOP = 372, NAME_TOP = ART_TOP + (ART.bottom - ART.top) * SCALE + 44;

async function openPage(browser) {
  const context = await browser.newContext({ viewport: { width: W / DSF, height: H / DSF }, deviceScaleFactor: DSF });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  await page.goto(`http://127.0.0.1:${PORT}/?capture`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  await page.addStyleTag({ content: CSS });
  await page.evaluate(async ({ names, ids, SCALE, ART, PITCH, MARGIN, ART_TOP, NAME_TOP }) => {
    const film = Object.assign(document.createElement('div'), { id: 'film' });
    film.innerHTML = '<div class="sheet"></div>' + ids.map((id, k) => `
      <div class="tea" style="left:${MARGIN + k * PITCH}px">
        <img src="/shop/tea-${id}@2x.webp" alt="" style="width:${1280 * SCALE}px;height:${1040 * SCALE}px;left:${PITCH / 2 - ART.x * SCALE}px;top:${ART_TOP - ART.top * SCALE}px">
        <p style="top:${NAME_TOP}px">${names[k]}</p>
      </div>`).join('');
    document.body.append(film);
    const url = Object.assign(document.createElement('p'), { className: 'ending-url', textContent: 'shanvi.vn' });
    document.querySelector('.ending').append(url);
    const logo = document.querySelector('.ending-logo');
    logo.removeAttribute('srcset');
    logo.src = '/brand/shanvi-bronze.png'; // the largest source: drawn at 360 px
    await Promise.all([...document.querySelectorAll('#film img, .ending img')].map((img) => img.decode()));
    await document.fonts.load('500 60px "Cormorant Garamond"', names.join(' '));
    await document.fonts.load('400 24px "EB Garamond"', 'shanvi.vn Tinh hoa trà Việt');
    await document.fonts.ready;
    const paper = new Image();
    paper.src = '/shop/paper@2x.webp';
    await paper.decode();
  }, { names: TEAS.map((t) => t.name), ids: TEAS.map((t) => t.id), SCALE, ART, PITCH, MARGIN, ART_TOP, NAME_TOP });
  return { page, problems };
}

async function shoot({ page }, f) {
  await page.evaluate(async (f) => {
    document.getElementById('chuong-6').style.opacity = f.craft;
    document.documentElement.classList.toggle('card', f.card);
    const sheet = document.querySelector('#film .sheet');
    sheet.style.opacity = f.sheet;
    document.querySelectorAll('#film .tea').forEach((el, k) => {
      const v = f.teas[k];
      el.style.opacity = v;
      el.style.visibility = v > 0 ? 'visible' : 'hidden';
      el.style.transform = v === 1 ? '' : `translate3d(0, ${((1 - v) * 14).toFixed(2)}px, 0)`;
      el.style.filter = v === 1 ? '' : `blur(${((1 - v) * 5).toFixed(2)}px)`;
    });
    await window.__cine.seek(f.p, f.at); // draws the painting and words, then waits two frames
  }, f);
  return page.screenshot({ type: 'png', scale: 'device' });
}

// ------------------------------------------------------------------ run
const [mode = 'full', arg, outArg] = process.argv.slice(2);
const server = await serve();
const browser = await launch();
try {
  if (mode === 'stills') {
    const dir = outArg || path.join(FILM, 'out/review/stills');
    await mkdir(dir, { recursive: true });
    const w = await openPage(browser);
    await measureCamera(w);
    const { writeFile } = await import('node:fs/promises');
    for (const s of arg.split(',')) {
      const i = Math.min(FRAMES - 1, Math.round(Number(s) * FPS));
      await writeFile(path.join(dir, `f${String(i).padStart(5, '0')}.png`), await shoot(w, frameAt(i)));
    }
    if (w.problems.length) console.log(w.problems.join('\n'));
  } else {
    await mkdir(path.join(FILM, 'out'), { recursive: true });
    const out = path.join(FILM, 'out/picture.mp4');
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'png', '-framerate', String(FPS), '-i', '-',
      '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int,format=yuv420p',
      '-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '16', '-r', String(FPS),
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-color_range', 'tv',
      '-x264-params', 'colorprim=bt709:transfer=bt709:colormatrix=bt709', '-movflags', '+faststart', '-an', out],
      { stdio: ['pipe', 'inherit', 'inherit'] });
    const workers = [];
    for (let k = 0; k < Number(process.env.WORKERS || 3); k++) workers.push(await openPage(browser));
    await measureCamera(workers[0]);
    const done = new Map();
    let next = 0, written = 0, writing = Promise.resolve();
    const flush = () => (writing = writing.then(async () => {
      while (done.has(written)) {
        const png = done.get(written);
        done.delete(written);
        if (!ff.stdin.write(png)) await once(ff.stdin, 'drain');
        written++;
        if (written % 150 === 0) console.log(`${written}/${FRAMES}`);
      }
    }));
    await Promise.all(workers.map(async (w) => {
      while (next < FRAMES) {
        const i = next++;
        done.set(i, await shoot(w, frameAt(i)));
        await flush();
      }
    }));
    await flush();
    ff.stdin.end();
    const [code] = await once(ff, 'close');
    const problems = [...new Set(workers.flatMap((w) => w.problems))];
    if (problems.length) console.log(problems.join('\n'));
    if (code !== 0) throw new Error(`ffmpeg exit ${code}`);
    console.log(`${written} frames -> ${out}`);
  }
} finally {
  await browser.close();
  server.close();
}
