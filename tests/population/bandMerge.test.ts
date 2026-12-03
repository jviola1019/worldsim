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

  it("a ruler's child who merges away with the ruler is not crowned or named heir in the tribe that stays", () => {
    const sim = realistic('merge-heir-child');
    const { x, y } = dryRun(sim);
    const ruler = spawnBand(sim, x, y, 'human', 1, undefined, true, { female: true, age: 45 })!;
    const S = sim.w.civs.get(ruler.civId)!;
    S.inst.hereditary = 1; // succession by children: the path where a child of the ruler is the candidate
    const rulerP = sim.w.persons.get(ruler.members[0])!;
    const child = createPerson(sim, { born: sim.year - 20, female: false, species: 'human', civId: S.id, bandId: ruler.id, cultureId: S.cultureId, religionId: 0, job: 'forager' });
    ruler.members.push(child.id);
    rulerP.children.push(child.id);
    child.fatherId = rulerP.id;
    foundSettlement(sim, S, x + 5, y, { pop: 300 }); // keeps S alive after the merge
    spawnBand(sim, x + 2, y, 'human', 3);
    mergeSmallBands(sim);
    expect(child.civId).not.toBe(S.id); // the child moved with the ruler
    expect(S.alive).toBe(true);
    expect(S.rulerId).not.toBe(rulerP.id);
    const next = sim.w.persons.get(S.rulerId);
    expect(next?.civId).toBe(S.id);
    expect(sim.w.bands.get(next?.bandId ?? 0)?.civId ?? S.id).toBe(S.id);
    const heir = sim.w.persons.get(S.heirId);
    if (heir) expect(heir.civId).toBe(S.id);
    else {
      const cands = (next?.children ?? []).map((id) => sim.w.persons.get(id)).filter((p) => p && p.died === undefined && p.civId === S.id);
      expect(cands.length).toBe(0); // 0 only when no living candidate of this tribe exists
    }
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
