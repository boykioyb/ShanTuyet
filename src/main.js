import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/vietnamese-500.css';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/vietnamese-400.css';
import './styles/tokens.css';
import './styles/chrome.css';
import './styles/main.css';
import 'lenis/dist/lenis.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import world from '../shared/world.json';
import { STAGE_VH, SCRUB, PORTRAIT_ASPECT } from './config.js';
import { evaluate, restState, restIndex, createClock, TIMING, INTRO, ramp } from './story/story.js';
import { createRenderer } from './engine/renderer.js';
import { resolveArt, pickScale, onRecover, Unreachable } from './engine/assets.js';
import { createPosition } from './engine/position.js';
import { createText } from './ui/text.js';
import { createRail } from './ui/rail.js';
import { createPosters } from './ui/fallback.js';
import { createDebug } from './ui/debug.js';

const params = new URLSearchParams(location.search);
const capture = params.has('capture');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const stage = $('.stage'), view = $('.view'), canvas = $('.paint'), veil = $('.veil'), loader = $('.loader');
const percent = $('.loader-pct'); // kept: a late recovery reports progress after the loader has gone

for (const [k, v] of Object.entries(world.palette)) root.style.setProperty(`--${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}`, v);
root.style.setProperty('--stage-vh', STAGE_VH);
root.classList.toggle('capture', capture);
root.classList.toggle('capture-clean', capture && params.has('clean'));
root.classList.toggle('reduced', reduced);

const text = createText(view, { reduced });
const debug = params.has('debug') ? createDebug() : null;

let lenis = null;
const go = (p) => {
  const y = stage.offsetTop + p * (stage.offsetHeight - innerHeight);
  if (lenis) lenis.scrollTo(y, { duration: 2.4, easing: (x) => 0.5 - Math.cos(Math.PI * x) / 2 });
  else scrollTo({ top: y, behavior: reduced ? 'instant' : 'smooth' });
};
// where the rail and a `#chuong-N` link land
const stops = TIMING.map((c, i) => (i === 0 ? 0 : c.hold));
const rail = createRail($('.rail'), stops, go);
// The progress a `#chuong-N` address asks for. The hash is dropped as it is read: left there,
// the browser scrolls to the chapter block itself, inside the pinned view, and misses the stop.
function takeLink() {
  const p = stops[/^#chuong-(\d)$/.exec(location.hash)?.[1] - 1] ?? null;
  if (p !== null) history.replaceState(history.state, '', location.pathname + location.search);
  return p;
}

let renderer = createRenderer(canvas, { capture });
let posters = null;
const screenShape = { portrait: false, aspect: 1.6 };

function layout() {
  const w = view.clientWidth, h = view.clientHeight;
  screenShape.aspect = w / h;
  screenShape.portrait = screenShape.aspect < PORTRAIT_ASPECT;
  root.classList.toggle('portrait', screenShape.portrait);
  renderer?.resize(w, h, screenShape.portrait);
}

function useFallback(reason) {
  console.warn('[paint] static fallback:', reason);
  renderer = null;
  root.classList.add('no-gl');
  posters = createPosters($('.fallback'));
}

async function loadSprites(art, startP, still) {
  let scale = pickScale(params);
  if (renderer.gl.getParameter(renderer.gl.MAX_TEXTURE_SIZE) < 4096) scale = '1x';
  layout();
  root.dataset.startP = startP.toFixed(3); // the frame loaded first (verification)
  const first = still ? restState(restIndex(startP), screenShape) : evaluate(startP, screenShape);
  const loading = renderer.load({ ...art, scale }, first, (k) => (percent.textContent = `${Math.round(k * 100)}%`));
  await loading.first;
  return loading;
}

// Resolves once the frame at `startP` can be drawn; `all` resolves when every sprite is in.
// `still`: the reader sees the fully painted chapter around `startP`, not that exact frame.
async function loadArt(startP = 0, { still = false, onUnreachable } = {}) {
  if (!renderer) return void useFallback('no WebGL2');
  const painter = renderer;
  try {
    return await loadSprites(await resolveArt(params), startP, still);
  } catch (e) {
    useFallback(e.message);
    if (e instanceof Unreachable) onUnreachable?.(painter);
  }
}

const fonts = () =>
  Promise.all([
    document.fonts.load('500 1em "Cormorant Garamond"', 'Nơi mây ngàn hội tụ'),
    document.fonts.load('400 1em "EB Garamond"', 'Đang mài mực… Cuộn'),
  ]).catch(() => {});

function draw(state, frame) {
  root.dataset.firstP ??= state.p.toFixed(3); // the first frame drawn (verification)
  renderer?.render(state, frame);
  posters?.(state.chapter);
  const introT = frame.introT ?? 100;
  text.update(state, { intro: ramp(introT, ...INTRO.text), cueIn: ramp(introT, ...INTRO.cue) });
  rail.update(state.p, state.chapter);
  if (debug && renderer) debug(state, renderer.stats);
}

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  renderer?.lose();
});

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));

