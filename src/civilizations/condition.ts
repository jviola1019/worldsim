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

/** True for an anchor tile holding a standing building (not ruins, a crater, a construction site or empty). */
export function hasCondition(m: TileMap, i: number): boolean {
  if (m.bldFlags[i] & BLDF.PART) return false;
  const t = m.bld[i];
  return t !== B.NONE && t !== B.RUINS && t !== B.CRATER && t !== B.CONSTRUCTION;
}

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
  for (const i of failing) {
    const housing = BUILDINGS[m.bld[i]]?.housing ?? 0;
    removeBuilding(sim, i, true);
    if (housing > 0) removePeople(sim, s, BALANCE.condCollapseDeath * housing, 'collapse');
  }
  if (failing.length) {
    logEvent(sim, {
      type: 'building_collapse',
      cat: 'disaster',
      title: `Buildings collapsed in ${s.name}`,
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
