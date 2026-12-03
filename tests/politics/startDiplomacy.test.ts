/**
 * Round 10 (mode audit): developed worlds start with a diplomatic past. In atomic-age starts every pair began
 * neutral (opinion ~0, trust ≤ 0.3) and no alliance or international organization formed in 100 years,
 * though "Modern Geopolitics" promises alliances and tense borders.
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import type { Simulation } from '../../src/sim/simulation';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';

const live = (sim: Simulation) => [...sim.w.relations.values()].filter((r) => sim.w.civs.get(r.a)?.alive && sim.w.civs.get(r.b)?.alive && r.contact > -1e8);
const treaties = (sim: Simulation, kind: string) => [...sim.w.treaties.values()].filter((t) => t.kind === kind && t.active);

describe('developed starts have a diplomatic past', () => {
  for (const seed of ['dip-a', 'dip-b']) {
    it(`an atomic-age start (${seed}) has a bloc: friends with trust, a defensive pact, an organization, and a cold rival`, () => {
      const sim = makeSim(seed, 128, (c) => { c.settings.startEra = 10; c.settings.startCivs = 8; });
      const rels = live(sim);
      expect(rels.some((r) => r.opinion > 30 && r.trust > 0.5)).toBe(true);
      expect(treaties(sim, 'defensive').length).toBeGreaterThan(0);
      const orgs = [...sim.w.orgs.values()].filter((o) => !o.dissolved);
      expect(orgs.length).toBeGreaterThan(0);
      expect(orgs[0].members.length).toBeGreaterThanOrEqual(3);
      expect(rels.some((r) => r.opinion < -20)).toBe(true); // tense borders, not universal friendship
    });
  }

  it('a classical start has no international organizations (they would be anachronistic)', () => {
    const sim = makeSim('dip-c', 96, (c) => { c.settings.startEra = 4; c.settings.startCivs = 6; });
    expect(sim.w.orgs.size).toBe(0);
  });
});

describe('scenario objectives are not pre-completed (review fix)', () => {
  it('The Long Standoff: the start-of-world treaty organization does not count as "an organization is founded"', async () => {
    const { configFor } = await import('../../scripts/mode-audit');
    const { createSimulation } = await import('../../src/sim/bootstrap');
    const { scenarioObjectives } = await import('../../src/scenarios/scenarios');
    const org = scenarioObjectives('standoff').find((o) => o.id === 'org')!;
    expect(org.check(createSimulation(configFor('standoff', 'audit-standoff-0')))).toBe(false); // nothing done at year 0
    const bloc = makeSim('dip-a', 128, (c) => { c.settings.startEra = 10; c.settings.startCivs = 8; });
    expect(bloc.w.orgs.size).toBeGreaterThan(0); // a world that starts with a seeded bloc
    expect(org.check(bloc)).toBe(false); // …which is not "founded" during play
  });

  it('The Long Standoff: an organization founded in the first year of play counts (Task 8e)', async () => {
    // The check was `founded > startYear`, meant to skip the bloc seeded at world creation. Founding is yearly, so
    // an organization founded during year 0 has founded === startYear and was skipped too: audit worlds 2 and 3
    // founded theirs in year 0 (tick 111 in world 3) and were scored as failures.
    const { configFor } = await import('../../scripts/mode-audit');
    const { createSimulation } = await import('../../src/sim/bootstrap');
    const { scenarioObjectives } = await import('../../src/scenarios/scenarios');
    const org = scenarioObjectives('standoff').find((o) => o.id === 'org')!;
    const sim = createSimulation(configFor('standoff', 'audit-standoff-3'));
    expect(sim.w.orgs.size).toBe(0);
    // round 11 part 1.2 (famine v2) changed this world's history, so world 3 no longer founds one in year 0-1; the check
    // is therefore tested on an organization founded in the start year, added directly (the trajectory is not the point)
    sim.w.orgs.set(9999, { id: 9999, name: 'Test Pact', kind: 'alliance', founded: sim.w.meta.startYear, founder: 0, members: [0, 1], atStart: false });
    expect(org.check(sim)).toBe(true);
  }, 120000);

  it('the seeded organization binds only nations that are not cold to one another', () => {
    for (const seed of ['dip-a', 'dip-b', 'dip-d']) {
      const sim = makeSim(seed, 128, (c) => { c.settings.startEra = 10; c.settings.startCivs = 8; });
      for (const o of sim.w.orgs.values()) for (const a of o.members) for (const b of o.members) {
        if (a >= b) continue;
        const r = [...sim.w.relations.values()].find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
        expect(r ? r.opinion : 0, `${seed}: ${a}-${b}`).toBeGreaterThan(-20);
      }
    }
  });
});

describe('The Long Standoff can reach its own goal (final audit fix)', () => {
  it('starts with friends and pacts but no organization, and one is founded during play', async () => {
    const { configFor } = await import('../../scripts/mode-audit');
    const { createSimulation } = await import('../../src/sim/bootstrap');
    const { scenarioObjectives } = await import('../../src/scenarios/scenarios');
    // round 10 addendum: world 1 (was 0). This test checks the goal can be reached. The measured rate over the six audit
    // worlds is 5 of 6 within 110 years at 547493c (docs/data/round10/t8c-probes/out/standoff-goal-head.txt, from
    // standoff-goal.ts; world 1 is the miss). It was 6 of 6 before the herd-movement fix (docs/data/round10/reports/
    // task-8c-report.md, Standoff history impact). A single world is chaotic under any history change, so the first of
    // worlds 0-2 that founds one counts
    const goal = scenarioObjectives('standoff').find((o) => o.id === 'org')!;
    const reached: string[] = [];
    // every world is run (no break at the first success): the old single-world check could pass for one lucky world
    for (const w of ['audit-standoff-0', 'audit-standoff-1', 'audit-standoff-2']) {
      const sim = createSimulation(configFor('standoff', w));
      expect(sim.w.orgs.size, w).toBe(0); // founding one is the scenario's goal
      expect([...sim.w.relations.values()].some((r) => r.opinion > 30 && r.trust > 0.5), w).toBe(true);
      let years = 0;
      while (!goal.check(sim) && years < 60) { sim.runYears(5); years += 5; }
      if (goal.check(sim)) reached.push(w);
    }
    expect(reached.length, `worlds that found an organization within 60 years (${reached.join(', ')})`).toBeGreaterThanOrEqual(2);
  }, 300000);
});

describe('a save written after the atStart flag keeps a play-founded organization as a play founding', () => {
  it('an organization founded in play, saved with the start year, loads as atStart false', async () => {
    const { configFor } = await import('../../scripts/mode-audit');
    const { createSimulation } = await import('../../src/sim/bootstrap');
    const { scenarioObjectives } = await import('../../src/scenarios/scenarios');
    const goal = scenarioObjectives('standoff').find((o) => o.id === 'org')!;
    let played: { id: number } | undefined;
    let host: { w: any } | undefined;
    for (const w of ['audit-standoff-0', 'audit-standoff-1', 'audit-standoff-2']) {
      const sim = createSimulation(configFor('standoff', w));
      for (let years = 0; years < 60 && !goal.check(sim); years += 5) sim.runYears(5);
      const org = [...sim.w.orgs.values()].find((o) => !o.atStart);
      if (org) { org.founded = sim.w.meta.startYear; played = org; host = sim; break; } // the play-founded org, dated to the start year
    }
    expect(played, 'a world founds an organization in play').toBeDefined();
    const back = decodeWorld(encodeWorld(host!.w));
    expect(back.orgs.get(played!.id)!.atStart).toBe(false);
  }, 300000);
});

describe('a save from before the atStart flag', () => {
  it('its start-year organization is loaded as the start bloc (not founded in play), a later one stays a play founding', () => {
    const sim = makeSim('atstart-migrate', 64, (c) => { c.settings.startEra = 4; c.settings.startCivs = 4; });
    const y = sim.w.meta.startYear;
    sim.w.orgs.set(9001, { id: 9001, name: 'Old Pact', kind: 'alliance', founded: y, founder: 0, members: [0, 1] } as never); // no atStart: an old save
    sim.w.orgs.set(9002, { id: 9002, name: 'Played Pact', kind: 'alliance', founded: y + 3, founder: 0, members: [0, 1] } as never);
    const back = decodeWorld(encodeWorld(sim.w));
    expect(back.orgs.get(9001)!.atStart).toBe(true);
    expect(back.orgs.get(9002)!.atStart).toBeUndefined();
  });
});

