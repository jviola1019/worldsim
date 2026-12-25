/** The scenario worlds the screen starts: their own rules, a name from the seed, the same seed the same map. */
import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../../src/config/laws';
import { SCENARIOS } from '../../src/scenarios/scenarios';
import { scenarioConfig } from '../../src/ui/screens/NewWorldScreen';

describe('scenario worlds', () => {
  for (const s of SCENARIOS)
    it(`${s.name}: exactly the scenario's own settings, named after its seed`, () => {
      const want = defaultConfig();
      s.apply(want);
      const c = scenarioConfig(s, 'ember-pine-7');
      expect(c.name).toMatch(/^Ember /);
      expect(c.gen.seed).toBe('ember-pine-7');
      expect({ ...c, name: '', gen: { ...c.gen, seed: '' } }).toEqual({ ...want, name: '', gen: { ...want.gen, seed: '' } });
      expect(s.objectives.length).toBeGreaterThan(0); // every card shows a goal
    });
});
