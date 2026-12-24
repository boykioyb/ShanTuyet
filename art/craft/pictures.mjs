/** Fixed registry: order here is the order in manifest.json (the order of the steps). */
import { sao, say, phoi } from './fire.mjs';
import { lenmen } from './oxidise.mjs';
import { uchum } from './chum.mjs';
import { hai, heo, vo } from './leaf.mjs';
import { quyt, vaotra, phoisuong } from './quyt.mjs';

const step = (id, paint) => ({ id, w: 360, h: 300, paint });
export const REGISTRY = [
  step('hai', hai), step('heo', heo), step('sao', sao), step('vo', vo), step('len-men', lenmen),
  step('say', say), step('phoi', phoi), step('u-chum', uchum), step('quyt', quyt), step('vao-tra', vaotra), step('phoi-suong', phoisuong),
];
