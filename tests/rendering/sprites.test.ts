import { describe, it, expect } from 'vitest';
import { ALL_SPRITES, SPRITE_SHEETS } from '../../src/rendering/art/index';
import { PALETTE, teamShades } from '../../src/rendering/art/palette';
import { validateSheet } from '../../src/rendering/art/types';
import { rasterizeSprite, opaquePixels } from '../../src/rendering/art/raster';
import {
  BuildingSpriteIndex,
  HOUSING_STYLES,
  HOUSING_STYLE_MIN_TIER,
  SPORTS_VENUES,
  airportSprite,
  athleteSprite,
  characterSprite,
  eraVenueSprite,
  housingStyleForEthos,
  portSprite,
  soldierSprite,
  sportsVenueSprite,
  vehicleSprite,
  type Job,
  type TransportMode,
} from '../../src/rendering/art/select';
import { BUILDING_SPRITES } from '../../src/rendering/art/buildings';
import { HOUSING_VARIANT_SPRITES } from '../../src/rendering/art/buildings_housing';
import { BUILDING_VENUE_SPRITES } from '../../src/rendering/art/buildings_venues';
import { ERA_VEHICLE_SPRITES } from '../../src/rendering/art/vehicles_era';
import { CHARACTER_SPRITES } from '../../src/rendering/art/characters';

const ids = Object.keys(ALL_SPRITES);

describe('sprite atlas registry', () => {
  it('validates against the palette (row lengths, frame heights, keys)', () => {
    expect(validateSheet(ALL_SPRITES, PALETTE)).toEqual([]);
  });

  it('has no id defined in two sheets (a later sheet would silently override)', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const [sheet, sprites] of Object.entries(SPRITE_SHEETS))
      for (const id of Object.keys(sprites)) {
        if (seen.has(id)) dupes.push(`${id} in ${seen.get(id)} and ${sheet}`);
        seen.set(id, sheet);
      }
    expect(dupes).toEqual([]);
    expect(seen.size).toBe(ids.length);
  });

  it('every registered sprite rasterizes every frame with non-empty pixels', () => {
    const empty: string[] = [];
    for (const id of ids) {
      const def = ALL_SPRITES[id];
      const img = rasterizeSprite(def);
      expect(img.width).toBe(def.w * def.frames.length);
      expect(img.height).toBe(def.h);
      for (let f = 0; f < def.frames.length; f++) if (opaquePixels(img, def, f) === 0) empty.push(`${id}[${f}]`);
    }
    expect(empty).toEqual([]);
  });

  it('team-colour slots take the civilization colour when tinted', () => {
    const team = teamShades('#2266dd');
    for (const id of ids) {
      const def = ALL_SPRITES[id];
      const usesTeam = def.frames.some((fr) => fr.some((r) => /[TUV]/.test(r)));
      if (!usesTeam) continue;
      const plain = rasterizeSprite(def);
      const tinted = rasterizeSprite(def, team);
      expect(Buffer.from(tinted.data).equals(Buffer.from(plain.data)), id).toBe(false);
    }
  });

  it('includes the new families with the expected sizes and animation frames', () => {
    const venues = Object.keys(BUILDING_VENUE_SPRITES);
    expect(venues.filter((k) => k.startsWith('bld.sport.')).length).toBeGreaterThanOrEqual(8);
    expect(venues.filter((k) => k.startsWith('bld.port.')).length).toBe(5);
    expect(venues.filter((k) => k.startsWith('bld.air.')).length).toBe(5);
    for (const [id, def] of Object.entries(BUILDING_VENUE_SPRITES)) {
      // a 2x2 venue fills its 16 px footprint; single-tile ones stay within ~one tile of width
      if (def.fw === 2) expect(def.w, id).toBe(16);
      else expect(def.w, id).toBeLessThanOrEqual(10);
    }
    for (const [id, def] of Object.entries(ERA_VEHICLE_SPRITES)) {
      expect(def.frames.length, id).toBeGreaterThanOrEqual(2);
      expect(def.frames.length, id).toBeLessThanOrEqual(4);
    }
    for (const [id, def] of Object.entries(CHARACTER_SPRITES)) {
      expect(def.frames.length, id).toBe(4);
      expect(def.w, id).toBeLessThanOrEqual(8);
      expect(def.h, id).toBe(9);
      // the walk cycle really moves: stride frames differ from the standing frames
      expect(def.frames[1].join(''), id).not.toBe(def.frames[0].join(''));
      expect(def.frames[3].join(''), id).not.toBe(def.frames[1].join(''));
    }
  });

  it('housing variants and style sets extend existing residential districts at tiers that have a base sprite', () => {
    for (const id of Object.keys(HOUSING_VARIANT_SPRITES)) {
      const m = /^bld\.([A-Z_]+)\.(?:(\d)[b-z]|(atomic|eco)\.\d+)$/.exec(id);
      expect(m, id).not.toBeNull();
      if (m![2] !== undefined) expect(BUILDING_SPRITES[`bld.${m![1]}.${m![2]}`], id).toBeDefined();
    }
  });
});

describe('building sprite index (variants and ethos styles)', () => {
  const index = new BuildingSpriteIndex(ids);
  const residential = ['HUT', 'HOUSE', 'TOWNHOUSE', 'TENEMENT', 'APARTMENT', 'SUBURB', 'TOWER', 'ARCOLOGY'];

  it('falls back to the nearest tier at or below, else the lowest', () => {
    expect(index.resolve('HOUSE', 9)).toBe('bld.HOUSE.4');
    expect(index.resolve('HOUSE', 0)).toBe('bld.HOUSE.1');
    expect(index.resolve('TOWER', 6)).toBe('bld.TOWER.6');
    expect(index.resolve('NOT_A_BUILDING', 3)).toBeUndefined();
  });

  it('keeps the original two-look behaviour where only a b variant exists (even hash = base, odd = b)', () => {
    // FARM has no variants: always the base
    for (let h = 0; h < 6; h++) expect(index.resolve('FARM', 1, h)).toBe('bld.FARM.1');
    const two = new BuildingSpriteIndex(['bld.X.1', 'bld.X.1b', 'bld.X.3']);
    for (let h = 0; h < 6; h++) expect(two.resolve('X', 2, h)).toBe(h % 2 ? 'bld.X.1b' : 'bld.X.1');
    expect(two.resolve('X', 5, 1)).toBe('bld.X.3');
  });

  it('gives every residential district and tier at least three looks, all reachable by hash', () => {
    for (const key of residential) {
      if (key === 'CAMP') continue;
      for (const t of index.tiers(key)) {
        const looks = index.looks(key, t);
        expect(looks.length, `${key}.${t}`).toBeGreaterThanOrEqual(key === 'ARCOLOGY' ? 2 : 3);
        const got = new Set<string>();
        for (let h = 0; h < 64; h++) got.add(index.resolve(key, t, h)!);
        expect([...got].sort()).toEqual([...looks].sort());
        for (const id of looks) expect(ALL_SPRITES[id], id).toBeDefined();
      }
    }
  });

  it('is deterministic per tile hash', () => {
    for (let h = 0; h < 50; h++) expect(index.resolve('APARTMENT', 6, h)).toBe(index.resolve('APARTMENT', 6, h));
  });

  it('applies ethos style sets only from the modern tier and only where the style has sprites', () => {
    for (const style of HOUSING_STYLES) {
      const min = HOUSING_STYLE_MIN_TIER[style];
      for (const key of ['HOUSE', 'TOWNHOUSE', 'APARTMENT', 'SUBURB', 'TOWER', 'ARCOLOGY']) {
        const set = index.styled(key, style);
        expect(set.length, `${key} ${style}`).toBeGreaterThan(0);
        for (let h = 0; h < 8; h++) {
          expect(set).toContain(index.resolve(key, min, h, style));
          expect(set).not.toContain(index.resolve(key, min - 1, h, style));
        }
      }
      // no style set for tenements: the era look stays
      expect(index.resolve('TENEMENT', 7, 0, style)).toBe('bld.TENEMENT.5');
    }
  });

  it('maps ethos names to housing styles', () => {
    expect(housingStyleForEthos('retro-futurist')).toBe('atomic');
    expect(housingStyleForEthos('Retro Futurism')).toBe('atomic');
    expect(housingStyleForEthos('ecological')).toBe('eco');
    expect(housingStyleForEthos('militarist')).toBeUndefined();
    expect(housingStyleForEthos(undefined)).toBeUndefined();
  });
});

