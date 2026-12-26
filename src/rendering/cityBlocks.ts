/**
 * Close-up city blocks (round 6). Pure functions: one tile's real data in, a 32×32 draw plan out.
 *
 * A map tile is a whole district (~10 km across). At close zoom each city district is drawn as a
 * block: the streets its town plan runs along its edges (townPlan.ts), plots with open ground between buildings,
 * yards, trees, and a share of shops, gyms, cafés, clinics and other amenities that grows with the
 * settlement's size band and leans with the owner's ethos. Everything comes from simulation state
 * plus a tile hash; nothing here touches sim.rng, so drawing never changes history.
 */
import type { Sim } from '../sim/context';
import type { TileMap } from '../world/tilemap';
import { BLDF, HAZARD } from '../world/tilemap';
import { T } from '../world/terrain';
import { B } from '../civilizations/buildingTypes';
import { BUILDINGS } from '../civilizations/buildings';
import type { EthosKey } from '../civilizations/ethos';
import { hash3 } from '../core/rng';
import { DX8, DY8 } from '../core/math';
import { roadEdges, townSpot, type Line, type TownSpot, type Zone } from './townPlan';
import { RAMPS } from './art/palette';
import { ERA_GROUPS, lateBand, renewed, tileEraGroup, type EraGroup } from './art/eraTheme';
import { LATE_LOOKS, LATE_LOTS } from './art/future';
import { DRESSING_SPRITES } from './art/dressing';
import { riverSig } from './rivers';
import { SHADOW_SOFT_KEY } from './art/palette';

export const BLOCK = 32;

export type SizeBand = 'village' | 'town' | 'city' | 'metropolis';
export type NeighbourKind = 'built' | 'water' | 'open' | 'farm';

export const AMENITY_KINDS = [
  'firepit', 'granary', 'shrine', 'bakery', 'tavern', 'smithy', 'bathhouse', 'training', 'cafe', 'pharmacy', 'school', 'boxinggym',
  'grocery', 'gym', 'clinic', 'cinema', 'garage', 'vertfarm', 'dronepad', 'wellness',
] as const;
export type AmenityKind = (typeof AMENITY_KINDS)[number];
export type LotKind = 'hut' | 'house' | 'rowhouse' | 'apartment' | 'tower' | 'shop' | 'office' | 'warehouse' | 'civic' | 'industry' | 'park' | AmenityKind;

export interface BlockContext {
  b: number;
  tier: number;
  band: SizeBand;
  ethos?: EthosKey;
  color?: string;
  /** Neighbour kinds in DX8 order: E, SE, S, SW, W, NW, N, NE. */
  nb: NeighbourKind[];
  h: number;
  /** Round 7: the owner's living standard (0–3) and inequality (0–4) buckets: they shape the mix of homes. */
  wealth?: number;
  ineq?: number;
  /** Round 7: the settlement's park districts as a share of its city districts, in 2% steps (0–25). */
  parks?: number;
  /** Round 11: the anchor is DAMAGED (condition below condPoor): roofs darken and crack. */
  worn?: boolean;
  /** Round 11: a repair is under way on this building: scaffolding goes up. */
  scaffold?: boolean;
  /** Tile coordinates: they key the lane jogs (default 0). Render-only. */
  x?: number;
  y?: number;
  /** The tile's place in its town (townPlan.ts). Without one (hand-made contexts) every built edge has a lane. */
  town?: TownSpot | null;
  /** The river water over the tile (riverSig), 0 when there is none. */
  river?: number;
  /** Style pass layer 3b: the owner's era group (its street dressing and sprite ids). Absent means wild: no dressing. */
  group?: EraGroup;
  /** The owner's era: from Digital on each era has its own homes (lotLook). */
  era?: number;
}

/** Round 7: the forms homes take past huts and caves (drawn with the lot sprites, sized by plot). */
export const DWELLING_FORMS = [
  'hut', 'cottage', 'longhouse', 'courtyard', 'villa', 'terrace', 'tenement', 'manor',
  'detached', 'duplex', 'midrise', 'highrise', 'mansion', 'ecopod', 'terraced_tower', 'sky_villa',
] as const;
export type DwellingForm = (typeof DWELLING_FORMS)[number];
export const DWELLING_LABEL: Readonly<Record<DwellingForm, string>> = {
  hut: 'Huts', cottage: 'Cottages', longhouse: 'Longhouses', courtyard: 'Courtyard houses', villa: 'Villas', terrace: 'Terraced houses',
  tenement: 'Tenements', manor: 'Manor houses', detached: 'Detached houses', duplex: 'Duplexes', midrise: 'Mid-rise flats',
  highrise: 'High-rise flats', mansion: 'Mansions', ecopod: 'Eco-pods', terraced_tower: 'Terraced towers', sky_villa: 'Sky villas',
};
/** How each form is drawn: its sprite kind, a big plot (two cells), a smaller house on its plot. */
const FORM_LOOK: Readonly<Record<DwellingForm, { kind: LotKind; big?: boolean; inset?: number; yard?: Lot['yard'] }>> = {
  hut: { kind: 'hut' }, cottage: { kind: 'house', inset: 1, yard: 'garden' }, longhouse: { kind: 'rowhouse' }, courtyard: { kind: 'house', yard: 'paved' },
  villa: { kind: 'house', big: true, yard: 'garden' }, terrace: { kind: 'rowhouse' }, tenement: { kind: 'apartment' }, manor: { kind: 'house', big: true, yard: 'garden' },
  detached: { kind: 'house' }, duplex: { kind: 'rowhouse' }, midrise: { kind: 'apartment' }, highrise: { kind: 'tower' },
  mansion: { kind: 'house', big: true, yard: 'grass' }, ecopod: { kind: 'house', inset: 2, yard: 'garden' }, terraced_tower: { kind: 'apartment' }, sky_villa: { kind: 'tower' },
};

export interface Lot {
  x: number; y: number; w: number; h: number; kind: LotKind; sprite: string; yard: 'grass' | 'dirt' | 'paved' | 'garden';
  /** Round 7: the form of a home lot (absent for shops, amenities and parks). */
  form?: DwellingForm;
  /** Draw the district's own map sprite (×2) instead of `sprite`: civic buildings and industry keep their identity. */
  mapSprite?: boolean;
  /** A home, shop or office of a late-era nation that was not redrawn: it keeps the colours of its own time. */
  old?: true;
}
export interface Feature { x: number; y: number; w: number; h: number; kind: 'field' | 'parking' | 'yard' | 'court' | 'garden' }
export interface StreetSeg {
  x: number; y: number; w: number; h: number; surface: 'dirt' | 'cobble' | 'paved' | 'transit'; sidewalk: boolean;
  /** Which way the street runs: 'v' an east street, 'h' a south street. Set by composeBlock, never inferred from shape. */
  axis?: 'v' | 'h';
  /** A main street from the industrial era on: 2 = centre line, 4 = divided, with a median. */
  lanes?: number;
}
export interface BlockPlan {
  ground: string;
  streets: StreetSeg[];
  edges: { side: 0 | 1 | 2 | 3; kind: 'fence' | 'hedge' | 'wall' | 'quay' }[];
  lots: Lot[];
  /** Grounds: sports fields, car parks, work yards and courtyards of public buildings and industry, vegetable plots of outer homes. */
  features: Feature[];
  trees: { x: number; y: number; size: 0 | 1 | 2 }[];
  worn?: boolean;
  scaffold?: boolean;
  /** Round 11: the roof wash of a worn block: the top half of each home lot. */
  wash?: { x: number; y: number; w: number; h: number }[];
  /** Round 11: crack lines on a worn block's home lots (from the tile hash). */
  cracks?: { x: number; y: number }[];
  /** The usable rectangle the lots and features are cut from (ux0..ux1, uy0..uy1; x1 and y1 exclusive). */
  usable?: { x0: number; y0: number; x1: number; y1: number };
  /** The cell grid of a home or shop block: column and row starts, sizes and gaps (for the tests and inspector). */
  grid?: { colX: number[]; colW: number[]; colGap: number[]; rowY: number[]; rowH: number[] };
  /** Style pass layer 3b: small street-dressing sprites on this block's own streets (drawn after the streets, before the buildings). */
  dressing: Dress[];
}

