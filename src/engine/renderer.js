import world from '../../shared/world.json';
import { STEAM_SOURCES } from '../story/story.js';
import { LAYERS, layerScale } from './camera.js';
import { buildUnits, prepareReveal, unitReveal, spriteReveal } from './reveal.js';
import { loadBlob, decode, RETRY_DELAYS } from './assets.js';
import { SPRITE_VS, SPRITE_FS, QUAD_VS, MIST_FS, RAIN_FS, STEAM_FS, PAPER_FS } from './shaders.js';
import { MAX_PIXELS, MAX_PIXELS_PHONE, PAPER_GRAIN, PAPER_TEXELS, PAPER_VIGNETTE } from '../config.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const PALETTE = Object.fromEntries(Object.entries(world.palette).map(([k, v]) => [k, hex(v)]));
const tintOf = (t) => (t?.startsWith('#') ? hex(t) : PALETTE[t] || PALETTE.ink);

// procedural veils: z, layer, band centre y, half thickness, drift.
// The front veil lies over the ground (z < 394) and under every hero (z >= 397).
const MIST_BANDS = [
  { z: 150, layer: 'far', band: [600, 85, 5], seed: 3 },
  { z: 250, layer: 'mid', band: [668, 70, -7], seed: 29 },
  { z: 394, layer: 'main', band: [825, 48, 9], seed: 61, scale: 0.75 },
];
const NO_OFFSET = [0, 0];
const offsetOf = (s, state) => (s.unit.offset ? state.off[s.unit.offset] : NO_OFFSET);
const FETCHERS = 6;
const UPLOADS_PER_FRAME = 4;
const VERDICT_DELAY = 250; // lets `pagehide` arrive before a fetch aborted by navigation is called a failure

const nextTick = () => new Promise((r) => (document.hidden ? setTimeout(r, 16) : requestAnimationFrame(r)));

