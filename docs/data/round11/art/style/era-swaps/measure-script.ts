/**
 * Layer 3a measurement: atlas variant count, per-variant rasterise cost (median) and GL page growth on a big world at
 * eras 3, 6 and 10. Counts come from the real Atlas.get path (the tinted map size), enumerated over the mid-tier building
 * draw (terrainLayer.spriteFor rules) and the close hand-drawn building (closeLayer hand rule). Node has no canvas, so a
 * document stub stands in for the canvas copy; the timed cost is rasterizeSprite (the pixel work), not the stub copy.
 *   npx tsx .superpowers/sdd/2026-12-16-style-pass/measure-era-swaps.ts
 */
(globalThis as any).document = {
  createElement: () => {
    const c: any = { width: 0, height: 0 };
    c.getContext = () => ({ createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: () => {} });
    return c;
  },
};
import { defaultConfig } from '../../../src/config/laws';
import { createSimulation } from '../../../src/sim/bootstrap';
import { Atlas } from '../../../src/rendering/atlas';
import { ALL_SPRITES } from '../../../src/rendering/art/index';
import { rasterizeSprite } from '../../../src/rendering/art/raster';
import { ERA_SWAPS, isBuildingSprite, tileEraGroup, type EraGroup } from '../../../src/rendering/art/eraTheme';
import { teamShades, mutedTeamShades } from '../../../src/rendering/art/palette';
import { BLDF } from '../../../src/world/tilemap';
import { B, BUILDING_KEY_BY_ID } from '../../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../../src/civilizations/buildings';
import { hash3 } from '../../../src/core/rng';
import { airportSprite, portSprite, eraVenueSprite, housingStyleForEthos } from '../../../src/rendering/art/select';
import { closeBuildingId, tileFacing } from '../../../src/rendering/art/closeArt';
import { packShelf } from '../../../src/rendering/gl/textures';

const SIZE = Number(process.env.SIZE ?? 256);
const YEARS = Number(process.env.YEARS ?? 60);
const ERAS = [3, 6, 10];

function world(era: number) {
  const cfg = defaultConfig();
  cfg.name = 'Measure';
  cfg.gen.seed = 'epoch-era-swap-measure';
  cfg.gen.width = SIZE;
  cfg.gen.height = SIZE;
  cfg.settings.startEra = era;
  cfg.settings.startCivs = 8;
  const sim = createSimulation(cfg);
  sim.runYears(YEARS);
  return sim;
}

type Variant = { id: string; colour: string | undefined; group: EraGroup | undefined };

