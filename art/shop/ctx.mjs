/** Painter context for the shop illustrations: the engine's own brush and wash, nothing from bake.mjs (it runs on import). */
import { PALETTE } from '../world.mjs';
import { Sheet } from '../core/sheet.mjs';
import * as brush from '../core/brush.mjs';
import * as wash from '../core/wash.mjs';
import * as noise from '../core/noise.mjs';
import * as geom from '../core/geom.mjs';
import { rng } from '../core/rng.mjs';

export const ctx = { PALETTE, Sheet, ...brush, ...wash, noise, geom, rng };