export function createRenderer(canvas, { capture = false } = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance',
    preserveDrawingBuffer: capture,
  });
  if (!gl) return null;

  let programs, quad, noiseTex, paperTex;
  let sprites = [], units = [], sources = null;
  let opening = []; // the sprites of the reader's first frame
  let waiting = null;
  let generation = 0; // bumps when the context dies: older downloads are dropped
  const wanted = new Set(); // sprites a frame needed before their textures arrived
  const warned = new Set(); // files already reported as lost
  let leaving = false; // the page is going away: its fetches abort, which is no failure
  let loader = null; // controls of the current stream
  let W = 1, H = 1, portrait = false;
  const stats = { draws: 0, pixels: 0 };

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  }

  function texture({ wrap = gl.CLAMP_TO_EDGE, min = gl.LINEAR, mag = gl.LINEAR }) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    return t;
  }

  function init() {
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    programs = {
      sprite: program(SPRITE_VS, SPRITE_FS),
      mist: program(QUAD_VS, MIST_FS),
      rain: program(QUAD_VS, RAIN_FS),
      steam: program(QUAD_VS, STEAM_FS),
      paper: program(QUAD_VS, PAPER_FS),
    };
    quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // deterministic noise, the same on every machine
    const n = new Uint8Array(256 * 256);
    let seed = 1234567;
    for (let i = 0; i < n.length; i++) {
      // mulberry32: no row / column correlation, unlike a plain congruential generator
      seed = (seed + 0x6d2b79f5) | 0;
      let h = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      h ^= h + Math.imul(h ^ (h >>> 7), 61 | h);
      n[i] = (h ^ (h >>> 14)) >>> 24;
    }
    noiseTex = texture({ wrap: gl.REPEAT });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, n);
  }

  function upload(bmp, kind) {
    const opts = {
      density: { min: gl.LINEAR_MIPMAP_LINEAR },
      time: { min: gl.NEAREST, mag: gl.NEAREST }, // filtered by hand in the shader
      paper: { wrap: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR },
    }[kind];
    const t = texture(opts);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, bmp);
    if (kind !== 'time') gl.generateMipmap(gl.TEXTURE_2D);
    bmp.close();
    return t;
  }

  async function bitmap(url) {
    let blob = sources.blobs.get(url);
    if (!blob) sources.blobs.set(url, (blob = await loadBlob(url)));
    try {
      return await decode(blob);
    } catch (e) {
      sources.blobs.delete(url); // a truncated file must be downloaded again
      throw e;
    }
  }

  // Textures arrive in the background: `first` sprites, then whatever a rendered frame
  // was missing, then the rest by world x. A sprite without textures is simply skipped.
  // A failed download is retried with backoff; a lost one is requested again by `recover`.
  function stream(first, onFirst) {
    const gen = generation;
    const firstSet = new Set(first);
    const jobs = new Map(); // sprite (null: the paper tile) -> download job
    const urgent = new Set(), queued = new Set(), decoded = [];
    const firstTotal = first.length + 1;
    let firstDone = 0, left = sprites.length + 1, active = 0, uploading = false, resolveFirst, resolveAll;
    const firstReady = new Promise((r) => (resolveFirst = r));
    const all = new Promise((r) => (resolveAll = r));
    wanted.clear();
    // a stream cut short by context loss is finished by the one that replaces it
    const previous = waiting;
    waiting = { resolveFirst, resolveAll };
    if (previous) {
      firstReady.then(previous.resolveFirst);
      all.then(previous.resolveAll);
    }

    const add = (s, urls, isFirst, queue) => {
      const job = { s, urls, isFirst, attempts: 0, state: 'queued', timer: 0, settled: false };
      jobs.set(s, job);
      queue.add(job);
    };
    const addSprite = (s) => jobs.has(s) || add(s, [s.urlD, s.urlT], firstSet.has(s), queued);
    add(null, [sources.paper], true, urgent);
    first.forEach(addSprite);
    [...sprites].sort((a, b) => a.x - b.x).forEach(addSprite);

    // each job counts once, when it arrives or is given up
    const settle = (job) => {
      if (job.settled) return;
      job.settled = true;
      if (job.isFirst) {
        firstDone++; // not inside the call: a restore passes no `onFirst`
        onFirst?.(firstDone / firstTotal);
        if (firstDone === firstTotal) resolveFirst();
      }
      if (--left === 0) resolveAll();
    };
    const claim = (job) => {
      urgent.delete(job);
      queued.delete(job);
      job.state = 'busy';
      return job;
    };
    const take = () => {
      if (leaving) return null;
      for (const s of wanted) {
        wanted.delete(s);
        const job = jobs.get(s);
        if (job.state === 'queued') return claim(job);
      }
      for (const queue of [urgent, queued]) {
        for (const job of queue) return claim(job);
      }
      return null;
    };
    const requeue = (job) => {
      clearTimeout(job.timer);
      job.state = 'queued';
      urgent.add(job);
      pump();
    };
    const fail = (job, url, error) => {
      if (leaving) {
        job.state = 'missing';
        return;
      }
      const delay = RETRY_DELAYS[job.attempts++];
      if (delay !== undefined) {
        job.state = 'waiting';
        job.timer = setTimeout(() => gen === generation && requeue(job), delay);
        return;
      }
      job.state = 'missing';
      setTimeout(() => {
        if (leaving || gen !== generation || job.state !== 'missing') return;
        if (!warned.has(job.urls[0])) {
          warned.add(job.urls[0]);
          console.warn(`[art] painting without ${url} after ${job.attempts} attempts: ${error.message}`);
        }
        settle(job);
      }, VERDICT_DELAY);
    };
    const fetcher = async () => {
      active++;
      for (let job = take(); job; job = take()) {
        // a map that did arrive stays in the blob cache, so a retry only fetches the other
        const maps = await Promise.allSettled(job.urls.map(bitmap));
        const bad = maps.findIndex((m) => m.status === 'rejected');
        if (bad < 0) {
          job.state = 'done';
          decoded.push({ job, maps: maps.map((m) => m.value) });
          uploader();
        } else {
          maps.forEach((m) => m.value?.close());
          if (gen === generation) fail(job, job.urls[bad], maps[bad].reason);
        }
        while (decoded.length > 24 && gen === generation) await nextTick();
        if (gen !== generation) break;
      }
      active--;
    };
    const pump = () => {
      for (let i = active; i < FETCHERS && gen === generation && urgent.size + queued.size; i++) fetcher();
    };
    const uploader = async () => {
      if (uploading) return;
      uploading = true;
      while (decoded.length) {
        await nextTick();
        if (gen !== generation || gl.isContextLost()) break;
        // nothing is scrolling behind the loader yet: go faster
        const budget = firstDone < firstTotal ? 24 : UPLOADS_PER_FRAME;
        const batch = decoded.splice(0, budget);
        for (const { job, maps: [d, t] } of batch) {
          if (job.s) {
            job.s.texD = upload(d, 'density');
            job.s.texT = upload(t, 'time');
          } else paperTex = upload(d, 'paper');
          settle(job);
        }
        api.onArrive?.();
      }
      uploading = false;
    };

    loader = {
      pump,
      // the network is back: everything lost or backing off gets a fresh set of attempts
      recover() {
        for (const job of jobs.values()) {
          if (job.state !== 'missing' && job.state !== 'waiting') continue;
          job.attempts = 0;
          requeue(job);
        }
        pump();
      },
    };
    pump();
    return { first: firstReady, all };
  }

  addEventListener('online', () => loader?.recover());
  addEventListener('pagehide', () => (leaving = true));
  // back from the back/forward cache: aborted and lost downloads are requested again
  addEventListener('pageshow', (e) => {
    leaving = false;
    if (e.persisted) loader?.recover();
  });

  // is any part of the sprite inside the frame? (margin covers the sway swing)
  function onScreen(s, state, margin) {
    const { cam } = state;
    const [dx, dy] = offsetOf(s, state);
    const k = layerScale(LAYERS[s.layer] || LAYERS.main, cam, H);
    const x = s.x + dx, y = s.y + dy;
    return !(
      (x - margin - cam.x) * k > W / 2 || (x + s.w + margin - cam.x) * k < -W / 2 ||
      (y - margin - cam.y) * k > H / 2 || (y + s.h + margin - cam.y) * k < -H / 2
    );
  }

  // `start` is the frame the reader will see first: its sprites are loaded before anything else
  function load({ dir, manifest, scale }, start, onFirst) {
    sprites = manifest.sprites
      .map((s) => ({ ...s, urlD: `${dir}/${scale}/${s.d}`, urlT: `${dir}/${scale}/${s.t}`, rgb: tintOf(s.tint) }))
      .sort((a, b) => a.z - b.z);
    units = buildUnits(sprites);
    sources = { paper: `${dir}/${manifest.paper.src}`, size: manifest.paper.size || 1024, blobs: new Map() };
    init();
    prepareReveal(units, W, H, portrait);
    opening = sprites.filter((s) => onScreen(s, start, 40));
    return stream(opening, onFirst);
  }

  // canvas backing size from its CSS box; returns true when the layout changed
  function resize(cssW, cssH, isPortrait) {
    const phone = Math.min(screen.width, screen.height) < 600;
    const budget = phone ? MAX_PIXELS_PHONE : MAX_PIXELS;
    let dpr = Math.min(devicePixelRatio || 1, 3);
    dpr = Math.min(dpr, Math.sqrt(budget / Math.max(1, cssW * cssH)));
    const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    if (w === W && h === H && isPortrait === portrait) return false;
    W = canvas.width = w;
    H = canvas.height = h;
    portrait = isPortrait;
    stats.pixels = w * h;
    prepareReveal(units, W, H, portrait);
    return true;
  }

  function use(prog, state, layer) {
    gl.useProgram(prog.p);
    gl.uniform2f(prog.u.uCam, state.cam.x, state.cam.y);
    gl.uniform1f(prog.u.uK, layerScale(layer, state.cam, H));
    gl.uniform2f(prog.u.uRes, W, H);
  }

  function bindTex(unit, tex, loc) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  // full-screen pass limited to a world-space box
  function quadPass(state, layer, box) {
    if (box) {
      const k = layerScale(layer, state.cam, H);
      const x0 = Math.max(0, Math.floor((box[0] - state.cam.x) * k + W / 2));
      const x1 = Math.min(W, Math.ceil((box[2] - state.cam.x) * k + W / 2));
      const y0 = Math.max(0, Math.floor((box[1] - state.cam.y) * k + H / 2));
      const y1 = Math.min(H, Math.ceil((box[3] - state.cam.y) * k + H / 2));
      if (x1 <= x0 || y1 <= y0) return;
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(x0, H - y1, x1 - x0, y1 - y0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.SCISSOR_TEST);
    stats.draws++;
  }

  function procedurals(state, t) {
    const list = [];
    MIST_BANDS.forEach((m, i) => {
      const density = state.mist[i] * (m.scale ?? 1);
      if (density <= 0.001) return;
      list.push({ z: m.z, draw() {
        const P = programs.mist, layer = LAYERS[m.layer];
        use(P, state, layer);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        bindTex(0, noiseTex, P.u.uNoise);
        gl.uniform1f(P.u.uDensity, density);
        gl.uniform1f(P.u.uTime, t);
        gl.uniform3fv(P.u.uBand, m.band);
        gl.uniform1f(P.u.uSeed, m.seed);
        gl.uniform3fv(P.u.uColor, PALETTE.paper);
        quadPass(state, layer, [-1e5, m.band[0] - m.band[1] * 3, 1e5, m.band[0] + m.band[1] * 3]);
      } });
    });
    if (state.rain > 0.001) {
      list.push({ z: 460, draw() {
        const P = programs.rain;
        use(P, state, LAYERS.near);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        bindTex(0, noiseTex, P.u.uNoise);
        gl.uniform1f(P.u.uStrength, state.rain);
        gl.uniform1f(P.u.uTime, t);
        gl.uniform3fv(P.u.uColor, PALETTE.inkSoft);
        quadPass(state, LAYERS.near);
      } });
    }
    STEAM_SOURCES.forEach((s, i) => {
      if (!(state.steam[i] > 0.001)) return;
      list.push({ z: 470, draw() {
        const P = programs.steam;
        use(P, state, LAYERS.main);
        gl.blendFunc(gl.DST_COLOR, gl.ZERO);
        bindTex(0, noiseTex, P.u.uNoise);
        gl.uniform1f(P.u.uStrength, state.steam[i]);
        gl.uniform1f(P.u.uTime, t);
        gl.uniform2fv(P.u.uAnchor, s.anchor);
        gl.uniform1f(P.u.uHeight, s.height);
        gl.uniform3fv(P.u.uColor, PALETTE.mist);
        const [ax, ay] = s.anchor;
        quadPass(state, LAYERS.main, [ax - 320, ay - s.height, ax + 320, ay]);
      } });
    });
    return list.sort((a, b) => a.z - b.z);
  }

  // one frame, a pure function of (state, t, introT, viewport)
  function render(state, { t = 0, introT = 100, sway = true } = {}) {
    if (gl.isContextLost() || !programs) return;
    stats.draws = 0;
    gl.viewport(0, 0, W, H);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(...PALETTE.paper, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.bindVertexArray(quad);

    const reveals = new Map();
    for (const u of units) reveals.set(u, unitReveal(u, state, introT, W, H));

    const extras = procedurals(state, t);
    let e = 0, bound = false;
    const P = programs.sprite;

    let knock = false;
    for (const s of sprites) {
      while (e < extras.length && extras[e].z <= s.z) {
        extras[e++].draw();
        bound = false;
      }
      const reveal = spriteReveal(s, reveals.get(s.unit));
      if (reveal <= 0) continue;

      const angle = sway && s.pivot && s.sway ? ((s.sway * Math.PI) / 180) * Math.sin(t * 0.5 + s.phase) : 0;
      if (!onScreen(s, state, angle ? 40 : 0)) continue;
      if (!s.texD) {
        wanted.add(s);
        continue;
      }

      if (!bound) {
        gl.useProgram(P.p);
        gl.uniform2f(P.u.uCam, state.cam.x, state.cam.y);
        gl.uniform2f(P.u.uRes, W, H);
        bindTex(2, noiseTex, P.u.uNoise);
        gl.uniform1f(P.u.uWorldW, world.world.w);
        gl.uniform3fv(P.u.uPaperColor, PALETTE.paper);
        bound = true;
        knock = null;
      }
      // ink multiplies; a knock paints bare paper over whatever is behind it
      const isKnock = s.blend === 'knock';
      if (isKnock !== knock) {
        knock = isKnock;
        if (knock) gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        else gl.blendFunc(gl.DST_COLOR, gl.ZERO);
        gl.uniform1i(P.u.uKnock, knock ? 1 : 0);
      }
      gl.uniform1f(P.u.uK, layerScale(LAYERS[s.layer] || LAYERS.main, state.cam, H));
      gl.uniform4f(P.u.uRect, s.x, s.y, s.w, s.h);
      gl.uniform2fv(P.u.uOffset, offsetOf(s, state));
      gl.uniform3f(P.u.uSway, s.pivot?.[0] ?? 0, s.pivot?.[1] ?? 0, angle);
      gl.uniform1f(P.u.uReveal, reveal);
      gl.uniform1f(P.u.uSoft, s.soft ?? 0.06);
      gl.uniform3fv(P.u.uTint, s.rgb);
      bindTex(0, s.texD, P.u.uD);
      bindTex(1, s.texT, P.u.uT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      stats.draws++;
    }
    while (e < extras.length) extras[e++].draw();

    if (!paperTex) return;
    const F = programs.paper;
    use(F, state, LAYERS.main);
    gl.blendFunc(gl.DST_COLOR, gl.SRC_COLOR);
    bindTex(0, paperTex, F.u.uPaper);
    gl.uniform1f(F.u.uTexels, PAPER_TEXELS / sources.size);
    gl.uniform1f(F.u.uGrain, PAPER_GRAIN);
    gl.uniform1f(F.u.uVignette, PAPER_VIGNETTE);
    gl.uniform3fv(F.u.uLight, state.light);
    quadPass(state, LAYERS.main);
  }

  const api = {
    gl,
    load,
    resize,
    render,
    stats,
    onArrive: null,
    restore() {
      generation++;
      if (!sources) return Promise.resolve(); // nothing loaded yet: `load` will set up the context
      init();
      // a context lost during loading must still wait for the whole first frame
      return stream([...new Set([...opening, ...sprites.filter((s) => s.wasLoaded)])]).first;
    },
    lose() {
      generation++;
      programs = null;
      // the old handles die with the context
      paperTex = null;
      for (const s of sprites) {
        s.wasLoaded = Boolean(s.texD);
        s.texD = s.texT = null;
      }
    },
    // screen box (canvas px) of every sprite of a group, offset included (verification)
    boxes(state, prefix) {
      return sprites.filter((s) => s.group.startsWith(prefix)).map((s) => {
        const k = layerScale(LAYERS[s.layer] || LAYERS.main, state.cam, H);
        const [dx, dy] = offsetOf(s, state);
        const left = (s.x + dx - state.cam.x) * k + W / 2, top = (s.y + dy - state.cam.y) * k + H / 2;
        return { left, top, right: left + s.w * k, bottom: top + s.h * k, W, H };
      });
    },
    // reveal value of every camera-painted unit (used by the verification script)
    inspect: (state) => units.filter((u) => !u.schedule).map((u) => unitReveal(u, state, 100, W, H)),
    info() {
      const name = gl.getParameter(gl.RENDERER);
      // only ask the extension when the plain value is a placeholder: where it is real, the extension is deprecated
      const ext = /^(WebKit WebGL|Mozilla)$/.test(name) && gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : name;
    },
    sync() {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
  return api;
}