/** Every building sprite the mid and close paths would ask the atlas for on this world (muted, as the layers draw them). */
function enumerate(sim: any, atlas: Atlas, grouped: boolean): Variant[] {
  const m = sim.w.map;
  const seen = new Map<string, Variant>();
  const add = (id: string | null | undefined, colour: string | undefined, group: EraGroup | undefined) => {
    if (!id) return;
    atlas.get(id, colour, true, group); // the real path: populates atlas.tinted
    // the atlas's own key: a colour only counts for a sprite with team keys, and wild or non-building takes no group
    const hasTeam = ALL_SPRITES[id].frames.some((fr) => fr.some((r) => /[TUV]/.test(r)));
    const team = colour && hasTeam ? colour : undefined;
    const g = group && group !== 'wild' && isBuildingSprite(id) ? group : undefined;
    if (!team && !g) return; // the atlas returns the base sprite uncached
    const k = id + '|' + (team ?? '') + (team ? '|m' : '') + (g ? '|' + g : '');
    if (!seen.has(k)) seen.set(k, { id, colour: team, group: g });
  };
  for (let i = 0; i < m.w * m.h; i++) {
    const b = m.bld[i];
    if (!b || (m.bldFlags[i] & BLDF.PART)) continue;
    const x = m.xOf(i), y = m.yOf(i);
    const key = BUILDING_KEY_BY_ID[b];
    const tier = m.bldFlags[i] & BLDF.TIER_MASK;
    const h = hash3(x, y, 3);
    const civ = m.owner[i] ? sim.w.civs.get(m.owner[i]) : undefined;
    const colour = civ?.color;
    const group = grouped ? tileEraGroup(sim, i) : undefined;
    let id: string | undefined;
    if (b === B.ARENA) id = eraVenueSprite(tier, h);
    else if (b === B.AIRPORT && civ) id = airportSprite(Math.max(1, civ.caps.airTier), tier, civ.caps.spaceTier, h) ?? atlas.buildingId(key, tier, h);
    else if (b === B.HARBOR && civ && tier >= 3) {
      const water = (xx: number, yy: number) => m.inBounds(xx, yy) && m.isWater(m.idx(xx, yy)) && !m.bld[m.idx(xx, yy)];
      id = water(x + 1, y) && water(x, y + 1) && water(x + 1, y + 1) ? portSprite(tier, civ.caps.spaceTier) : 'bld.port.jetty';
    } else id = atlas.buildingId(key, tier, h, housingStyleForEthos(civ?.ethos?.key));
    add(id, colour, group);
    if (BUILDINGS[b].footprint === 1) add(closeBuildingId(atlas, key, tier, tileFacing(m, i)), colour, group);
  }
  return [...seen.values()];
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

/** Median and mean of the time to rasterise each variant once (rasterizeSprite: the pixel work the atlas does). */
function rasterCost(vs: Variant[]): { n: number; medianMs: number; meanMs: number } {
  const ts: number[] = [];
  for (const v of vs) {
    const def = ALL_SPRITES[v.id];
    const swaps = v.group && v.group !== 'wild' && isBuildingSprite(v.id) ? ERA_SWAPS[v.group] : undefined;
    const shades = v.colour ? mutedTeamShades(v.colour) : undefined;
    const t0 = performance.now();
    rasterizeSprite(def, shades, swaps);
    ts.push(performance.now() - t0);
  }
  return { n: ts.length, medianMs: median(ts), meanMs: ts.reduce((a, b) => a + b, 0) / Math.max(1, ts.length) };
}

/** GL page growth: the packed sheets (every base sprite, plus each variant) on 2048 px pages, as the GL atlas packs them. */
function glPages(vs: Variant[], useVariants: boolean) {
  const rects: { w: number; h: number }[] = [];
  for (const def of Object.values(ALL_SPRITES)) rects.push({ w: def.w * def.frames.length, h: def.h });
  if (useVariants) for (const v of vs) { const d = ALL_SPRITES[v.id]; rects.push({ w: d.w * d.frames.length, h: d.h }); }
  const placed = packShelf(rects, 2048);
  const pages = Math.max(...placed.map((p) => p.page)) + 1;
  const px = rects.reduce((a, r) => a + r.w * r.h, 0);
  return { rects: rects.length, pages, mebibytes: (pages * 2048 * 2048 * 4) / (1024 * 1024), packedPx: px };
}

const out: Record<string, unknown> = { size: SIZE, years: YEARS, sprites: Object.keys(ALL_SPRITES).length };
for (const era of ERAS) {
  const t0 = performance.now();
  const sim = world(era);
  const civs = [...sim.w.civs.values()];
  const baseAtlas = new Atlas();
  const baseVs = enumerate(sim, baseAtlas, false);
  const baseCount = (baseAtlas as any).tinted.size as number;
  const headAtlas = new Atlas();
  const headVs = enumerate(sim, headAtlas, true);
  const headCount = (headAtlas as any).tinted.size as number;
  const headGroupVs = headVs.filter((v) => v.group && v.group !== 'wild' && isBuildingSprite(v.id));
  if (baseVs.length !== baseCount || headVs.length !== headCount) throw new Error(`variant list ${baseVs.length}/${baseCount} ${headVs.length}/${headCount} disagrees with the atlas key count`);
  out[`era${era}`] = {
    worldMs: Math.round(performance.now() - t0),
    year: sim.year,
    civs: civs.length,
    buildings: sim.w.map.bld.reduce((a: number, b: number) => a + (b ? 1 : 0), 0),
    groupsPresent: [...new Set(headVs.map((v) => v.group))],
    baseVariants: baseCount,
    headVariants: headCount,
    headGroupVariants: headGroupVs.length,
    rasterBase: rasterCost(baseVs),
    rasterHeadGroupOnly: rasterCost(headGroupVs),
    glBase: glPages(baseVs, true),
    glHead: glPages(headVs, true),
  };
  console.log(JSON.stringify({ era, ...(out[`era${era}`] as object) }));
}
console.log(JSON.stringify(out, null, 2));
