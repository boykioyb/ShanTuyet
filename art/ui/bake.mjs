#!/usr/bin/env node
/** node art/ui/bake.mjs  ->  public/ui/<id>-<shape>.webp and @2x. With --proof: every seed into art/ui/review/. */
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { composite, resample, writeFlat } from '../shop/flat.mjs';
import { ink, inkPass, underline, underlinePass, focusMark, PPU, SHAPES, FOCUS } from './strokes.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const PAINTINGS = { ink: [ink, 41], 'ink-pass': [inkPass, 61], line: [underline, 23], 'line-pass': [underlinePass, 29] };
// by eye from the proof sheet; the shorter primary takes another seed, whose tail reads better
const SHAPE_SEEDS = { 'ink-compact': 92 };
const proof = process.argv.includes('--proof');
const out = proof ? path.join(root, 'review') : path.resolve(root, '../../public/ui');
mkdirSync(out, { recursive: true });

async function bake(name, painter, [w, h], seed) {
  const full = composite(painter(w, h, seed), { x: 0, y: 0, w, h, ppu: PPU });
  for (const [suffix, k] of [['', 1], ['@2x', 2]]) {
    const r = await writeFlat(path.join(out, `${name}${suffix}.webp`), resample(full, w * k, h * k), { budget: 60000 });
    if (r.edge > 0) console.warn(`  ! ${name}${suffix}: ink on the frame (alpha ${r.edge})`);
  }
  console.log(name);
}

for (const [shape, box] of Object.entries(SHAPES)) {
  if (proof) {
    for (const [id, painter] of [['ink', ink], ['line', underline]]) {
      for (const seed of [PAINTINGS[id][1], 5, 92]) await bake(`${id}-${shape}-s${seed}`, painter, box, seed);
    }
  } else {
    for (const [id, [painter, seed]] of Object.entries(PAINTINGS)) await bake(`${id}-${shape}`, painter, box, SHAPE_SEEDS[`${id}-${shape}`] ?? seed);
  }
}
if (!proof) {
  await bake('focus', focusMark, FOCUS, 37);
  await bake('focus-compact', focusMark, [SHAPES.compact[0], FOCUS[1]], 37);
}
