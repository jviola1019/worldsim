/**
 * Environment & climate.
 *
 * REGIONAL WEATHER: each climate cell carries a precipitation anomaly and a
 * heat anomaly following an AR(1) process (persistence + noise), so droughts
 * and wet spells are spatially coherent and last seasons to years. Their
 * variance grows with global warming. Drought lowers farm yields (economy) →
 * famine/migration/unrest (demography, politics) — a causal chain, not an
 * animation.
 *
 * GLOBAL CLIMATE: emissions from burning coal/oil/gas raise CO2; radiative
 * forcing ~ 5.35 ln(C/C0) W/m^2 (Myhre et al. 1998) times a sensitivity of
 * ~0.8 K per W/m^2 (~3 K per doubling, IPCC AR6 central estimate) sets an
 * equilibrium anomaly that the actual anomaly approaches with a lag. Volcanic,
 * impact or nuclear aerosols cool temporarily. Warming raises sea level slowly
 * (flooding the lowest coasts), shifts yields and stresses ecosystems.
 *
 * HAZARDS: wildfires (dry, vegetated land), earthquakes, volcanic eruptions
 * (at vents), floods (wet anomalies near rivers), storms (warm coasts), tornadoes (mild plains),
 * each with real damage to people, buildings, vegetation and soils.
 */
import { flow } from '../population/ledger';
import type { Sim } from '../sim/context';
import { markTile, markTileUrgent, setVeg, setPollution } from '../sim/context';
import { emitFx, disasterFx } from '../sim/conceptFx';
import { BALANCE } from '../config/balance';
import { clamp, clamp01, DX4, DY4 } from '../core/math';
import { T, isWaterTerrain } from './terrain';
import { BLDF, HAZARD } from './tilemap';
import { floodSite, floodTiles, waveTiles } from './floods';
import { isTornadoSite, tornadoPath } from './tornado';
import { B } from '../civilizations/buildingTypes';
import { BUILDINGS, isPlaceholder } from '../civilizations/buildings';
import { removeBuilding } from '../civilizations/urban';
import { disasterMult, REBUILD_YEARS } from '../civilizations/condition';
import { setTileSettlement, territoryTiles } from '../civilizations/territory';
import { removePeople } from '../population/demography';
import { logEvent, witnesses } from '../history/events';
import type { Cause, EndingType, Settlement } from '../sim/types';
import { addPressure } from '../civilizations/endings';

export function initClimate(w: { map: { w: number; h: number } }) {
  const cellSize = 16;
  const cellsX = Math.ceil(w.map.w / cellSize);
  const cellsY = Math.ceil(w.map.h / cellSize);
  return {
    co2: 280,
    baseCo2: 280,
    anomaly: 0,
    seaLevel: 0,
    cellSize,
    cellsX,
    cellsY,
    rain: new Array(cellsX * cellsY).fill(0),
    heat: new Array(cellsX * cellsY).fill(0),
    aerosol: 0,
    cumulativeEmissions: 0,
  };
}

function fires(sim: Sim): Set<number> {
  let f = sim.cache.fires as Set<number> | undefined;
  if (!f) {
    f = new Set();
    const m = sim.w.map;
    for (let i = 0; i < m.n; i++) if (m.fire[i]) f.add(i);
    sim.cache.fires = f;
  }
  return f;
}

export function ignite(sim: Sim, i: number, intensity = 160): void {
  const m = sim.w.map;
  if (isWaterTerrain(m.terrain[i])) return;
  m.fire[i] = Math.max(m.fire[i], intensity);
  fires(sim).add(i);
  markTile(sim, i);
}

/** Put a fire out (keeps the cached fire set in step with the map, so saves resume identically). */
export function extinguish(sim: Sim, i: number): void {
  const m = sim.w.map;
  if (!m.fire[i]) return;
  m.fire[i] = 0;
  fires(sim).delete(i);
  markTile(sim, i);
}

