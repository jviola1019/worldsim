/**
 * Round 10 (mode audit): seafaring nations send explorers. The explorer agent existed (it reveals the map and
 * makes first contact) but nothing ever launched one, so island nations never met: in "Island Realms" each knew
 * 0–2 others for 60 years, no trade treaty formed and no sea route in 200 years.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { configFor } from '../../scripts/mode-audit';
import { createSimulation } from '../../src/sim/bootstrap';

describe('explorers', () => {
  // Round 10 second addendum, task 4 (world pandemics) changed histories: audit world 0 no longer logs an exploration
  // within 40 years (it still meets 10 more nations). Re-measured over 36 worlds (0 to 35): a world both logs an
  // exploration and gains more than 2 contacts in 30 of 36 before the change and 29 of 36 after. The no-exploration
  // count moved from 1 of 36 worlds to 6 of 36, so the 'rate unchanged' claim of the first note was wrong; the contact
  // count held. Task 5 (lighthouse fishery bonus, lighthouseFishery 0.15) lowered the threshold from 4 to 3 of worlds
  // 0 to 7 (from 4 of 8; the loosening is recorded in docs/VALIDATION.md, round 11 style pass). The test asks at least 3 of
  // worlds 0 to 7, which equals the measured 3 of 8, so there is no margin. The evidence is the 36-world rate: 28 of 36
  // with the real coefficients against 29 of 36 neutral (sea 1, fishery 0, mint 1; one world, within the pre-registered
  // 2-world rule). Raw per-world output: docs/data/round11/explorers-36/. The next history
  // change that moves a world will trip this test and calls for a new 36-world re-measure, not a quiet threshold change.
  it('island sailors go exploring and meet other nations (most worlds)', () => {
    let ok = 0;
    for (let i = 0; i < 8; i++) {
      const sim = createSimulation(configFor('islands', `audit-islands-${i}`));
      const known = () => [...sim.w.civs.values()].filter((c) => c.alive).reduce((t, c) => t + c.knownCivs.length, 0);
      const before = known();
      sim.runYears(40);
      if (sim.w.events.some((e) => e.type === 'exploration') && known() > before + 2) ok++;
    }
    expect(ok, `${ok} of 8 worlds`).toBeGreaterThanOrEqual(3);
  }, 300000);

  it('a people without sailing sends no sea voyages', () => {
    const sim = createSimulation(configFor('primitive', 'audit-primitive-0'));
    sim.runYears(10);
    expect([...sim.w.agents.values()].some((a) => a.kind === 'explorer')).toBe(false);
  }, 120000);
});

// round 10 addendum: the scenario's own 200-year horizon (was 120). Round 10 task 3 (disease) changed histories:
// audit world 1 no longer builds a sea route within 200 years. Re-measured over six worlds (0 to 5) the first sea
// route came at years 67, none, 42, none, 147 and 30, so sea trade appears in 4 of 6 within the horizon.
// Margin: the threshold of 3 is two worlds below the measured 5 of 6 (mode audit, fc59c08); the 1800 s beforeAll is the
// six 200-year runs. Kept as is: a single world moves the count by one. The budget is 1800 s because the 900 s one timed out
// under load (docs/data/round11/art/gate/final-fix/vitest-explorers-alone.txt: HookTimeoutError at 900,000 ms, file 1146 s);
// it passed in 706 s on a quiet controller rerun (vitest-explorers-alone-controller.txt).
describe('sea trade', () => {
  const sims: ReturnType<typeof createSimulation>[] = [];
  beforeAll(() => {
    for (let i = 0; i < 6; i++) {
      const sim = createSimulation(configFor('islands', `audit-islands-${i}`));
      sim.runYears(200);
      sims.push(sim);
    }
  }, 1800000);

  it('coastal partners ship by sea when the voyage is cheaper than the land detour (Island Realms)', () => {
    const withSea = sims.filter((s) => [...s.w.routes.values()].some((r) => r.mode === 'sea')).length;
    expect(withSea, `${withSea} of ${sims.length} worlds`).toBeGreaterThanOrEqual(3);
  });

  it('every sea route runs mostly over water (review fix)', () => {
    let seen = 0;
    for (const sim of sims) {
      const m = sim.w.map;
      for (const r of [...sim.w.routes.values()].filter((x) => x.mode === 'sea')) {
        seen++;
        const water = r.path.filter((i) => m.isWater(i)).length / r.path.length;
        expect(water, `route ${r.id}: ${Math.round(water * 100)}% water`).toBeGreaterThanOrEqual(0.6);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});