describe('selection helpers return registered sprites', () => {
  const has = (id: string | undefined) => id === undefined || id in ALL_SPRITES;

  it('venues, athletes, ports and airports', () => {
    for (const v of SPORTS_VENUES) {
      expect(ALL_SPRITES[v.id], v.id).toBeDefined();
      expect(ALL_SPRITES[v.id].fw, v.id).toBe(2);
      expect(ALL_SPRITES[v.athlete], v.athlete).toBeDefined();
      expect(sportsVenueSprite(v.sport)).toBe(v.id);
      expect(has(athleteSprite(v.sport))).toBe(true);
    }
    for (let t = 0; t <= 7; t++)
      for (let h = 0; h < 6; h++) {
        expect(has(eraVenueSprite(t, h))).toBe(true);
        expect(SPORTS_VENUES.find((v) => v.id === eraVenueSprite(t, h))!.minTier).toBeLessThanOrEqual(Math.max(1, t));
        for (let s = 0; s <= 7; s++) {
          expect(has(portSprite(t, s))).toBe(true);
          for (let a = 0; a <= 3; a++) expect(has(airportSprite(a, t, s, h))).toBe(true);
        }
      }
    expect(portSprite(0)).toBe('bld.port.jetty');
    expect(portSprite(4)).toBe('bld.port.sail_harbour');
    expect(portSprite(5)).toBe('bld.port.steam');
    expect(portSprite(6)).toBe('bld.port.container');
    expect(portSprite(7, 0)).toBe('bld.port.container');
    expect(portSprite(7, 1)).toBe('bld.port.sea_launch');
    expect(airportSprite(0, 6)).toBeUndefined();
    expect(airportSprite(1, 5)).toBe('bld.air.airfield');
    expect(airportSprite(2, 6)).toBe('bld.air.regional');
    expect(airportSprite(3, 6)).toBe('bld.air.international');
    expect(airportSprite(3, 7, 0)).toBe('bld.air.vertiport');
  });

  it('vehicles for every mode, tier and capability', () => {
    const modes: TransportMode[] = ['road', 'rail', 'water', 'air'];
    for (const mode of modes)
      for (let t = 0; t <= 7; t++)
        for (let c = 0; c <= 7; c++)
          for (let h = 0; h < 8; h++) {
            const caps = { roadTier: c, railTier: c, navalTier: c, airTier: Math.min(3, c), spaceTier: c };
            expect(has(vehicleSprite(mode, caps, t, h)), `${mode} t${t} c${c}`).toBe(true);
            expect(has(vehicleSprite(mode, caps, t, h, 'atomic'))).toBe(true);
          }
    const none = { roadTier: 0, railTier: 0, navalTier: 0, airTier: 0, spaceTier: 0 };
    expect(vehicleSprite('rail', none, 5)).toBeUndefined();
    expect(vehicleSprite('air', none, 5)).toBeUndefined();
    expect(vehicleSprite('road', none, 6, 0, 'atomic')).toBe('veh.car_atomic');
  });

  it('people for every job and tier, soldiers for every land tier', () => {
    const jobs: Job[] = ['farmer', 'miner', 'smith', 'merchant', 'scholar', 'priest', 'sailor', 'pilot', 'astronaut', 'robot', 'walker'];
    for (const j of jobs) for (let t = 0; t <= 7; t++) for (let h = 0; h < 6; h++) expect(has(characterSprite(j, t, h)), `${j} ${t}`).toBe(true);
    const seen = new Set<string>();
    for (let lt = 0; lt <= 12; lt++) {
      const id = soldierSprite(lt);
      expect(has(id)).toBe(true);
      seen.add(id);
    }
    expect(seen.size).toBe(5);
    expect(soldierSprite(0)).toBe('char.soldier_spear');
    expect(soldierSprite(12)).toBe('char.soldier_power_armour');
  });
});

// ---------------------------------------------------------------- round 6: close-up city lots
import { composeBlock, type BlockContext, type SizeBand, type NeighbourKind } from '../../src/rendering/cityBlocks';
import { B, BUILDING_KEY_BY_ID } from '../../src/civilizations/buildingTypes';
import { BUILDINGS } from '../../src/civilizations/buildings';
import type { EthosKey } from '../../src/civilizations/ethos';

/** Every lot sprite the composer can ask for, over every detail district, era, size band and ethos. */
function requestedLotSprites(): Set<string> {
  const ids = new Set<string>();
  const nbs: NeighbourKind[][] = [Array(8).fill('built'), Array(8).fill('open')];
  const ethoses: (EthosKey | undefined)[] = [undefined, 'mercantile', 'egalitarian', 'militarist', 'theocratic', 'technocratic', 'artistic', 'ecological'];
  for (let b = 1; b < BUILDINGS.length; b++) {
    const cat = BUILDINGS[b].category;
    if (!(['residential', 'commerce', 'civic', 'industry', 'energy'].includes(cat) || b === B.PARK)) continue;
    if (BUILDING_KEY_BY_ID[b] === undefined) continue;
    for (let tier = 0; tier <= 7; tier++)
      for (const band of ['village', 'metropolis'] as SizeBand[])
        for (const ethos of ethoses)
          for (const nb of nbs)
            for (let h = 0; h < 24; h++) {
              const c: BlockContext = { b, tier, band, ethos, nb, road: 0, h: h * 2654435761 >>> 0 };
              for (const l of composeBlock(c).lots) ids.add(l.sprite);
            }
  }
  return ids;
}
const LOT_PROPS = ['lot.tree.0', 'lot.tree.1', 'lot.tree.2', 'lot.fence.h', 'lot.fence.v', 'lot.hedge.h', 'lot.hedge.v', 'lot.pool.0', 'lot.car.h.0', 'lot.car.h.1', 'lot.car.h.2', 'lot.car.v.0', 'lot.car.v.1', 'lot.car.v.2', 'lot.bench.0', 'lot.lamp.0', 'lot.fountain.0'];