/** Whether tile i belongs to a settlement with a fire station (looked up by the tile's owner id: no scan). */
function stationCovered(sim: Sim, i: number): boolean {
  const id = sim.w.map.settle[i];
  return id !== 0 && (sim.w.settlements.get(id)?.bld[B.FIRE_STATION] ?? 0) > 0;
}

/** Per-tick: fire spread and burnout. */
export function environmentTick(sim: Sim): void {
  const w = sim.w;
  const m = w.map;
  const rng = sim.rng;
  const set = fires(sim);
  if (!set.size) return;
  const cur = [...set].sort((a, b) => a - b); // index order: identical after a save/load rebuild
  for (const i of cur) {
    const x = i % m.w;
    const y = (i / m.w) | 0;
    // burn fuel
    setVeg(sim, i, Math.max(0, m.veg[i] - 6));
    m.fire[i] = Math.max(0, m.fire[i] - (m.veg[i] > 20 ? 2 : 12) * (stationCovered(sim, i) ? BALANCE.fireStationBurnout : 1));
    if (m.bld[i] && m.bld[i] !== B.RUINS && m.bld[i] !== B.CRATER && rng.chance(0.02)) {
      removeBuilding(sim, i, true);
    }
    if (m.fire[i] === 0) {
      set.delete(i);
      markTile(sim, i);
      continue;
    }
    // spread to neighbours with fuel; dryness raises spread
    const c = w.climate;
    const cell = ((y / c.cellSize) | 0) * c.cellsX + ((x / c.cellSize) | 0);
    const dry = clamp01(0.6 - m.moist[i] / 400 - (c.rain[cell] ?? 0) * 0.5);
    for (let d = 0; d < 4; d++) {
      const nx = x + DX4[d];
      const ny = y + DY4[d];
      if (!m.inBounds(nx, ny)) continue;
      const j = ny * m.w + nx;
      if (m.fire[j] || isWaterTerrain(m.terrain[j]) || m.veg[j] < 30) continue;
      const cover = stationCovered(sim, j) ? BALANCE.fireStationSpread : 1;
      if (rng.float() < BALANCE.fireSpread * dry * (m.veg[j] / 255) * 0.25 * cover) ignite(sim, j, 140);
    }
  }
}

/** Monthly regional weather anomalies (AR(1)) and random natural hazards. */
export function climateMonthly(sim: Sim): void {
  const w = sim.w;
  const c = w.climate;
  const rng = sim.rng;
  const vol = 0.18 * (1 + Math.max(0, c.anomaly) * 0.25);
  for (let k = 0; k < c.rain.length; k++) {
    // spatially correlated noise: blend own noise with a neighbour's previous state
    const nb = c.rain[(k + 1) % c.rain.length];
    c.rain[k] = clamp(c.rain[k] * 0.9 + nb * 0.03 + rng.normal() * vol * 0.45, -1, 1);
    if (c.dry?.[k]) { c.dry[k]--; c.rain[k] = Math.min(c.rain[k], -0.8); } // a god's drought holds until it is over or rain is sent
    c.heat[k] = clamp(c.heat[k] * 0.92 + rng.normal() * 0.35, -4, 4);
  }
  c.aerosol = Math.max(0, c.aerosol * 0.95 - 0.002);
  // stratospheric soot from burning cities lingers for years (e-folding ~5.5 years)
  if (c.soot) {
    c.soot *= 0.985;
    if (c.soot < 0.01) delete c.soot;
  }
  const e = w.endings;
  if (e && e.uv > 0) e.uv = Math.max(0, e.uv * 0.97 - 0.001);
  if (!w.laws.disasters) return;
  const freq = w.meta.settings.disasterFrequency;
  if (freq <= 0) return;
  const m = w.map;
  // wildfire from lightning on dry vegetated land
  for (let k = 0; k < 3; k++) {
    const i = rng.int(0, m.n - 1);
    if (isWaterTerrain(m.terrain[i]) || m.veg[i] < 120) continue;
    const x = i % m.w;
    const y = (i / m.w) | 0;
    const cell = ((y / c.cellSize) | 0) * c.cellsX + ((x / c.cellSize) | 0);
    if (c.rain[cell] < -0.3 && rng.chance(0.15 * freq)) ignite(sim, i, 200);
  }
  const kinds = ['earthquake', 'volcano', 'flood', 'storm', 'tornado'];
  if (rng.chance(KIND_CHANCE * kinds.length * freq)) {
    const kind = rng.pick(kinds);
    const site = pickHazardSite(sim, kind);
    if (site >= 0) triggerDisaster(sim, kind, site % m.w, (site / m.w) | 0, kind === 'storm' ? NATURAL_STORM_RADIUS : kind === 'tornado' ? rng.int(6, 10) : 3, true);
  }
}