/** Style pass layer 3b: the dressing kinds (`dress.<kind>.<group>` sprites). */
export type DressKind = 'fence' | 'paving' | 'banner' | 'lamp' | 'sign' | 'planter' | 'solar';
/**
 * One dressing sprite: its ground footprint (x, y, w, h), a 1 px line down the middle of its street, `along` px long, and the
 * street it stands on (an index into the plan's streets). The sprite is drawn centred on the footprint, with its foot there.
 */
export interface Dress { x: number; y: number; w: number; h: number; kind: DressKind; id: string; street: number }

/**
 * Style pass layer 3b: the dressing each era group shows, with the chance per block (a hash gate). Wild land has none.
 * Each entry names its sprite by kind and group (dress.<kind>.<group>), so a group change re-composes the block.
 */
export const DRESS_BY_GROUP: Readonly<Record<EraGroup, readonly { kind: DressKind; p: number }[]>> = {
  wild: [],
  farmland: [{ kind: 'fence', p: 0.8 }],
  classical: [{ kind: 'paving', p: 0.8 }],
  medieval: [{ kind: 'banner', p: 0.7 }, { kind: 'paving', p: 0.6 }],
  industrial: [{ kind: 'lamp', p: 0.8 }],
  modern: [{ kind: 'lamp', p: 0.9 }, { kind: 'sign', p: 0.8 }, { kind: 'planter', p: 0.8 }],
  digital: [{ kind: 'sign', p: 0.8 }, { kind: 'planter', p: 0.8 }, { kind: 'solar', p: 0.8 }],
  future: [{ kind: 'planter', p: 0.7 }],
};
/** Ground length (px along the street) of each dressing sprite's footprint. */
const DRESS_ALONG: Readonly<Record<DressKind, number>> = { fence: 3, paving: 3, banner: 2, lamp: 2, sign: 3, planter: 3, solar: 2 };

/** Paved, cobbled, dirt, sidewalk and lane-mark colours (also used by the e2e pixel samplers). */
export const STREET_COLORS = ['#55535a', '#8a8580', '#c9b184', '#b9b4ab', '#e8d27a', '#c9d3d8', '#3fd6e0', '#6b8f5a'] as const; // dirt lanes are packed light earth, distinct from dirt yards; then transit deck, guide rail, median
const SURFACE_COLOR: Record<StreetSeg['surface'], string> = { paved: STREET_COLORS[0], cobble: STREET_COLORS[1], dirt: STREET_COLORS[2], transit: STREET_COLORS[5] };
export const streetColor = (s: StreetSeg['surface']): string => SURFACE_COLOR[s];

export function sizeBand(pop: number): SizeBand {
  return pop < 2000 ? 'village' : pop < 20000 ? 'town' : pop < 200000 ? 'city' : 'metropolis';
}

const SHARE: Record<SizeBand, number> = { village: 0.05, town: 0.12, city: 0.2, metropolis: 0.3 };
export function amenityShare(band: SizeBand): number {
  return SHARE[band];
}

/** Amenity era band: tiers 0–1, 2–3 (classical and medieval), 4–5, 6, 7. */
export function tierBand(tier: number): number {
  return tier <= 1 ? 0 : tier <= 3 ? 1 : tier <= 5 ? 2 : tier === 6 ? 3 : 4;
}

export const AMENITIES_BY_TIER: readonly (readonly AmenityKind[])[] = [
  ['firepit', 'granary', 'shrine'],
  ['bakery', 'tavern', 'smithy', 'bathhouse', 'training'],
  ['cafe', 'pharmacy', 'school', 'boxinggym', 'bakery', 'tavern'],
  ['grocery', 'cafe', 'gym', 'clinic', 'cinema', 'garage'],
  ['vertfarm', 'dronepad', 'wellness', 'cafe', 'clinic', 'gym'],
];

/** How much each ethos favours an amenity (default 1). */
const ETHOS_BIAS: Partial<Record<EthosKey, Partial<Record<LotKind, number>>>> = {
  mercantile: { shop: 1.6, grocery: 1.6, cafe: 1.6, bakery: 1.4, tavern: 1.4, cinema: 1.3 },
  egalitarian: { clinic: 1.6, school: 1.6, pharmacy: 1.4, wellness: 1.4, bathhouse: 1.3 },
  militarist: { training: 1.8, boxinggym: 1.8, gym: 1.8, smithy: 1.4 },
  theocratic: { shrine: 1.8 },
  technocratic: { dronepad: 1.6, school: 1.3 },
  artistic: { cinema: 1.6, cafe: 1.3 },
};

/** Sprite variants per lot kind (Task 2 authors lot.<kind>.<band>.<v> for v < count). */
export const LOT_VARIANTS: Readonly<Record<string, number>> = { house: 3, rowhouse: 2, apartment: 2, hut: 2, shop: 2, office: 2 };

/** Sprite era band letter: a = tiers 0–2, b = 3–4, c = 5–6, d = 7. */
export function lotBand(tier: number): 'a' | 'b' | 'c' | 'd' {
  return tier <= 2 ? 'a' : tier <= 4 ? 'b' : tier <= 6 ? 'c' : 'd';
}

export function lotSprite(kind: LotKind, tier: number, h: number): string {
  return `lot.${kind}.${lotBand(tier)}.${h % (LOT_VARIANTS[kind] ?? 1)}`;
}

/**
 * The drawing of a home, shop or office. In a late era (11 on) most are redrawn in their nation's new style; the rest are `old` and
 * keep the colours of their own time. Every other lot, and every earlier era, takes its building's band.
 */
function lotLook(c: BlockContext, kind: LotKind, h: number): Pick<Lot, 'sprite' | 'old'> {
  const era = c.era ?? 0, late = kind === 'hut' ? 'house' : kind;
  if (!lateBand(era) || !LATE_LOTS.has(late)) return { sprite: lotSprite(kind, c.tier, h) };
  return renewed(era, hash3(h, c.h, 78)) ? { sprite: `lot.${late}.${lateBand(era)}.${h % LATE_LOOKS}` } : { sprite: lotSprite(kind, c.tier, h), old: true };
}

