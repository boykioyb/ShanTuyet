/** Fixed registry: order here is the order in manifest.json. */
import { cup, ground, PPU } from './cup.mjs';
import * as TEAS from './teas.mjs';
import { quyt } from './quyt.mjs';

import { sprig } from './sprig.mjs';

const LEAF = { ...TEAS, quyt };

export const LIQUOR = { bach: ['#D8C58E', 0.72], luc: ['#C2BE6A', 0.76], hong: ['#A8502A', 0.88], quyt: ['#B8672C', 0.86] };
// one camera for the whole series: cup centre at (240, foot 325) css px, 4/3 css px per world unit
const teaCamera = { x: 6920, y: 556, w: 480, h: 390, ppu: PPU };
const flightCamera = { x: 6981, y: 648, w: 240, h: 180, ppu: PPU };
const theCup = (k) => cup(LIQUOR[k][0], { depth: LIQUOR[k][1] });

export const REGISTRY = [
  ...Object.keys(LIQUOR).map((k) => ({
    id: `tea-${k}`, w: 640, h: 520,
    paint: () => ({ camera: teaCamera, sprites: [...ground(7000, 7318), ...theCup(k), ...LEAF[k]()] }),
  })),
  ...Object.keys(LIQUOR).map((k) => ({
    id: `cup-${k}`, w: 200, h: 150,
    paint: () => ({ camera: flightCamera, sprites: [...ground(7012, 7192), ...theCup(k)] }),
  })),
  { id: 'sprig', w: 760, h: 560, paint: sprig },
];
