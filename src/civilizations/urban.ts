/**
 * Urban development. Each settlement runs at most one construction project at
 * a time, chosen by utility from its measured needs (housing pressure, food
 * deficit, material shortages, unworked deposits, energy deficit, services
 * per capita, threats, transport links). Projects consume materials from the
 * national market and labour from local builders; while underway the tile
 * shows scaffolding. Cities evolve piecemeal: individual districts are rebuilt
 * at higher tiers when technology allows, so older districts persist, and old
 * landmarks (temples, walls, monuments, arenas) become protected HISTORIC sites.
 */
import { paceMult } from '../sim/pace';
import { eachOwnTile, forgetOwnTiles } from './territory';
import { BALANCE } from '../config/balance';
import { ethosBuildMult } from './ethos';
import { missionBuildMult } from './missions';
import type { Sim } from '../sim/context';
import type { Civ, Settlement } from '../sim/types';
import { markTile, markOverlay } from '../sim/context';
import { PARK_SHARE, streetBand } from '../economy/traffic';
import { B, eraToTier, type BuildingId } from './buildingTypes';
import { BUILDINGS, RESIDENTIAL, type BuildingDef } from './buildings';
import { condFactor, failingBuildings, hasCondition, rushPropensity, rushPressure } from './condition';
import { BLDF, type TileMap } from '../world/tilemap';
import { TERRAIN, T, isWaterTerrain } from '../world/terrain';
import { Good, GOOD_COUNT, DEPOSITS, Deposit, type GoodKey } from '../world/resources';
import { clamp, saturate } from '../core/math';
import { cropSuitability, fuelCover, getSites, markSitesDirty } from '../economy/production';
import { addBldTile, removeBldTile } from './territory';
import { hasUnlocked } from '../technology/research';
import { logEvent } from '../history/events';

export function placeBuilding(sim: Sim, s: Settlement, type: number, tile: number, tier: number, historic = false): void {
  const m = sim.w.map;
  const def = BUILDINGS[type];
  const tiles = footprintTiles(sim, tile, def?.footprint ?? 1);
  for (const t of tiles) {
    if (m.bld[t] && m.settle[t] === s.id && !(m.bldFlags[t] & BLDF.PART)) s.bld[m.bld[t]] = Math.max(0, s.bld[m.bld[t]] - 1);
    m.bld[t] = type;
    m.bldFlags[t] = (tier & BLDF.TIER_MASK) | (t !== tile ? BLDF.PART : 0) | (historic ? BLDF.HISTORIC : 0);
    if (m.settle[t] !== s.id && m.settle[t] === 0) {
      m.settle[t] = s.id;
      forgetOwnTiles(sim, s.id);
      m.owner[t] = s.civId;
      s.territory++;
      markOverlay(sim, t);
    }
    markTile(sim, t);
    addBldTile(sim, s.id, t);
  }
  m.cond[tile] = 255;
  s.bld[type]++;
  if (def?.category === 'residential') s.housing += def.housing;
  markSitesDirty(sim, s.id);
}

export function removeBuilding(sim: Sim, tile: number, ruins = false): void {
  const w = sim.w;
  const m = w.map;
  const type = m.bld[tile];
  if (!type) return;
  // find anchor of a multi-tile building
  let anchor = tile;
  if (m.bldFlags[tile] & BLDF.PART) {
    for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1]]) {
      const x = m.xOf(tile) + dx;
      const y = m.yOf(tile) + dy;
      if (!m.inBounds(x, y)) continue;
      const j = m.idx(x, y);
      if (m.bld[j] === type && !(m.bldFlags[j] & BLDF.PART)) anchor = j;
    }
  }
  const def = BUILDINGS[type];
  const tier = m.bldFlags[anchor] & BLDF.TIER_MASK;
  const s = w.settlements.get(m.settle[anchor]);
  if (s) {
    s.bld[type] = Math.max(0, s.bld[type] - 1);
    // removal subtracts raw housing from a condition-scaled total; the yearly recomputeHousing corrects it
    if (def?.category === 'residential') s.housing = Math.max(0, s.housing - def.housing);
    markSitesDirty(sim, s.id);
  }
  for (const t of footprintTiles(sim, anchor, def?.footprint ?? 1)) {
    if (m.bld[t] !== type) continue;
    m.bld[t] = 0;
    m.bldFlags[t] = 0;
    if (s) removeBldTile(sim, s.id, t);
    markTile(sim, t);
  }
  if (ruins && type !== B.FARM && type !== B.PASTURE && type !== B.CONSTRUCTION && type !== B.RUINS) {
    m.bld[anchor] = B.RUINS;
    m.bldFlags[anchor] = tier >= 5 ? 5 : 0;
    if (s) {
      s.bld[B.RUINS]++;
      addBldTile(sim, s.id, anchor);
    }
  }
}

function footprintTiles(sim: Sim, tile: number, fp: number): number[] {
  if (fp <= 1) return [tile];
  const m = sim.w.map;
  const x = m.xOf(tile);
  const y = m.yOf(tile);
  const out: number[] = [];
  for (let dy = 0; dy < fp; dy++) for (let dx = 0; dx < fp; dx++) if (m.inBounds(x + dx, y + dy)) out.push(m.idx(x + dx, y + dy));
  return out;
}

/** Recompute housing from building counts (after loads or conquest). */
export function recomputeHousing(s: Settlement): void {
  let h = 0;
  for (const def of RESIDENTIAL) h += s.bld[def.id] * def.housing;
  s.housing = h * condFactor(s);
}

// ------------------------------------------------------------------ planning

interface Project {
  type: number;
  tile: number;
  upgrade: boolean;
  score: number;
}

/**
 * Concrete substitution: once a civ is industrial, masonry/concrete (STONE) can replace timber
 * entirely and up to half of the structural metal in construction, at CONCRETE_RATIO stone per unit.
 */
const CONCRETE_RATIO = 2;
export function concreteShare(civ: Civ, g: number): number {
  if (civ.caps.industry <= 0) return 0;
  return g === Good.WOOD ? 1 : g === Good.METAL ? 0.5 : 0;
}

function canAfford(civ: Civ, def: BuildingDef, frac = 0.25): boolean {
  let stoneLeft = civ.stock[Good.STONE] - ((def.cost.STONE ?? 0) as number) * frac;
  for (const [g, amt] of Object.entries(def.cost)) {
    const gi = Good[g as GoodKey];
    const want = (amt as number) * frac;
    const have = civ.stock[gi];
    if (have >= want) continue;
    const sub = Math.min(want * concreteShare(civ, gi), want - have);
    if (have + sub < want - 1e-9 || stoneLeft < sub * CONCRETE_RATIO) return false;
    stoneLeft -= sub * CONCRETE_RATIO;
  }
  return true;
}

function bestResidential(civ: Civ, s: Settlement, landScarce: boolean): BuildingDef {
  let best = BUILDINGS[B.CAMP];
  const tierCap = civ.caps.housingTier;
  for (const def of RESIDENTIAL) {
    if ((def.housingTier ?? 0) > tierCap) continue;
    if (def.id !== B.CAMP && !hasUnlocked(civ, def.id)) continue;
    if (def.id === B.SUBURB && (landScarce || s.pop < 20000 || civ.caps.roadTier < 3)) continue;
    // the best dwelling the nation can actually build (a tower nobody can afford houses nobody)
    if ((def.housingTier ?? 0) >= (best.housingTier ?? 0) && (def.id === B.CAMP || canAfford(civ, def))) best = def;
  }
  // suburbs are an alternative, not a replacement, for dense housing
  if (best.id === B.SUBURB) best = RESIDENTIAL.filter((d) => d.id !== B.SUBURB && (d.housingTier ?? 0) <= tierCap && (d.id === B.CAMP || hasUnlocked(civ, d.id))).pop() ?? best;
  return best;
}