const DETAIL_CATS = new Set(['residential', 'commerce', 'civic', 'industry', 'energy']);
const NEVER = new Set<number>([B.NONE, B.RUINS, B.CONSTRUCTION, B.CRATER]);

/** True for city districts drawn as close-up blocks (anchor tiles only). */
export function isDetailTile(m: TileMap, i: number): boolean {
  const b = m.bld[i];
  if (!b || NEVER.has(b) || !m.settle[i] || m.bldFlags[i] & BLDF.PART) return false;
  return b === B.PARK || DETAIL_CATS.has(BUILDINGS[b].category);
}

function neighbourKind(m: TileMap, x: number, y: number): NeighbourKind {
  if (!m.inBounds(x, y)) return 'open';
  const j = m.idx(x, y);
  if (m.isWater(j)) return 'water';
  const b = m.bld[j];
  if (!b || b === B.PARK || NEVER.has(b)) return 'open';
  return BUILDINGS[b].category === 'food' ? 'farm' : 'built';
}

export function blockContext(sim: Sim, i: number): BlockContext | null {
  const m = sim.w.map;
  if (!isDetailTile(m, i)) return null;
  const x = m.xOf(i), y = m.yOf(i);
  const s = sim.w.settlements.get(m.settle[i]);
  const civ = m.owner[i] ? sim.w.civs.get(m.owner[i]) : undefined;
  const nb: NeighbourKind[] = [];
  for (let d = 0; d < 8; d++) nb.push(neighbourKind(m, x + DX8[d], y + DY8[d]));
  return {
    b: m.bld[i],
    tier: m.bldFlags[i] & BLDF.TIER_MASK,
    band: sizeBand(s?.pop ?? 0),
    ethos: civ?.ethos?.key,
    color: civ?.color,
    nb,
    h: hash3(x, y, 61),
    ...(civ ? wealthBuckets(civ.econ.livingStandard, civ.econ.inequality) : { wealth: 0, ineq: 0 }),
    parks: s ? parkStep(s.bld) : 0,
    worn: (m.bldFlags[i] & BLDF.DAMAGED) !== 0,
    scaffold: !!s?.construction && (!!s.construction.repair || !!s.construction.rush) && s.construction.tile === i,
    x, y,
    town: townSpot(sim, i),
    group: tileEraGroup(sim, i),
    era: civ?.era,
    river: riverSig(m, i),
  };
}

/** A small string hash (FNV-1a). */
function strHash(t: string): number {
  let h = 2166136261;
  for (let k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619);
  return h | 0;
}

const BANDS: SizeBand[] = ['village', 'town', 'city', 'metropolis'];
const KINDS: NeighbourKind[] = ['built', 'water', 'open', 'farm'];
/** Cheap signature of everything that shapes a block except its tile hash. */
export function blockSignature(c: BlockContext): number {
  let s = c.b * 31 + c.tier;
  s = s * 7 + BANDS.indexOf(c.band);
  s = (s * 13 + (c.ethos ? strHash(c.ethos) : 0)) | 0; // the whole key: militarist and mercantile share a length and first letter
  for (const k of c.nb) s = (s * 5 + KINDS.indexOf(k)) | 0;
  s = (s * 17 + (c.wealth ?? 0) * 5 + (c.ineq ?? 0)) | 0;
  s = (s * 4 + (c.worn ? 1 : 0) + (c.scaffold ? 2 : 0)) | 0;
  if (c.town) s = (((s * 11 + c.town.tier) | 0) * 48 + c.town.zone * 16 + c.town.e * 4 + c.town.s) | 0;
  s = (s * 9 + ERA_GROUPS.indexOf(c.group ?? 'wild')) | 0; // layer 3b: a group change re-composes the dressing
  if (lateBand(c.era ?? 0)) s = (s * 17 + c.era!) | 0; // each late era has its own buildings
  return (Math.imul(s * 31 + (c.parks ?? 0), 16777619) ^ (c.river ?? 0)) >>> 0;
}

// ------------------------------------------------------------------- composition

const rnd = (c: BlockContext, salt: number) => hash3(c.h, salt, 977) / 4294967296;

/** Street widths by class (lane, side street, main street) and tier. */
const WIDTHS = [[3, 4, 5], [3, 4, 5], [3, 4, 5], [3, 5, 6], [3, 5, 6], [4, 6, 8], [5, 8, 10], [4, 7, 8]] as const;
/**
 * Streets sized to real-world street shares (traffic.ts STREET_SHARE) over the built part of a town: dirt, then cobbles, then
 * paved streets with pavements, then transit decks. A main street carries traffic lanes from the industrial era on.
 */
export function streetFor(tier: number, line: Exclude<Line, 0> = 1): Pick<StreetSeg, 'w' | 'surface' | 'sidewalk' | 'lanes'> {
  return {
    w: WIDTHS[tier][line - 1], surface: tier <= 2 ? 'dirt' : tier <= 4 ? 'cobble' : tier <= 6 ? 'paved' : 'transit', sidewalk: tier >= 5,
    ...(line === 3 && tier >= 5 ? { lanes: tier === 6 ? 4 : 2 } : {}),
  };
}

/** Share of a block's area that is street (the union of the street rectangles; used by the street-share test). */
export function streetShare(plan: BlockPlan): number {
  const cover = new Uint8Array(BLOCK * BLOCK);
  for (const s of plan.streets)
    for (let y = Math.max(0, s.y); y < Math.min(BLOCK, s.y + s.h); y++)
      for (let x = Math.max(0, s.x); x < Math.min(BLOCK, s.x + s.w); x++) cover[y * BLOCK + x] = 1;
  let a = 0;
  for (const v of cover) a += v;
  return a / (BLOCK * BLOCK);
}

/**
 * One street along an edge as pieces (length a..b, thickness w, flush to the tile's outer edge). A winding (pre-industrial)
 * one jogs 1 px inward for part of its middle; its ends keep the full width, so it meets the next tile's piece.
 */
function lanePieces(w: number, h: number, winding: boolean): { a: number; b: number; w: number }[] {
  if (!winding || (h & 3) === 0) return [{ a: 0, b: BLOCK, w }];
  const k1 = 8 + ((h >>> 4) % 7), k2 = k1 + 4 + ((h >>> 8) % 7); // k2 <= 24: the jog never reaches the end
  return [{ a: 0, b: k1, w }, { a: k1, b: k2, w: w - 1 }, { a: k2, b: BLOCK, w }];
}

/** The settlement's simulated park districts as a share of its city districts, in 2% steps. */
export function parkStep(bld: readonly number[]): number {
  let city = 0;
  for (let t = 1; t < bld.length; t++) if (bld[t] && BUILDINGS[t] && (t === B.PARK || DETAIL_CATS.has(BUILDINGS[t].category))) city += bld[t];
  return city ? Math.min(25, Math.round(((bld[B.PARK] ?? 0) / city) * 50)) : 0;
}

/**
 * Pocket parks: the share of home lots given to green space, so that a town's or city's green space
 * (its simulated park districts plus pocket parks) reaches its era's park share (traffic.ts PARK_SHARE).
 * Cities whose park districts already exceed it get none.
 */
