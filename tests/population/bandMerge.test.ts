/**
 * Founders (round 11, Task 2): small human bands that meet within bandMergeRadius merge into the larger one; an emptied
 * tribe ends as "Merged into …".
 */
import { describe, it, expect } from 'vitest';
import { makeSim } from '../helpers';
import { presetByKey } from '../../src/config/laws';
import { mergeSmallBands, placePerson, spawnBand } from '../../src/population/bands';
import { encodeWorld } from '../../src/persistence/serialize';
import { foundSettlement } from '../../src/civilizations/settlement';
import { createPerson } from '../../src/population/persons';
import { boundaryPopulation, ledgerNet, emptyLedger, type PopLedger } from '../../src/population/ledger';
import { declareWar } from '../../src/politics/diplomacy';
import type { Sim } from '../../src/sim/context';

const realistic = (seed: string) => makeSim(seed, 64, (c) => presetByKey('realistic')!.apply(c));

/** A dry row of eight tiles, so bands can be placed up to seven tiles apart along it. */
function dryRun(sim: Sim): { x: number; y: number } {
  const m = sim.w.map;
  for (let y = 8; y < m.h - 8; y++) {
    for (let x = 8; x < m.w - 8; x++) {
      if ([0, 1, 2, 3, 4, 5, 6, 7].every((k) => !m.isWater(m.idx(x + k, y)))) return { x, y };
    }
  }
  throw new Error('no dry run');
}

/** Ledger snapshot (as ledger.test.ts): boundary population and ledgers for the world and every civ. */
function snapLedger(sim: Sim) {
  return {
    world: boundaryPopulation(sim),
    wl: { ...(sim.w.popLedger ?? emptyLedger()) } as PopLedger,
    civs: new Map([...sim.w.civs.values()].map((c) => [c.id, { p: boundaryPopulation(sim, c.id), l: { ...(c.ledger ?? emptyLedger()) } as PopLedger }])),
  };
}
/** Largest absolute gap between the population change and the signed ledger components. */
function ledgerResidual(sim: Sim, a: ReturnType<typeof snapLedger>): number {
  const b = snapLedger(sim);
  let worst = Math.abs(b.world - a.world - ledgerNet(a.wl, b.wl));
  for (const [id, c] of b.civs) {
    const p = a.civs.get(id);
    worst = Math.max(worst, Math.abs(c.p - (p?.p ?? 0) - ledgerNet(p?.l, c.l)));
  }
  return worst;
}