describe('close-up city lot sprites', () => {
  const requested = requestedLotSprites();
  it('every lot sprite the composer can request exists, and every street prop exists', () => {
    const missing = [...requested, ...LOT_PROPS].filter((id) => !ALL_SPRITES[id]);
    expect(missing).toEqual([]);
  });
  it('lot sprites fit their scale: houses 8–12 px wide, towers at most 28 px, nothing over 30×30', () => {
    // faced ids (lot.<kind>.<band>.<v>.front|back) are the hand-drawn close-zoom homes (art part 1): drawn 1:1 at close
    // zoom, so they are checked by the closeArt registry lint with their own limits, not by this detail-scale rule
    for (const id of Object.keys(ALL_SPRITES).filter((k) => k.startsWith('lot.') && !/\.(front|back)$/.test(k))) {
      const d = ALL_SPRITES[id];
      expect(d.w, id).toBeLessThanOrEqual(30);
      expect(d.h, id).toBeLessThanOrEqual(30);
      if (id.startsWith('lot.house.')) { expect(d.w, id).toBeGreaterThanOrEqual(8); expect(d.w, id).toBeLessThanOrEqual(12); }
      if (id.startsWith('lot.tower.')) expect(d.w, id).toBeLessThanOrEqual(28);
    }
  });
  it('lot sprites use the nation colour only as an accent (at most 15% of opaque pixels)', () => {
    for (const id of Object.keys(ALL_SPRITES).filter((k) => k.startsWith('lot.'))) {
      let team = 0, opaque = 0;
      for (const row of ALL_SPRITES[id].frames[0]) for (const ch of row) { if (ch === '.') continue; opaque++; if ('TUV'.includes(ch)) team++; }
      expect(team / Math.max(1, opaque), id).toBeLessThanOrEqual(0.15);
    }
  });
});

// ---- Style pass layer 1b, slice 1 (housing): hand shading per sprite, and the contact band
import { RAMPS, SHADOW_SOFT_KEY as SOFT_KEY, outlineKeys as outlineSet } from '../../src/rendering/art/palette';
/** The hard 2 px key of layers 1b-1 to 1b-3, removed in slice 4: no sprite may use it (it is not a palette key). */
const HARD_KEY = 'Ω';
import { HOUSING_SPECS } from '../../src/rendering/art/close_housing';
import type { SpriteDef as Def } from '../../src/rendering/art/types';

const HOUSING_RE = /^(lot\.(hut|house|rowhouse|apartment|tower)\.[abcd]\.\d+\.(front|back)|bld32\.ARCOLOGY\.7\.(front|back))$/;
const housing = ids.filter((id) => HOUSING_RE.test(id));
const isShadowCell = (c: string) => c === HARD_KEY || c === SOFT_KEY;
const isBodyCell = (c: string) => c !== '.' && !isShadowCell(c);

/** The material and shade of a palette key: the first ramp (RAMPS order) that holds its colour. Null for keys in no ramp. */
function materialOf(key: string): { name: string; i: number } | null {
  if (isShadowCell(key)) return null;
  const hex = PALETTE[key]?.toLowerCase();
  if (!hex) return null;
  for (const [name, ramp] of Object.entries(RAMPS)) {
    const i = ramp.indexOf(hex);
    if (i >= 0) return { name, i };
  }
  return null;
}

type Spec = { e?: string; o?: string; m: string; hi: string; deep: string; recess?: string };
const hexOf = (key: string) => String(PALETTE[key] ?? '').toLowerCase();

/**
 * The declared steps of one wall or roof spec (ruling d: the face colour is the spec's own m). Every step is found in the
 * palette ramp that holds m: hi is one step above m, deep and recess one below, the outline (e or o) is step 0 (the darkest)
 * and m - 1 is not the outline. Returns the failures, each naming the spec.
 */
function specProblems(name: string, s: Spec): string[] {
  const outlineKey = s.e ?? s.o!;
  const ramp = Object.values(RAMPS).find((r) => r.includes(hexOf(s.m)));
  if (!ramp) return [`${name}: declared m ${s.m} is in no ramp`];
  const step = (key: string) => ramp.indexOf(hexOf(key));
  const i = step(s.m);
  const out: string[] = [];
  if (step(outlineKey) !== 0) out.push(`${name}: outline ${outlineKey} is step ${step(outlineKey)}, not the darkest (0)`);
  if (i < 2) out.push(`${name}: m ${s.m} is step ${i}, so m minus one is the outline`);
  if (step(s.hi) !== i + 1) out.push(`${name}: hi ${s.hi} is step ${step(s.hi)}, not m+1 (${i + 1})`);
  if (step(s.deep) !== i - 1) out.push(`${name}: deep ${s.deep} is step ${step(s.deep)}, not m-1 (${i - 1})`);
  if (s.recess !== undefined && step(s.recess) !== i - 1) out.push(`${name}: recess ${s.recess} is step ${step(s.recess)}, not m-1 (${i - 1})`);
  return out;
}

/** The housing wall and roof specs (slice 1). */
const HOUSING_POOL = [...Object.entries(HOUSING_SPECS.mats), ...Object.entries(HOUSING_SPECS.roofs)] as [string, Spec][];

/** The wall and roof specs a sprite is built from: those whose outline, hi and deep keys all appear in its frame 0. */
function specsIn(def: Def, pool: [string, Spec][] = HOUSING_POOL): [string, Spec][] {
  const present = new Set(def.frames[0].join(''));
  return pool.filter(([, s]) => present.has(s.e ?? s.o!) && present.has(s.hi) && present.has(s.deep));
}

/** The pixel problems of one sprite against each spec it is built from: m painted, hi on a top-left edge, deep on a bottom-right edge. */
function paintProblems(id: string, def: Def, pool: [string, Spec][] = HOUSING_POOL, mayLackM = false): string[] {
  const rows = def.frames[0];
  const cell = (y: number, x: number) => (y >= 0 && y < rows.length ? rows[y][x] ?? '.' : '.');
  const out: string[] = [];
  for (const [name, s] of specsIn(def, pool)) {
    let lit = false, dark = false;
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      const c = rows[y][x];
      // a top-left facing edge: the up or left neighbour is a different key (the silhouette or another material)
      if (c === s.hi && (cell(y - 1, x) !== c || cell(y, x - 1) !== c)) lit = true;
      // a bottom-right facing edge: the down or right neighbour is a different key
      if (c === s.deep && (cell(y + 1, x) !== c || cell(y, x + 1) !== c)) dark = true;
    }
    // civic only (mayLackM): m may be absent when every run of it is two cells, since the run convention turns both into lit and shade
    if (!rows.join('').includes(s.m) && !(mayLackM && lit && dark)) out.push(`${id}: ${name} does not paint its declared m ${s.m}`);
    if (!lit) out.push(`${id}: ${name} paints no hi ${s.hi} on a top-left facing edge`);
    if (!dark) out.push(`${id}: ${name} paints no deep ${s.deep} on a bottom-right facing edge`);
  }
  return out;
}

/**
 * The contact band: the lowest body row is the outline (the plinth) and the body row above it is the contact row. The face of
 * that row is the material holding most of its non-outline cells (the arcology's concrete plinth is not its glass tower). At
 * least half of the row's body cells must be the darkest two non-outline shades of that face (shades 1 and 2). Outline cells
 * count in the denominator only, so the outline alone cannot pass.
 */