function residentialRank(type: number): number {
  return BUILDINGS[type]?.housingTier ?? -1;
}

function isBuildable(sim: Sim, s: Settlement, i: number): boolean {
  const m = sim.w.map;
  if (m.settle[i] !== s.id || m.bld[i]) return false;
  const t = m.terrain[i];
  if (isWaterTerrain(t)) return false;
  return TERRAIN[t].buildable && !m.fire[i];
}

function isDiggable(sim: Sim, s: Settlement, i: number): boolean {
  const m = sim.w.map;
  return m.settle[i] === s.id && !m.bld[i] && !isWaterTerrain(m.terrain[i]) && !m.fire[i];
}

function placementScore(sim: Sim, s: Settlement, def: BuildingDef, i: number, x: number, y: number, d: number): number {
  const m = sim.w.map;
  const t = m.terrain[i];
  switch (def.placement) {
    case 'center':
      return 10 - d * 2;
    case 'urban': {
      let adj = 0, works = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const j = (y + dy) * m.w + x + dx;
        if (m.inBounds(x + dx, y + dy) && m.bld[j] && m.settle[j] === s.id && BUILDINGS[m.bld[j]].category !== 'food') {
          adj++;
          if (BUILDINGS[m.bld[j]].category === 'industry') works++;
        }
      }
      if (def.category === 'industry') { // works stand together at the edge of the town, on the water if there is any
        const ring = s.radius * (def.id === B.WORKSHOP || def.id === B.SMITHY ? BALANCE.craftRing : BALANCE.worksRing);
        const soil = (m.fert[i] / 255) * cropSuitability(m.temp[i], m.moist[i], false);
        return 12 - Math.abs(d - ring) * 0.8 + works * BALANCE.worksKinBonus - soil * BALANCE.worksSoilCost + (m.isCoastal(i) ? 0.8 : 0) - (t === T.HILLS ? 0.5 : 0);
      }
      return 8 - d * 1.2 + adj * BALANCE.urbanAdjBonus - (adj === 4 ? BALANCE.enclosedPenalty : 0) - (t === T.HILLS ? 0.5 : 0);
    }
    case 'farmland': {
      if (t === T.MOUNTAIN || t === T.SNOW || t === T.GLACIER || t === T.BEACH) return -1;
      const irr = (sim.w.civs.get(s.civId)?.caps.irrigation ?? 0) > 0 && m.hasFreshWater(i);
      const pot = (m.fert[i] / 255) * cropSuitability(m.temp[i], m.moist[i], irr);
      if (pot < 0.08) return -1;
      if (d < s.radius * BALANCE.fieldsFrom) return pot * 2; // the centre is for the town: fields only when nothing else is left
      return pot * 10 - Math.abs(d - Math.max(1.5, s.radius * 0.5)) * 0.4 + (m.hasFreshWater(i) ? 1 : 0);
    }
    case 'coast':
      return m.isCoastal(i) || hasLakeNeighbor(sim, i) ? 8 - d : -1;
    case 'river':
      return m.river[i] > 0 ? 6 + Math.log2(1 + m.river[i]) - d * 0.3 : -1;
    case 'deposit': {
      const dep = m.dep[i];
      if (!dep || dep === Deposit.FISH || dep === Deposit.OIL || dep === Deposit.GAS || dep === Deposit.SPICES || dep === Deposit.FURS) return -1;
      return 10 - d * 0.3;
    }
    case 'oil':
      return m.dep[i] === Deposit.OIL || m.dep[i] === Deposit.GAS ? 10 - d * 0.3 : -1;
    case 'forest':
      return m.veg[i] > 110 ? m.veg[i] / 30 - d * 0.3 : -1;
    case 'hills': {
      let hills = t === T.HILLS ? 2 : 0;
      for (let k = 0; k < 4; k++) {
        const xx = x + [1, -1, 0, 0][k];
        const yy = y + [0, 0, 1, -1][k];
        if (m.inBounds(xx, yy) && (m.terrain[m.idx(xx, yy)] === T.MOUNTAIN || m.terrain[m.idx(xx, yy)] === T.HILLS)) hills++;
      }
      return hills > 0 ? hills * 2 - d * 0.3 : -1;
    }
    case 'edge':
      return d >= s.radius * 0.55 ? 5 - Math.abs(d - s.radius * 0.8) : -1;
    case 'open':
      return t === T.GRASS || t === T.STEPPE || t === T.DESERT || t === T.SAVANNA || t === T.TUNDRA ? 5 - Math.abs(d - s.radius * 0.7) * 0.5 : -1;
  }
  return 0;
}

/** Open land for the planning rule: unbuilt land, water, a park or a field (food buildings). */
export function isOpenTile(m: TileMap, j: number): boolean {
  if (m.isWater(j)) return true;
  const b = m.bld[j];
  return !b || b === B.PARK || b === B.RUINS || BUILDINGS[b].category === 'food'; // ruins are rubble, not walls (as drawn)
}

/**
 * Planning rule: with tile i built, i and every built 4-neighbour of i must still touch open land
 * (the map edge counts as open). Keeps streets and breathing room between city blocks.
 */
export function keepsAccess(sim: Sim, i: number): boolean {
  return keepsAccessBlock(sim, [i]);
}

/** keepsAccess for a whole footprint (2×2 buildings): every tile of it and every built neighbour keep open land. */
export function keepsAccessBlock(sim: Sim, tiles: number[]): boolean {
  const m = sim.w.map;
  const own = new Set(tiles);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const openAt = (xx: number, yy: number) => !m.inBounds(xx, yy) || (!own.has(m.idx(xx, yy)) && isOpenTile(m, m.idx(xx, yy)));
  // the footprint as a whole must touch open land
  if (!tiles.some((t) => N4.some(([dx, dy]) => openAt(m.xOf(t) + dx, m.yOf(t) + dy)))) return false;
  for (const t of tiles) {
    const x = m.xOf(t), y = m.yOf(t);
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (!m.inBounds(nx, ny)) continue;
      const n = m.idx(nx, ny);
      if (own.has(n) || isOpenTile(m, n)) continue;
      if (!N4.some(([ex, ey]) => openAt(nx + ex, ny + ey))) return false;
    }
  }
  return true;
}

// industry and energy are exempt: work yards give access, and refusing their sites cost jobs (VALIDATION §R6)
const ACCESS_CATS = new Set(['residential', 'commerce', 'civic']);

function hasLakeNeighbor(sim: Sim, i: number): boolean {
  const m = sim.w.map;
  const x = m.xOf(i);
  const y = m.yOf(i);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!m.inBounds(x + dx, y + dy)) continue;
    if (m.terrain[m.idx(x + dx, y + dy)] === T.LAKE) return true;
  }
  return false;
}

/** Find the best free tile for a building type (null if none). */
export function findSite(sim: Sim, s: Settlement, def: BuildingDef, opts: { access?: boolean } = {}): number | null {
  const m = sim.w.map;
  let best = -1;
  let bestScore = 0;
  const r = Math.max(2, s.radius + 0.5);
  const dig = def.placement === 'deposit' || def.placement === 'oil';
  eachOwnTile(sim, s, r, (i, x, y, d2) => {
    // mines and wells go where the ore is, mountains included
    if (dig ? !isDiggable(sim, s, i) : !isBuildable(sim, s, i)) return;
    if (def.footprint === 2) {
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) {
        if (!m.inBounds(x + dx, y + dy)) return;
        if (!isBuildable(sim, s, m.idx(x + dx, y + dy))) return;
      }
    }
    // planning rule: city buildings keep access to open land (streets, breathing room)
    if (BALANCE.streetAccess && opts.access !== false && ACCESS_CATS.has(def.category) && def.id !== B.PARK) {
      const tiles = def.footprint === 2 ? [i, i + 1, i + m.w, i + m.w + 1] : [i];
      if (!keepsAccessBlock(sim, tiles)) return;
    }
    if (def.category !== 'food' && def.placement !== 'deposit' && def.placement !== 'oil' && m.dep[i] && m.dep[i] !== Deposit.FISH) {
      // do not cover unexploited mineral deposits with houses
      if (DEPOSITS[m.dep[i]].good !== Good.LUXURY || def.category === 'residential') return;
    }
    const sc = placementScore(sim, s, def, i, x, y, Math.sqrt(d2)) + sim.rng.float() * 0.3;
    if (sc > bestScore) {
      bestScore = sc;
      best = i;
    }
  });
  return best >= 0 ? best : null;
}