describe('mergeSmallBands', () => {
  it('bands of 1 and 3 within 2 tiles merge, and the empty tribe ends as Merged into…', () => {
    const sim = realistic('merge-small');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const largeCiv = sim.w.civs.get(large.civId)!;
    const woman = sim.w.persons.get(small.members[0])!;
    mergeSmallBands(sim);
    expect(sim.w.bands.has(small.id)).toBe(false);
    expect(sim.w.bands.has(large.id)).toBe(true);
    expect(large.members).toContain(woman.id);
    expect(woman.bandId).toBe(large.id);
    expect(woman.civId).toBe(largeCiv.id);
    expect(smallCiv.alive).toBe(false);
    expect(smallCiv.ending?.type).toBe('dispersal');
    expect(smallCiv.fellCause).toBe('Merged into ' + largeCiv.name);
  });

  it('bands of 20 and 20 within 2 tiles do not merge', () => {
    const sim = realistic('merge-big');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'human', 20);
    spawnBand(sim, x + 2, y, 'human', 20);
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('bands of 3 and 3 at 3 tiles do not merge', () => {
    const sim = realistic('merge-far');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'human', 3);
    spawnBand(sim, x + 3, y, 'human', 3);
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('each band takes part in at most one merge a year', () => {
    const sim = realistic('merge-once');
    const { x, y } = dryRun(sim);
    for (let k = 0; k < 3; k++) spawnBand(sim, x + k, y, 'human', 1, undefined, true, { female: k % 2 === 0, age: 30 });
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('a woman and a man in separate bands do not pair; once merged they pair within 10 years', () => {
    // control: the same two unrelated people three tiles apart, never merged
    const control = realistic('merge-pair');
    const c = dryRun(control);
    const a0 = spawnBand(control, c.x, c.y, 'human', 1, undefined, true, { female: true, age: 25 })!;
    const b0 = spawnBand(control, c.x + 3, c.y, 'human', 1, undefined, true, { female: false, age: 30 })!;
    // water between them, so the founders seek (a dry straight line, bands.ts seekTarget) does not walk one to the other
    control.w.map.terrain[control.w.map.idx(c.x + 1, c.y)] = 0; // deep ocean
    const woman0 = control.w.persons.get(a0.members[0])!;
    const man0 = control.w.persons.get(b0.members[0])!;
    // wandering may bring the bands together (and the yearly pass merges them); only years they stay apart count
    let apartYears = 0;
    for (let yr = 0; yr < 10 && woman0.bandId !== man0.bandId; yr++) {
      control.runYears(1);
      if (woman0.bandId !== man0.bandId) {
        apartYears++;
        expect(woman0.spouseId).toBe(0);
      }
    }
    expect(apartYears).toBeGreaterThan(0);

    // treatment: the same two two tiles apart, merged at setup
    const sim = realistic('merge-pair');
    const { x, y } = dryRun(sim);
    const a = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 25 })!;
    const b = spawnBand(sim, x + 2, y, 'human', 1, undefined, true, { female: false, age: 30 })!;
    const woman = sim.w.persons.get(a.members[0])!;
    const man = sim.w.persons.get(b.members[0])!;
    mergeSmallBands(sim);
    sim.runYears(10);
    expect(woman.spouseId).toBe(man.id);
  });

  it('a brother and sister from merged bands never pair, while an unrelated man in the group does', () => {
    const sim = realistic('merge-kin');
    const { x, y } = dryRun(sim);
    const sister = placePerson(sim, x, y, 'human', { female: true, age: 'adult' })!;
    placePerson(sim, x + 1, y, 'human', { female: false, age: 'adult' }); // an unrelated man, joins her band
    const sisterP = sim.w.persons.get(sim.w.bands.get(sister.groupId)!.members[0])!;
    const stranger = sim.w.persons.get(sim.w.bands.get(sister.groupId)!.members[1])!;
    const b = spawnBand(sim, x + 2, y, 'human', 1, undefined, true, { female: false, age: 27 })!;
    const brother = sim.w.persons.get(b.members[0])!;
    for (const p of [sisterP, brother]) {
      p.fatherId = 900001;
      p.motherId = 900002;
    }
    mergeSmallBands(sim);
    sim.runYears(10);
    expect(sisterP.spouseId).toBe(stranger.id); // pairing happened in the merged group
    expect(sisterP.spouseId).not.toBe(brother.id);
    expect(brother.spouseId).not.toBe(sisterP.id);
  });

  it('two small sylvan bands within 2 tiles do not merge (only human bands merge)', () => {
    const sim = realistic('merge-sylvan');
    const { x, y } = dryRun(sim);
    spawnBand(sim, x, y, 'sylvan', 1, undefined, true, { female: true, age: 30 });
    spawnBand(sim, x + 2, y, 'sylvan', 3);
    mergeSmallBands(sim);
    expect(sim.w.bands.size).toBe(2);
  });

  it('a ruler who merges away is replaced in the tribe that stays', () => {
    const sim = realistic('merge-ruler');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 40 })!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    foundSettlement(sim, smallCiv, x + 5, y, { pop: 300 });
    const ruler = sim.w.persons.get(smallCiv.rulerId)!;
    spawnBand(sim, x + 2, y, 'human', 3);
    mergeSmallBands(sim);
    expect(smallCiv.alive).toBe(true);
    expect(ruler.reigns.find((r) => r.civId === smallCiv.id)?.end).toBeDefined();
    expect(smallCiv.rulerId).not.toBe(ruler.id);
    expect(sim.w.persons.get(smallCiv.rulerId)?.civId).toBe(smallCiv.id);
  });

  it("a ruler's eldest child who merges away is not crowned; the child who stays is, with the grandchild as heir", () => {
    const sim = realistic('merge-heir-child');
    const { x, y } = dryRun(sim);
    const ruler = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 45 })!;
    const S = sim.w.civs.get(ruler.civId)!;
    S.inst.hereditary = 1; // succession by children
    const rulerP = sim.w.persons.get(ruler.members[0])!;
    const movesAway = createPerson(sim, { born: sim.year - 30, female: false, species: 'human', civId: S.id, bandId: ruler.id, cultureId: S.cultureId, religionId: 0, job: 'forager' });
    ruler.members.push(movesAway.id);
    const stay = spawnBand(sim, x + 6, y, 'human', 1, S, true, { female: false, age: 22 })!; // the younger child, in its own band of S
    const stayer = sim.w.persons.get(stay.members[0])!;
    const grand = createPerson(sim, { born: sim.year - 2, female: true, species: 'human', civId: S.id, bandId: stay.id, cultureId: S.cultureId, religionId: 0, job: 'child' });
    stay.members.push(grand.id);
    for (const c of [movesAway, stayer]) {
      rulerP.children.push(c.id);
      c.fatherId = rulerP.id;
    }
    stayer.children.push(grand.id);
    grand.fatherId = stayer.id;
    spawnBand(sim, x + 2, y, 'human', 3);
    mergeSmallBands(sim);
    expect(movesAway.civId).not.toBe(S.id); // the eldest child moved with the ruler
    expect(S.alive).toBe(true);
    expect(S.rulerId).toBe(stayer.id); // the only living child of S is the successor
    expect(stayer.died).toBeUndefined();
    expect(stayer.civId).toBe(S.id);
    expect(sim.w.bands.get(stayer.bandId)?.civId).toBe(S.id);
    expect(S.heirId).toBe(grand.id);
    expect(grand.died).toBeUndefined();
    expect(grand.civId).toBe(S.id);
  });

  it('a band-only tribe whose ruler merges away takes a leader from its own band, and with no child it has no heir', () => {
    const sim = realistic('merge-band-only');
    const { x, y } = dryRun(sim);
    const ruler = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 45 })!;
    const S = sim.w.civs.get(ruler.civId)!;
    S.inst.hereditary = 1;
    const stay = spawnBand(sim, x + 6, y, 'human', 1, S, true, { female: false, age: 30 })!; // no child of the ruler: no heir
    spawnBand(sim, x + 2, y, 'human', 3);
    mergeSmallBands(sim);
    expect(S.alive).toBe(true);
    const next = sim.w.persons.get(S.rulerId);
    expect(next).toBeDefined();
    expect(next!.died).toBeUndefined();
    expect(next!.civId).toBe(S.id);
    expect(next!.bandId).toBe(stay.id); // the leader is a member of the tribe's band, not a phantom
    expect(stay.members).toContain(next!.id);
    expect(S.heirId).toBe(0);
  });

  it('a band-only tribe whose ruler merges away, with only children left, seats its oldest child and creates no person', () => {
    const sim = realistic('merge-children-only');
    const { x, y } = dryRun(sim);
    const ruler = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 45 })!;
    const S = sim.w.civs.get(ruler.civId)!;
    S.inst.hereditary = 1;
    const stay = spawnBand(sim, x + 6, y, 'human', 1, S, true, { female: false, age: 8 })!; // child, age 8
    const older = createPerson(sim, { born: sim.year - 12, female: true, species: 'human', civId: S.id, bandId: stay.id, cultureId: S.cultureId, religionId: 0, job: 'child' });
    stay.members.push(older.id);
    spawnBand(sim, x + 2, y, 'human', 3);
    const personsBefore = sim.w.persons.size;
    const before = snapLedger(sim);
    mergeSmallBands(sim);
    expect(S.alive).toBe(true);
    expect(sim.w.persons.size).toBe(personsBefore); // no new person is made
    const next = sim.w.persons.get(S.rulerId);
    expect(next).toBeDefined();
    expect(next!.id).toBe(older.id); // the oldest living member of the tribe
    expect(next!.civId).toBe(S.id);
    expect(next!.bandId).toBe(stay.id);
    expect(stay.members).toContain(next!.id);
    expect(ledgerResidual(sim, before)).toBeLessThan(1e-9);
  });

  it('a band-only tribe whose ruler merges away while its other band is empty ends through killCiv, with no person created', () => {
    const sim = realistic('merge-empty-band');
    const { x, y } = dryRun(sim);
    const ruler = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 45 })!;
    const S = sim.w.civs.get(ruler.civId)!;
    S.inst.hereditary = 1;
    const empty = spawnBand(sim, x + 6, y, 'human', 1, S, true, { female: false, age: 30 })!;
    // a death empties the band; it is not removed until bandMonthly, so it is still in S.bands
    for (const id of empty.members) sim.w.persons.get(id)!.died = sim.year;
    empty.members = [];
    spawnBand(sim, x + 2, y, 'human', 3);
    const personsBefore = sim.w.persons.size;
    const before = snapLedger(sim);
    mergeSmallBands(sim);
    expect(S.alive).toBe(false);
    expect(S.ending?.type).toBe('dispersal');
    expect(S.fellCause).toMatch(/^Merged into /);
    expect(sim.w.persons.size).toBe(personsBefore);
    expect(ledgerResidual(sim, before)).toBeLessThan(1e-9);
  });

  it('merged tribe ends through killCiv and leaves no relations', () => {
    const sim = realistic('merge-relations');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const largeCiv = sim.w.civs.get(large.civId)!;
    sim.w.treaties.set(1, { id: 1, kind: 'trade', a: smallCiv.id, b: largeCiv.id, start: 0, end: 1e9, active: true });
    mergeSmallBands(sim);
    expect(smallCiv.bands).toEqual([]);
    expect(smallCiv.settlements).toEqual([]);
    expect(smallCiv.alive).toBe(false);
    expect(sim.w.treaties.get(1)!.active).toBe(false);
  });

  it('a merged tribe that was a non-leader war party leaves the war, which goes on', () => {
    const sim = realistic('merge-war-party');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const enemy = spawnBand(sim, x + 7, y, 'human', 5)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const largeCiv = sim.w.civs.get(large.civId)!;
    const enemyCiv = sim.w.civs.get(enemy.civId)!;
    const war = declareWar(sim, largeCiv, enemyCiv, 'conquest', []);
    war.attackers.push(smallCiv.id);
    mergeSmallBands(sim);
    expect(smallCiv.alive).toBe(false);
    expect(war.attackers).toEqual([largeCiv.id]);
    expect(war.end).toBeUndefined();
  });

  it('a merged tribe that led its war ends the war', () => {
    const sim = realistic('merge-war-leader');
    const { x, y } = dryRun(sim);
    const small = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 30 })!;
    const large = spawnBand(sim, x + 2, y, 'human', 3)!;
    const enemy = spawnBand(sim, x + 7, y, 'human', 5)!;
    const smallCiv = sim.w.civs.get(small.civId)!;
    const enemyCiv = sim.w.civs.get(enemy.civId)!;
    const war = declareWar(sim, smallCiv, enemyCiv, 'conquest', []);
    expect(large.civId).not.toBe(smallCiv.id);
    mergeSmallBands(sim);
    expect(smallCiv.alive).toBe(false);
    expect(war.end).toBeDefined();
  });

  it('merging is deterministic', () => {
    const build = () => {
      const sim = realistic('merge-determinism');
      const { x, y } = dryRun(sim);
      spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 25 });
      spawnBand(sim, x + 2, y, 'human', 3);
      spawnBand(sim, x + 4, y, 'human', 1, undefined, true, { female: false, age: 30 });
      mergeSmallBands(sim);
      sim.runYears(2);
      sim.w.meta.createdAt = 0;
      return Buffer.from(encodeWorld(sim.w));
    };
    expect(build().equals(build())).toBe(true);
  });
});
