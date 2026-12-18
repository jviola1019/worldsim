// Final-fix I6: the distinct close painter keys of a grown map, per era (the same map and 120 years as
// tests/rendering/painterCap.test.ts), against CLOSE_PAINTER_CAP. Run: npx tsx docs/data/round11/art/gate/final-fix/painter-keys.mts
import { createSimulation } from '../../../../../../src/sim/bootstrap';
import { defaultConfig } from '../../../../../../src/config/laws';
import { planChunk, CLOSE_PAINTER_CAP } from '../../../../../../src/rendering/closeLayer';
import { painterKey } from '../../../../../../src/rendering/painters/index';
import { DCHUNK } from '../../../../../../src/rendering/cityLayer';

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

for (const era of [3, 6, 10]) {
  const t0 = Date.now();
  const n = distinctKeys(era);
  console.log(`era ${era}: distinct close painter keys ${n} (cap ${CLOSE_PAINTER_CAP}, ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
}