function contactProblems(id: string, def: Def): { problems: string[]; cells: number } {
  const rows = def.frames[0];
  const outline = outlineSet();
  const bodyRows = rows.map((r, y) => ({ y, n: [...r].filter(isBodyCell).length })).filter((r) => r.n > 0);
  const bottom = bodyRows[bodyRows.length - 1];
  const contact = bodyRows[bodyRows.length - 2];
  const problems: string[] = [];
  if (!contact) return { problems: [`${id}: no contact row`], cells: 0 };
  if ([...rows[bottom.y]].some((c) => isBodyCell(c) && !outline.has(c))) problems.push(`${id}: the bottom body row is not outline`);
  const cells = [...rows[contact.y]].filter(isBodyCell);
  const counts = new Map<string, number>();
  for (const c of cells) {
    const m = materialOf(c);
    if (m && !outline.has(c)) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1])[0];
  if (!top) return { problems: [`${id}: the contact row has no material face`], cells: cells.length };
  const band = cells.filter((c) => {
    const m = materialOf(c);
    return !!m && m.name === top[0] && (m.i === 1 || m.i === 2);
  }).length;
  if (band / cells.length < 0.5) problems.push(`${id}: contact band ${band}/${cells.length} cells in the darkest two shades (need 50%)`);
  return { problems, cells: cells.length };
}

describe('housing: hand shading, the see-through cast and the contact band (style pass layer 1b, slice 1)', () => {
  it('finds the 70 housing sprites', () => {
    expect(housing.length).toBe(70);
  });
  it('every housing spec has its declared steps: hi one above m, deep and recess one below, the outline the darkest', () => {
    const specs = [...Object.entries(HOUSING_SPECS.mats), ...Object.entries(HOUSING_SPECS.roofs)] as [string, Spec][];
    expect(specs.length).toBeGreaterThan(0); // non-vacuous
    const problems = specs.flatMap(([name, s]) => specProblems(name, s));
    expect(problems).toEqual([]);
  });
  it('every housing sprite paints the declared m of each spec it uses, with hi on a top-left edge and deep on a bottom-right edge', () => {
    const problems: string[] = [];
    let inspected = 0, withSpec = 0;
    for (const id of housing) {
      inspected++;
      const def = (ALL_SPRITES as Record<string, Def>)[id];
      if (specsIn(def).length > 0) withSpec++;
      problems.push(...paintProblems(id, def));
    }
    expect(inspected).toBe(70); // non-vacuous: every sprite was inspected
    expect(withSpec).toBe(70); // non-vacuous: every sprite matched at least one spec
    expect(problems).toEqual([]);
  });
  it('housing keeps its strict m check: a housing sprite with no m cell is reported even when its hi and deep edges are present', () => {
    // a synthetic two-row sprite: hi on a top-left edge, deep on a bottom-right edge, and no m cell (the civic exception must not reach housing)
    const [name, s] = HOUSING_POOL.find(([, t]) => t.e === undefined && ![t.o, t.hi, t.deep].includes(t.m)) as [string, Spec];
    const def = { frames: [[s.o! + s.hi + s.hi, s.deep + s.deep + s.o!]] } as unknown as Def;
    expect(paintProblems('synthetic', def, [[name, s]])).toContain(`synthetic: ${name} does not paint its declared m ${s.m}`);
  });
  it('every housing sprite has a contact band: at least half its body cells above the plinth are the darkest two shades', () => {
    const problems: string[] = [];
    let measured = 0;
    for (const id of housing) {
      const r = contactProblems(id, (ALL_SPRITES as Record<string, Def>)[id]);
      if (r.cells > 0) measured++;
      problems.push(...r.problems);
    }
    expect(measured).toBe(70); // non-vacuous: every sprite had a contact row with body cells
    expect(problems).toEqual([]);
  });
});

// ---- Style pass layer 1b, slice 2 (civic and commerce): hand shading per face, the soft cast and the contact band
import { CIVIC_SPECS, CLOSE_CIVIC_SPRITES, PRE_REVEAL } from '../../src/rendering/art/close_civic';

const CIVIC_POOL = Object.entries(CIVIC_SPECS.mats).map(([n, mt]) => [n, { o: mt.o, m: mt.w, hi: mt.l, deep: mt.d }] as [string, Spec]);
const CIVIC = Object.keys(CLOSE_CIVIC_SPRITES).sort();
const CIVIC_FRAME0 = (id: string) => ((ALL_SPRITES as Record<string, Def>)[id].frames[0]).join('');

describe('civic: hand shading, the see-through cast and the contact band (style pass layer 1b, slice 2)', () => {
  it('finds every civic and commerce sprite (146 ids, both facings)', () => {
    expect(CIVIC.length).toBe(146);
    expect(CIVIC.every((id) => id in ALL_SPRITES)).toBe(true);
  });
  it('every civic material spec has its declared steps: hi one above w, deep one below, the outline the darkest', () => {
    expect(CIVIC_POOL.length).toBe(9); // non-vacuous
    const problems = CIVIC_POOL.flatMap(([name, s]) => specProblems(name, s));
    expect(problems).toEqual([]);
  });
  it('every civic sprite paints the declared w of each spec it uses, with hi on a top-left edge and deep on a bottom-right edge', () => {
    const problems: string[] = [];
    let withSpec = 0;
    for (const id of CIVIC) {
      const def = (ALL_SPRITES as Record<string, Def>)[id];
      if (specsIn(def, CIVIC_POOL).length > 0) withSpec++;
      problems.push(...paintProblems(id, def, CIVIC_POOL, true));
    }
    expect(withSpec).toBe(CIVIC.length); // non-vacuous: every sprite matched at least one spec
    expect(problems).toEqual([]);
  });
  it('every civic sprite has a contact band: at least half its body cells above the plinth are the darkest two shades', () => {
    const problems: string[] = [];
    let measured = 0;
    for (const id of CIVIC) {
      const r = contactProblems(id, (ALL_SPRITES as Record<string, Def>)[id]);
      if (r.cells > 0) measured++;
      problems.push(...r.problems);
    }
    expect(measured).toBe(CIVIC.length); // non-vacuous
    expect(problems).toEqual([]);
  });
  it('every civic sprite uses the soft cast and none uses the hard key (count guard: all 146)', () => {
    const soft = CIVIC.filter((id) => CIVIC_FRAME0(id).includes(SOFT_KEY));
    const hard = CIVIC.filter((id) => CIVIC_FRAME0(id).includes(HARD_KEY));
    expect(soft.length).toBe(CIVIC.length);
    expect(hard).toEqual([]);
  });
});


// ---- Fix round 1 (civic): per-band painting, unshaded runs, and the eave highlight
const CIVIC_W = new Set(CIVIC_POOL.map(([, s]) => s.m));
const CIVIC_HI = new Map(CIVIC_POOL.map(([, s]) => [s.m, s.hi] as [string, string]));
const CIVIC_OUTLINE = new Set(CIVIC_POOL.map(([, s]) => s.o!));
/** The wall keys that are no other material's lit step (see close_civic.ts PLAIN_W). */
const CIVIC_LIT_KEYS = new Set(Object.values(CIVIC_SPECS.mats).map((mt) => mt.l));
const CIVIC_PLAIN_W = new Set([...CIVIC_W].filter((k) => !CIVIC_LIT_KEYS.has(k)));
/** The material (w, l, d) of each unambiguous civic key: a segment of one material is checked as a whole. */
const CIVIC_MAT = new Map<string, string>();
const WALL_KEYS = new Set(Object.values(CIVIC_SPECS.mats).flatMap((mt) => [mt.w, mt.l, mt.d!]));
const GLASS_GLYPHS = new Set(Object.values(CIVIC_SPECS.mats).map((mt) => mt.g).filter((g) => !WALL_KEYS.has(g))); // a window glyph that is no wall key is not a wall
for (const [, s] of CIVIC_POOL) for (const k of [s.m, s.hi, s.deep]) if (!GLASS_GLYPHS.has(k)) CIVIC_MAT.set(k, `${s.m}${s.hi}${s.deep}`);