/** The planner's repair score: scaled by the nation's infrastructure share against the default, capped at the default score. */
export function repairCandidateScore(infraShare: number): number {
  return BALANCE.repairScore * Math.min(1, infraShare / BALANCE.defaultInfraShare);
}

/** Choose and start a construction project from measured needs. */
export function planConstruction(sim: Sim, s: Settlement, civ: Civ): void {
  // a repair in flight yields only to a farm under a food deficit (ruling R-C1); any other project keeps the slot
  const repairing = s.construction?.repair === true;
  if (s.construction && !repairing) return;
  const w = sim.w;
  const m = w.map;
  const caps = civ.caps;
  const sites = getSites(sim, s);
  const tier = eraToTier(civ.era);
  const pop = s.pop;
  let cands: { type: number; score: number; upgrade?: number; repair?: boolean; cond?: number }[] = [];
  let hungry = false; // a food deficit (ruling R-C1)
  const add = (type: number, score: number, upgrade?: number) => {
    if (score <= 0) return;
    const def = BUILDINGS[type];
    if (!def) return;
    if (type !== B.CAMP && !hasUnlocked(civ, type)) return;
    if (pop < def.minPop) return;
    if (def.max && s.bld[type] >= def.max && upgrade === undefined) return;
    // the nation's values and current mission reshape its priorities
    cands.push({ type, score: score * ethosBuildMult(civ, type) * missionBuildMult(civ, type), upgrade });
  };
  // housing pressure
  const pressure = pop / Math.max(1, s.housing);
  const spare = s.housing - pop / 1.1; // housing the town can give up for another use and still not be overcrowded
  const freeLand = countFree(sim, s);
  const resi = bestResidential(civ, s, freeLand < 4);
  if (pressure > 0.85) add(resi.id, 3 + Math.min(1, pressure - 0.85) * 12); // capped: crowding is urgent, not infinitely so
  // upgrade an older residential district in place
  if (pressure > 0.7 && freeLand < 6) {
    const old = oldestResidential(sim, s, residentialRank(resi.id));
    if (old !== null) cands.push({ type: resi.id, score: 2.5 + Math.min(1, pressure - 0.7) * 10, upgrade: old });
  }
  // food
  if (caps.farming > 0) {
    const needYear = pop * 0.9;
    const farmOut = sites.farmPot * BALANCE.farmYield * (1 + Math.max(0, caps.farming - 1) + caps.biotech * 0.4 + caps.irrigation * 0.15);
    const local = (needYear * 1.15 - farmOut - sites.forage * 0.6) / Math.max(1, needYear);
    // the national market also signals: hungry cities elsewhere make farmland worth developing here
    const national = civ.acc.foodNeed > 0 ? civ.acc.foodShort / civ.acc.foodNeed : 0;
    const deficit = Math.max(local, national > 0.05 && freeLand > 0 ? national * 0.8 : 0);
    if (deficit > 0) add(B.FARM, 2 + deficit * 8);
    // while anyone in the nation goes hungry, a vertical farm comes before a field: it feeds about ten times as many on the same land
    // (on a fifth of its electricity it still feeds twice as many as the field; with less the field is better)
    if (caps.biotech > 0 && civ.acc.use[Good.ENERGY] >= BALANCE.verticalFarmPower * civ.acc.want[Good.ENERGY]) add(B.GREENHOUSE, national > 0 && deficit > 0 ? 2.5 + deficit * 8 : 1 + (civ.econ.livingStandard < 2 ? 1 : 0));
    hungry = deficit > 0;
    // no free land and real hunger: redevelop an outlying surplus district into farmland
    if (deficit > 0.2 && freeLand < 2 && hasUnlocked(civ, B.FARM)) {
      const site = redevelopForFarm(sim, s);
      if (site !== null) cands.push({ type: B.FARM, score: 2 + deficit * 8, upgrade: site });
    }
    if (caps.herding > 0 && sites.pastures < Math.max(1, sites.farms / 3)) add(B.PASTURE, 1.5 + deficit * 3);
    if (s.bld[B.GRANARY] === 0 && pop > 250) add(B.GRANARY, 1.2);
  }
  if (caps.fishing > 0 && s.coastal && sites.fisheries < 2) add(B.FISHERY, 2.2);
  // materials
  const woodLow = civ.stock[Good.WOOD] < Math.max(60, civ.population * 0.02);
  const stoneLow = civ.stock[Good.STONE] < Math.max(60, civ.population * 0.02);
  if (woodLow && sites.forestShare > 0.05) add(B.LUMBER, 2 + (sites.lumber === 0 ? 1.5 : 0));
  if (stoneLow && caps.quarrying > 0 && sites.hillShare > 0.03) add(B.QUARRY, 2 + (sites.quarries === 0 ? 1.5 : 0));
  // unworked deposits the civ can extract
  if (caps.mining > 0 || caps.oilExtraction > 0) {
    eachOwnTile(sim, s, s.radius, (i) => {
      const d = m.dep[i];
      if (!d || m.bld[i] || m.settle[i] !== s.id) return;
      const def = DEPOSITS[d];
      const cap = (caps as unknown as Record<string, number>)[def.extractCap] ?? 0;
      if (def.extractCap === 'forage' || def.extractCap === 'farming' || cap <= 0) return;
      const want = d === Deposit.OIL || d === Deposit.GAS ? B.OIL_WELL : B.MINE;
      const scarcity = 1 + saturate(Math.max(0, civ.population * 0.001 - civ.stock[def.good]), civ.population * 0.001 + 5) * 3;
      add(want, 2.5 * scarcity);
    });
  }
  // industry & crafts
  const unemployed = s.employment[6] / Math.max(1, pop);
  // crafts scale with population up to a target count (factories take over in industrial eras)
  const workshopTarget = workshopGoal(caps, pop);
  if (pop > 150) add(B.WORKSHOP, 1 + (workshopTarget - s.bld[B.WORKSHOP]) * 1.2);
  const smithyTarget = pop / (caps.industry > 0 ? 60000 : 8000); // steel mills and factories replace the village smithy
  if (pop > 150 && caps.metalTier >= 1) add(B.SMITHY, 1 + (smithyTarget - s.bld[B.SMITHY]) * 1.5);
  if (caps.industry > 0) add(B.FACTORY, 1.5 + unemployed * 20 + pop / 20000 - s.bld[B.FACTORY] * 0.8);
  // the steel industry grows with metal scarcity whenever ore and fuel can be had
  if (caps.industry > 0 && (civ.access[Good.IRON] > 0.2 || civ.stock[Good.IRON] > 100) && (civ.access[Good.COAL] > 0.2 || civ.stock[Good.COAL] > 100)) {
    const metalNeed = civ.population * 0.01 + 1;
    add(B.STEEL_MILL, 2 + 6 * saturate(Math.max(0, metalNeed - civ.stock[Good.METAL]), metalNeed) - s.bld[B.STEEL_MILL]);
  }
  if (caps.oilExtraction > 0 && civ.stock[Good.OIL] > 100) add(B.REFINERY, 1.5);
  // the electronics industry grows with chip scarcity (first fabs are tooled without chips of their own)
  if (caps.computing > 0) {
    const chipNeed = civ.population * 0.002 + 1;
    add(B.CHIP_FAB, 1.2 + caps.computing * 0.2 + 10 * saturate(Math.max(0, chipNeed - civ.stock[Good.ELECTRONICS]), chipNeed) - s.bld[B.CHIP_FAB]);
  }
  if (caps.robotics > 0) add(B.ROBOT_FACTORY, 1 + caps.robotics);
  if (caps.crafts > 0 && s.river) add(B.MILL, 1);
  // energy deficit
  if (caps.electrification > 0) {
    const produced = civ.acc.prod[Good.ENERGY];
    const used = civ.acc.use[Good.ENERGY]; // includes the households (energyUse is a part of it)
    const deficit = used >= produced * 0.9 || civ.stock[Good.ENERGY] < civ.population * 0.05;
    if (deficit) {
      // round 9: the shorter the power, the more urgent new plants are (they were outranked by everyday needs, so
      // grids stayed short and electric steel fell back to coal); a climate policy steers the new capacity to clean power
      // with no power produced, served power reads 0, so the shortage is the unmet demand (else a grid with no plants is never urgent)
      // the electricity asked for, served or not: served power is about what was made, so it never showed a shortage (round 11, pass 2)
      const urgency = powerUrgency(civ);
      const policy = civ.policies.environment;
      const cleanBonus = policy === 'strict' ? BALANCE.cleanPowerStrictBonus : policy === 'basic' ? BALANCE.cleanPowerStrictBonus / 2 : 0;
      if (caps.fusionPower > 0) add(B.FUSION, 4 + urgency);
      if (caps.nuclearPower > 0 && civ.access[Good.URANIUM] > 0.3) add(B.POWER_NUCLEAR, 3 + urgency + cleanBonus / 2);
      if (caps.renewables > 0) {
        add(B.SOLAR, 2.5 + urgency + cleanBonus);
        add(B.WIND, 2.4 + urgency + cleanBonus);
      }
      if (s.river) add(B.HYDRO, 2.6 + urgency + cleanBonus / 2);
      // a plant the nation cannot fuel produces nothing, so it is not added (round 11, 8d: 76 idle plants in one nation)
      if (fuelCover(sim, civ, true) >= BALANCE.fossilFuelCover) add(B.POWER_FOSSIL, 2.8 + urgency - cleanBonus);
    }
  }
  // services
  const temples = s.bld[B.TEMPLE];
  if (pop > 120 * (temples + 1) * (temples + 1)) add(B.TEMPLE, 1.6 + civ.personality.piety);
  if (caps.currency > 0) add(B.MARKET, 1.5 - s.bld[B.MARKET] * 0.6);
  add(B.LIBRARY, 1.2 - s.bld[B.LIBRARY] * 0.8);
  // schools grow with the city, but a metropolis does not want a school district per 10,000 people (round 8)
  add(B.SCHOOL, 1 + civ.budget.education * 8 + Math.min(pop / 10000, 4 + pop / 60000) - s.bld[B.SCHOOL] * 0.7);
  add(B.UNIVERSITY, 1.2 + civ.personality.science - s.bld[B.UNIVERSITY] * 0.9);
  add(B.HOSPITAL, 1 + civ.budget.health * 8 + pop / 40000 - s.bld[B.HOSPITAL] * 0.8);
  add(B.LAB, 1 + civ.budget.research * 8 + pop / 80000 - s.bld[B.LAB] * 0.9);
  add(B.AQUEDUCT, 1.4);
  // a city whose team plays in a league wants a proper venue
  const hasTeam = [...sim.w.leagues.values()].some((l) => l.active && l.teams.some((t) => t.settlementId === s.id));
  add(B.ARENA, 0.8 + (hasTeam ? 2.5 : 0));
  add(B.MONUMENT, 0.6);
  // green space: large cities aim for a park per few residential districts, and (round 7) for the real-world park
  // share of their era across all their city districts (dense modern cities have few, very large home districts)
  const resDistricts = RESIDENTIAL_TYPES.reduce((a, b) => a + (s.bld[b] ?? 0), 0);
  let cityDistricts = 0;
  for (let t = 1; t < s.bld.length; t++) if (s.bld[t] && t !== B.PARK && CITY_CATS.has(BUILDINGS[t]?.category)) cityDistricts += s.bld[t];
  const parkTarget = Math.max(resDistricts / BALANCE.parkPerResidential, cityDistricts * PARK_SHARE[streetBand(tier)]);
  // plazas count as green space too (art Task 7): a plaza lowers the park gap, and so the plaza's own want, as it is built
  const green = s.bld[B.PARK] + s.bld[B.PLAZA];
  const { want: parkWant, gap: parkGap } = parkScores(pop, s.bld[B.PARK], s.bld[B.PLAZA], parkTarget);
  add(B.PARK, parkWant);
  // Regulated green space (round 7): a city below its era's park share sets aside one district in every
  // 1/share it develops as a park, ahead of other needs, as zoning rules do.
  const works = worksOf(s);
  const done = works.built + works.builtUp + works.renovated + works.redeveloped;
  const every = Math.max(4, Math.round(1 / PARK_SHARE[streetBand(tier)]));
  const parkDue = pop > BALANCE.parkMinPop && green < Math.floor(parkTarget) && done % every === every - 1 && hasUnlocked(civ, B.PARK);
  add(B.BANK, 1 + caps.finance);
  add(B.OFFICE, 1 + caps.finance * 0.5 + pop / 300000 - s.bld[B.OFFICE] * 0.5);
  add(B.WAREHOUSE, 0.8);
  add(B.DATA_CENTER, 1 + caps.computing * 0.3);
  for (const w of newTypeWants({
    pop, unrest: s.unrest, fireStations: s.bld[B.FIRE_STATION], policeStations: s.bld[B.POLICE_STATION], crafts: caps.crafts,
    largestCity: isLargestCity(sim, civ, s), capital: s.capital, nationHasExchange: civHasBuilding(sim, civ, B.STOCK_EXCHANGE),
    nationHasMint: civHasBuilding(sim, civ, B.MINT), harbourOrFishery: s.bld[B.HARBOR] > 0 || s.bld[B.FISHERY] > 0, parkGap,
  })) add(w.type, w.score);
  // seat of government
  if (s.capital) {
    if (s.bld[B.PALACE] === 0) add(B.PALACE, 4);
    else {
      const pt = palaceTier(sim, s);
      if (pt !== null && pt.tier < tier - 1) cands.push({ type: B.PALACE, score: 2.5, upgrade: pt.tile });
    }
  }
  // military & fortification
  const threatened = atWar(sim, civ) || civ.personality.caution > 0.7;
  if (caps.fortification > 0 && threatened && s.bld[B.WALL] < 6) add(B.WALL, 1.5 + (atWar(sim, civ) ? 2 : 0));
  if (caps.fortification >= 3 && threatened && (s.capital || s.pop > 5000)) add(B.FORT, 1.5);
  add(B.BARRACKS, 0.8 + civ.budget.military * 4);
  if (caps.landTier >= 9) add(B.MILITARY_BASE, 0.8 + civ.budget.military * 3);
  if (caps.airTier >= 1) add(B.AIRBASE, 0.6 + civ.budget.military * 3);
  if (caps.navalTier >= 5 && s.coastal) add(B.NAVAL_BASE, 0.7 + civ.budget.military * 3);
  if (caps.nuclearWeapons > 0 && sim.w.laws.advancedWeapons && s.capital) add(B.SILO, 1 + civ.personality.caution);
  // transport
  if (caps.navalTier >= 2 && s.coastal) add(B.HARBOR, 2 + civ.personality.trade - s.bld[B.HARBOR] * 1.5);
  if (caps.railTier >= 1) add(B.STATION, 2);
  if (caps.airTier >= 2) add(B.AIRPORT, 2);
  // one launch site per nation, in a large city (not necessarily the capital); priority grows with
  // space capability and scientific ambition so it is not forever outranked by everyday needs
  if (caps.spaceTier >= 1 && !civHasBuilding(sim, civ, B.SPACEPORT) && isLargestCity(sim, civ, s)) add(B.SPACEPORT, 2 + caps.spaceTier * 1.2 + civ.personality.science * 2);
  if (caps.spaceTier >= 7) add(B.MEGASTRUCTURE, 1);
  // renovate homes two or more eras out of date, as the same type in the current style (only when not crowded:
  // crowded cities build up instead)
  if (pressure < 0.9) {
    const old = outdatedHome(sim, s, tier);
    if (old !== null) cands.push({ type: sim.w.map.bld[old], score: BALANCE.renovateScore, upgrade: old });
  }
  // round 8: under a strict climate policy, a coal or gas plant is rebuilt as a solar or wind farm while power is not short
  if (civ.policies.environment === 'strict' && caps.renewables > 0 && s.bld[B.POWER_FOSSIL] > 0 && !energyShort(civ)) {
    const plant = siteOf(sim, s, B.POWER_FOSSIL);
    const clean = hasUnlocked(civ, B.SOLAR) ? B.SOLAR : hasUnlocked(civ, B.WIND) ? B.WIND : 0;
    if (plant !== null && clean) cands.push({ type: clean, score: BALANCE.cleanPowerScore, upgrade: plant });
  }
  // replace aging farms with modern ones (cheap tier upgrade)
  const farmUpgrade = oldFarm(sim, s, tier);
  if (farmUpgrade !== null) cands.push({ type: B.FARM, score: 1.3, upgrade: farmUpgrade });

  // repair a failing standing building in place (repairs are never rushed: rush covers new building and renovation only).
  // The worst one the nation can afford goes first (owner 2026-12-14, B5 root cause: a worst building needing a good the
  // nation lacks, metal or electronics, blocked every repair in the city). With none affordable the worst is offered,
  // so the missing good is still recorded as a want below.
  const failingAll = failingBuildings(sim, s);
  const failing = failingAll.find((i) => canAfford(civ, BUILDINGS[m.bld[i]])) ?? failingAll[0] ?? null;
  // repairs are paid from the nation's infrastructure budget: the score scales with its share against the default (capped at 1).
  // Repairs bypass add() and its score <= 0 guard, so the zero-score repair of a broke nation is not added.
  const repairScore = repairCandidateScore(civ.budget.infrastructure);
  if (failing !== null && repairScore > 0) cands.push({ type: m.bld[failing], score: repairScore, upgrade: failing, repair: true, cond: m.cond[failing] / 255 });

  // a repair in flight is displaced only by a farm, and only under a food deficit: no other wish gets a side effect
  if (repairing) {
    if (!hungry) return;
    cands = cands.filter((c) => c.type === B.FARM && !c.repair);
  }
  if (!cands.length) return;
  // ruling R-C1: with a food deficit, a repair ranks below every farm candidate. The cap is taken from the farms' final
  // scores (after the ethos and mission multipliers), so no multiplier can lift a repair above them.
  // the farm need is met this year when a farm was started here this year (floor repair, owner 2026-12-15)
  cands = rankCandidates(cands, hungry, s.farmYear === sim.year);
  if (!repairing && parkDue && canAfford(civ, BUILDINGS[B.PARK])) {
    // a park's site: open land, else a brownfield (era-obsolete district), else the oldest huts or houses
    const def = BUILDINGS[B.PARK];
    let tile = findSite(sim, s, def);
    let upgrade = false;
    // (homes only when the city is not overcrowded, as for any other redevelopment)
    if (tile === null) { tile = obsoleteSite(sim, s, civ, spare) ?? oldestResidential(sim, s, residentialRank(B.TOWNHOUSE), spare); upgrade = tile !== null; }
    if (tile !== null) {
      startProject(sim, s, civ, B.PARK, tile, upgrade);
      return;
    }
  }
  // walk down the ranked list: unaffordable wishes record demand but don't block cheaper needs
  let siteTries = 0;
  let wishes = 0;
  for (const c of cands) {
    // the cap bounds the search for new sites; a repair has its site already, so it is still tried after the cap (Task 7)
    if (siteTries >= 8 && !c.repair) continue;
    const def = BUILDINGS[c.type];
    if (!canAfford(civ, def)) {
      // record the unmet need so traders can supply it (top wishes only)
      if (wishes++ < 4) for (const [g, amt] of Object.entries(def.cost)) civ.acc.want[Good[g as GoodKey]] += (amt as number) * 0.25;
      continue;
    }
    siteTries++;
    let tile = c.upgrade !== undefined ? c.upgrade : findSite(sim, s, def);
    // a severe housing crisis fills the gaps between blocks (towns densify when they must)
    if (tile === null && c.upgrade === undefined && def.category === 'residential' && pressure > BALANCE.infillPressure) tile = findSite(sim, s, def, { access: false });
    let upgrade = c.upgrade !== undefined;
    // Land-use intensification: a built-up city with a strong need (jobs, power, services) replaces
    // its oldest, lowest-density housing instead of giving up -- as long as the homes left hold its people.
    if (tile === null && c.score >= BALANCE.redevelopScore && (redevelopable(def) || (def.category === 'residential' && def.footprint === 1))) {
      // era-obsolete sites go first (village smithies in a steel age, water mills on the grid, ...);
      // then, when the city is not overcrowded, its oldest low-density housing
      // a full town also gives up its outermost field for a vertical farm, or for a dense home when it is crowded: both serve more people than the field feeds
      const home = def.category === 'residential';
      const onField = def.id === B.GREENHOUSE || (home && pressure > BALANCE.infillPressure && residentialRank(def.id) >= residentialRank(B.TENEMENT));
      if (def.footprint === 2) tile = pressure < 1.1 || home ? redevelopBlock(sim, s, civ, residentialRank(resi.id), home ? Infinity : spare) : null;
      else tile = obsoleteSite(sim, s, civ, home ? Infinity : spare) ?? (onField ? siteOf(sim, s, B.FARM, true) : null) ?? (home ? null : oldestResidential(sim, s, residentialRank(resi.id), spare));
      upgrade = tile !== null;
    }
    // round 7: a built-up city that is short of green space turns a brownfield site (an era-obsolete district) into a park
    if (tile === null && c.type === B.PARK && c.score >= 2) {
      tile = obsoleteSite(sim, s, civ, spare);
      upgrade = tile !== null;
    }
    if (tile === null) continue;
    if (repairing) cancelProject(sim, s); // the farm has a site: it displaces the repair (R-C1); the repair's paid progress is not refunded
    startProject(sim, s, civ, c.type, tile, upgrade, c.repair);
    return;
  }
}

