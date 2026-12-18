/**
 * Fix round 1b: the close layer's painter cache must hold every distinct close painter key of a grown map, so a grown
 * world does not thrash the LRU. The grown 96x80 map is the one used for the I4a count (seed city-blocks, 120 years).
 * The cap is read from CLOSE_PAINTER_CAP, so this test and closeLayer cannot drift apart.
 */
import { describe, it, expect } from 'vitest';
import { createSimulation } from '../../src/sim/bootstrap';
import { defaultConfig } from '../../src/config/laws';
import { planChunk, CLOSE_PAINTER_CAP } from '../../src/rendering/closeLayer';
import { painterKey } from '../../src/rendering/painters/index';
import { DCHUNK } from '../../src/rendering/cityLayer';

function distinctKeys(era: number): number {
  const cfg = defaultConfig();
  cfg.name = 'Cap';
  cfg.gen.seed = 'city-blocks';
  cfg.gen.width = 96;
  cfg.gen.height = 80;
  cfg.settings.startEra = era;
  cfg.settings.startCivs = 4;
  const sim = createSimulation(cfg);
  sim.runYears(120);
  const m = sim.w.map;
  const cx = Math.ceil(m.w / DCHUNK), cy = Math.ceil(m.h / DCHUNK);
  const keys = new Set<string>();
  for (let k = 0; k < cx * cy; k++) for (const e of planChunk(sim, k)) keys.add(painterKey(e.terrain, e.edge, e.variant, e.river));
  return keys.size;
}

describe('close painter cache capacity on a grown map', () => {
  for (const era of [3, 6, 10]) {
    it(`era ${era}: every distinct close painter key fits under CLOSE_PAINTER_CAP`, () => {
      const n = distinctKeys(era);
      // non-vacuity: the grown map really has many keys
      expect(n).toBeGreaterThan(1000);
      expect(n, `distinct keys at era ${era} vs cap ${CLOSE_PAINTER_CAP}`).toBeLessThanOrEqual(CLOSE_PAINTER_CAP);
    }, 600000);
  }
});