/** The civic-specific pixel problems of one frame: every wall or roof segment of two or more cells has a lit and a shade cell. */
function unshadedRuns(id: string, rows: string[]): string[] {
  const out: string[] = [];
  // the plinth's contact row is dark by design (contactProblems measures it), so it is not a lit-and-shade run
  const body = rows.map((r, y) => ({ y, n: [...r].filter(isBodyCell).length })).filter((r) => r.n > 0);
  const contact = body.length >= 2 ? body[body.length - 2].y : -1;
  rows.forEach((r, y) => {
    if (y === contact) return;
    let x = 0;
    while (x < r.length) {
      const t = CIVIC_MAT.get(r[x]);
      if (!t) { x++; continue; }
      let e = x;
      while (e + 1 < r.length && CIVIC_MAT.get(r[e + 1]) === t) e++;
      const seg = r.slice(x, e + 1);
      const [, l, d] = t;
      // a segment is checked as one material's run: its lit and shade keys must both appear in it
      const lacks = (k: string) => !seg.includes(k);
      if (seg.length >= 2 && (lacks(l) || lacks(d))) out.push(`${id}: row ${y} cols ${x}-${e} (${t}) has no ${!seg.includes(l) ? 'lit' : 'shade'} cell`);
      x = e + 1;
    }
  });
  return out;
}

/** Every top edge of a civic wall or roof (a w cell under an outline cell) sits in a row that paints the eave highlight (its hi). */
function eaveProblems(id: string, rows: string[]): string[] {
  const out: string[] = [];
  const at = (y: number, x: number) => (y >= 0 && y < rows.length ? rows[y][x] ?? '.' : '.');
  rows.forEach((r, y) => {
    const tops = [...r].map((c, x) => ({ c, x })).filter(({ c, x }) => CIVIC_PLAIN_W.has(c) && CIVIC_OUTLINE.has(at(y - 1, x)));
    if (tops.length === 0) return;
    const hi = new Set(tops.map(({ c }) => CIVIC_HI.get(c)));
    if (![...hi].some((k) => k !== undefined && r.includes(k!))) out.push(`${id}: row ${y} has a wall or roof top edge with no eave highlight`);
  });
  return out;
}

describe('civic: per-band painting, shaded runs and the eave highlight (style pass fix round 1)', () => {
  it('every civic face paints each spec per band (a roof band and a wall band each carry the declared w, hi and deep)', () => {
    const problems: string[] = [];
    let bands = 0;
    const checkedSpecs = new Set<string>();
    for (const id of CIVIC) {
      const rows = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      for (const [name, s] of CIVIC_POOL) {
        checkedSpecs.add(name);
        // a band: a maximal run of consecutive rows that paint this spec's w
        const has = rows.map((r) => r.includes(s.m));
        for (let y = 0; y < rows.length; y++) {
          if (!has[y] || (y > 0 && has[y - 1])) continue;
          let e = y;
          while (e + 1 < rows.length && has[e + 1]) e++;
          bands++;
          const band = rows.slice(y, e + 1);
          // the band must carry the spec's own w, hi and deep (no skipping a spec whose keys are missing from the band)
          const cells = band.join('');
          // a one-cell sliver cannot carry both lit and shade: only a band with a run of two or more cells is a face
          const keys = [s.m, s.hi, s.deep];
          const face = band.some((r) => { let n = 0; for (const c of r) { n = keys.includes(c) ? n + 1 : 0; if (n >= 2) return true; } return false; });
          if (face) for (const k of [s.hi, s.deep]) if (!cells.includes(k)) problems.push(`${id} rows ${y}-${e}: ${name} band lacks ${k}`);
          problems.push(...paintProblems(`${id}#${y}-${e}`, { ...ALL_SPRITES[id], frames: [band] } as Def, [[name, s]], true));
          y = e;
        }
      }
    }
    expect(bands).toBeGreaterThan(100); // non-vacuous: many bands across the civic faces
    expect(checkedSpecs.size).toBe(CIVIC_POOL.length); // every spec was checked
    expect(problems).toEqual([]);
  });
  it('every civic wall or roof segment of two or more cells has a lit and a shade cell (no unshaded wall run)', () => {
    const problems = CIVIC.flatMap((id) => unshadedRuns(id, ((ALL_SPRITES as Record<string, Def>)[id]).frames[0]));
    expect(problems).toEqual([]);
  });
  it('every civic wall or roof top edge paints the eave highlight (hi) in its row', () => {
    const problems = CIVIC.flatMap((id) => eaveProblems(id, ((ALL_SPRITES as Record<string, Def>)[id]).frames[0]));
    expect(problems).toEqual([]);
  });
});
describe('civic: entrance height is kept (fix round 1)', () => {
  // the entrance keeps its full height above the sill (the foot's contact row is not part of it)
  const rowsWith = (id: string, key: string, face = 'front') =>
    ((ALL_SPRITES as Record<string, Def>)[`${id}.${face}`]).frames[0].filter((r) => r.includes(key)).length;
  it('fire bays keep 4 rows, a library door 2, a tier 3 temple door 3', () => {
    expect(rowsWith('bld32.FIRE_STATION.5', 'n')).toBe(4);
    expect(rowsWith('bld32.LIBRARY.2', 'g')).toBe(2);
    expect(rowsWith('bld32.TEMPLE.3', 'r')).toBe(3);
  });
});