export function pocketParkShare(tier: number, band: SizeBand, parks = 0): number {
  if (band === 'village') return 0;
  const target = [0.01, 0.03, 0.06, 0.09, 0.14][tier <= 2 ? 0 : tier <= 4 ? 1 : tier === 5 ? 2 : tier === 6 ? 3 : 4];
  return Math.max(0, (target - parks * 0.02) * 1.6); // home blocks are ~60% of city blocks
}

/** Relative weights of the home forms a district of type b shows in its era, for its owner's wealth and inequality. */
export function dwellingMix(b: number, tier: number, wealth = 0, ineq = 0): Partial<Record<DwellingForm, number>> {
  const rich = 0.3 + wealth * 0.5 + ineq * 0.6;
  if (tier <= 1) return { hut: 1 };
  switch (b) {
    case B.CAMP: case B.HUT: case B.HOUSE:
      if (tier <= 3) return { cottage: 4, longhouse: 2, courtyard: 2, villa: rich };
      if (tier <= 5) return { cottage: 3, terrace: 2, manor: rich };
      if (tier === 6) return { detached: 5, duplex: 2, mansion: rich * 0.6 };
      return { ecopod: 5, detached: 2, mansion: rich * 0.4 };
    case B.SUBURB: return tier >= 7 ? { ecopod: 4, detached: 3, mansion: rich * 0.5 } : { detached: 5, duplex: 2, mansion: rich * 0.6 };
    case B.TOWNHOUSE: case B.TENEMENT:
      if (tier <= 3) return { longhouse: 3, courtyard: 2 };
      if (tier === 4) return { terrace: 5, tenement: 2, manor: rich * 0.3 };
      if (tier === 5) return { tenement: 4, terrace: 3 };
      return { duplex: 3, midrise: 3, terrace: 2 };
    case B.APARTMENT: return tier <= 5 ? { tenement: 3, midrise: 4 } : { midrise: 5, highrise: 1 };
    case B.TOWER: return tier >= 7 ? { highrise: 3, terraced_tower: 2, sky_villa: rich * 0.5 } : { highrise: 5, midrise: 1 };
    case B.ARCOLOGY: return { terraced_tower: 5, sky_villa: 1 + rich * 0.3 };
  }
  return { detached: 1 };
}

function pickForm(mix: Partial<Record<DwellingForm, number>>, r: number): DwellingForm {
  let total = 0;
  for (const v of Object.values(mix)) total += v ?? 0;
  let x = r * total;
  for (const f of DWELLING_FORMS) {
    const v = mix[f] ?? 0;
    if (v <= 0) continue;
    x -= v;
    if (x < 0) return f;
  }
  return (Object.keys(mix)[0] as DwellingForm) ?? 'detached';
}

type Layout = { kind: LotKind; cols: number; rows: number; shared?: boolean; yard: Lot['yard'] };

function layoutFor(c: BlockContext): Layout {
  const { b, tier } = c;
  const yardRes: Lot['yard'] = tier < 2 ? 'dirt' : tier <= 4 ? 'garden' : 'grass';
  switch (b) {
    case B.CAMP: case B.HUT: return tier <= 1 ? { kind: 'hut', cols: 2, rows: 2, yard: 'dirt' } : { kind: 'house', cols: 3, rows: 2, yard: yardRes };
    case B.HOUSE: return tier <= 1 ? { kind: 'hut', cols: 2, rows: 2, yard: 'dirt' } : tier <= 4 ? { kind: 'house', cols: 3, rows: 2, yard: yardRes } : { kind: 'house', cols: 2, rows: 2, yard: 'grass' };
    case B.SUBURB: return { kind: 'house', cols: 2, rows: 2, yard: 'grass' };
    case B.TOWNHOUSE: case B.TENEMENT: return tier <= 1 ? { kind: 'hut', cols: 2, rows: 2, yard: 'dirt' } : { kind: 'rowhouse', cols: 4, rows: 2, shared: true, yard: tier <= 4 ? 'garden' : 'paved' };
    case B.APARTMENT: return { kind: 'apartment', cols: 2, rows: 1, yard: tier >= 5 ? 'paved' : 'garden' };
    case B.TOWER: case B.ARCOLOGY: return { kind: 'tower', cols: 1, rows: 1, yard: 'paved' };
    case B.MARKET: return { kind: 'shop', cols: 2, rows: 2, yard: tier >= 3 ? 'paved' : 'dirt' };
    case B.BANK: case B.OFFICE: return { kind: 'office', cols: 2, rows: 1, yard: 'paved' };
    case B.WAREHOUSE: return { kind: 'warehouse', cols: 1, rows: 1, yard: 'paved' };
    case B.PARK: return { kind: 'park', cols: 1, rows: 1, yard: 'grass' };
    // art sub-project 2: the plaza is a paved square with its fountain drawn in the sprite; the guild hall, exchange and mint
    // are civic main lots (not shop rows), so their own sprite is the district building
    case B.PLAZA: return { kind: 'civic', cols: 1, rows: 1, yard: 'paved' };
    case B.GUILD_HALL: case B.STOCK_EXCHANGE: case B.MINT: return { kind: 'civic', cols: 1, rows: 1, yard: 'paved' };
  }
  const cat = BUILDINGS[b].category;
  if (cat === 'industry' || cat === 'energy') return { kind: 'industry', cols: 1, rows: 1, yard: 'paved' };
  if (cat === 'commerce') return { kind: 'shop', cols: 2, rows: 1, yard: 'paved' };
  if (cat === 'residential') return { kind: 'house', cols: 2, rows: 2, yard: yardRes };
  return { kind: 'civic', cols: 1, rows: 1, yard: tier >= 2 ? 'grass' : 'dirt' };
}

function pickAmenity(c: BlockContext, salt: number): AmenityKind | null {
  const list = AMENITIES_BY_TIER[tierBand(c.tier)];
  const bias = (c.ethos && ETHOS_BIAS[c.ethos]) || {};
  let total = 0;
  const w = list.map((k) => (bias[k] ?? 1));
  for (const x of w) total += x;
  // the ethos also raises how often its favoured places appear at all
  const p = amenityShare(c.band) * (total / list.length);
  if (rnd(c, salt) >= p) return null;
  let r = rnd(c, salt + 500) * total;
  for (let k = 0; k < list.length; k++) {
    r -= w[k];
    if (r < 0) return list[k];
  }
  return list[list.length - 1];
}

function groundFor(c: BlockContext, yard: Lot['yard']): string {
  return yard === 'paved' ? '#8c8a86' : yard === 'dirt' ? '#8a7650' : yard === 'garden' ? '#7d8f52' : '#6f9a4e';
}

/** Ground by zone: the paved centre (trodden earth, stone, then concrete), garden ground round it, then meadow. */
function zoneGround(zone: Zone, tier: number): string {
  return zone === 0 ? (tier <= 2 ? RAMPS.beach[0] : tier <= 4 ? RAMPS.stone[2] : RAMPS.concrete[3]) : zone === 1 ? RAMPS.dryGrass[2] : RAMPS.meadow[1];
}

