import { describe, it, expect } from 'vitest';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../../src/config/laws';
import { createSimulation } from '../../src/sim/bootstrap';
import { hasCondition } from '../../src/civilizations/condition';
import { BLDF } from '../../src/world/tilemap';

// Developed starts build their cities through the normal planner and complete them at once. The overflow that
// the planner sees at creation (population set before housing) must not stamp the starting stock as rush-built.
describe('developed-start buildings', () => {
  it('begin at full condition and are not RUSHED (no crisis is in progress at year 0)', () => {
    const c = defaultConfig();
    presetByKey('observer')!.apply(c);
    c.settings.startEra = 7;
    c.settings.startCivs = eraPeopleDefault('observer', 7);
    c.name = 'Start';
    c.gen.seed = 'cond-era7-d';
    c.gen.width = 96;
    c.gen.height = 96;
    const sim = createSimulation(c);
    const m = sim.w.map;
    let standing = 0;
    const rushed: number[] = [];
    const notFull: number[] = [];
    for (let i = 0; i < m.n; i++) {
      if (!hasCondition(m, i)) continue;
      standing++;
      if (m.bldFlags[i] & BLDF.RUSHED) rushed.push(i);
      if (m.cond[i] !== 255) notFull.push(i);
    }
    expect(standing).toBeGreaterThan(0);
    expect(rushed.length).toBe(0);
    expect(notFull.length).toBe(0);
    for (const s of sim.w.settlements.values()) expect(s.rushing ?? false).toBe(false);
  });
});