// ---- Fix round 1b (civic): one material per key, and window reveals
describe('civic: one material per key, and window reveals (style pass fix round 1b)', () => {
  it('no civic key is two materials (each wall, lit and shade key names one material)', () => {
    const roles = new Map<string, Set<string>>();
    for (const mt of Object.values(CIVIC_SPECS.mats)) for (const k of [mt.w, mt.l, mt.d!]) {
      if (!roles.has(k)) roles.set(k, new Set());
      roles.get(k)!.add(`${mt.w}${mt.l}${mt.d}`); // the material's triple (LIGHT and STONE share one)
    }
    const shared = [...roles].filter(([, s]) => s.size > 1).map(([k, s]) => `${k} in ${[...s].join(' and ')}`);
    expect(shared).toEqual([]);
  });

  // a window opening: a 4-connected group of window glyphs (glass glyphs that are no wall's w or l key), 2x2 or more by bounding box
  // window keys: every glass glyph and glass wall key, minus the other materials' keys (slate's glass glyph is `ɑ`, its own key)
  const OTHER = new Set(Object.entries(CIVIC_SPECS.mats).filter(([n]) => n !== 'GLASS').flatMap(([, mt]) => [mt.w, mt.l, mt.d!]));
  const G = CIVIC_SPECS.mats.GLASS;
  const WINDOW_GLYPHS = new Set([...Object.values(CIVIC_SPECS.mats).map((mt) => mt.g), G.w, G.l, G.d!].filter((k) => !OTHER.has(k)));
  const RECESS = new Set(Object.entries(CIVIC_SPECS.mats).filter(([n]) => n !== 'GLASS').map(([, mt]) => mt.d!));
  // the wall keys of the non-glass materials: an opening needs one of these beside it (a glass wall is not a host)
  const HOST = new Set(Object.entries(CIVIC_SPECS.mats).filter(([n]) => n !== 'GLASS').flatMap(([, mt]) => [mt.w, mt.l, mt.d!]));
  function openingsTop(rows: string[]): { minX: number; w: number; h: number; top: [number, number][]; host: boolean }[] {
    const seen = new Set<string>(), out: { minX: number; w: number; h: number; top: [number, number][]; host: boolean }[] = [];
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      if (!WINDOW_GLYPHS.has(rows[y][x]) || seen.has(`${x},${y}`)) continue;
      const comp: [number, number][] = [], stack: [number, number][] = [[x, y]];
      seen.add(`${x},${y}`);
      while (stack.length) {
        const [cx, cy] = stack.pop()!;
        comp.push([cx, cy]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (ny < 0 || ny >= rows.length || nx < 0 || nx >= rows[ny].length || seen.has(`${nx},${ny}`) || !WINDOW_GLYPHS.has(rows[ny][nx])) continue;
          seen.add(`${nx},${ny}`);
          stack.push([nx, ny]);
        }
      }
      const minX = Math.min(...comp.map((c) => c[0])), minY = Math.min(...comp.map((c) => c[1]));
      const w = Math.max(...comp.map((c) => c[0])) - minX + 1, h = Math.max(...comp.map((c) => c[1])) - minY + 1;
      if (w < 2 || h < 2) continue;
      const beside = comp.flatMap(([cx, cy]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => rows[cy + dy]?.[cx + dx] ?? '.'));
      out.push({ minX, w, h, top: comp.filter((c) => c[1] === minY), host: beside.some((k) => HOST.has(k)) });
    }
    return out;
  }
  const OPENINGS_ALL = 28; // every 2x2+ opening on the civic faces at cb020cc: 14 hosted and 14 hostless glass panes (probed in fix round 2)
  it('every window opening of 2x2 or more has a recess cell on its top edge (a wall shade, not the glass)', () => {
    // the openings are found on each face before the reveal (PRE_REVEAL); the reveal is checked on the finished frame
    const problems: string[] = [];
    let openings = 0;
    for (const id of CIVIC) {
      const pre = PRE_REVEAL[id];
      expect(pre, id).toBeDefined();
      const fin = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      for (const o of openingsTop(pre)) {
        openings++;
        // a hosted opening takes its host wall's shade; a hostless glass pane takes the glass spec's own recess key (ruling, fix round 2)
        const want = o.host ? RECESS : new Set([G.d!]);
        if (!o.top.some(([x, y]) => want.has(fin[y]?.[x] ?? '.'))) problems.push(`${id}: opening ${o.w}x${o.h} at x${o.minX} has no recess cell on its top edge`);
      }
    }
    expect(openings).toBe(OPENINGS_ALL); // every 2x2+ opening of the civic faces, hosted or not
    expect(problems).toEqual([]);
  });
  it('the slate glass glyph is its own key (not the slate lit step), so slate windows are window openings', () => {
    const slate = CIVIC_SPECS.mats.SLATE;
    expect(slate.g).not.toBe(slate.l);
    expect(WINDOW_GLYPHS.has(slate.g)).toBe(true);
  });
});

// ---- Style pass layer 1b, slice 3 (industry): hand shading per face, the soft cast, the contact band and the window reveal
import { CLOSE_INDUSTRY_SPRITES, INDUSTRY_ENTRANCE } from '../../src/rendering/art/close_industry';

/**
 * Fix round 1 (I4): the contact band per part of the contact row. A part is a run of cells between transparent cells, so a
 * building's foot and a spoil heap beside it are measured on their own bottom edges. Each part's band is the same as
 * contactProblems: at least half its body cells are the darkest two non-outline shades of its top material.
 */
function contactPartProblems(id: string, def: Def): { problems: string[]; parts: number } {
  const rows = def.frames[0];
  const outline = outlineSet();
  const bodyRows = rows.map((r, y) => ({ y, n: [...r].filter(isBodyCell).length })).filter((r) => r.n > 0);
  const bottom = bodyRows[bodyRows.length - 1];
  const contact = bodyRows[bodyRows.length - 2];
  const problems: string[] = [];
  if (!contact) return { problems: [`${id}: no contact row`], parts: 0 };
  if ([...rows[bottom.y]].some((c) => isBodyCell(c) && !outline.has(c))) problems.push(`${id}: the bottom body row is not outline`);
  // parts are split at a gap ('.') and at the cast shadow (the soft shadow key is a gap between two bodies: a heap beside a house)
  const parts = rows[contact.y].split('.').flatMap((p) => p.split(SOFT_KEY)).filter((p) => p.length > 0);
  parts.forEach((part, n) => {
    const cells = [...part].filter(isBodyCell);
    const counts = new Map<string, number>();
    for (const c of cells) {
      const m = materialOf(c);
      if (m && !outline.has(c)) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
    }
    const top = [...counts].sort((a, b) => b[1] - a[1])[0];
    // a part with no face cell (ground, glazing, a door or outline only) has no wall to band: it is not a face part
    if (cells.every((c) => faceMaterial(c) === null)) return;
    if (!top) { problems.push(`${id}: contact part ${n} has no material face`); return; }
    const band = cells.filter((c) => { const m = materialOf(c); return !!m && m.name === top[0] && (m.i === 1 || m.i === 2); }).length;
    if (band / cells.length < 0.5) problems.push(`${id}: contact part ${n} band ${band}/${cells.length} in the darkest two shades (need 50%)`);
  });
  return { problems, parts: parts.length };
}

/** The industry specs: the civic materials industry uses (brick, concrete, stone, timber, slate, pale) and iron (the rock ramp). */
// LIGHT is stone's twin and PALE is civic's stucco (their keys are not industry's); GLASS is never drawn on an industry face
const IND_POOL = [...CIVIC_POOL.filter(([n]) => !['LIGHT', 'PALE', 'GLASS'].includes(n)), ['IRON', { o: '1', m: '3', hi: '4', deep: 'ɡ' }] as [string, Spec], ['OLIVE', { o: 'ʂ', m: 'Y', hi: 'ʄ', deep: 'X' }] as [string, Spec], ['BARN', { o: 'Ā', m: 'Ć', hi: 'ā', deep: 'ć' }] as [string, Spec], ['SNOW', { o: 'Ă', m: 'Ŵ', hi: '7', deep: '5' }] as [string, Spec], ['THATCH', { o: 'Φ', m: 'Ɵ', hi: '+', deep: '&' }] as [string, Spec]];
const IND = Object.keys(CLOSE_INDUSTRY_SPRITES).sort();
const IND_FRAME0 = (id: string) => ((ALL_SPRITES as Record<string, Def>)[id].frames[0]).join('');
const IND_W = new Set(IND_POOL.map(([, s]) => s.m));
const IND_HI = new Map(IND_POOL.map(([, s]) => [s.m, s.hi] as [string, string]));
const IND_OUTLINE = new Set(IND_POOL.map(([, s]) => s.o!));
const IND_LIT_KEYS = new Set(IND_POOL.map(([, s]) => s.hi));
const IND_PLAIN_W = new Set([...IND_W].filter((k) => !IND_LIT_KEYS.has(k)));
const IND_MAT = new Map<string, string>();
const IND_WALL_KEYS = new Set(IND_POOL.flatMap(([, s]) => [s.m, s.hi, s.deep]));
/** The non-glass industry specs: the walls and roofs that can host a window (glass is never a host). */
const IND_HOSTS = IND_POOL.filter(([n]) => n !== 'GLASS');
const IND_GLASS_GLYPHS = new Set(Object.values(CIVIC_SPECS.mats).map((mt) => mt.g).filter((g) => !IND_WALL_KEYS.has(g)));
for (const [, s] of IND_POOL) for (const k of [s.m, s.hi, s.deep]) if (!IND_GLASS_GLYPHS.has(k)) IND_MAT.set(k, `${s.m}${s.hi}${s.deep}`);