// ------------------------------------------------------------ capture: frames on demand
function startCapture() {
  let p = 0, t = 0;
  const seek = async (np, nt = 6) => {
    p = np;
    t = nt;
    layout();
    draw(evaluate(p, screenShape), { t, introT: t });
    await nextFrame();
    await nextFrame();
  };
  // captures must be deterministic: wait for every sprite
  const ready = Promise.all([loadArt().then((l) => l?.all), fonts()]).then(async () => {
    loader.remove();
    root.classList.add('ready');
    await seek(0, 0);
  });
  window.__cine = {
    ready,
    count: TIMING.length,
    chapters: TIMING.map((c) => c.hold),
    seek,
    // a fully painted chapter (index 7 = ending), used for posters; `cam` reframes it
    async rest(index, cam) {
      layout();
      const state = restState(index, screenShape);
      Object.assign(state.cam, cam);
      renderer.render(state, { t: 0, sway: false });
      text.update(state, {});
      rail.update(state.p, state.chapter);
      await nextFrame();
      await nextFrame();
    },
    // verification helpers
    inspect: (at) => renderer.inspect(evaluate(at, screenShape)),
    boxes: (at, prefix) => renderer.boxes(evaluate(at, screenShape), prefix),
    camera: (at) => evaluate(at, screenShape).cam,
    bench(n = 60) {
      const state = evaluate(p, screenShape);
      renderer.render(state, { t });
      renderer.sync();
      const start = performance.now();
      for (let i = 0; i < n; i++) {
        renderer.render(state, { t: t + i / 60 });
        renderer.sync();
      }
      return { ms: (performance.now() - start) / n, draws: renderer.stats.draws, pixels: renderer.stats.pixels, gpu: renderer.info() };
    },
  };
}

// ------------------------------------------------------------ live page
// WebKit can run this module on a reload before the stylesheet is applied, and the stage would be
// measured unstyled. `load` covers a stylesheet that failed before we could listen.
function styled() {
  const pending = [...document.querySelectorAll('link[rel="stylesheet"]')].filter((link) => !link.sheet);
  if (!pending.length) return Promise.resolve();
  const settled = (target, ...events) => new Promise((r) => events.forEach((e) => target.addEventListener(e, r, { once: true })));
  return Promise.race([Promise.all(pending.map((link) => settled(link, 'load', 'error'))), settled(window, 'load')]);
}

