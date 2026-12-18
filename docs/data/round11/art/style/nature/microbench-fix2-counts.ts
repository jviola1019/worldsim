// Fix round 2: mid decor draw count before (the old inline block, as at dd6fe26, no footprint filter) and after (midDecorOf,
// footprint filter on), on the same seeded worlds as microbench-script.ts. Pure counting, no timing.
import { makeSim } from 'file:///C:/Users/jviol/Downloads/worldsim/tests/helpers';
import { decorBlocked } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/closeLayer';
import { natureScatter, nearTownMaskOf, isMidDecor, decorAnchor, noSpotBlocked } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/natureScatter';
import { tileEraGroup } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/eraTheme';
import { hash3 } from 'file:///C:/Users/jviol/Downloads/worldsim/src/core/rng';
import { CHUNK, type Sim } from 'file:///C:/Users/jviol/Downloads/worldsim/src/sim/context';
import { TILE } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/camera';
import { TERRAIN, T } from 'file:///C:/Users/jviol/Downloads/worldsim/src/world/terrain';
import { HAZARD } from 'file:///C:/Users/jviol/Downloads/worldsim/src/world/tilemap';
import { midDecorOf } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/midDecor';

const SIZE = Number(process.env.SIZE ?? 128);
const PAD = 24; // terrainLayer PAD
const LABEL = process.env.LABEL ?? 'fix2';

// the old inline block (dd6fe26 terrainLayer.drawChunk): every item whose id is a mid kind, no footprint test
function oldCount(sim: Sim): number {
  const m = sim.w.map, cx = Math.ceil(m.w / CHUNK), cy = Math.ceil(m.h / CHUNK);
  const near = nearTownMaskOf(sim);
  let n = 0;
  for (let k = 0; k < cx * cy; k++) {
    const x0 = (k % cx) * CHUNK, y0 = Math.floor(k / cx) * CHUNK;
    for (let y = y0; y < Math.min(m.h, y0 + CHUNK); y++) for (let x = x0; x < Math.min(m.w, x0 + CHUNK); x++) {
      const i = y * m.w + x;
      if (m.bld[i] || TERRAIN[m.terrain[i]].water || m.terrain[i] === T.MOUNTAIN || m.hazard[i] & HAZARD.VENT) continue;
      if (m.terrain[i] === T.HILLS && hash3(x, y, 11) % 3 === 0) continue;
      if (decorBlocked(m, i)) continue;
      for (const d of natureScatter(m.terrain[i], m.fert[i], tileEraGroup(sim, i), near[i] === 1, hash3(x, y, 13), noSpotBlocked, sim.vegShown[i] >= 2 && !m.fire[i])) {
        if (isMidDecor(d.id)) n++;
        void TILE; void decorAnchor; void PAD; void x0;
      }
    }
  }
  return n;
}

function newCount(sim: Sim): number {
  const m = sim.w.map, cx = Math.ceil(m.w / CHUNK), cy = Math.ceil(m.h / CHUNK);
  let n = 0;
  for (let k = 0; k < cx * cy; k++) n += midDecorOf(sim, k, PAD).length;
  return n;
}

for (const era of [6, 10]) {
  const sim = makeSim(`mb-era${era}`, SIZE, (c) => { c.settings.startEra = era; });
  const before = oldCount(sim), after = newCount(sim);
  const cut = before ? ((before - after) / before * 100).toFixed(2) : '0.00';
  console.log(`label=${LABEL} era=${era} size=${SIZE} midDecorBefore=${before} midDecorAfter=${after} removed=${before - after} (${cut} %)`);
}
