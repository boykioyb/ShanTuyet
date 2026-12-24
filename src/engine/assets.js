// Manifest discovery and image loading.
import { MAX_PIXELS } from '../config.js';
import { MAX_ASPECT } from '../story/story.js';

const base = import.meta.env.BASE_URL.replace(/\/$/, '');

// 4 attempts over 5.2 s of backoff: rides out a network blip without holding the loader much longer for a dead file
export const RETRY_DELAYS = [400, 1200, 3600];

// the network is back, or the page came out of the back/forward cache; returns the unsubscribe
export function onRecover(listener) {
  const restored = (e) => e.persisted && listener();
  addEventListener('online', listener);
  addEventListener('pageshow', restored);
  return () => {
    removeEventListener('online', listener);
    removeEventListener('pageshow', restored);
  };
}

// resolves true when the wait was cut short by a recovery
const backoff = (ms) => new Promise((resolve) => {
  const done = (recovered) => {
    clearTimeout(timer);
    stop();
    resolve(recovered);
  };
  const timer = setTimeout(done, ms, false);
  const stop = onRecover(() => done(true));
});

export class Unreachable extends Error {}

// null: there is no art in this folder. A request that keeps failing throws `Unreachable`.
async function fetchManifest(dir) {
  for (let attempt = 0; ; ) {
    try {
      const res = await fetch(`${dir}/manifest.json`, { cache: 'no-cache' });
      // dev servers answer a missing file with index.html (200): only accept real JSON
      if (res.status === 404 || (res.ok && !(res.headers.get('content-type') || '').includes('json'))) return null;
      if (!res.ok) throw new Error(`status ${res.status}`);
      const json = await res.json();
      return Array.isArray(json.sprites) ? json : null;
    } catch (e) {
      const delay = RETRY_DELAYS[attempt];
      if (delay === undefined) throw new Unreachable(`${dir}/manifest.json unreachable after ${attempt + 1} attempts: ${e.message}`);
      attempt = (await backoff(delay)) ? 0 : attempt + 1;
    }
  }
}

export async function resolveArt(params) {
  const forced = params.get('art');
  const order = forced && /^[\w-]+$/.test(forced) ? [forced] : ['art', 'art-stub'];
  for (const name of order) {
    const manifest = await fetchManifest(`${base}/${name}`);
    if (manifest) return { dir: `${base}/${name}`, manifest };
  }
  throw new Error('no art manifest found');
}

// The 1x set holds one texel per world unit on the main layer: only enough when the
// screen never shows more than about 1.2 px per unit at the closest zoom (2.6, more when very wide).
export function pickScale(params) {
  const forced = params.get('scale');
  if (forced === '1x' || forced === '2x') return forced;
  const dpr = Math.min(devicePixelRatio || 1, 3, Math.sqrt(MAX_PIXELS / Math.max(1, innerWidth * innerHeight)));
  const fit = Math.max(1, innerWidth / innerHeight / MAX_ASPECT);
  const pxPerUnit = ((innerHeight * dpr) / 1000) * 2.6 * fit;
  const lowMemory = navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4;
  return pxPerUnit > 1.2 && !lowMemory ? '2x' : '1x';
}

export const loadBlob = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.blob();
};

export const decode = (blob) => createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
