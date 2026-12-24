#!/usr/bin/env node
/**
 * node bake.mjs [--only <groupPrefix>] [--paper]
 *
 * Painter contract (art/painters/*.mjs):
 *   export const group = 'mountain';          // lets --only skip other painters
 *   export async function paint(ctx) -> sprite | sprite[]
 *   sprite = { id, group, layer, z?, tint, seq:[a,b], soft, sheet, pivot?, sway?, finish?:{edge,edgeRadius,keepTime} }
 * Painters whose file starts with "_" run only when matched by --only.
 */
import { readdirSync, readFileSync, writeFileSync, renameSync, mkdirSync, rmSync, statSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as world from './world.mjs';
import { Sheet } from './core/sheet.mjs';
import * as brush from './core/brush.mjs';
import * as wash from './core/wash.mjs';
import * as noise from './core/noise.mjs';
import * as geom from './core/geom.mjs';
import { rng } from './core/rng.mjs';
import { paperTile } from './core/paper.mjs';
import { exportSprite, writeGray } from './core/export.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(root, '../public/art');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
if (args.includes('--only') && !only) throw new Error('--only needs a group prefix');

/** Context handed to painters. createSheet(layer, rect) uses the layer's ppu. */
export const ctx = {
  ...world, Sheet, ...brush, ...wash, noise, geom, rng,
  createSheet: (layer, rect, extra = {}) => new Sheet({ ...rect, ppu: world.LAYERS[layer].ppu, ...extra }),
};

const t0 = performance.now();
mkdirSync(out, { recursive: true });
const entries = [];
const groups = new Set();
for (const f of readdirSync(path.join(root, 'painters')).filter((f) => f.endsWith('.mjs')).sort()) {
  const hidden = f.startsWith('_');
  if (hidden && !only) continue;
  const mod = await import(pathToFileURL(path.join(root, 'painters', f)));
  if (only && mod.group && !mod.group.startsWith(only) && !only.startsWith(mod.group)) continue;
  if (!mod.paint) continue;
  const s0 = performance.now();
  const sprites = [await mod.paint(ctx)].flat().filter((s) => !only || s.group.startsWith(only));
  const s1 = performance.now();
  for (const s of sprites) {
    s.sheet.name ||= s.id;
    groups.add(s.group);
    entries.push(...await exportSprite(s, out, world.LAYERS));
  }
  if (sprites.length) console.log(`${f}: ${sprites.length} sprites, paint ${((s1 - s0) / 1000).toFixed(1)}s, export ${((performance.now() - s1) / 1000).toFixed(1)}s`);
}

// regenerated on every full bake (or --paper), so edits to paper.mjs are never silently ignored
if (!only || args.includes('--paper') || !existsSync(path.join(out, 'paper.webp'))) {
  const p = paperTile();
  await writeGray(path.join(out, 'paper.webp'), Buffer.from(Uint8Array.from(p, (v) => Math.round(v * 255))), 1024, 1024, { quality: 88 });
}

// ---- merge into the manifest under a lock (several bakes may run in parallel) ----
const lock = path.join(out, '.manifest.lock');
for (let i = 0; ; i++) {
  try { mkdirSync(lock); break; } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    if (Date.now() - statSync(lock).mtimeMs > 30000 || i > 600) rmSync(lock, { recursive: true, force: true });
    else await new Promise((r) => setTimeout(r, 100));
  }
}
try {
  const mf = path.join(out, 'manifest.json');
  const old = existsSync(mf) ? JSON.parse(readFileSync(mf, 'utf8')).sprites : [];
  const keep = only ? old.filter((e) => !groups.has(e.group) && !e.group.startsWith(only)) : [];
  const ids = new Set(entries.map((e) => e.id));
  if (ids.size !== entries.length) throw new Error('duplicate sprite ids in this bake');
  for (const e of old) {
    if (!keep.includes(e) && !ids.has(e.id)) {
      for (const dir of ['1x', '2x']) for (const n of [e.d, e.t]) rmSync(path.join(out, dir, n), { force: true });
    }
  }
  const manifest = {
    world: { w: world.WORLD.w, h: world.WORLD.h },
    paper: { src: 'paper.webp', size: 1024 },
    sprites: [...keep, ...entries].sort((a, b) => a.z - b.z),
  };
  writeFileSync(`${mf}.tmp`, `${JSON.stringify(manifest, null, 1)}\n`);
  renameSync(`${mf}.tmp`, mf);
} finally {
  rmSync(lock, { recursive: true, force: true });
}

const size = (dir) => entries.reduce((n, e) => n + statSync(path.join(out, dir, e.d)).size + statSync(path.join(out, dir, e.t)).size, 0);
console.log(`${entries.length} entries | 2x ${(size('2x') / 1024).toFixed(0)} KB, 1x ${(size('1x') / 1024).toFixed(0)} KB, paper ${(statSync(path.join(out, 'paper.webp')).size / 1024).toFixed(0)} KB | ${((performance.now() - t0) / 1000).toFixed(1)}s`);
