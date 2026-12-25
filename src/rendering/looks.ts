/**
 * Who looks like what (simple start, 2026-12-25): turns the simulation's people into looks (art/people.ts). A person
 * keeps one face for life; the culture sets the usual skin tone, so relatives look related. Clothes follow the building
 * age, the tool follows the work, and nobody farms before farming is known. Pure: nothing here touches sim.rng.
 */
import { hash3 } from '../core/rng';
import type { AgentKind, Civ, Person, SpeciesKey } from '../sim/types';
import { eraToTier } from '../civilizations/buildingTypes';
import { personId, STEEL, type Age, type Body, type Outfit, type Tool } from './art/people';

/** Where a person lives, as far as their looks go. `emp` is the town's employment by sector (SECTOR order). */
export interface Around { tier: number; landTier: number; farming: boolean; emp?: readonly number[] }
/** What a town's or a tribe's people wear and carry follows from its nation. */
export function aroundOf(civ: Civ | undefined, emp?: readonly number[]): Around {
  return { tier: civ ? eraToTier(civ.era) : 0, landTier: civ?.caps.landTier ?? 0, farming: (civ?.caps.farming ?? 0) > 0, emp };
}
type Work = 'farm' | 'gather' | 'mine' | 'smith' | 'build' | 'trade' | 'learn' | 'pray' | 'guard' | 'stroll';

const JOB_WORK: Readonly<Record<string, Work>> = { farmer: 'farm', forager: 'gather', gatherer: 'gather', crafter: 'smith', builder: 'build', trader: 'trade', warrior: 'guard', soldier: 'guard' };

/** Skin, hair and cut from a seed (a person's id): the same for life. */
function face(seed: number, cultureId: number): Pick<Body, 'skin' | 'hair' | 'style'> {
  const h = hash3(seed, 101, 7), usual = hash3(cultureId, 5, 3) % 4;
  const skin = h % 100 < 70 ? usual : (usual + 1 + ((h >>> 7) % 3)) % 4;
  const range = [5, 3, 2, 2][skin]; // fair hair goes with fair skin
  return { skin, hair: (h >>> 11) % range, style: (h >>> 17) % 4 };
}

const eraOutfit = (tier: number) => String(Math.max(0, Math.min(7, Math.floor(tier)))) as Outfit;

function dress(work: Work, a: Around, h: number): [Outfit, Tool] {
  const era = eraOutfit(a.tier), t = a.tier;
  switch (work) {
    case 'farm': return a.farming ? [era, t >= 7 ? 'tablet' : t >= 6 ? 'basket' : 'hoe'] : dress('gather', a, h);
    case 'gather': return [era, h % 2 ? 'basket' : 'spear'];
    case 'mine': return [t >= 4 ? 'miner' : era, 'pick'];
    case 'smith': return [t >= 6 ? 'builder' : 'smith', 'hammer'];
    case 'build': return [t >= 5 ? 'builder' : era, 'hammer'];
    case 'trade': return [era, 'bag'];
    case 'learn': return t >= 5 ? ['scientist', t >= 6 ? 'tablet' : 'book'] : t >= 1 ? ['scholar', 'book'] : [era, 'cane'];
    case 'pray': return [t >= 1 ? 'priest' : era, 'staff'];
    case 'guard': return a.landTier >= 11 ? ['guard', 'rifle'] : a.landTier >= 7 ? ['soldier', 'rifle'] : a.landTier >= 5 ? ['musket', 'musket'] : a.landTier >= 2 ? ['legion', 'sword'] : ['warrior', 'spear'];
    case 'stroll': return [era, h % 4 === 0 && t >= 1 ? 'bag' : ''];
  }
}

/** The work of resident `h` of a town, from its real employment mix; a quarter are out for a walk. */
function workFrom(emp: readonly number[] | undefined, h: number): Work {
  let total = 0;
  for (const v of emp ?? []) total += Math.max(0, v);
  if (!emp || total <= 0 || h % 4 === 0) return 'stroll';
  let r = (((h >>> 3) % 1000) / 1000) * total, sector = 0;
  for (; sector < emp.length - 1; sector++) { r -= Math.max(0, emp[sector]); if (r <= 0) break; }
  return (['farm', 'mine', 'smith', 'build', h % 3 === 0 ? 'learn' : h % 5 === 0 ? 'pray' : 'trade', 'guard'] as const)[sector] ?? 'stroll';
}