async function startLive() {
  await styled();
  // before ScrollTrigger is registered: it writes back the restoration mode it finds
  const position = createPosition(stage);
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const { clock, timeline } = createClock();

  if (!reduced && matchMedia('(pointer: fine)').matches) {
    lenis = new Lenis({ lerp: 0.09 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  const jump = (p) => {
    const top = position.y(p);
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(top, { immediate: true });
    } else scrollTo({ top, behavior: 'instant' });
    view.scrollTop = 0; // a fragment jump also scrolls the clipped view
    ScrollTrigger.update();
  };
  // Where this address was left, else the chapter it names, else the top.
  const target = () => {
    const linkedP = takeLink();
    return position.saved() ?? linkedP ?? 0;
  };
  // Scroll there now, before the trigger and the loader read the position.
  const startP = target();
  jump(startP);
  // another history entry of this same page: a typed `#chuong-N`, or back / forward between them
  addEventListener('popstate', () => {
    position.change();
    const p = target();
    setTimeout(() => jump(p)); // after the browser's own scroll to the fragment
  });

  let ready = false, onScreen = true, time = 0, introSkip = 0, shown = -1;
  const trigger = ScrollTrigger.create({
    trigger: stage,
    start: 'top top',
    end: 'bottom bottom',
    ...(reduced ? { onUpdate: (self) => rest(self.progress) } : { scrub: SCRUB, animation: timeline }),
    onRefresh: (self) => ready && reduced && rest(self.progress, true),
  });

  // a new width (rotation, window resize) changes the stage height: stay at the same p
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    const p = trigger.progress;
    if (p <= 0) return;
    requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      jump(p);
    });
  });

  const ctx = veil.getContext('2d');
  function rest(p, force = false) {
    rail.update(p, Math.min(TIMING.length - 1, restIndex(p)));
    if (!ready) return;
    root.dataset.firstP ??= p.toFixed(3);
    const index = restIndex(p);
    const cueOn = p < 0.008;
    if (index === shown && !force) {
      text.update({ ...restState(index, screenShape), p }, { cueIn: cueOn ? 1 : 0 });
      return;
    }
    // keep the old frame on a veil and dissolve it over the new one
    if (renderer && shown >= 0 && !force) {
      veil.width = canvas.width;
      veil.height = canvas.height;
      renderer.render(restState(shown, screenShape), { t: 0, sway: false });
      ctx.drawImage(canvas, 0, 0);
      veil.style.transition = 'none';
      veil.style.opacity = 1;
      void veil.offsetWidth;
      veil.style.transition = '';
      veil.style.opacity = 0;
    }
    shown = index;
    const state = restState(index, screenShape);
    renderer?.render(state, { t: 0, sway: false });
    posters?.(state.chapter);
    text.update({ ...state, p }, { cueIn: cueOn ? 1 : 0 });
  }

  const tick = (_, delta) => {
    if (!ready || !onScreen || document.hidden) return;
    time += delta / 1000;
    draw(evaluate(clock.p, screenShape), { t: time, introT: time + introSkip });
  };

  new IntersectionObserver(([e]) => (onScreen = e.isIntersecting)).observe(stage);
  new ResizeObserver(() => {
    layout();
    if (!ready) return;
    if (reduced) rest(trigger.progress, true);
    else tick(0, 0);
  }).observe(view);
  // reduced motion has no ticker: redraw the still frame as late textures arrive
  let redraw = 0;
  if (reduced && renderer) {
    renderer.onArrive = () => {
      redraw ||= setTimeout(() => {
        redraw = 0;
        if (ready) renderer?.render(restState(restIndex(trigger.progress), screenShape), { t: 0, sway: false });
      }, 120);
    };
  }
  canvas.addEventListener('webglcontextrestored', async () => {
    await renderer?.restore();
    if (reduced) rest(trigger.progress, true);
  });

  // the art could not be reached: try again, silently, when the network or the page comes back
  const paintWhenBack = (painter) => {
    let busy = false;
    const stop = onRecover(async () => {
      if (busy) return;
      busy = true;
      const art = await resolveArt(params).catch(() => null);
      if (!art) return void (busy = false);
      stop();
      renderer = painter;
      try {
        await loadSprites(art, trigger.progress, reduced);
      } catch (e) {
        return void useFallback(e.message);
      }
      root.classList.remove('no-gl');
      posters = null;
      if (reduced) rest(trigger.progress, true);
    });
  };

  Promise.all([loadArt(startP, { still: reduced, onUnreachable: paintWhenBack }), fonts()]).then(() => {
    layout();
    ScrollTrigger.refresh();
    // reloading mid-page: start where the reader is, without the opening animation
    // (the scrub tween would otherwise still be travelling there from the top)
    trigger.getTween?.()?.progress(1);
    timeline.progress(trigger.progress);
    if (trigger.progress > 0.02) introSkip = 100;
    ready = true;
    root.classList.add('ready');
    if (reduced) rest(trigger.progress, true);
    else gsap.ticker.add(tick);
    loader.addEventListener('transitionend', () => loader.remove(), { once: true });
  });

}

if (capture) startCapture();
else startLive();
