/**
 * Round 9: WorldBox-style close zoom and the round-9 simulation changes (elder care, power urgency).
 */
import { describe, it, expect } from 'vitest';
import { readableScale, personSprite, personSize, peopleOf, crowdSize, herdShown, notablesBySettlement, workSprite, MAX_PEOPLE, READABLE_PX } from '../../src/rendering/closeup';
import { ActorsLayer } from '../../src/rendering/layers/actors';
import { unitScaleOf } from '../../src/rendering/layers/util';
import type { Camera } from '../../src/rendering/camera';
import type { View } from '../../src/rendering/layers/types';
import { makeSim } from '../helpers';
import type { Person, Settlement } from '../../src/sim/types';
import { BALANCE } from '../../src/config/balance';
import { encodeWorld, decodeWorld } from '../../src/persistence/serialize';
import { Simulation } from '../../src/sim/simulation';
import { SECTOR } from '../../src/civilizations/buildings';
import { TICKS_PER_MONTH } from '../../src/core/time';

const clone = (s: Simulation) => { s.syncRng(); return new Simulation(decodeWorld(encodeWorld(s.w))); };
const person = (o: Partial<Person>): Person => ({ id: 1, name: 'A', female: false, born: 0, species: 'human', civId: 1, settlementId: 1, bandId: 0, cultureId: 1, religionId: 0, fatherId: 0, motherId: 0, spouseId: 0, children: [], dynastyId: 0, role: 'commoner', job: 'laborer', traits: [], ...o } as Person);

describe('readable sprites up close', () => {
  it('actors keep a readable size on screen: normal size until READABLE_PX screen px per art px, then constant', () => {
    expect(readableScale(1)).toBe(1);
    expect(readableScale(READABLE_PX)).toBe(1);
    for (const z of [4, 6, 12]) expect(readableScale(z) * z).toBeCloseTo(READABLE_PX, 9);
    expect(readableScale(1000)).toBe(0.2);
  });

  it('a person drawn at house scale is as easy to tap as before: at least 12 screen px around (WCAG 2.5.8, 24 px across) at every close zoom', () => {
    const layer = Object.create(ActorsLayer.prototype) as ActorsLayer;
    layer.peopleHits = [{ x: 100, y: 100, id: 7 }];
    for (const zoom of [1.4, 1.575, 2.25, 4, 6, 12]) {
      const cam = { zoom, screenToWorld: (x: number, y: number) => [x / zoom, y / zoom] } as unknown as Camera;
      const k = unitScaleOf({ tier: 'close', cam } as View);
      const reach = Math.max(4, 9 * readableScale(zoom)) * zoom; // what it was with the larger figures
      const at = (dx: number) => layer.personAt(cam, k, 100 * zoom + dx, (100 - 4 * k) * zoom);
      expect(reach).toBeGreaterThanOrEqual(12);
      expect(at(reach - 0.5), `zoom ${zoom}`).toBe(7);
      expect(at(reach + 1), `zoom ${zoom}`).toBeNull();
    }
  });

  it('a real person is drawn by role, then age, then work; children smaller', () => {
    const work = () => 'char.farmer';
    expect(personSprite(person({ role: 'ruler' }), 300, 3, 3, work)).toBe('unit.ruler');
    expect(personSprite(person({ role: 'general' }), 300, 3, 3, work)).toBe('unit.general');
    expect(personSprite(person({ born: 295 }), 300, 3, 3, work)).toBe('unit.citizen.3');
    expect(personSprite(person({ born: 270 }), 300, 3, 3, work)).toBe('char.farmer');
    expect(personSize(person({ born: 295 }), 300)).toBeLessThan(1);
    expect(personSize(person({ born: 200 }), 300)).toBeLessThan(1);
    expect(personSize(person({ born: 270 }), 300)).toBe(1);
  });

  it('workers come from the real employment mix: an all-farming town shows farmers or townsfolk only', () => {
    for (let h = 0; h < 200; h++) expect(['char.farmer', 'unit.citizen.2']).toContain(workSprite([100, 0, 0, 0, 0, 0, 0], 2, 0, h));
  });

  it('small towns show their real members; big cities their notables plus a crowd', () => {
    const persons = new Map<number, Person>();
    for (let id = 1; id <= 60; id++) persons.set(id, person({ id, died: id === 3 ? 10 : undefined }));
    const small = { mode: 'individual', members: [...persons.keys()] } as unknown as Settlement;
    const shown = peopleOf(small, persons, []);
    expect(shown.length).toBe(MAX_PEOPLE);
    expect(shown.some((p) => p.id === 3)).toBe(false); // the dead are not drawn
    const big = { mode: 'cohort', members: [] } as unknown as Settlement;
    expect(peopleOf(big, persons, [5, 9]).map((p) => p.id)).toEqual([5, 9]);
    expect(crowdSize(1_000_000)).toBe(24);
    expect(crowdSize(10)).toBeGreaterThan(0);
    expect(herdShown(10000, true)).toBe(6);
    expect(herdShown(10000, false)).toBe(3);
  });

  it('notables are indexed by home settlement (rulers yes, commoners no)', () => {
    const persons = new Map<number, Person>([[1, person({ id: 1, role: 'ruler', settlementId: 7 })], [2, person({ id: 2, settlementId: 7 })], [3, person({ id: 3, role: 'general', settlementId: 7, died: 5 })]]);
    expect(notablesBySettlement(persons).get(7)).toEqual([1]);
  });
});