const CITY_CATS = new Set<string | undefined>(['residential', 'commerce', 'civic', 'industry', 'energy']);
const RESIDENTIAL_TYPES = [B.HUT, B.HOUSE, B.TOWNHOUSE, B.TENEMENT, B.APARTMENT, B.SUBURB, B.TOWER, B.ARCOLOGY];

function countFree(sim: Sim, s: Settlement): number {
  const m = sim.w.map;
  let n = 0;
  eachOwnTile(sim, s, Math.max(1.5, s.radius * 0.7), (i) => {
    if (isBuildable(sim, s, i)) n++;
  });
  return n;
}

/** The oldest home below a rank, nearest the centre first; for another use only one of at most `spare` housing. */
function oldestResidential(sim: Sim, s: Settlement, targetRank: number, spare = Infinity): number | null {
  const m = sim.w.map;
  const cond = condFactor(s);
  let best: number | null = null;
  let bestKey = Infinity;
  eachOwnTile(sim, s, s.radius + 1, (i, x, y, d2) => {
    if (m.settle[i] !== s.id) return;
    const b = m.bld[i];
    if (!b || BUILDINGS[b].category !== 'residential' || m.bldFlags[i] & (BLDF.HISTORIC | BLDF.PART)) return;
    const rank = residentialRank(b);
    if (rank >= targetRank || BUILDINGS[b].footprint > 1 || BUILDINGS[b].housing * cond > spare) return;
    const key = rank * 100 + d2; // lowest tier first, nearest the center first
    if (key < bestKey) {
      bestKey = key;
      best = i;
    }
  });
  return best;
}