describe('industry: hand shading, the see-through cast and the contact band (style pass layer 1b, slice 3)', () => {
  it('finds every industry sprite (136 ids: 68 tiers, two facings)', () => {
    expect(IND.length).toBe(136);
    expect(IND.every((id) => id in ALL_SPRITES)).toBe(true);
  });
  it('every industry material spec has its declared steps: hi one above m, deep one below, the outline the darkest', () => {
    expect(IND_POOL.length).toBe(11); // non-vacuous: brick, concrete, stone, timber, slate, ochre, iron, olive, barn, snow and thatch (fix round 1)
    expect(IND_POOL.flatMap(([name, s]) => specProblems(name, s))).toEqual([]);
  });
  it('every industry sprite paints the declared m of each spec it uses, with hi on a top-left edge and deep on a bottom-right edge', () => {
    const problems: string[] = [];
    let withSpec = 0;
    for (const id of IND) {
      const def = (ALL_SPRITES as Record<string, Def>)[id];
      if (specsIn(def, IND_POOL).length > 0) withSpec++;
      // m may be absent when every run of it is two cells (the run convention turns both into lit and shade), as civic
      problems.push(...paintProblems(id, def, IND_POOL, true));
    }
    expect(withSpec).toBe(IND.length); // non-vacuous
    expect(problems).toEqual([]);
  });
  it('every industry sprite has a contact band: at least half its body cells above the plinth are the darkest two shades, per part of the contact row (fix round 1, I4: a heap is its own part)', () => {
    const problems: string[] = [];
    let measured = 0;
    for (const id of IND) {
      const r = contactPartProblems(id, (ALL_SPRITES as Record<string, Def>)[id]);
      if (r.parts > 0) measured++;
      problems.push(...r.problems);
    }
    expect(measured).toBe(IND.length); // non-vacuous
    expect(problems).toEqual([]);
  });
  it('every industry sprite uses the soft cast and none uses the hard key (count guard: all 136)', () => {
    const soft = IND.filter((id) => IND_FRAME0(id).includes(SOFT_KEY));
    const hard = IND.filter((id) => IND_FRAME0(id).includes(HARD_KEY));
    expect(soft.length).toBe(IND.length);
    expect(hard).toEqual([]);
  });
  it('every industry face paints each spec per band (a band of wall or roof carries its declared m, hi and deep)', () => {
    const problems: string[] = [];
    let bands = 0;
    for (const id of IND) {
      const rows = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      for (const [name, s] of IND_POOL) {
        const has = rows.map((r) => r.includes(s.m));
        for (let y = 0; y < rows.length; y++) {
          if (!has[y] || (y > 0 && has[y - 1])) continue;
          let e = y;
          while (e + 1 < rows.length && has[e + 1]) e++;
          bands++;
          const band = rows.slice(y, e + 1);
          const keys = [s.m, s.hi, s.deep];
          const face = band.some((r) => { let n = 0; for (const c of r) { n = keys.includes(c) ? n + 1 : 0; if (n >= 2) return true; } return false; });
          if (face) for (const k of [s.hi, s.deep]) if (!band.join('').includes(k)) problems.push(`${id} rows ${y}-${e}: ${name} band lacks ${k}`);
          problems.push(...paintProblems(`${id}#${y}-${e}`, { ...ALL_SPRITES[id], frames: [band] } as Def, [[name, s]]));
          y = e;
        }
      }
    }
    expect(bands).toBeGreaterThan(100); // non-vacuous
    expect(problems).toEqual([]);
  });
  it('every industry wall or roof segment of two or more cells has a lit and a shade cell (no unshaded run)', () => {
    const problems: string[] = [];
    for (const id of IND) {
      const rows = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      const body = rows.map((r, y) => ({ y, n: [...r].filter(isBodyCell).length })).filter((r) => r.n > 0);
      const contact = body.length >= 2 ? body[body.length - 2].y : -1;
      rows.forEach((r, y) => {
        if (y === contact) return;
        let x = 0;
        while (x < r.length) {
          const t = IND_MAT.get(r[x]);
          if (!t) { x++; continue; }
          let e = x;
          while (e + 1 < r.length && IND_MAT.get(r[e + 1]) === t) e++;
          const seg = r.slice(x, e + 1);
          const [, l, d] = t;
          if (seg.length >= 2 && (!seg.includes(l) || !seg.includes(d))) problems.push(`${id}: row ${y} cols ${x}-${e} (${t}) has no ${!seg.includes(l) ? 'lit' : 'shade'} cell`);
          x = e + 1;
        }
      });
    }
    expect(problems).toEqual([]);
  });
  it('every industry wall or roof top edge paints the eave highlight (hi) in its row', () => {
    const problems: string[] = [];
    for (const id of IND) {
      const rows = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      const at = (y: number, x: number) => (y >= 0 && y < rows.length ? rows[y][x] ?? '.' : '.');
      rows.forEach((r, y) => {
        const tops = [...r].map((c, x) => ({ c, x })).filter(({ c, x }) => IND_PLAIN_W.has(c) && IND_OUTLINE.has(at(y - 1, x)));
        if (tops.length === 0) return;
        const hi = new Set(tops.map(({ c }) => IND_HI.get(c)));
        if (![...hi].some((k) => k !== undefined && r.includes(k!))) problems.push(`${id}: row ${y} has a wall or roof top edge with no eave highlight`);
      });
    }
    expect(problems).toEqual([]);
  });
  it('no industry key is two materials (each wall, lit and shade key names one material)', () => {
    const roles = new Map<string, Set<string>>();
    for (const [, s] of IND_POOL) for (const k of [s.m, s.hi, s.deep]) {
      if (!roles.has(k)) roles.set(k, new Set());
      roles.get(k)!.add(`${s.m}${s.hi}${s.deep}`);
    }
    const shared = [...roles].filter(([, r]) => r.size > 1).map(([k, r]) => `${k} in ${[...r].join(' and ')}`);
    expect(shared).toEqual([]);
  });
  it('every industry window opening of 2x2 or more has a recess cell on its top edge (the reveal, fix round 1b rule)', () => {
    const problems: string[] = [];
    let openings = 0;
    for (const id of IND) {
      const pre = PRE_REVEAL[id];
      expect(pre, id).toBeDefined();
      const fin = ((ALL_SPRITES as Record<string, Def>)[id]).frames[0];
      for (const o of openingTops(pre)) {
        openings++;
        // a hosted opening takes a host wall's recess (deep) key; a hostless pane takes the glass spec's own recess key
        // (fix round 1 rule) the recess is the host's deep only when darker than the pane (I2), else the industry glass recess 'ă'
        const want = new Set([...(o.host ? o.hostDeeps : []), 'ă']);
        if (!o.top.some(([x, y]) => want.has(fin[y]?.[x] ?? '.'))) problems.push(`${id}: opening ${o.w}x${o.h} at x${o.minX} has no recess cell on its top edge`);
      }
    }
    expect(openings).toBeGreaterThan(0); // non-vacuous: the industry faces have 2x2 windows
    expect(problems).toEqual([]);
  });
});

