#!/usr/bin/env node
/** node art/craft/bake.mjs [--only <id>]   ->  public/craft/<id>.webp, <id>@2x.webp, manifest.json */
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { composite, resample, writeFlat, edgeInk } from '../shop/flat.mjs';
import { REGISTRY } from './pictures.mjs';
import { PPU } from './parts.mjs';

/** One camera for all ten, a little wider than the painted canvas; the ground (y 182) stays at the same height. */
const CAMERA = { x: -9, y: -12, w: 288, h: 240, ppu: PPU };

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/craft');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
if (args.includes('--only') && !REGISTRY.some((p) => p.id === only)) throw new Error(`--only needs one of: ${REGISTRY.map((p) => p.id).join(' ')}`);
mkdirSync(out, { recursive: true });

for (const p of REGISTRY) {
  if (only && p.id !== only) continue;
  const full = composite(p.paint(), CAMERA);
  const report = [];
  for (const [suffix, k, budget] of [['', 1, 30000], ['@2x', 2, 80000]]) {
    const file = path.join(out, `${p.id}${suffix}.webp`);
    const r = await writeFlat(file, resample(full, p.w * k, p.h * k), { budget });
    // checked on the decoded file: the outer 8 % must be exactly empty
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const edge = edgeInk(data, info.width, info.height, 0.08);
    if (edge > 0 || r.bytes > budget) process.exitCode = 1;
    report.push(`${k}x ${r.bytes} B q${r.q}/a${r.aq} edge ${edge}${r.bytes > budget ? ' OVER' : ''}`);
  }
  console.log(`${p.id.padEnd(10)} ${report.join(' | ')}`);
}
const mf = path.join(out, 'manifest.json');
writeFileSync(`${mf}.tmp`, `${JSON.stringify(REGISTRY.map(({ id, w, h }) => ({ id, w, h })), null, 1)}\n`);
renameSync(`${mf}.tmp`, mf);
