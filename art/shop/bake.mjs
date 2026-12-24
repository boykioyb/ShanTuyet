#!/usr/bin/env node
/** node art/shop/bake.mjs [--only <id>]   ->  public/shop/<id>.webp, <id>@2x.webp, manifest.json */
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { composite, resample, writeFlat } from './flat.mjs';
import { REGISTRY } from './pictures.mjs';

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/shop');
const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
if (args.includes('--only') && !REGISTRY.some((p) => p.id === only)) throw new Error(`--only needs one of: ${REGISTRY.map((p) => p.id).join(' ')}`);
mkdirSync(out, { recursive: true });

for (const p of REGISTRY) {
  if (only && p.id !== only) continue;
  const t0 = performance.now();
  const { camera, sprites } = p.paint();
  const full = composite(sprites, camera);
  const report = [];
  for (const [suffix, k, budget] of [['', 1, 60000], ['@2x', 2, 160000]]) {
    const r = await writeFlat(path.join(out, `${p.id}${suffix}.webp`), resample(full, p.w * k, p.h * k), { budget });
    if (r.edge > 0) console.warn(`  ! ${p.id}${suffix}: ink inside the frame margin (alpha ${r.edge})`);
    report.push(`${k}x ${(r.bytes / 1000).toFixed(1)} kB q${r.q}/a${r.aq}`);
  }
  console.log(`${p.id.padEnd(11)} ${report.join(' | ')} | ${((performance.now() - t0) / 1000).toFixed(1)}s`);
}
const mf = path.join(out, 'manifest.json');
writeFileSync(`${mf}.tmp`, `${JSON.stringify(REGISTRY.map(({ id, w, h }) => ({ id, w, h })), null, 1)}\n`);
renameSync(`${mf}.tmp`, mf);
