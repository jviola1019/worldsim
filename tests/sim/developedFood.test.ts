/**
 * Round 11 part 1.2 (early famine in developed starts). Before the fix, farmland was laid out to one civ-wide
 * target, so the capital (about half the nation's people) was under-farmed while satellites ran surpluses: most
 * people began in towns whose own land could not feed them. Each town's food capacity is measured here the way
 * settlementEconomy computes it (farms, pastures, fisheries, forage; climate and cooling as the world has them).
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { getSites } from '../../src/economy/production';
import { BALANCE } from '../../src/config/balance';
import { clamp } from '../../src/core/math';
import { coolingYieldMult } from '../../src/civilizations/endings';
import type { Sim } from '../../src/sim/context';

/** Annual food capacity of a town at the start, as settlementEconomy's sources add it up (no reserve, no pool). */
function ownCapacity(sim: Sim, s: { id: number; civId: number; x: number; y: number; capital: boolean }): number {
  const w = sim.w;
  const civ = w.civs.get(s.civId)!;
  const caps = civ.caps;
  const st = getSites(sim, s as never);
  const cell = ((s.y / w.climate.cellSize) | 0) * w.climate.cellsX + ((s.x / w.climate.cellSize) | 0);
  const rain = w.climate.rain[cell] ?? 0;
  const winter = coolingYieldMult(sim);
  const t = w.map.temp[w.map.idx(s.x, s.y)];
  const heat = t > 30 ? Math.max(0.4, 1 - (t - 30) * 0.06) : 1;
  const bonus = Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15;
  const climateMult = clamp(1 + 0.75 * rain, 0.15, 1.25) * heat * winter;
  let y = 0;
  if (st.farms > 0 && caps.farming > 0) y += st.farmPot * BALANCE.farmYield * (1 + bonus) * climateMult;
  if (st.pastures > 0 && caps.herding > 0) y += st.pastures * BALANCE.pastureYield * (1 + Math.max(0, caps.herding - 1)) * (0.45 + st.pastureVeg / st.pastures / 255) * clamp(1 + 0.5 * rain, 0.3, 1.2) * winter;
  if (st.fisheries > 0) y += st.fishPot * BALANCE.fisheryYield * (1 + caps.fishing);
  y += st.forage * (1 + caps.forage * 0.5) * clamp(1 + 0.4 * rain, 0.4, 1.2) * winter;
  return y;
}

function startShares(sim: Sim) {
  let pop = 0, shortPop = 0;
  const capitals: { cap: number; need: number }[] = [];
  for (const civ of sim.w.civs.values()) {
    if (!civ.alive) continue;
    for (const sid of civ.settlements) {
      const s = sim.w.settlements.get(sid);
      if (!s) continue;
      const need = s.pop * BALANCE.foodNeedPerCapita;
      const cap = ownCapacity(sim, s);
      pop += s.pop;
      if (cap < need) shortPop += s.pop;
      if (s.capital) capitals.push({ cap, need });
    }
  }
  return { share: pop ? shortPop / pop : 0, capitals };
}

describe('developed starts feed each town from its own land', () => {
  for (const era of [7, 10]) {
    for (const seed of ['fam-a', 'fam-b', 'fam-c']) {
      it(`era ${era} (${seed}): under 2% of people start in towns whose own land cannot feed them, and every capital covers its need`, () => {
        const sim = makeSim(`${seed}-${era}`, 96, (c) => { c.settings.startEra = era; c.settings.startCivs = 6; });
        const { share, capitals } = startShares(sim);
        expect(capitals.length).toBeGreaterThan(0);
        expect(share, `short share ${share.toFixed(4)}`).toBeLessThan(0.02);
        for (const k of capitals) expect(k.cap / Math.max(1, k.need), `cap ${k.cap.toFixed(0)} need ${k.need.toFixed(0)}`).toBeGreaterThanOrEqual(0.999);
      });
    }
  }
});