describe('round 9 simulation: elder care and power urgency', () => {
  it('elder care is a job source: a town with elders and spare labour employs more in services with care than without', () => {
    // Deterministic counterfactual over one whole month. Each tick, two identical clones of the same history step once,
    // with and without the care coefficient, and the town's services are compared at that tick.
    // The premise is constructed, not left to the world: the largest town with elders is set to buy no goods
    // (goodsPerCap 0), so its market services are demand-limited and its workers left over are spare (unemployed in the
    // no-care run, spareSeen). Care takes that spare labour, so services rise. A labour-limited town would show no
    // difference, since care would only displace market jobs (r9-care2 at year 10 has no such town, so it is built here).
    const base = makeSim('r9-care2', 96, (c) => { c.settings.startEra = 13; });
    base.runYears(10);
    const elderly = (s: Settlement) => (s.mode === 'cohort' ? s.cohorts.slice(13).reduce((a, b) => a + b, 0) : 0);
    const towns = [...base.w.settlements.values()].filter((s) => elderly(s) > 0);
    const town = [...towns].sort((a, b) => b.pop - a.pop)[0];
    expect(town).toBeDefined();
    town.goodsPerCap = 0;
    // more and fewer count every town with elders (care should never cut services anywhere); only the premise is forced
    // a whole month per comparison (not one tick, which hid the month-level effect and depended on the settlement ids'
    // residue class): the care and no-care clones run the same month from the same state, and the town's services are
    // compared at its end; then the base advances a month and the next comparison starts there
    let spareSeen = 0, more = 0, fewer = 0;
    const prev = BALANCE.careWorkersPerElder;
    for (let mo = 0; mo < 12; mo++) {
      const on = clone(base), off = clone(base);
      on.runTicks(TICKS_PER_MONTH);
      try {
        BALANCE.careWorkersPerElder = 0;
        off.runTicks(TICKS_PER_MONTH);
      } finally { BALANCE.careWorkersPerElder = prev; }
      if (off.w.settlements.get(town.id)!.employment[SECTOR.UNEMPLOYED] > 1) spareSeen++;
      for (const t of towns) {
        const d = on.w.settlements.get(t.id)!.employment[SECTOR.SERVICES] - off.w.settlements.get(t.id)!.employment[SECTOR.SERVICES];
        if (d > 1e-9) more++; else if (d < -1e-9) fewer++;
      }
      base.runTicks(TICKS_PER_MONTH);
    }
    expect(spareSeen).toBeGreaterThan(0);
    expect(more).toBeGreaterThan(0);
    expect(fewer).toBe(0);
  }, 300000);
});