/** The pieces of the streets on a tile's east and south edges, the bigger one last, so it runs over the smaller. */
export function streetRuns(tier: number, e: Line, s: Line, x: number, y: number): StreetSeg[] {
  const run = (line: Line, axis: 'v' | 'h'): StreetSeg[] => {
    if (!line) return [];
    const { w, ...look } = streetFor(tier, line);
    return lanePieces(w, hash3(x, y, axis === 'v' ? 811 : 812), tier <= 4).map((p) => (axis === 'v'
      ? { x: BLOCK - p.w, y: p.a, w: p.w, h: p.b - p.a, axis, ...look }
      : { x: p.a, y: BLOCK - p.w, w: p.b - p.a, h: p.w, axis, ...look }));
  };
  const east = run(e, 'v'), south = run(s, 'h');
  return e > s ? [...south, ...east] : [...east, ...south];
}

/** The street style of a country road by its tier: trail, stone road, paved road, highway. */
const ROAD_STYLE = [0, 1, 4, 5, 6] as const;
/**
 * The streets drawn on tile i, at every zoom: all of the plan's beside a city block, the main and side streets round a 2 × 2
 * landmark, only the main streets over a town's open land, and the country roads everywhere. A lane does not run
 * along water. Null on water and where there is neither town nor road.
 */
export function streetsOn(sim: Sim, i: number): { e: Line; s: Line; tier: number } | null {
  const m = sim.w.map;
  if (m.isWater(i)) return null;
  const t = townSpot(sim, i), road = roadEdges(m, i);
  if (!t) return road.e || road.s ? { e: road.e ? 2 : 0, s: road.s ? 2 : 0, tier: ROAD_STYLE[roadTierBy(m, i)] } : null;
  const big = (j: number) => !!m.bld[j] && BUILDINGS[m.bld[j]].footprint === 2, block = (j: number) => isDetailTile(m, j) && !big(j);
  const rock = m.terrain[i] === T.MOUNTAIN || !!(m.hazard[i] & HAZARD.VENT), open = !big(i) && !block(i);
  const on = (l: Line, across: number, r: boolean): Line => {
    const least = block(i) ? 1 : big(i) ? 2 : rock ? 4 : across >= 0 && block(across) ? 1 : 3;
    return (l >= least && (l > 1 || across < 0 || !m.isWater(across))) || (open && r) ? l : 0;
  };
  return { e: on(t.e, m.xOf(i) + 1 < m.w ? i + 1 : -1, road.e), s: on(t.s, i + m.w < m.n ? i + m.w : -1, road.s), tier: t.tier };
}

/** The tier of the road on tile i, or of the road beside it where this tile only holds the corner of a diagonal step. */
function roadTierBy(m: TileMap, i: number): number {
  const x = m.xOf(i), y = m.yOf(i), own = m.roadTier(i);
  return own || Math.max(x > 0 ? m.roadTier(i - 1) : 0, y > 0 ? m.roadTier(i - m.w) : 0);
}

/**
 * The lawn of tile i in the public garden round an arena (null round any other landmark: airports and the like are paved).
 * Paths run between the four lawns and along the streets, and the forecourt in front of the building stays paved.
 */
export function lawnOf(sim: Sim, i: number): { x: number; y: number; w: number; h: number } | null {
  const m = sim.w.map;
  if (m.bld[i] !== B.ARENA) return null;
  const x = m.xOf(i), y = m.yOf(i), part = !!(m.bldFlags[i] & BLDF.PART);
  const same = (a: number, b: number) => m.inBounds(a, b) && m.bld[m.idx(a, b)] === B.ARENA;
  const right = part && same(x - 1, y), low = part && same(x, y - 1);
  const st = streetsOn(sim, i), wide = (l: Line) => (st && l ? streetFor(st.tier, l).w : 0);
  const door = low ? 13 : 3; // px from the plot's middle line to the lawn
  const x0 = right ? door : 3;
  return { x: x0, y: 3, w: BLOCK - x0 - (right ? 3 + wide(st?.e ?? 0) : door), h: BLOCK - 6 - (low ? wide(st?.s ?? 0) : 0) };
}

/** The ground colour of a block, without composing it (composeBlock paints the same). */
export const groundOf = (c: BlockContext): string => (c.town ? zoneGround(c.town.zone, c.town.tier) : groundFor(c, layoutFor(c).yard));