const REDEVELOPABLE = new Set(['industry', 'military', 'commerce', 'extraction']);

const URBAN_PLACEMENTS = new Set(['urban', 'center', 'edge', 'open']);
/** Buildings that may replace old housing in a full city (single-tile urban uses, not homes or farms). */
function redevelopable(def: BuildingDef): boolean {
  return def.category !== 'residential' && URBAN_PLACEMENTS.has(def.placement);
}

/** A 2x2 block of this settlement's land holding only old low-density housing (at most `spare` of it), farmland or nothing. */
function redevelopBlock(sim: Sim, s: Settlement, civ: Civ, targetRank: number, spare: number): number | null {
  const m = sim.w.map;
  let best: number | null = null;
  let bestD = -1;
  const cond = condFactor(s);
  const ok = (j: number): boolean => {
    if (m.settle[j] !== s.id || !TERRAIN[m.terrain[j]].buildable || isWaterTerrain(m.terrain[j])) return false;
    const b = m.bld[j];
    if (!b) return true;
    if (m.bldFlags[j] & (BLDF.HISTORIC | BLDF.PART)) return false;
    const def = BUILDINGS[b];
    if (!def || def.footprint > 1) return false;
    return (def.category === 'residential' && residentialRank(b) < targetRank) || b === B.FARM || isObsolete(civ, s, b);
  };
  eachOwnTile(sim, s, s.radius, (i, x, y, d2) => {
    if (x + 1 >= m.w || y + 1 >= m.h) return;
    const block = [i, i + 1, i + m.w, i + m.w + 1];
    if (!block.every(ok) || block.reduce((a, j) => a + (BUILDINGS[m.bld[j]]?.housing ?? 0), 0) * cond > spare) return;
    if (d2 > bestD) { bestD = d2; best = i; } // outskirts first
  });
  return best;
}

