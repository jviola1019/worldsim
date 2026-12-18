// Microbench (node, tsx): close plan, mid decor pass (scatter + nearTownOf + draw count), nearTownOf alone.
import { makeSim } from 'file:///C:/Users/jviol/Downloads/worldsim/tests/helpers';
import { planChunk, decorBlocked } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/closeLayer';
import { natureScatter, nearTownOf, nearTownMaskOf, buildNearTownMask } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/natureScatter';
import { tileEraGroup } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/eraTheme';
import { hash3 } from 'file:///C:/Users/jviol/Downloads/worldsim/src/core/rng';
import { CHUNK } from 'file:///C:/Users/jviol/Downloads/worldsim/src/sim/context';
import { DCHUNK } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/cityLayer';

const MID_DECOR = /^nat\.(tree_\w+|rock|pond|orchard|field|hedgerow)\./;
const REPS = Number(process.env.REPS ?? 21);
const SIZE = Number(process.env.SIZE ?? 128);
const LABEL = process.env.LABEL ?? 'unlabelled';

function median(xs: number[]) { const s = [...xs].sort((a, b) => a - b); return s[s.length >> 1]; }
function time(fn: () => void): number {
  const t0 = performance.now(); fn(); return performance.now() - t0;
}

for (const era of [6, 10]) {
  const sim = makeSim(`mb-era${era}`, SIZE, (c) => { c.settings.startEra = era; });
  const m = sim.w.map;
  const cxD = Math.ceil(m.w / DCHUNK), cyD = Math.ceil(m.h / DCHUNK);
  const cxM = Math.ceil(m.w / CHUNK), cyM = Math.ceil(m.h / CHUNK);
  let closeTiles = 0; for (let k = 0; k < cxD * cyD; k++) closeTiles += planChunk(sim, k).length;

  // full passes
  let midDraws = 0, midSpots = 0;
  const NEAR = nearTownMaskOf(sim);
  const midPass = (count: boolean) => {
    for (let ky = 0; ky < cyM; ky++) for (let kx = 0; kx < cxM; kx++) {
      const x0 = kx * CHUNK, y0 = ky * CHUNK;
      for (let y = y0; y < Math.min(m.h, y0 + CHUNK); y++) for (let x = x0; x < Math.min(m.w, x0 + CHUNK); x++) {
        const i = y * m.w + x;
        const blockedTile = decorBlocked(m, i);
        const ds = blockedTile ? [] : natureScatter(m.terrain[i], m.fert[i], tileEraGroup(sim, i), NEAR[i] === 1, hash3(x, y, 13), () => decorBlocked(m, i), sim.vegShown[i] >= 2 && !m.fire[i]);
        if (count) { midSpots += ds.length; for (const d of ds) if (MID_DECOR.test(d.id)) midDraws++; }
      }
    }
  };
  const nearOnly = () => {
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) nearTownOf(m, x, y);
  };
  const maskOnly = () => { buildNearTownMask(m); };
  const closePass = () => { for (let k = 0; k < cxD * cyD; k++) planChunk(sim, k); };

  midPass(true); // counts
  const tClose: number[] = [], tMid: number[] = [], tNear: number[] = [];
  for (let r = 0; r < REPS; r++) { tClose.push(time(closePass)); tMid.push(time(() => midPass(false))); tNear.push(time(nearOnly)); }
  console.log(`label=${LABEL} era=${era} size=${SIZE} reps=${REPS} closeTiles=${closeTiles} midDecorDraws=${midDraws} midSpotsAll=${midSpots}`);
  console.log(`  close planChunk all chunks   median ${median(tClose).toFixed(2)} ms`);
  console.log(`  mid scatter all tiles (incl nearTownOf) median ${median(tMid).toFixed(2)} ms`);
  console.log(`  nearTownOf alone, all tiles  median ${median(tNear).toFixed(2)} ms (old per-tile probes, reference)`);
  const tMask: number[] = []; for (let r = 0; r < REPS; r++) tMask.push(time(maskOnly));
  console.log(`  near-town mask build (whole map) median ${median(tMask).toFixed(2)} ms`);
}