export function composeBlock(c: BlockContext): BlockPlan {
  const plan: BlockPlan = { ground: '', streets: [], edges: [], lots: [], features: [], trees: [], dressing: [], worn: !!c.worn, scaffold: !!c.scaffold };
  const grid = c.tier >= 5;
  const x = c.x ?? 0, y = c.y ?? 0;
  const T = c.town, tier = T ? T.tier : c.tier; // one street style per town: the nation's, not each building's
  // E and S streets are owned by this block; W and N streets belong to the neighbour on that side.
  const side = [c.nb[0], c.nb[2], c.nb[4], c.nb[6]];
  const line = (s: 0 | 1, own: boolean): Line => (!T ? (side[s] === 'built' && own ? 1 : 0) : side[s] === 'water' && (s ? T.s : T.e) < 2 ? 0 : s ? T.s : T.e);
  const eLine = line(0, true), sLine = line(1, c.tier > 2);
  plan.streets.push(...streetRuns(tier, eLine, sLine, x, y));
  let ux0 = 0, uy0 = 0;
  let ux1 = BLOCK - (eLine ? streetFor(tier, eLine).w : 1);
  let uy1 = BLOCK - (sLine ? streetFor(tier, sLine).w : 1);
  for (let s = 0 as 0 | 1 | 2 | 3; s < 4; s = (s + 1) as 0 | 1 | 2 | 3) {
    const k = side[s];
    if (k === 'water') plan.edges.push({ side: s, kind: 'quay' });
    else if ((k === 'open' || k === 'farm') && !(s === 0 && eLine) && !(s === 1 && sLine)) plan.edges.push({ side: s, kind: c.tier >= 3 && (c.h >> s) & 1 ? 'fence' : 'hedge' });
  }
  // a 1 px margin on the west and north edges, which hold no street this block owns (the east and south streets are the block's own)
  ux0 += 1;
  uy0 += 1;
  if (grid) {
    ux0 += ux0 & 1; uy0 += uy0 & 1; ux1 -= ux1 & 1; uy1 -= uy1 & 1;
  }
  plan.usable = { x0: ux0, y0: uy0, x1: ux1, y1: uy1 };
  let L = layoutFor(c);
  // in a town, homes close up into terraces with shops in the centre and stand looser in the outer zone
  const centre = T?.zone === 0;
  if (T && c.tier >= 2 && HOME_KINDS.has(L.kind) && L.kind !== 'tower') {
    if (centre && L.kind !== 'apartment') L = { kind: 'rowhouse', cols: 3, rows: 2, shared: true, yard: 'paved' };
    else if (T.zone === 2 && L.kind === 'house') L = { ...L, cols: 2, yard: 'grass' };
  }
  plan.ground = T ? zoneGround(T.zone, T.tier) : groundFor(c, L.yard);
  if (L.kind === 'civic' || L.kind === 'industry') {
    groundsBlock(c, plan, L, ux0, uy0, ux1, uy1, grid);
    plan.dressing = dressingOf(c, plan);
    return plan;
  }
  // Varied city blocks: each column and row is a recursive cut of the usable area, and each gap is a 1 px alley or a 2 px
  // street gap (none inside a shared terrace), so lots come in different sizes and their gaps differ.
  const colGap: number[] = Array.from({ length: L.cols - 1 }, (_, q) => (L.shared ? 0 : hash3(c.h, q, 995) % 4 === 0 ? 1 : 2));
  const rowGap: number[] = Array.from({ length: L.rows - 1 }, (_, r) => (hash3(c.h, r, 996) % 4 === 0 ? 1 : 2));
  const minCell = L.kind === 'rowhouse' ? 4 : 6;
  const W = ux1 - ux0, H = uy1 - uy0;
  const colW = cutRun(c, W - colGap.reduce((a, g) => a + g, 0), L.cols, 201, minCell);
  const rowH = cutRun(c, H - rowGap.reduce((a, g) => a + g, 0), L.rows, 211, minCell);
  const colX: number[] = [], rowY: number[] = [];
  for (let q = 0, a = ux0; q < L.cols; q++) { colX.push(a); a += colW[q] + (colGap[q] ?? 0); }
  for (let r = 0, a = uy0; r < L.rows; r++) { rowY.push(a); a += rowH[r] + (rowGap[r] ?? 0); }
  plan.grid = { colX, colW, colGap, rowY, rowH };
  let n = 0;
  const homes = HOME_KINDS.has(L.kind);
  const mix = homes ? dwellingMix(c.b, c.tier, c.wealth, c.ineq) : null;
  const parkP = homes ? pocketParkShare(c.tier, c.band, c.parks) : 0;
  for (let r = 0; r < L.rows; r++)
    for (let q = 0; q < L.cols; q++, n++) {
      let x = colX[q], y = rowY[r], w = colW[q], h = rowH[r];
      let form: DwellingForm | undefined;
      let look: (typeof FORM_LOOK)[DwellingForm] | undefined;
      if (mix) {
        form = pickForm(mix, rnd(c, 300 + n));
        look = FORM_LOOK[form];
        // a big plot (villa, manor, mansion) takes this cell and the next one in the row
        if (look.big && q + 1 < L.cols && !L.shared) { w = colW[q] + colGap[q] + colW[q + 1]; q++; n++; }
        else if (look.big) { form = mix.detached ? 'detached' : mix.cottage ? 'cottage' : form; look = FORM_LOOK[form]; if (look.big) look = { ...look, big: false }; }
      }
      // setbacks: outside a terrace each lot steps in 0–1 px from its sides and 0–2 px from its front, so no two set the same
      if (!L.shared && w - 2 >= minCell && h - 2 >= minCell) {
        const il = hash3(c.h, n, 402) & 1, ir = hash3(c.h, n, 403) & 1, it = hash3(c.h, n, 404) % 3, ib = hash3(c.h, n, 405) & 1;
        x += il; w -= il + ir; y += it; h -= it + ib;
      }
      if (T?.zone === 2 && homes && L.cols * L.rows >= 4 && rnd(c, 800 + n) < 0.34) { // no house here: a vegetable plot with a tree
        plan.features.push({ x: x + 1, y: y + 2, w: w - 2, h: h - 4, kind: 'garden' });
        plan.trees.push({ x: x + (w >> 1), y: y + h - 4, size: 2 });
        continue;
      }
      let kind: LotKind = look ? look.kind : L.kind;
      let yard = look?.yard ?? L.yard;
      if (centre && L.shared && c.tier >= 2 && kind !== 'apartment') kind = rnd(c, 820 + n) < 0.4 ? 'shop' : 'rowhouse';
      // a terrace cell under 6 px stays a rowhouse, whatever form or amenity it drew: a 1 px passage either side would leave under 4 px
      const narrowTerrace = L.shared && w < 6;
      if (narrowTerrace) { kind = 'rowhouse'; yard = L.yard; form = undefined; }
      if (!narrowTerrace && (kind === 'house' || kind === 'rowhouse' || kind === 'apartment' || kind === 'shop' || kind === 'hut')) {
        const a = pickAmenity(c, 100 + n);
        if (a) { kind = a; form = undefined; }
        else if (form && parkP > 0 && L.cols * L.rows > 1 && rnd(c, 700 + n) < parkP) { kind = 'park'; form = undefined; yard = 'grass'; } // a pocket park
      }
      if (look?.inset && form) { x += look.inset; y += look.inset; w -= look.inset * 2; h -= look.inset; }
      if (L.shared && kind !== 'rowhouse' && !centre) {
        // an amenity inside a terrace keeps a 1 px passage either side (the centre is wall to wall)
        x += 1;
        w -= 2;
      }
      // an occasional back court on a large house or flat: the lot stops 4 px short of its back edge, and a paved court fills it
      if (!L.shared && (kind === 'house' || kind === 'apartment') && w >= 14 && h >= 16 && hash3(c.h, n, 406) % 4 === 0) {
        plan.features.push({ x: x + 1, y: y + h - 4, w: w - 2, h: 3, kind: 'court' });
        h -= 4;
      }
      if (w < 4 || h < 4) continue;
      const vh = hash3(c.h, n, 41);
      plan.lots.push({ x, y, w, h, kind, ...lotLook(c, kind, vh), yard, ...(form ? { form } : {}) });
      if (form && look?.big && c.tier >= 2) plan.trees.push({ x: x + w - 3, y: y + 1, size: 2 }); // big gardens have a big tree
      if ((kind === 'house' || kind === 'apartment' || kind === 'park') && c.tier >= 2 && (vh & 3) !== 0) plan.trees.push({ x: x + 1 + (vh % Math.max(1, w - 2)), y: y + 2, size: ((vh >> 3) % 3) as 0 | 1 | 2 });
    }
  plan.dressing = dressingOf(c, plan);
  if (L.kind === 'park' && T && T.zone < 2 && c.tier >= 1) backRow(c, plan, ux0, uy0, ux1, 10, false); // houses along the north side of a green
  if (L.kind === 'park') for (let t = 0; t < 5; t++) {
    const th = hash3(c.h, t, 43);
    plan.trees.push({ x: ux0 + (th % Math.max(1, W)), y: uy0 + ((th >> 8) % Math.max(1, H)), size: ((th >> 16) % 3) as 0 | 1 | 2 });
  }
  // worn: a roof wash on each home lot, and 2 or 3 crack lines on home lots, placed from the tile hash
  if (c.worn) {
    const homes = plan.lots.filter((l) => HOME_KINDS.has(l.kind));
    plan.wash = homes.map((l) => ({ x: l.x, y: l.y, w: l.w, h: l.h >> 1 }));
    const cracks: { x: number; y: number }[] = [];
    const n = 2 + (rnd(c, 70) < 0.5 ? 1 : 0);
    for (let k = 0; homes.length && k < n; k++) {
      const l = homes[Math.floor(rnd(c, 71 + k * 3) * homes.length)];
      cracks.push({ x: l.x + 1 + Math.floor(rnd(c, 72 + k * 3) * Math.max(1, l.w - 2)), y: l.y + 1 + Math.floor(rnd(c, 73 + k * 3) * Math.max(1, l.h - 4)) });
    }
    if (cracks.length) plan.cracks = cracks;
  }
  return plan;
}

