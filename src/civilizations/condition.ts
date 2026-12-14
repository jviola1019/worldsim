/** Building condition: which tiles carry a condition value (TileMap.cond), shared by the save migration and urban code. */
import { B } from './buildingTypes';
import { BUILDINGS } from './buildings';
import { BLDF, type TileMap } from '../world/tilemap';
import { markTile, type Sim } from '../sim/context';
import type { Civ, Settlement } from '../sim/types';
import { BALANCE } from '../config/balance';
import { clamp, lerp } from '../core/math';
import { bldTiles } from './territory';
import { logEvent } from '../history/events';
import { removeBuilding } from './urban';
import { removePeople } from '../population/demography';
import { flow } from '../population/ledger';

/** True for an anchor tile holding a standing building (not ruins, a crater, a construction site or empty). */
export function hasCondition(m: TileMap, i: number): boolean {
  if (m.bldFlags[i] & BLDF.PART) return false;
  const t = m.bld[i];
  return t !== B.NONE && t !== B.RUINS && t !== B.CRATER && t !== B.CONSTRUCTION;
}

/** Audit hook (scripts/condition-audit.ts): told whether each collapsing building was rushed, before its flag clears. Not read by the sim. */
export const collapseHook: { onCollapse: ((rushed: boolean) => void) | null } = { onCollapse: null };

/** Disaster damage multiplier for the tile's building: 1 + condDisaster × (1 − cond/255) on standing anchors, 1 otherwise. */
export function disasterMult(m: TileMap, i: number): number {
  // shortcut: a multi-tile building's PART tiles roll at ×1, not at the anchor's multiplier; upgrade if footprint damage must track wear
  if (!hasCondition(m, i)) return 1;
  return 1 + BALANCE.condDisaster * (1 - m.cond[i] / 255);
}

/** Condition lost per year by one building: upkeep scales wear between ×0.75 and ×1.5, rushing doubles it. */
export function wearPerYear(civ: Civ, rushed: boolean): number {
  const upkeep = clamp(1.5 - (civ.budget.infrastructure / BALANCE.defaultInfraShare) * 0.5, 0.75, 1.5);
  return BALANCE.condWearYear * (rushed ? BALANCE.condRushWear : 1) * upkeep;
}