/**
 * Craft workshops a settlement aims for. Before industry: one per 5,000 people. In industrial eras factories,
 * offices and services take over: one per 15,000 people, but at most 3 + 3 x (1 - automation) (round 8: a
 * 480k capital had about 32 workshop districts).
 */
export function workshopGoal(c: Civ['caps'], pop: number): number {
  if (c.industry <= 0) return pop / 5000;
  return Math.min(pop / 15000, 3 + 3 * (1 - Math.min(1, c.automation)));
}

/** A tile of this settlement holding the given single-tile building (nearest the centre, or the outermost), or null. */
function siteOf(sim: Sim, s: Settlement, type: number, outermost = false): number | null {
  const m = sim.w.map;
  let best: number | null = null;
  let bestD = Infinity;
  eachOwnTile(sim, s, s.radius + 1, (i, _x, _y, d2) => {
    if (m.settle[i] !== s.id || m.bld[i] !== type || m.bldFlags[i] & BLDF.PART) return;
    const d = outermost ? -d2 : d2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** Urgency of new power (round 9, 11): the demand asked for over what was made, from 0.9 to 1.1 (the shortage's real size). */
export function powerUrgency(civ: Civ): number {
  const produced = civ.acc.prod[Good.ENERGY];
  const demand = Math.max(civ.acc.use[Good.ENERGY], civ.acc.want[Good.ENERGY]);
  return BALANCE.powerUrgency * clamp((demand / Math.max(1, produced) - 0.9) * 5, 0, 1);
}

/** The nation's power is short: it uses most of what it makes, or its reserve is low. */
function energyShort(civ: Civ): boolean {
  const produced = civ.acc.prod[Good.ENERGY];
  const used = civ.acc.use[Good.ENERGY]; // includes the households (energyUse is a part of it)
  return used >= produced * 0.9 || civ.stock[Good.ENERGY] < civ.population * 0.05;
}

/** Buildings a civilization has outgrown (never landmarks, which are preserved as historic). */
function isObsolete(civ: Civ, s: Settlement, b: number): boolean {
  const c = civ.caps;
  switch (b) {
    case B.RUINS:
      return true; // rubble is cleared as soon as a full town needs the land
    case B.CAMP:
    case B.HUT:
      return c.industry > 0;
    case B.SMITHY:
      return c.industry > 0 && s.bld[B.SMITHY] > Math.max(1, s.pop / 60000);
    case B.WORKSHOP:
      return c.industry > 0 && s.bld[B.WORKSHOP] > Math.max(1, workshopGoal(c, s.pop));
    case B.MILL:
      return c.electrification >= 0.5;
    case B.GRANARY:
      return c.industry > 0 && c.foodPreservation >= 0.6 && s.bld[B.GRANARY] > 1;
  }
  return false;
}

/** The outermost site no longer of use; an old home only if the town can spare it. */
function obsoleteSite(sim: Sim, s: Settlement, civ: Civ, spare: number): number | null {
  const m = sim.w.map;
  const cond = condFactor(s);
  let best: number | null = null;
  let bestD = -1;
  eachOwnTile(sim, s, s.radius + 1, (i, _x, _y, d2) => {
    if (m.settle[i] !== s.id || !m.bld[i] || m.bldFlags[i] & (BLDF.HISTORIC | BLDF.PART)) return;
    if (BUILDINGS[m.bld[i]]?.footprint !== 1 || !isObsolete(civ, s, m.bld[i]) || BUILDINGS[m.bld[i]].housing * cond > Math.max(0, spare)) return;
    if (d2 > bestD) { bestD = d2; best = i; }
  });
  return best;
}

export interface NewTypeWantInput {
  pop: number;
  unrest: number;
  fireStations: number;
  policeStations: number;
  crafts: number;
  largestCity: boolean;
  capital: boolean;
  nationHasExchange: boolean;
  nationHasMint: boolean;
  harbourOrFishery: boolean;
  parkGap: number;
}

/**
 * Planner wants for the seven new building types (art sub-project 2). The formulas are the brief's; the planner's add()
 * still applies each type's unlock, minPop and max. Pinned by tests/civilizations/newBuildingWants.test.ts.
 */
export function newTypeWants(i: NewTypeWantInput): { type: number; score: number }[] {
  const wants: { type: number; score: number }[] = [
    // public safety: a fire station per 50,000 people, less those built; a police station where unrest is high
    { type: B.FIRE_STATION, score: 1 + i.pop / 50000 - i.fireStations * 0.9 },
    { type: B.POLICE_STATION, score: 1 + i.unrest * 4 - i.policeStations * 0.9 },
    { type: B.GUILD_HALL, score: 1 + i.crafts },
    { type: B.PLAZA, score: 1 + i.parkGap },
  ];
  // one stock exchange and one mint per nation, in its largest city and capital respectively
  if (i.largestCity && !i.nationHasExchange) wants.push({ type: B.STOCK_EXCHANGE, score: 1.5 });
  if (i.capital && !i.nationHasMint) wants.push({ type: B.MINT, score: 1.5 });
  // harbour and fishery planning both require s.coastal (ports and fisheries are only planned there), and the 'coast'
  // placement in findSite then finds a coast tile for the lighthouse.
  if (i.harbourOrFishery) wants.push({ type: B.LIGHTHOUSE, score: 1.2 });
  return wants;
}

/**
 * The park want and the park gap the planner uses (art Task 7). Plazas count as green space, so N parks and N-1 parks
 * with one plaza score the same. Pinned by tests/civilizations/plaza.test.ts.
 */
export function parkScores(pop: number, parks: number, plazas: number, parkTarget: number): { want: number; gap: number } {
  const green = parks + plazas;
  const gap = parkTarget > 0 ? Math.min(1, (parkTarget - green) / parkTarget) : 0;
  const want = pop > BALANCE.parkMinPop && green < parkTarget ? 2.0 + 2 * gap : 0.7;
  return { want, gap };
}

/** Types whose wants rank below every farm while a town is hungry (ruling A, extending R-C1). */
const FOOD_FIRST_CAP = new Set<number>([B.FIRE_STATION, B.POLICE_STATION, B.LIGHTHOUSE, B.GUILD_HALL, B.STOCK_EXCHANGE, B.MINT, B.PLAZA]);

/**
 * Ranked candidates, best first (a copy; the input is not changed). While the town is hungry, a repair and each new
 * civic type rank just below the lowest farm candidate (R-C1; ruling A). Their scores are unchanged, only their rank.
 * With no farm candidate there is no floor, so the score order stands.
 */
export function rankCandidates<T extends { type: number; score: number; repair?: boolean; cond?: number }>(cands: T[], hungry: boolean, farmMet = false): T[] {
  const farmFloor = hungry ? Math.min(Infinity, ...cands.filter((c) => c.type === B.FARM && !c.repair).map((c) => c.score)) : Infinity;
  // owner decision 2026-12-15 (floor repair): with the farm need met, the cap is lifted for a building about to collapse, so it
  // competes on score. A farm scores 2 + 8 x deficit, so above a food deficit of about 6 % a farm still outranks the 2.5 repair.
  const floorRepair = (c: T) => farmMet && !!c.repair && (c.cond ?? 1) < BALANCE.condCollapse;
  const rank = (c: T) => farmFloor < Infinity && ((c.repair && !floorRepair(c)) || FOOD_FIRST_CAP.has(c.type)) ? Math.min(c.score, farmFloor - 1e-6) : c.score;
  return [...cands].sort((a, b) => rank(b) - rank(a) || a.type - b.type);
}

export function civHasBuilding(sim: Sim, civ: Civ, type: number): boolean {
  for (const id of civ.settlements) if ((sim.w.settlements.get(id)?.bld[type] ?? 0) > 0) return true;
  return false;
}

function isLargestCity(sim: Sim, civ: Civ, s: Settlement): boolean {
  for (const id of civ.settlements) { const o = sim.w.settlements.get(id); if (o && o.pop > s.pop) return false; }
  return true;
}

/**
 * Land-use competition: the outermost non-unique industrial/military/commercial/extraction district
 * on arable land (never historic, multi-tile or the last of its kind).
 */
function redevelopForFarm(sim: Sim, s: Settlement): number | null {
  const m = sim.w.map;
  let best: number | null = null;
  let bestD = -1;
  eachOwnTile(sim, s, s.radius + 1, (i, _x, _y, d2) => {
    if (m.settle[i] !== s.id) return;
    const b = m.bld[i];
    if (!b || m.bldFlags[i] & (BLDF.HISTORIC | BLDF.PART)) return;
    const def = BUILDINGS[b];
    if (!def || def.footprint > 1 || !REDEVELOPABLE.has(def.category) || s.bld[b] < 2) return;
    if (def.placement === 'deposit' || def.placement === 'oil') return; // mines sit on their deposit
    if (m.fert[i] < 50 || cropSuitability(m.temp[i], m.moist[i], true) < 0.3) return;
    if (d2 > bestD) {
      bestD = d2;
      best = i;
    }
  });
  return best;
}

function oldFarm(sim: Sim, s: Settlement, tier: number): number | null {
  const m = sim.w.map;
  if (tier < 1) return null;
  let found: number | null = null;
  eachOwnTile(sim, s, s.radius + 1, (i) => {
    if (found !== null || m.settle[i] !== s.id || m.bld[i] !== B.FARM) return;
    if ((m.bldFlags[i] & BLDF.TIER_MASK) < tier - 1) found = i;
  });
  return found;
}

/** A home district built two or more era tiers ago (nearest the centre first). */
function outdatedHome(sim: Sim, s: Settlement, eraTier: number): number | null {
  const m = sim.w.map;
  let found: number | null = null;
  let bestD = Infinity;
  eachOwnTile(sim, s, s.radius + 1, (i, _x, _y, d2) => {
    if (m.settle[i] !== s.id || m.bldFlags[i] & (BLDF.HISTORIC | BLDF.PART)) return;
    const b = m.bld[i];
    if (!b || BUILDINGS[b].category !== 'residential' || b === B.CAMP) return;
    if ((m.bldFlags[i] & BLDF.TIER_MASK) <= eraTier - 2 && d2 < bestD) {
      bestD = d2;
      found = i;
    }
  });
  return found;
}

/** Construction history counters of a settlement (created on first use; older saves have none). */
export function worksOf(s: Settlement): NonNullable<Settlement['works']> {
  return (s.works ??= { built: 0, builtUp: 0, renovated: 0, redeveloped: 0 });
}

function palaceTier(sim: Sim, s: Settlement): { tile: number; tier: number } | null {
  const m = sim.w.map;
  let res: { tile: number; tier: number } | null = null;
  eachOwnTile(sim, s, s.radius + 1, (i) => {
    if (res || m.settle[i] !== s.id || m.bld[i] !== B.PALACE || m.bldFlags[i] & BLDF.PART) return;
    res = { tile: i, tier: m.bldFlags[i] & BLDF.TIER_MASK };
  });
  return res;
}

export function atWar(sim: Sim, civ: Civ): boolean {
  for (const wr of sim.w.wars.values()) if (!wr.end && (wr.attackers.includes(civ.id) || wr.defenders.includes(civ.id))) return true;
  return false;
}

function startProject(sim: Sim, s: Settlement, civ: Civ, type: number, tile: number, upgrade: boolean, repair = false): void {
  const def = BUILDINGS[type];
  const need = new Array(GOOD_COUNT).fill(0);
  for (const [g, amt] of Object.entries(def.cost)) need[Good[g as GoodKey]] = amt as number;
  // the government's rush decision for this project (re-read each time, so a conquered city follows its new rulers)
  const rush = !repair && rushPropensity(civ) * rushPressure(sim, s) >= 1;
  if (!repair) s.rushing = rush; // a repair is never rushed, so it does not end a rush programme
  // later tiers of farms & upgrades are cheaper (improving existing land); so is renovating a district as the same type
  const renovate = upgrade && !repair && def.category === 'residential' && sim.w.map.bld[tile] === type;
  let laborMult = (type === B.FARM && upgrade) || renovate ? 0.4 : 1;
  let costMult = 1;
  if (renovate) costMult *= BALANCE.renovateCost;
  if (repair) { laborMult = BALANCE.repairLabor; costMult = BALANCE.repairCost; }
  if (rush) { laborMult *= BALANCE.rushLabor; costMult *= BALANCE.rushMaterials; }
  for (let g = 0; g < need.length; g++) need[g] *= costMult;
  s.construction = {
    type, tile, progress: 0, need, labor: def.labor * laborMult, upgrade,
    ...(renovate ? { renovate } : {}), ...(repair ? { repair } : {}), ...(rush ? { rush } : {}),
  };
  if (type === B.FARM && !repair) s.farmYear = sim.year; // the farm need is met for this year (floor repair)
  if (!upgrade) {
    // scaffolding is visible while the district is built
    const m = sim.w.map;
    m.bld[tile] = B.CONSTRUCTION;
    m.bldFlags[tile] = 0;
    s.bld[B.CONSTRUCTION]++;
    addBldTile(sim, s.id, tile);
    markTile(sim, tile);
  }
}

/** Advance the current project with this month's builders. */
export function progressConstruction(sim: Sim, s: Settlement, civ: Civ, builders: number): void {
  const job = s.construction;
  if (!job) return;
  const m = sim.w.map;
  // the site may have been lost (conquest, disaster)
  // (a repair whose building collapsed meanwhile is cancelled: there is nothing left to restore)
  if (m.settle[job.tile] !== s.id || (!job.upgrade && m.bld[job.tile] !== B.CONSTRUCTION) || (job.repair && (!hasCondition(m, job.tile) || m.bld[job.tile] !== job.type))) {
    cancelProject(sim, s);
    return;
  }
  const productivity = (1 + civ.caps.construction) * (1 + civ.caps.robotics * 0.6) * (1 + civ.caps.automation * 0.3) * paceMult(sim.w.meta.settings, 'build');
  const work = (Math.max(0, builders) / 12) * productivity;
  if (!(work > 0)) return;
  const total = BUILDINGS[job.type].labor || 1;
  const frac = clamp(work / Math.max(0.001, job.labor), 0, 1);
  // materials consumed in proportion to work done
  let materialsOk = 1;
  const access = s.capital ? 1 : clamp(s.access, 0.2, 1);
  for (let g = 0; g < GOOD_COUNT; g++) {
    if (job.need[g] <= 0) continue;
    const want = job.need[g] * frac;
    civ.acc.want[g] += want;
    let got = Math.min(civ.stock[g] * access, want);
    civ.stock[g] -= got;
    civ.acc.use[g] += got;
    civ.acc.inv += got * civ.prices[g];
    // concrete stands in for missing timber/steel (counted as stone use and investment)
    // the allowance is a share of the job's materials when work starts, not of each month's remainder
    // (otherwise repeated halving would let concrete replace all the steel)
    job.subLeft ??= job.need.map((v, k) => v * concreteShare(civ, k));
    if (got < want && job.subLeft[g] > 0) {
      const maxSub = Math.min(want - got, job.subLeft[g]);
      const stone = Math.min(civ.stock[Good.STONE] * access, maxSub * CONCRETE_RATIO);
      civ.stock[Good.STONE] -= stone;
      civ.acc.use[Good.STONE] += stone;
      civ.acc.inv += stone * civ.prices[Good.STONE];
      got += stone / CONCRETE_RATIO;
      job.subLeft[g] -= stone / CONCRETE_RATIO;
    }
    job.need[g] -= got;
    if (want > 0) materialsOk = Math.min(materialsOk, got / want);
  }
  const done = Math.min(work * materialsOk, Math.max(0, job.labor));
  job.labor -= done;
  civ.acc.inv += done * 0.5; // value of construction labour
  job.progress = clamp(1 - job.labor / total, 0, 1);
  if (materialsOk < 0.05 && sim.rng.chance(0.03)) {
    cancelProject(sim, s);
    return;
  }
  if (job.labor <= 0.01 && job.need.every((v) => v <= 0.5)) completeProject(sim, s, civ);
}

export function cancelProject(sim: Sim, s: Settlement): void {
  const job = s.construction;
  if (!job) return;
  const m = sim.w.map;
  if (!job.upgrade && m.bld[job.tile] === B.CONSTRUCTION) {
    m.bld[job.tile] = 0;
    s.bld[B.CONSTRUCTION] = Math.max(0, s.bld[B.CONSTRUCTION] - 1);
    removeBldTile(sim, s.id, job.tile);
    markTile(sim, job.tile);
  }
  s.construction = null;
}

function completeProject(sim: Sim, s: Settlement, civ: Civ): void {
  const job = s.construction!;
  const m = sim.w.map;
  if (job.repair) {
    // a repair only restores condition: no removal or re-placement, so the flags and the counts stay
    m.cond[job.tile] = Math.round(BALANCE.repairRestore * 255);
    const works = worksOf(s);
    works.repaired = (works.repaired ?? 0) + 1;
    markTile(sim, job.tile);
    s.construction = null;
    return;
  }
  const eraTier = eraToTier(civ.era);
  const tier = eraTier; // a renovated district is rebuilt in the current era's style, like a new one
  const prevType = m.bld[job.tile];
  if (job.upgrade) {
    const oldType = m.bld[job.tile];
    const oldTier = m.bldFlags[job.tile] & BLDF.TIER_MASK;
    const def = BUILDINGS[oldType];
    // landmarks of a much older era are preserved instead of demolished
    if (def?.landmark && oldTier <= eraTier - 2 && oldType !== B.PALACE) {
      m.bldFlags[job.tile] |= BLDF.HISTORIC;
      s.construction = null;
      return;
    }
    removeBuilding(sim, job.tile, false);
  } else if (m.bld[job.tile] === B.CONSTRUCTION) {
    m.bld[job.tile] = 0;
    s.bld[B.CONSTRUCTION] = Math.max(0, s.bld[B.CONSTRUCTION] - 1);
    removeBldTile(sim, s.id, job.tile);
  }
  const def = BUILDINGS[job.type];
  if (def.footprint === 2) {
    const x = m.xOf(job.tile);
    const y = m.yOf(job.tile);
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]]) {
      if (!m.inBounds(x + dx, y + dy)) continue;
      const j = m.idx(x + dx, y + dy);
      if (m.bld[j] && m.bld[j] !== job.type) removeBuilding(sim, j, false);
    }
  }
  const works = worksOf(s);
  if (!job.upgrade) works.built++;
  else if (job.renovate) works.renovated++;
  else if (prevType && BUILDINGS[prevType].category === 'residential' && BUILDINGS[job.type].category === 'residential') works.builtUp++;
  else if (prevType && prevType !== job.type) works.redeveloped++;
  placeBuilding(sim, s, job.type, job.tile, tier);
  // a rushed building starts below a new one and keeps RUSHED (placeBuilding clears the flags)
  if (job.rush) {
    m.cond[job.tile] = Math.round(BALANCE.rushStart * 255);
    m.bldFlags[job.tile] |= BLDF.RUSHED;
  }
  s.construction = null;
  // historic status for old landmarks elsewhere in the city
  markHistoric(sim, s, eraTier);
  const firstKey = `bld:${def.key}`;
  const significant = [B.PALACE, B.TEMPLE, B.UNIVERSITY, B.ARENA, B.AQUEDUCT, B.STATION, B.AIRPORT, B.SPACEPORT, B.POWER_NUCLEAR, B.FUSION, B.MEGASTRUCTURE, B.FORT, B.LIBRARY] as number[];
  if (significant.includes(job.type)) {
    const first = sim.w.milestones[firstKey] === undefined;
    if (first) sim.w.milestones[firstKey] = sim.year;
    logEvent(sim, {
      type: 'construction',
      cat: 'economy',
      title: `${s.name} completed a ${def.name.toLowerCase()}${first && job.type >= B.STATION ? ' — the first in the world' : ''}`,
      civs: [civ.id],
      settlements: [s.id],
      x: m.xOf(job.tile),
      y: m.yOf(job.tile),
      importance: first && ([B.STATION, B.AIRPORT, B.SPACEPORT, B.POWER_NUCLEAR, B.FUSION, B.MEGASTRUCTURE] as number[]).includes(job.type) ? 4 : 1,
    });
  }
}

function markHistoric(sim: Sim, s: Settlement, tier: number): void {
  const m = sim.w.map;
  eachOwnTile(sim, s, s.radius + 1, (i) => {
    if (m.settle[i] !== s.id || !m.bld[i]) return;
    const def = BUILDINGS[m.bld[i]];
    if (!def?.landmark || def.id === B.PALACE) return;
    if ((m.bldFlags[i] & BLDF.TIER_MASK) <= tier - 2 && !(m.bldFlags[i] & BLDF.HISTORIC)) m.bldFlags[i] |= BLDF.HISTORIC;
  });
}

export type { BuildingId };