/** Share of a house lot that may lie in the river: a house on the bank. */
const BANK_SHARE = 0.2;
/** A block with a river (`wet`: riverMask): what would stand in the water goes, but for the tile's main building, which the river runs under. */
export function keepOffRiver(plan: BlockPlan, wet: Uint8Array): void {
  const share = (r: Rect): number => { let n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) n += wet[y * BLOCK + x]; return n / (r.w * r.h); };
  const on = (x: number, y: number): boolean => plan.lots.some((l) => x >= l.x && x < l.x + l.w && y >= l.y && y < l.y + l.h);
  const dry = plan.lots.filter((l) => l.mapSprite || share(l) <= BANK_SHARE);
  plan.lots = dry.length || !plan.lots.length ? dry : [plan.lots.reduce((p, l) => (share(l) < share(p) ? l : p))]; // a district always shows a building
  plan.features = plan.features.filter((f) => !share(f));
  plan.trees = plan.trees.filter((t) => !wet[Math.min(BLOCK - 1, t.y) * BLOCK + Math.min(BLOCK - 1, t.x)]);
  plan.wash = plan.wash?.filter((r) => on(r.x, r.y));
  plan.cracks = plan.cracks?.filter((p) => on(p.x, p.y));
}

/**
 * Style pass layer 3b: the block's street dressing. Each kind of its era group is placed with its hash gate on one of the
 * block's own streets, down the street's centre line (clear of the lots on both sides), at most one per kind, never touching another dressing piece,
 * and never more than 30 % of a street's length. Hash only: no sim.rng.
 */
function dressingOf(c: BlockContext, plan: BlockPlan): Dress[] {
  const out: Dress[] = [];
  if (!plan.streets.length) return out;
  const kinds = DRESS_BY_GROUP[c.group ?? 'wild'];
  const used = new Map<number, number>();
  const hit = (a: Rect, b: Rect) => a.x < b.x + b.w + 1 && b.x < a.x + a.w + 1 && a.y < b.y + b.h + 1 && b.y < a.y + a.h + 1;
  kinds.forEach(({ kind, p }, k) => {
    if (rnd(c, 900 + k) >= p) return;
    const first = Math.floor(rnd(c, 910 + k) * plan.streets.length);
    const along = DRESS_ALONG[kind];
    // the hashed street, or the next one that has room for it (the 30 % cap and the gap to other dressing)
    for (let off = 0; off < plan.streets.length; off++) {
      const si = (first + off) % plan.streets.length;
      const s = plan.streets[si];
      const vert = s.axis ? s.axis === 'v' : s.h > s.w;
      const len = vert ? s.h : s.w;
      if (plan.edges.some((e) => e.kind === 'quay' && e.side === (vert ? 0 : 1))) continue; // the quay wall takes the outer 2 px
      if (len < along + 2 || ((used.get(si) ?? 0) + along) / len > 0.3) continue;
      const start = Math.floor(rnd(c, 920 + k) * (len - along));
      const d: Dress = vert
        ? { x: s.x + (s.w >> 1), y: s.y + start, w: 1, h: along, kind, id: `dress.${kind}.${c.group ?? 'wild'}`, street: si }
        : { x: s.x + start, y: s.y + (s.h >> 1), w: along, h: 1, kind, id: `dress.${kind}.${c.group ?? 'wild'}`, street: si };
      if (!dressFits(d, s) || out.some((o) => hit(o, d))) continue;
      out.push(d);
      used.set(si, (used.get(si) ?? 0) + along);
      return;
    }
  });
  return out;
}
/** Body width per dressing id (the sprites are fixed; computed once). */
const BODY_W = new Map<string, number>();
/** Rows the body rises above its anchor row, per dressing id (the tallest frame; computed once). */
const BODY_RISE = new Map<string, number>();
/**
 * Fix round 2: the body (every opaque cell but the soft cast) as the atlas draws it must lie inside the street across its
 * full width and on the street at its bottom two rows. The cast may fall past the street edge (see-through; buildings draw
 * after it). Fix round 3 (final review I2): the body must also stay inside this block's top edge (no pixel above row 0),
 * because the block to the north draws first and an upward overhang would paint over its lots. A kind that does not fit
 * a street is skipped there.
 */
function dressFits(d: Dress, s: StreetSeg): boolean {
  const def = DRESSING_SPRITES[d.id];
  const ax = d.x + (d.w > 1 ? d.w >> 1 : 0), ay = d.y + (d.h > 1 ? d.h - 1 : 0);
  const left = ax - (def.ax ?? Math.floor(def.w / 2)), bottom = ay; // the body's bottom row is its anchor row
  let bw = BODY_W.get(d.id);
  if (bw === undefined) BODY_W.set(d.id, (bw = Math.max(0, ...def.frames[0].map((r) => [...r].reduce((m, c, x) => (c !== '.' && c !== SHADOW_SOFT_KEY ? x + 1 : m), 0)))));
  let rise = BODY_RISE.get(d.id);
  if (rise === undefined) BODY_RISE.set(d.id, (rise = Math.max(...def.frames.map((f) => (def.ay ?? def.h - 1) - f.findIndex((r) => [...r].some((c) => c !== '.' && c !== SHADOW_SOFT_KEY))))));
  return left >= s.x && left + bw <= s.x + s.w && bottom - 1 >= s.y && bottom < s.y + s.h && bottom - rise >= 0;
}
type Rect = { x: number; y: number; w: number; h: number };

/**
 * Varied city blocks: `total` px cut into `n` pieces by a recursive split (each cut takes 35–65 % of what is left). A cut
 * that leaves a piece under `min` falls back to equal shares, the layout the blocks always had.
 */
function cutRun(c: BlockContext, total: number, n: number, salt: number, min: number): number[] {
  const out: number[] = [];
  let rem = total;
  for (let i = 0; i < n - 1; i++) {
    const s = Math.round(rem * (0.35 + 0.3 * rnd(c, salt + i)));
    out.push(s);
    rem -= s;
  }
  out.push(rem);
  if (out.every((v) => v >= min)) return out;
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - base * (n - 1) : base));
}

export const HOME_KINDS = new Set<LotKind>(['hut', 'house', 'rowhouse', 'apartment', 'tower']);
/** Outdoor types whose main lot runs the full usable width; their sprites (close_civic fitLot) use the same set. */
export const OUTDOOR_FULL = new Set<number>([B.FARM, B.PASTURE, B.PLANTATION, B.FISHERY, B.NAVAL_BASE]);
const FIELD_CIVIC = new Set<number>([B.SCHOOL, B.UNIVERSITY, B.LIBRARY]);
const PARK_CIVIC = new Set<number>([B.HOSPITAL, B.LAB, B.DATA_CENTER]);