/** Radius in tiles of a natural storm. */
export const NATURAL_STORM_RADIUS = 5;

/** Where a natural storm can strike: warm coastal land (annual mean above 20 C). */
export function isStormSite(m: Sim['w']['map'], i: number): boolean {
  return m.isLand(i) && m.isCoastal(i) && m.temp[i] > 20;
}

/** The monthly chance of each natural kind, at the usual disaster setting. */
const KIND_CHANCE = 0.003;

/** The world's volcanoes. */
export function ventsOf(m: Sim['w']['map']): number[] {
  const vents: number[] = [];
  for (let i = 0; i < m.n; i++) if (m.hazard[i] & HAZARD.VENT) vents.push(i);
  return vents;
}

function pickHazardSite(sim: Sim, kind: string): number {
  const m = sim.w.map;
  const rng = sim.rng;
  if (kind === 'volcano') { // each volcano keeps its own pace
    const vents = ventsOf(m);
    return rng.chance(vents.length / (BALANCE.eruptionYears * 12 * KIND_CHANCE)) ? rng.pick(vents) : -1;
  }
  if (kind === 'flood') return floodSite(sim);
  for (let tries = 0; tries < 40; tries++) {
    const i = rng.int(0, m.n - 1);
    const t = m.terrain[i];
    if (kind === 'earthquake' && (t === T.MOUNTAIN || t === T.HILLS || t === T.VOLCANIC)) return i;
    if (kind === 'storm' && isStormSite(m, i)) return i;
    if (kind === 'tornado' && isTornadoSite(m, i)) return i;
  }
  return -1;
}

function settlementsNear(sim: Sim, x: number, y: number, r: number): Settlement[] {
  const out: Settlement[] = [];
  for (const s of sim.w.settlements.values()) if ((s.x - x) ** 2 + (s.y - y) ** 2 <= (r + s.radius) ** 2) out.push(s);
  return out;
}

const DISASTER_NAMES: Record<string, string> = {
  earthquake: 'An earthquake', volcano: 'A volcanic eruption', flood: 'A great flood', storm: 'A storm', tornado: 'A tornado', meteor: 'A meteor',
  tsunami: 'A tsunami', airburst: 'A meteor airburst', drought: 'A drought', blizzard: 'A blizzard', lightning: 'Lightning', fire: 'A fire', plague: 'A plague',
};

/**
 * Apply a disaster's physical and human effects within `r` tiles (for a tornado: along a path of at most `r` tiles). Also used by
 * god powers. An airburst is its own kind (task 8 part C: no crater).
 */