/** In the last building age a third of the heavy work is done by robots. */
const robot = (work: Work, tier: number, h: number) => tier >= 7 && (h >>> 5) % 3 === 0 && ['farm', 'mine', 'smith', 'build'].includes(work);

const ageOf = (years: number): Age => (years < 12 ? 'child' : years < 26 ? 'young' : years < 60 ? 'adult' : 'elder');

/** A real person: rank first, then age, then their work. */
export function personLook(p: Pick<Person, 'id' | 'female' | 'born' | 'species' | 'cultureId' | 'role' | 'job' | 'reigns' | 'died'>, year: number, a: Around): string {
  const h = hash3(p.id, 7, 13), age = ageOf(year - p.born);
  const body: Body = { sex: p.female ? 'f' : 'm', age, kin: p.species, ...face(p.id, p.cultureId) };
  switch (p.role) {
    case 'ruler': case 'chief': case 'heir': case 'consort': {
      const rules = p.reigns.some((r) => r.end === undefined || r.end === p.died); // the family and former rulers go without a crown
      return a.tier >= 5 ? personId(body, 'leader') : personId(body, a.tier < 1 ? 'warrior' : rules ? 'ruler' : 'noble', rules ? 'staff' : '');
    }
    case 'general': return a.landTier >= 2 ? personId(body, 'general', a.landTier < 7 ? 'sword' : '') : personId(body, 'warrior', 'spear');
    case 'prophet': case 'religious_leader': return personId(body, ...dress('pray', a, h));
    case 'scholar': return personId(body, ...dress('learn', a, h));
  }
  if (age === 'child') return personId(body, eraOutfit(a.tier));
  const work = p.role === 'merchant' ? 'trade' : JOB_WORK[p.job] ?? (age === 'elder' ? 'stroll' : workFrom(a.emp, h));
  return personId(robot(work, a.tier, h) ? { ...body, skin: STEEL, age: 'adult' } : body, ...dress(work, a, h));
}

/** A townsperson who stands for many (cities are counted, not simulated one by one): seed `h` picks everything. */
export function crowdLook(h: number, cultureId: number, a: Around, kin: SpeciesKey = 'human'): string {
  const n = (h >>> 9) % 100, age: Age = n < 12 ? 'child' : n < 45 ? 'young' : n < 90 ? 'adult' : 'elder';
  const body: Body = { sex: (h >>> 8) & 1 ? 'f' : 'm', age, kin, ...face(h, cultureId) };
  if (age === 'child') return personId(body, eraOutfit(a.tier));
  const work = age === 'elder' ? 'stroll' : workFrom(a.emp, h);
  return personId(robot(work, a.tier, h) ? { ...body, skin: STEEL } : body, ...dress(work, a, h));
}

/** A soldier in the ranks, by the army's weapon tier. */
export function soldierLook(landTier: number, seed: number, cultureId: number, kin: SpeciesKey = 'human'): string {
  const h = hash3(seed, 3, 29);
  return personId({ sex: h & 1 ? 'f' : 'm', age: h & 2 ? 'young' : 'adult', kin, ...face(h, cultureId) }, ...dress('guard', { tier: 0, landTier, farming: true }, h));
}

/** The leader of a group on the road; 'porter' carries goods in town streets. */
export function agentLook(kind: AgentKind | 'porter', seed: number, cultureId: number, tier: number, kin: SpeciesKey = 'human'): string {
  const h = hash3(seed, 11, 31), body: Body = { sex: h & 1 ? 'f' : 'm', age: h & 2 ? 'young' : 'adult', kin, ...face(h, cultureId) };
  if (kind === 'missionary' && tier >= 1) return personId(body, 'priest', 'book');
  return personId(body, eraOutfit(tier), kind === 'explorer' || kind === 'missionary' ? 'cane' : kind === 'porter' && h & 4 ? 'basket' : 'bag');
}