/** One main building on its grounds: fields for schools, car parks for hospitals, courts for temples, yards for industry. */
function groundsBlock(c: BlockContext, plan: BlockPlan, L: Layout, ux0: number, uy0: number, ux1: number, uy1: number, grid: boolean): void {
  const W = ux1 - ux0, FH = uy1 - uy0;
  // outdoor types (fields, pasture, plantation, fishery, naval base) take the whole usable width: no side yard, no car park
  const outdoor = OUTDOOR_FULL.has(c.b);
  let mw = outdoor ? W : Math.max(grid ? 14 : 16, Math.round((W * 0.56) / 2) * 2); // the hand-drawn art needs 14 px (15 before tier 5)
  if (!grid && !outdoor) mw -= (c.h & 1);
  const main: Lot = { x: ux0, y: uy0, w: mw, h: FH, kind: L.kind, sprite: lotSprite(L.kind, c.tier, c.h), yard: L.yard, mapSprite: true };
  plan.lots.push(main);
  if (outdoor) return;
  const fx = ux0 + mw + 2, fw = ux1 - fx;
  const Z = c.town?.zone ?? 2;
  // in a town, homes and shops fill in round the building; factories at the edge keep their yard, schools outside the centre their field
  const keeps = L.kind === 'industry' ? Z === 2 : FIELD_CIVIC.has(c.b) && c.tier >= 2 && Z > 0;
  if (c.town && c.tier >= 1 && !keeps) { infill(c, plan, ux0, uy0, ux1, uy1, fx, fw); return; }
  if (fw < 4) return;
  const modern = c.tier >= 5;
  if (L.kind === 'industry') {
    if (modern) {
      const hh = Math.floor((FH - 2) / 2);
      plan.features.push({ x: fx, y: uy0, w: fw, h: hh, kind: 'yard' }, { x: fx, y: uy0 + hh + 2, w: fw, h: FH - hh - 2, kind: 'parking' });
    } else plan.features.push({ x: fx, y: uy0, w: fw, h: FH, kind: 'yard' });
    return;
  }
  if (FIELD_CIVIC.has(c.b) && c.tier >= 2) plan.features.push({ x: fx, y: uy0, w: fw, h: FH, kind: 'field' });
  else if (PARK_CIVIC.has(c.b) && modern) plan.features.push({ x: fx, y: uy0, w: fw, h: FH, kind: 'parking' });
  else {
    plan.features.push({ x: fx, y: uy0, w: fw, h: FH, kind: 'court' });
    for (let t = 0; t < 2; t++) plan.trees.push({ x: fx + 1 + ((c.h >> (t * 4)) % Math.max(1, fw - 2)), y: uy0 + 2 + t * Math.max(2, (FH >> 1)), size: 1 });
  }
}

/** A filled-in lot: a home, or a shop or office by chance. Drawn only: the inspector counts the simulation's own homes. */
function fillLot(c: BlockContext, x: number, y: number, w: number, h: number, n: number, shopP: number): Lot {
  const centre = c.town!.zone === 0;
  const home: LotKind = c.tier <= 1 ? 'hut' : !centre ? 'house' : c.tier >= 5 ? 'apartment' : 'rowhouse';
  const kind = rnd(c, 865 + n) < shopP ? (home === 'apartment' ? 'office' : 'shop') : home;
  return { x, y, w, h, kind, ...lotLook(c, kind, hash3(c.h, n, 42)), yard: centre ? 'paved' : 'garden' };
}

/** A row of homes along the north street, `h` px deep: closed in the centre, with gaps and trees further out. */
function backRow(c: BlockContext, plan: BlockPlan, ux0: number, uy0: number, ux1: number, h: number, behind: boolean): void {
  const z = c.town!.zone;
  const n = z === 0 ? (c.tier >= 5 ? 2 : 3) : z === 1 ? 2 : 1, cw = Math.floor((ux1 - ux0) / Math.max(2, n));
  const row: Lot[] = [];
  for (let k = 0; k < n; k++) {
    if (z > 0 && rnd(c, 860 + k) < (z === 1 ? 0.2 : 0.4)) plan.trees.push({ x: ux0 + k * cw + (cw >> 1), y: uy0 + 4, size: 2 });
    else row.push(fillLot(c, ux0 + k * cw, uy0, z === 0 ? cw : cw - 1, h, k, z === 0 ? 0.35 : 0));
  }
  if (behind) plan.lots.unshift(...row);
  else plan.lots.push(...row);
}

/** Street fronts: homes and shops round a public building or a workshop, a row behind it and one lot beside it. */
function infill(c: BlockContext, plan: BlockPlan, ux0: number, uy0: number, ux1: number, uy1: number, fx: number, fw: number): void {
  const z = c.town!.zone;
  backRow(c, plan, ux0, uy0, ux1, 11, true);
  if (fw < 6) return;
  const h = Math.min(13, uy1 - uy0 - 11); // clear of the row behind
  if (z < 2) plan.lots.push(fillLot(c, fx, uy1 - h, fw, h, 7, z === 0 ? 0.6 : 0.3));
  else for (let t = 0; t < 2; t++) plan.trees.push({ x: fx + 1 + (hash3(c.h, t, 45) % Math.max(1, fw - 2)), y: uy1 - 12 + t * 7, size: (1 + t) as 1 | 2 });
}

/**
 * A point on one of the block's streets for walkers (sidewalk edge) and vehicles (inside the lane),
 * chosen by hash `h` and moved along the street by `t` in [0, 1). Null when the block has no street.
 */
export function streetPoint(plan: BlockPlan, h: number, t: number, lane: boolean): { x: number; y: number; horiz: boolean; seg: number } | null {
  if (!plan.streets.length) return null;
  const seg = h % plan.streets.length;
  const s = plan.streets[seg];
  const horiz = s.axis ? s.axis === 'h' : s.w > s.h;
  const len = horiz ? s.w : s.h, width = horiz ? s.h : s.w;
  const along = Math.min(len - 1, Math.floor((((t % 1) + 1) % 1) * len));
  let across: number;
  if (lane) across = width <= 2 ? Math.min(1, width - 1) : 1 + ((h >> 3) % (width - 2));
  else across = (h >> 5) & 1 ? width - 1 : 0;
  return horiz ? { x: s.x + along, y: s.y + across, horiz, seg } : { x: s.x + across, y: s.y + along, horiz, seg };
}

/** Round 7: the expected share of each home form across a settlement's home districts (for the inspector). */
export function homeForms(bld: readonly number[], tier: number, wealth = 0, ineq = 0): { form: DwellingForm; label: string; share: number }[] {
  const RES = [B.HUT, B.HOUSE, B.TOWNHOUSE, B.TENEMENT, B.APARTMENT, B.SUBURB, B.TOWER, B.ARCOLOGY];
  const acc: Partial<Record<DwellingForm, number>> = {};
  let all = 0;
  for (const t of RES) {
    const n = bld[t] ?? 0;
    if (!n) continue;
    const mix = dwellingMix(t, tier, wealth, ineq);
    let sum = 0;
    for (const v of Object.values(mix)) sum += v ?? 0;
    for (const [f, v] of Object.entries(mix) as [DwellingForm, number][]) {
      acc[f] = (acc[f] ?? 0) + (n * v) / sum;
      all += (n * v) / sum;
    }
  }
  return (Object.entries(acc) as [DwellingForm, number][])
    .map(([form, v]) => ({ form, label: DWELLING_LABEL[form], share: v / all }))
    .sort((a, b) => b.share - a.share);
}

/** The wealth and inequality buckets used by blockContext, for a nation. */
export function wealthBuckets(livingStandard: number, inequality: number): { wealth: number; ineq: number } {
  return { wealth: Math.max(0, Math.min(3, Math.floor((livingStandard - 1) / 1.5))), ineq: Math.max(0, Math.min(4, Math.round((inequality - 0.2) / 0.1))) };
}