/** Deterministic dither in [0,1) from a tile and a tick (no sim RNG: wear must not shift other draws). */
function dither(i: number, tick: number): number {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(tick + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

/** Integer condition after one year of wear. floor(c - wear + u) with u uniform in [0,1) loses `wear` on average; plain rounding would lose 3 a year and last 85 years, not 80. */
function wornCond(cond: number, wear: number, i: number, tick: number): number {
  return Math.max(0, Math.floor(cond - wear + dither(i, tick)));
}

/**
 * Yearly pass over one city's standing buildings: wear, DAMAGED flag, collapse of failing buildings,
 * then the city's aggregate condition. Stale cond bytes on ruins and empty tiles are never read.
 */
export function conditionYearly(sim: Sim, s: Settlement, civ: Civ): void {
  const m = sim.w.map;
  const failing: number[] = [];
  // buildings sit within s.radius + 1 <= 14 of the centre (eachOwnTile), inside bldTiles' radius 16
  for (const i of bldTiles(sim, s.id)) {
    if (!hasCondition(m, i)) continue;
    m.cond[i] = wornCond(m.cond[i], wearPerYear(civ, (m.bldFlags[i] & BLDF.RUSHED) !== 0), i, sim.w.tick);
    if (m.cond[i] < BALANCE.condCollapse * 255 && sim.rng.chance(BALANCE.condCollapseRate)) failing.push(i);
  }
  const lost = failing.map((i) => m.bld[i]);
  for (const i of failing) {
    const housing = BUILDINGS[m.bld[i]]?.housing ?? 0;
    collapseHook.onCollapse?.((m.bldFlags[i] & BLDF.RUSHED) !== 0);
    removeBuilding(sim, i, true);
    if (housing > 0) flow(sim, s, 'disaster', removePeople(sim, s, BALANCE.condCollapseDeath * housing, 'collapse'));
  }
  if (failing.length) {
    logEvent(sim, {
      type: 'building_collapse',
      cat: 'disaster',
      title: collapseTitle(s.name, lost),
      civs: [civ.id],
      settlements: [s.id],
      x: s.x,
      y: s.y,
      importance: failing.length >= 3 ? 2 : 1,
    });
  }
  // aggregate over the survivors; bldTiles is memoized per tick, so hasCondition drops the removed ones
  const live = bldTiles(sim, s.id).filter((i) => hasCondition(m, i));
  let sum = 0;
  let poor = 0;
  for (const i of live) {
    const low = m.cond[i] < BALANCE.condPoor * 255;
    if (low) poor++;
    sum += m.cond[i];
    if (low !== ((m.bldFlags[i] & BLDF.DAMAGED) !== 0)) {
      m.bldFlags[i] ^= BLDF.DAMAGED;
      markTile(sim, i);
    }
  }
  s.cond = live.length ? sum / (255 * live.length) : 1;
  s.poorShare = live.length ? poor / live.length : 0;
}

/**
 * Housing and output multiplier from city condition: full at condPoor and above, condFloor at zero.
 * It scales productivity, not headcount: workers still staff a run-down building, which produces less.
 */
export function condFactor(s: Settlement): number {
  const c = s.cond ?? 1;
  return c >= BALANCE.condPoor ? 1 : lerp(BALANCE.condFloor, 1, c / BALANCE.condPoor);
}

/** Years a city's disaster or sack rebuild lasts: rushPressure stays at 1 for this long. */
export const REBUILD_YEARS = 5;

/** Ethos multipliers on the rush propensity (a rushing nation's ethos, not its builds). */
const RUSH_ETHOS: Record<string, number> = { expansionist: 1.3, traditionalist: 0.7, militarist: 1.3, ecological: 0.7 };

/**
 * How readily the nation rushes building: its ethos alone (owner decision 2026-12-14, R-C7), so the feed can say why
 * in one word. Re-read each project, so a city that changes hands follows its new rulers' values. No RNG.
 */
export function rushPropensity(civ: Civ): number {
  return BALANCE.rushBase * (RUSH_ETHOS[civ.ethos?.key ?? ''] ?? 1);
}

/** The three causes of rush pressure, each on the scale where 1 means "rush". */
function rushTerms(sim: Sim, s: Settlement): { overflow: number; rebuild: number; boom: number } {
  return {
    // homelessness alone cannot push a city past the rush line (owner decision 2026-12-04, R-C7: the nation's own lean, propensity from institutions and ethos, still can); the boom term is not capped
    overflow: Math.min(1, Math.max(0, s.pop - s.housing) / Math.max(1, s.pop) / 0.15),
    rebuild: sim.year <= (s.rebuildUntil ?? -1e9) ? 1 : 0,
    boom: s.capital && s.popYearAgo ? (s.pop / s.popYearAgo - 1) / 0.03 : 0,
  };
}

/**
 * Rush pressure: the largest of overflowing housing (capped at 1, owner decision 2026-12-04), a disaster's rebuild window and
 * a capital booming above 3 %/yr (uncapped, unchanged from before Task 7).
 */
export function rushPressure(sim: Sim, s: Settlement): number {
  const t = rushTerms(sim, s);
  return Math.max(t.overflow, t.rebuild, t.boom);
}

/** The cause the feed names for a rush: the largest of the rush terms (ties: rebuild, then overflow). */
export function rushReason(sim: Sim, s: Settlement): string {
  const t = rushTerms(sim, s);
  if (t.rebuild >= t.boom && t.rebuild >= t.overflow) return 'it rebuilds';
  return t.boom > t.overflow ? 'the capital booms' : 'the city overflows';
}

/** The standing buildings of this city below condRepair, worst first (ties: lowest tile index): the planner's repair order. */
export function failingBuildings(sim: Sim, s: Settlement): number[] {
  const m = sim.w.map;
  const out: number[] = [];
  for (const i of bldTiles(sim, s.id)) if (hasCondition(m, i) && m.cond[i] < BALANCE.condRepair * 255) out.push(i);
  return out.sort((a, b) => m.cond[a] - m.cond[b] || a - b);
}

/** The standing building of this city in worst condition, below condRepair (ties: lowest tile index), or null. */
export function worstBuilding(sim: Sim, s: Settlement): number | null {
  const m = sim.w.map;
  let best: number | null = null;
  for (const i of bldTiles(sim, s.id)) {
    if (!hasCondition(m, i) || m.cond[i] >= BALANCE.condRepair * 255) continue;
    if (best === null || m.cond[i] < m.cond[best] || (m.cond[i] === m.cond[best] && i < best)) best = i;
  }
  return best;
}

/** The condition band a city or building is shown as: Good 0.7+, Fair 0.5+, Poor from condPoor, Failing below. */
export function conditionWord(c: number): 'Good' | 'Fair' | 'Poor' | 'Failing' {
  return c >= 0.7 ? 'Good' : c >= 0.5 ? 'Fair' : c >= BALANCE.condPoor ? 'Poor' : 'Failing';
}

/** The inspector's Condition value: the word and the percent, so colour is never the only signal (WCAG 1.4.1). */
export function conditionLabel(c: number): string {
  return `${conditionWord(c)} · ${Math.round(c * 100)} %`;
}

/** The collapse headline: the building that fell by name, or a count when several fell. */
export function collapseTitle(city: string, lost: number[]): string {
  const name = BUILDINGS[lost[0]]?.name ?? 'A building'; // a stale or unknown id must not throw
  return lost.length === 1 ? `${name} collapse in ${city}` : `${lost.length} buildings collapse in ${city}`;
}

/** Repairs queued: the standing buildings below condRepair, the planner's repair candidates (one underway until it restores). */
export function repairsQueued(sim: Sim, s: Settlement): number {
  const m = sim.w.map;
  let n = 0;
  for (const i of bldTiles(sim, s.id)) if (hasCondition(m, i) && m.cond[i] < BALANCE.condRepair * 255) n++;
  return n;
}

/** Share of a city's standing buildings built under a rush order (RUSHED). Computed on read; no sim state. */
export function rushedShare(sim: Sim, s: Settlement): number {
  const m = sim.w.map;
  let n = 0, rushed = 0;
  for (const i of bldTiles(sim, s.id)) {
    if (!hasCondition(m, i)) continue;
    n++;
    if (m.bldFlags[i] & BLDF.RUSHED) rushed++;
  }
  return n ? rushed / n : 0;
}