export function triggerDisaster(sim: Sim, kind: string, x: number, y: number, r: number, natural = false, pressure: EndingType = 'disaster', severityMult = 1, causes?: Cause[]): void {
  const w = sim.w;
  const m = w.map;
  const rng = sim.rng;
  let deaths = 0;
  // buildings standing before the strike (tile -> type, settlement, whether it counts as a lost building: not a field, a ruin or a second tile): the cities that lose one get a rebuild window
  const standing = new Map<number, [number, number, boolean]>();
  const path = kind === 'tornado' ? tornadoPath(sim, x, y, r) : undefined;
  if (path) r *= Math.SQRT2; // a path of r tiles can run diagonally
  const tiles = kind === 'flood' ? floodTiles(m, x, y, r) : kind === 'tsunami' ? waveTiles(m, x, y, r) : path && new Set(path); // the only tiles struck (the picture follows them)
  m.forRadius(x, y, r, (i) => { if (m.bld[i] && m.settle[i]) standing.set(i, [m.bld[i], m.settle[i], !(m.bldFlags[i] & BLDF.PART) && !isPlaceholder(m.bld[i]) && BUILDINGS[m.bld[i]]?.category !== 'food']); });
  const severity = (kind === 'meteor' || kind === 'airburst' ? 1 : kind === 'volcano' ? 0.8 : kind === 'earthquake' ? 0.6 : kind === 'tsunami' ? 0.7 : 0.4) * severityMult;
  m.forRadius(x, y, r, (i, tx, ty, d2) => {
    const close = 1 - Math.sqrt(d2) / (r + 0.01);
    switch (kind) {
      case 'earthquake':
        m.hazard[i] |= HAZARD.QUAKE;
        if (m.bld[i] && rng.chance(0.25 * close * disasterMult(m, i))) removeBuilding(sim, i, true);
        break;
      case 'volcano':
        if (d2 < 2) m.terrain[i] = T.VOLCANIC;
        if (m.isLand(i)) {
          setVeg(sim, i, Math.round(m.veg[i] * 0.2));
          m.fert[i] = Math.min(255, m.fert[i] + 15); // ash enriches soils later
          if (rng.chance(0.4 * close)) ignite(sim, i, 220);
          if (m.bld[i] && rng.chance(0.5 * close * disasterMult(m, i))) removeBuilding(sim, i, true);
        }
        break;
      case 'flood':
      case 'tsunami':
        if (tiles!.has(i) && m.bld[i] && rng.chance((kind === 'tsunami' ? 0.5 : 0.25) * disasterMult(m, i))) removeBuilding(sim, i, true);
        break;
      case 'storm':
        if (m.isLand(i)) {
          setVeg(sim, i, Math.round(m.veg[i] * 0.85));
          if (m.bld[i] && rng.chance(0.08 * close * disasterMult(m, i))) removeBuilding(sim, i, true);
        }
        break;
      case 'tornado':
        if (!tiles!.has(i)) break;
        setVeg(sim, i, Math.round(m.veg[i] * 0.6));
        if (m.bld[i] && rng.chance(0.35 * disasterMult(m, i))) removeBuilding(sim, i, true);
        break;
      case 'airburst':
        // task 8 part C: a meteoroid that explodes 5-10 km up (Tunguska, 1908) leaves no crater. Its blast flattens the
        // forest across the whole radius and wrecks buildings, and its heat flash sets fires near ground zero only (about
        // 100 km² charred; the blast wave put most fires out)
        if (m.isLand(i)) {
          setVeg(sim, i, Math.round(m.veg[i] * 0.3));
          if (d2 === 0) ignite(sim, i, 200);
          if (m.bld[i] && rng.chance(0.4 * close * disasterMult(m, i))) removeBuilding(sim, i, true);
        }
        break;
      case 'meteor':
        if (d2 <= 1.5) {
          if (m.bld[i]) removeBuilding(sim, i, false);
          m.bld[i] = B.CRATER;
          m.bldFlags[i] = 0;
          setVeg(sim, i, 0);
        } else if (m.isLand(i) && rng.chance(0.5 * close)) ignite(sim, i, 230);
        break;
      case 'drought':
        break;
      case 'blizzard':
        setVeg(sim, i, Math.round(m.veg[i] * 0.9));
        break;
      case 'fire':
      case 'lightning':
        if (d2 <= (kind === 'lightning' ? 0.6 : r * r)) ignite(sim, i, 220);
        break;
    }
    markTileUrgent(sim, i); // the strike itself: a Low close view shows it at once (fire spread above stays routine)
  });
  if (kind === 'drought') {
    const c = w.climate;
    const cell = ((y / c.cellSize) | 0) * c.cellsX + ((x / c.cellSize) | 0);
    for (let k = 0; k < c.rain.length; k++) {
      const cx = k % c.cellsX;
      const cy = (k / c.cellsX) | 0;
      if (Math.abs(cx - (cell % c.cellsX)) <= 1 && Math.abs(cy - ((cell / c.cellsX) | 0)) <= 1) {
        c.rain[k] = -0.9;
        (c.dry ??= new Array(c.rain.length).fill(0))[k] = BALANCE.droughtMonths;
      }
    }
  }
  if (kind === 'meteor' && r >= 4) w.climate.aerosol += 0.3;
  if (kind === 'volcano') w.climate.aerosol += 0.05;
  let lost = 0;
  for (const [i, [type, sid, own]] of standing) {
    if (m.bld[i] === type) continue;
    if (own) lost++;
    const st = w.settlements.get(sid);
    if (st) st.rebuildUntil = sim.year + REBUILD_YEARS;
  }
  let hit = settlementsNear(sim, x, y, r);
  /** How much of a town is struck, 0..1: by distance, or by the share of its land that is under water or on the path. */
  const struck = (s: Settlement): number => {
    if (!tiles) return clamp01(1 - Math.hypot(s.x - x, s.y - y) / (r + s.radius + 1));
    const land = territoryTiles(sim, s).filter((i) => m.isLand(i));
    return land.filter((i) => tiles.has(i)).length / Math.max(1, land.length);
  };
  if (tiles) hit = hit.filter((s) => struck(s) > 0);
  for (const s of hit) {
    if (kind === 'drought' || kind === 'fire' || kind === 'lightning') continue;
    const share = struck(s) * severity * (kind === 'storm' ? 0.02 : kind === 'flood' || kind === 'tornado' || kind === 'blizzard' ? 0.03 : 0.08);
    const dead = removePeople(sim, s, s.pop * Math.min(1, share), kind);
    flow(sim, s, 'disaster', dead);
    addPressure(sim, s.civId, pressure, dead, `${DISASTER_NAMES[kind] ?? 'A disaster'} near ${s.name}`);
    deaths += dead;
    s.unrest = clamp01(s.unrest + share * 2);
  }
  emitFx(sim, disasterFx(sim, kind, x, y, r, severityMult), x, y, path ? 1 : r, { tiles, path: path?.flatMap((i) => [m.xOf(i), m.yOf(i)]) });
  const toll = [deaths >= 1 ? `${Math.round(deaths).toLocaleString('en-US')} dead` : '', lost ? `${lost} building${lost === 1 ? '' : 's'} lost` : ''].filter(Boolean).join(', ');
  logEvent(sim, {
    type: 'disaster',
    cat: 'disaster',
    title: `${DISASTER_NAMES[kind] ?? 'A disaster'} ${hit.length ? `struck ${hit.map((s) => s.name).slice(0, 2).join(' and ')}` : `${kind === 'earthquake' ? 'shook' : 'struck'} uninhabited land`}${kind === 'drought' && hit.length ? ': the harvests are failing' : ''}${toll && ` (${toll})`}`,
    civs: [...new Set(hit.map((s) => s.civId))],
    settlements: hit.map((s) => s.id),
    x,
    y,
    importance: deaths > 5000 ? 4 : deaths > 100 || lost > 5 ? 3 : 2,
    causes: causes ?? (natural ? undefined : [{ label: 'Divine intervention', weight: 1 }]),
  });
}

