/** Every start and every scenario reaches the whole future; a saved world keeps the rule it was made with. */
import { describe, expect, it } from 'vitest';
import { defaultConfig, defaultLaws, defaultSettings, PRESETS, MAX_START_ERA, type WorldConfig } from '../../src/config/laws';
import { normalizeReal } from '../../src/powers/powerSet';
import { SCENARIOS } from '../../src/scenarios/scenarios';
import type { Sim } from '../../src/sim/context';
import { techPermitted } from '../../src/technology/research';
import { TECHS } from '../../src/technology/techData';

const refused = (c: WorldConfig) => {
  normalizeReal(c);
  const sim = { w: { meta: { settings: c.settings }, laws: c.laws } } as unknown as Sim;
  return TECHS.filter((t) => !techPermitted(sim, t)).map((t) => t.id);
};

describe('the whole future', () => {
  for (const p of PRESETS)
    it(`${p.name} allows every technology from every start era`, () => {
      for (let era = 1; era <= MAX_START_ERA; era++) {
        const c = defaultConfig();
        p.apply(c);
        c.settings.startEra = era;
        expect(refused(c)).toEqual([]);
      }
    });

  for (const s of SCENARIOS)
    it(`${s.name} allows every technology`, () => {
      const c = defaultConfig();
      s.apply(c);
      expect(refused(c)).toEqual([]);
    });

  it('a world saved under the old rule still refuses the speculative technologies', () => {
    const c = defaultConfig(); // the plain default is what older God mode worlds were saved with
    expect(refused(c)).toEqual(TECHS.filter((t) => t.realism === 'speculative').map((t) => t.id));
    expect(refused(c).length).toBeGreaterThan(0);
  });

  it('switching the law on in such a world opens them (the switch used to do nothing)', () => {
    const c = defaultConfig();
    c.laws.speculativeTech = true;
    expect(refused(c)).toEqual([]);
  });

  it('the plain defaults are unchanged, so worlds built from them keep their history', () => {
    expect([defaultSettings().realism, defaultLaws().speculativeTech]).toEqual(['plausible', false]);
  });
});
