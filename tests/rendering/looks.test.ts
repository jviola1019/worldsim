/** Simple start (2026-12-25), task 2: who looks like what. An id reads p.<sex><age><skin><hair><style><people>.<outfit>.<tool>. */
import { describe, it, expect } from 'vitest';
import { agentLook, crowdLook, personLook, soldierLook, type Around } from '../../src/rendering/looks';
import { personDef } from '../../src/rendering/art/people';
import type { Person } from '../../src/sim/types';

const person = (o: Partial<Person>): Person => ({ id: 1, female: false, born: 0, species: 'human', cultureId: 1, role: 'commoner', job: 'laborer', reigns: o.role === 'ruler' ? [{ civId: 1, start: 0, title: 'Queen' }] : [], ...o }) as Person;
const STONE: Around = { tier: 0, landTier: 0, farming: false }, TOWN: Around = { tier: 3, landTier: 3, farming: true, emp: [50, 10, 10, 5, 20, 5, 0] };
const read = (id: string) => { const [, b, outfit, tool] = id.split('.'); return { sex: b[0], age: b[1], skin: b[2], hair: b[3], face: b.slice(2, 5), kin: b[5], outfit, tool }; };
const many = <T,>(n: number, f: (k: number) => T): T[] => Array.from({ length: n }, (_, k) => f(k + 1));

describe('who looks like what', () => {
  it('a woman is drawn as a woman, and a face lasts for life', () => {
    for (const female of [true, false]) for (const id of many(40, (k) => k)) {
      const at = (years: number) => read(personLook(person({ id, female }), years, TOWN));
      expect(at(30).sex).toBe(female ? 'f' : 'm');
      expect(new Set([5, 20, 40, 70].map((y) => at(y).face)).size).toBe(1);
      expect([5, 20, 40, 70].map((y) => at(y).age)).toEqual(['c', 'y', 'a', 'e']);
    }
  });

  it('people of one culture look related, not alike', () => {
    for (const cultureId of [1, 2, 3, 4]) {
      const skins = many(400, (id) => read(personLook(person({ id, cultureId }), 30, TOWN)).skin);
      const n = Math.max(...['0', '1', '2', '3'].map((s) => skins.filter((x) => x === s).length));
      expect(n / skins.length).toBeGreaterThan(0.6);
      expect(new Set(skins).size).toBeGreaterThanOrEqual(3);
    }
    expect(new Set(many(12, (cultureId) => read(personLook(person({ id: 9, cultureId }), 30, TOWN)).skin)).size).toBeGreaterThan(1);
  });

  it('before farming is known nobody holds a hoe: gatherers carry baskets and spears', () => {
    for (const job of ['forager', 'farmer']) {
      const tools = new Set(many(60, (id) => read(personLook(person({ id, job }), 30, STONE)).tool));
      expect([...tools].sort()).toEqual(['basket', 'spear']);
    }
    expect(read(personLook(person({ job: 'farmer' }), 30, TOWN)).tool).toBe('hoe');
  });

  it('rank shows in the clothes, whoever holds it', () => {
    const look = (role: Person['role'], a = TOWN, female = true) => read(personLook(person({ role, female }), 40, a));
    expect([look('ruler').outfit, look('ruler').sex]).toEqual(['ruler', 'f']);
    expect(look('general').outfit).toBe('general');
    expect(look('prophet').outfit).toBe('priest');
    expect(look('scholar').outfit).toBe('scholar');
    expect(look('scholar', { ...TOWN, tier: 6 }).outfit).toBe('scientist');
    expect(look('ruler', { ...TOWN, tier: 6 }).outfit).toBe('leader');
    expect([look('ruler', STONE).outfit, look('ruler', STONE).tool]).toEqual(['warrior', 'staff']);
  });

  it('only the one who rules now wears the crown: not the family, not a former ruler', () => {
    const look = (o: Partial<Person>, a = TOWN) => read(personLook(person(o), 40, a));
    const reign = (end?: number) => [{ civId: 1, start: 20, end, title: 'King' }];
    for (const o of [{ role: 'heir' }, { role: 'consort' }, { role: 'ruler', reigns: reign(35) }] as Partial<Person>[]) {
      expect(look(o)).toMatchObject({ outfit: 'noble', tool: '' });
      expect(look(o, STONE)).toMatchObject({ outfit: 'warrior', tool: '' });
    }
    expect(look({ role: 'ruler', reigns: reign() }).outfit).toBe('ruler');
    expect(look({ role: 'ruler', reigns: reign(38), died: 38 }).outfit, 'the portrait of one who died on the throne').toBe('ruler');
  });

  it('a town that only farms shows farmers and people out for a walk', () => {
    const seen = new Set(many(300, (k) => read(crowdLook(k * 7919, 1, { ...TOWN, emp: [100, 0, 0, 0, 0, 0, 0] }))).map((l) => l.tool));
    expect([...seen].sort()).toEqual(['', 'bag', 'hoe']);
  });

  it('soldiers follow the weapons, robots come last, and every people keeps its own kind', () => {
    expect([0, 3, 5, 8, 12].map((t) => read(soldierLook(t, 5, 1)).outfit)).toEqual(['warrior', 'legion', 'musket', 'soldier', 'guard']);
    const steel = (tier: number) => many(300, (k) => read(crowdLook(k * 7919, 1, { ...TOWN, tier }))).filter((l) => l.skin === '4').length;
    expect(steel(6)).toBe(0);
    expect(steel(7)).toBeGreaterThan(20);
    for (const [kin, key] of [['sylvan', 's'], ['delver', 'd'], ['grakk', 'g']] as const) {
      expect(read(personLook(person({ species: kin }), 30, TOWN)).kin).toBe(key);
      expect(read(soldierLook(3, 5, 1, kin)).kin).toBe(key);
      expect(read(agentLook('settler', 5, 1, 3, kin)).kin).toBe(key);
    }
  });

  it('every look can be drawn', () => {
    const ids = new Set<string>();
    for (let tier = 0; tier <= 7; tier++) for (let k = 1; k <= 40; k++) {
      const a = { ...TOWN, tier, landTier: (k * 3) % 13 };
      ids.add(crowdLook(k * 7919, k % 5, a));
      ids.add(personLook(person({ id: k, role: (['ruler', 'general', 'scholar', 'prophet', 'explorer', 'merchant', 'rebel'] as const)[k % 7] }), k * 2, a));
      ids.add(soldierLook(a.landTier, k, 1));
      for (const kind of ['settler', 'explorer', 'missionary', 'refugee', 'migrant', 'colonist', 'porter'] as const) ids.add(agentLook(kind, k, 1, tier));
    }
    for (const id of ids) expect(personDef(id), id).toBeDefined();
  });
});