/** Yearly global climate, sea level and pollution dynamics. */
export function climateYearly(sim: Sim): void {
  const w = sim.w;
  const c = w.climate;
  const m = w.map;
  if (w.laws.climateChange) {
    let emissions = 0;
    let capture = 0;
    for (const civ of w.civs.values()) {
      if (!civ.alive) continue;
      emissions += civ.econ.emissions;
      capture += civ.caps.carbonCapture * civ.econ.emissions * 0.3;
    }
    c.cumulativeEmissions += emissions;
    // emissions -> ppm (stylized conversion), only the airborne share stays in the air (the ocean and land take the
    // rest), minus the slow multi-century uptake of the excess (co2SlowDecay; owner 2026-12-10: the old 0.004 term
    // double-counted the fast sinks the airborne fraction already holds).
    // The map is the whole planet: a larger map holds more fossil fuel but not a larger atmosphere, so
    // the conversion is normalized to the 128x128 reference world.
    const areaScale = 16384 / (m.w * m.h);
    c.co2 += (emissions - capture) * BALANCE.airborneFraction * BALANCE.emissionToPpm * areaScale * 1e6 - (c.co2 - c.baseCo2) * BALANCE.co2SlowDecay;
    c.co2 = Math.max(c.baseCo2 * 0.9, c.co2);
    const forcing = BALANCE.co2Forcing * Math.log(c.co2 / c.baseCo2);
    const equilibrium = BALANCE.climateSensitivity * forcing;
    c.anomaly += (equilibrium - c.anomaly) * 0.03;
    // tipping point: past 3 °C, thawing permafrost, burning forests and darkening ice add CO2 on their own.
    // Round 8: that carbon is a finite store, released ever more slowly as it runs out (it was unlimited, so
    // warming ran away whatever nations did).
    if (c.anomaly > 3) {
      const left = Math.max(0, 1 - (c.feedback ?? 0) / BALANCE.feedbackPoolPpm);
      const fb = (c.anomaly - 3) * 2 * left;
      c.feedback = (c.feedback ?? 0) + fb;
      c.co2 += fb;
      if (w.milestones['climate_tipping'] === undefined) {
        w.milestones['climate_tipping'] = sim.year;
        logEvent(sim, { type: 'climate_tipping', cat: 'disaster', title: 'The climate passed a tipping point: warming now feeds itself', civs: witnesses(w), importance: 5, causes: [{ label: `Global warming of ${c.anomaly.toFixed(1)}°C`, weight: 0.6 }, { label: `CO2 at ${Math.round(c.co2)} ppm`, weight: 0.4 }] });
      }
    }
    // thermal expansion + ice melt (stylized, slow)
    c.seaLevel += Math.max(0, c.anomaly) * 0.004;
    if (c.seaLevel > 0.3) floodCoasts(sim, c.seaLevel);
  }
  // pollution decays and diffuses slightly
  if ((w.tick / 120) % 1 === 0) {
    for (let i = 0; i < m.n; i++) {
      if (!m.pollution[i]) continue;
      setPollution(sim, i, Math.max(0, Math.floor(m.pollution[i] * 0.93)));
      if (m.hazard[i] & HAZARD.RADIATION && sim.rng.chance(0.02)) {
        m.hazard[i] &= ~HAZARD.RADIATION;
        markTile(sim, i);
      }
    }
  }
}

/** The rising sea takes low coastal tiles, with all that stands on them; a town keeps its centre dry behind dikes. Exported for tests. */
export function floodCoasts(sim: Sim, seaLevel: number): void {
  const m = sim.w.map;
  const threshold = seaLevel * 0.02; // meters -> elevation units (stylized)
  let flooded = 0;
  for (let k = 0; k < 200; k++) {
    const i = sim.rng.int(0, m.n - 1);
    if (m.isLand(i) && m.elev[i] < threshold && m.isCoastal(i) && m.terrain[i] !== T.MOUNTAIN && !sim.centers.has(i)) {
      if (m.bld[i]) removeBuilding(sim, i, false);
      setTileSettlement(sim, i, 0);
      m.infra[i] = 0; // no road, rail or power line stands in the sea
      m.terrain[i] = T.SHALLOW;
      m.elev[i] = -0.01;
      markTile(sim, i);
      flooded++;
    }
  }
  if (flooded > 3 && sim.rng.chance(0.2))
    logEvent(sim, { type: 'sea_level', cat: 'disaster', title: `Rising seas swallowed coastal land`, importance: 2, causes: [{ label: `Global warming of ${sim.w.climate.anomaly.toFixed(1)}°C`, weight: 1 }] });
}
