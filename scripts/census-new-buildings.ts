/**
 * Round 11 art Task 9 census of the seven new civic buildings (fix round 1, evidence I1). For each world, the year each
 * new type first stands on the map, the owning nation's era at that moment (eraOf), whether the owner has the type
 * unlocked (civ.unlocked) and whether it knows the tech that unlocks it (TechDef.unlock), and the horizon count.
 * PARK and PLAZA are reported too: PARK is the base-game control (its gate is urban_planning, shared with PLAZA).
 *
 * Same worlds and seeds as scripts/condition-audit.ts (observer start, cond seeds), so the census and the condition
 * audit describe the same worlds. It writes only to the path it is given.
 *   npx tsx scripts/census-new-buildings.ts <outFile.json> [worlds=6] [years=300] [size=128] [startEra=1]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { defaultConfig, presetByKey, eraPeopleDefault } from '../src/config/laws';
import { createSimulation } from '../src/sim/bootstrap';
import type { Simulation } from '../src/sim/simulation';
import { eraOf } from '../src/technology/research';
import { TECHS } from '../src/technology/techData';
import { B, type BuildingKey } from '../src/civilizations/buildingTypes';

const OUT = process.argv[2];
if (!OUT) throw new Error('usage: npx tsx scripts/census-new-buildings.ts <outFile.json> [worlds] [years] [size] [startEra]');
const WORLDS = Number(process.argv[3] ?? 6);
const YEARS = Number(process.argv[4] ?? 300);
const SIZE = Number(process.argv[5] ?? 128);
const START_ERA = Number(process.argv[6] ?? 1);
const TAG = START_ERA === 1 ? '' : `-era${START_ERA}`;

/** The seven new types (plus PARK and PLAZA, the urban_planning pair, as controls). */
const TYPES = ['FIRE_STATION', 'POLICE_STATION', 'LIGHTHOUSE', 'GUILD_HALL', 'STOCK_EXCHANGE', 'MINT', 'PLAZA', 'PARK'] as const;
type TypeName = (typeof TYPES)[number];
const NEW = new Set<string>(['FIRE_STATION', 'POLICE_STATION', 'LIGHTHOUSE', 'GUILD_HALL', 'STOCK_EXCHANGE', 'MINT', 'PLAZA']);

/** The tech that unlocks each type, read from the tech table (the first tech whose unlock list names it). */
function unlockTech(name: string): { id: string; era: number } | null {
  const t = TECHS.find((x) => x.unlocks?.buildings?.includes(name as BuildingKey));
  return t ? { id: t.id, era: t.era } : null;
}

function config(k: number) {
  const c = defaultConfig();
  presetByKey('observer')!.apply(c);
  c.settings.startEra = START_ERA;
  c.settings.startCivs = eraPeopleDefault('observer', START_ERA);
  c.name = 'Census';
  c.gen.seed = `cond${TAG}-${'abcdef'[k % 6]}${k >= 6 ? k : ''}`;
  c.gen.width = SIZE;
  c.gen.height = SIZE;
  return c;
}

interface First { type: TypeName; year: number; civ: number; ownerEra: number; unlocked: boolean; techKnown: boolean; tech: string | null; techEra: number | null }

/** Scan the map: first appearance of each type (in the year it is first seen) and the horizon count. */
function scan(sim: Simulation, seen: Map<TypeName, First>): Record<TypeName, number> {
  const m = sim.w.map;
  const count = {} as Record<TypeName, number>;
  for (const t of TYPES) count[t] = 0;
  const idOf = new Map<number, TypeName>(TYPES.map((t) => [B[t], t]));
  for (let i = 0; i < m.n; i++) {
    const t = idOf.get(m.bld[i]);
    if (!t) continue;
    count[t]++;
    if (seen.has(t)) continue;
    const s = sim.w.settlements.get(m.settle[i]);
    if (!s) continue;
    const civ = sim.w.civs.get(s.civId);
    if (!civ) continue;
    const tech = unlockTech(t);
    seen.set(t, {
      type: t, year: sim.year, civ: civ.id, ownerEra: eraOf(civ), unlocked: civ.unlocked.includes(B[t]),
      techKnown: tech ? !!civ.techs[tech.id]?.known : false, tech: tech?.id ?? null, techEra: tech?.era ?? null,
    });
  }
  return count;
}

const worlds: { world: number; seed: string; firsts: First[]; horizon: Record<string, number> }[] = [];
for (let k = 0; k < WORLDS; k++) {
  const c = config(k);
  const sim = createSimulation(c);
  const seen = new Map<TypeName, First>();
  let count = scan(sim, seen);
  for (let y = 1; y <= YEARS; y++) {
    sim.runYears(1);
    count = scan(sim, seen);
  }
  worlds.push({ world: k, seed: c.gen.seed, firsts: [...seen.values()], horizon: count });
  console.log(`world ${k} (${c.gen.seed}): ${[...seen.values()].map((f) => `${f.type}@${f.year}e${f.ownerEra}${f.unlocked && f.techKnown ? '' : '!'}`).join(' ') || 'none'}`);
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify({ worlds: WORLDS, years: YEARS, size: SIZE, startEra: START_ERA, types: TYPES, newTypes: [...NEW], data: worlds }, null, 2));
console.log(`wrote ${OUT}`);