/** The 2x2+ window openings of one face's rows, and the deep (recess) key of each host wall beside them. */
function openingTops(rows: string[]): { minX: number; w: number; h: number; top: [number, number][]; host: boolean; hostDeeps: string[] }[] {
  const glass = new Set([...Object.values(CIVIC_SPECS.mats).map((mt) => mt.g), CIVIC_SPECS.mats.GLASS.w, CIVIC_SPECS.mats.GLASS.l, CIVIC_SPECS.mats.GLASS.d!, 'ɠ'].filter((k) => !IND_WALL_KEYS.has(k)));
  // a host is a non-glass wall: each of its keys (wall, lit, shade) maps to the shade key the reveal takes
  const deepOf = new Map(IND_HOSTS.flatMap(([, s]) => [s.m, s.hi, s.deep].map((k) => [k, s.deep] as [string, string])));
  const seen = new Set<string>(), out: ReturnType<typeof openingTops> = [];
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    if (!glass.has(rows[y][x]) || seen.has(`${x},${y}`)) continue;
    const comp: [number, number][] = [], stack: [number, number][] = [[x, y]];
    seen.add(`${x},${y}`);
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      comp.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (ny < 0 || ny >= rows.length || nx < 0 || nx >= rows[ny].length || seen.has(`${nx},${ny}`) || !glass.has(rows[ny][nx])) continue;
        seen.add(`${nx},${ny}`);
        stack.push([nx, ny]);
      }
    }
    const minX = Math.min(...comp.map((c) => c[0])), minY = Math.min(...comp.map((c) => c[1]));
    const w = Math.max(...comp.map((c) => c[0])) - minX + 1, h = Math.max(...comp.map((c) => c[1])) - minY + 1;
    if (w < 2 || h < 2) continue;
    const beside = comp.flatMap(([cx, cy]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => rows[cy + dy]?.[cx + dx] ?? '.'));
    const hostDeeps = [...new Set(beside.filter((k) => deepOf.has(k)).map((k) => deepOf.get(k)!))];
    out.push({ minX, w, h, top: comp.filter((c) => c[1] === minY), host: hostDeeps.length > 0, hostDeeps });
  }
  return out;
}

// ---- Fix round 1 (industry, reviewer I1-I4): every face is shaded and has a spec; a reveal is darker than its pane; a face is
// one material; the mine keeps its spoil heap. RED is recorded before the fix (docs/data/round11/art/style/shade-industry/red-fix1-sprites.txt).
const IND_FRAME_ROWS = (id: string): string[] => ((ALL_SPRITES as Record<string, Def>)[id].frames[0]);
const GROUND_RAMPS = new Set(['grass', 'forest', 'waterShallow', 'waterDeep', 'foam', 'alien']); // ground and water, not walls or roofs
const GLAZE_KEYS = new Set(['ɠ', '2']);
const DOOR_KEYS = new Set<string>(Object.values(INDUSTRY_ENTRANCE));
/** Relative luminance (WCAG) of a palette key's colour. */
function luminance(key: string): number {
  const h = PALETTE[key] as string;
  const lin = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
/** A face cell: a non-outline cell of a wall, roof or gable material (not ground, water, a door or glazing). */
function faceMaterial(c: string): string | null {
  const mat = materialOf(c);
  if (!mat || mat.i < 1 || GROUND_RAMPS.has(mat.name) || DOOR_KEYS.has(c) || GLAZE_KEYS.has(c)) return null;
  return mat.name;
}

describe('industry fix round 1: every face has a spec, reveals are darker than the pane, a face is one material, the mine heap', () => {
  it('I1: every industry face key has a spec (no flat wall, roof or gable face), with a non-vacuity guard', () => {
    const specKeys = new Set(IND_POOL.flatMap(([, s]) => [s.o ?? s.e!, s.m, s.hi, s.deep]));
    const flat: string[] = [];
    let faces = 0;
    for (const id of IND) {
      const rows = IND_FRAME_ROWS(id);
      rows.forEach((r, y) => [...r].forEach((c, x) => {
        if (faceMaterial(c) === null) return;
        faces++;
        if (!specKeys.has(c)) flat.push(`${id} (${x},${y}) '${c}' ${faceMaterial(c)}`);
      }));
    }
    expect(faces).toBeGreaterThan(1000); // non-vacuous
    expect(flat.slice(0, 40)).toEqual([]);
  });
  it('I2: every reveal cell of every industry opening is darker than its pane (hosted or hostless)', () => {
    const problems: string[] = [];
    let openings = 0;
    for (const id of IND) {
      const pre = PRE_REVEAL[id];
      const fin = IND_FRAME_ROWS(id);
      for (const o of openingTops(pre)) {
        openings++;
        const cells: [number, number][] = [];
        for (let y = o.top[0][1]; y < o.top[0][1] + o.h; y++) for (let x = o.minX; x < o.minX + o.w; x++) cells.push([x, y]);
        const panes = cells.map(([x, y]) => pre[y]?.[x] ?? '.').filter((k) => IND_GLASS_GLYPHS.has(k) || GLAZE_KEYS.has(k));
        const pane = panes.sort((a, b) => panes.filter((k) => k === b).length - panes.filter((k) => k === a).length)[0];
        if (!pane) { problems.push(`${id}: opening at x${o.minX} has no pane key`); continue; }
        for (const [x, y] of cells) {
          if (!(y === o.top[0][1] || x === o.minX)) continue; // the reveal: the top row and the left column
          const k = fin[y]?.[x] ?? '.';
          if (!(luminance(k) < luminance(pane))) problems.push(`${id}: reveal '${k}' (lum ${luminance(k).toFixed(4)}) is not darker than pane '${pane}' (lum ${luminance(pane).toFixed(4)}) at ${x},${y}`);
        }
      }
    }
    expect(openings).toBeGreaterThan(0); // non-vacuous
    expect(problems.slice(0, 40)).toEqual([]);
  });
  it('I3: no face run mixes two materials (a key of one material never stands in another material\'s face)', () => {
    const problems: string[] = [];
    for (const id of IND) {
      IND_FRAME_ROWS(id).forEach((r, y) => {
        let x = 0;
        while (x < r.length) {
          if (faceMaterial(r[x]) === null) { x++; continue; }
          const start = x;
          const mats = new Set<string>();
          while (x < r.length && faceMaterial(r[x]) !== null) { mats.add(faceMaterial(r[x])!); x++; }
          if (mats.size > 1) problems.push(`${id} row ${y} cols ${start}-${x - 1}: ${[...mats].join(' and ')} in one face`);
        }
      });
    }
    expect(problems.slice(0, 40)).toEqual([]);
  });
  it('I4: the mine keeps its spoil heap (stone cells on the right of the shaft house, on the bottom rows)', () => {
    for (const t of [1, 5, 6]) for (const f of ['front', 'back']) {
      const rows = IND_FRAME_ROWS(`bld32.MINE.${t}.${f}`);
      const heap = rows.slice(-6).some((r) => r.slice(9).split('').some((c) => faceMaterial(c) === 'stone' || c === 'Σ'));
      expect(heap, `MINE.${t}.${f} has a stone heap`).toBe(true);
    }
  });
  it('I3b: the aqueduct arches are stone: no iron key on a stone arch', () => {
    const aq = ['bld32.AQUEDUCT.2.front', 'bld32.AQUEDUCT.2.back'];
    expect(aq.every((i) => i in ALL_SPRITES)).toBe(true); // non-vacuous
    for (const id of aq) expect(IND_FRAME_ROWS(id).join('').includes('ɡ'), id).toBe(false);
  });
});
