/**
 * Edge masks and the neighbour-aware blend (style pass 1b-T). A mask bit is set when the neighbour in that direction
 * belongs to a different edge group, and `across` names the terrain on that side, so a border dithers toward the ramp
 * that is really there: grass beside rock toward stone, grass beside sand toward beach, deep sea toward the shallows.
 * Corners blend on a radius. Pure and deterministic: the dither is hash3, never a random source or sim.rng.
 */
import { hash3 } from '../../core/rng';
import { TERRAIN, TERRAIN_COUNT, isWaterTerrain, type TerrainId, type TerrainKey } from '../../world/terrain';
import type { Material } from '../art/palette';
import type { RgbaImage } from '../art/raster';
import { CLOSE_PX, groupOf, materialOf, put, rampRgb, seedOf, tone, type Rgb } from './terrain';

/** Bits, in the order N, NE, E, SE, S, SW, W, NW. */
export const N = 1;
export const NE = 2;
export const E = 4;
export const SE = 8;
export const S = 16;
export const SW = 32;
export const W = 64;
export const NW = 128;

const DX = [0, 1, 1, 1, 0, -1, -1, -1];
const DY = [-1, -1, 0, 1, 1, 1, 0, -1];

/** A mask and the terrain across each set side (null where the side is the same group, or off the map). */
export interface Edge {
  mask: number;
  across: readonly (TerrainId | null)[];
}

export const NO_EDGE: Edge = { mask: 0, across: [null, null, null, null, null, null, null, null] };

/** Every set side faces the same terrain u. Used by tools and tests that have no map. */
export function edgeTo(mask: number, u: TerrainId): Edge {
  return { mask, across: DX.map((_, k) => (mask & (1 << k) ? u : null)) };
}

/** How dark each water is. Of two waters the darker one fades into the lighter one, so only the darker one has an edge there. */
const DEPTH: Partial<Record<TerrainKey, number>> = { SHALLOW: 0, LAKE: 1, OCEAN: 2, DEEP: 3 };
/** Two grounds of one group with their own ramps (dry and green grass, forest and taiga): one fades into the other, like two waters. */
const kin = (t: TerrainId, u: TerrainId) => groupOf(t) === groupOf(u) && materialOf(t) !== materialOf(u);
/** One lookup per terrain pair, not per tile: does t get an edge beside u? */
const EDGE_TO: readonly boolean[][] = Array.from({ length: TERRAIN_COUNT }, (_, t) => Array.from({ length: TERRAIN_COUNT }, (_, u) => {
  const a = DEPTH[TERRAIN[t as TerrainId].key], b = DEPTH[TERRAIN[u as TerrainId].key];
  if (a !== undefined && b !== undefined) return a > b;
  return kin(t as TerrainId, u as TerrainId) ? t > u : groupOf(t as TerrainId) !== groupOf(u as TerrainId);
}));

/** Off-map neighbours count as the same group, so the map border never gets an edge. Interior tiles return NO_EDGE (no allocation). */
export function neighbourMask(terrain: Uint8Array, w: number, h: number, x: number, y: number): Edge {
  const edgeBeside = EDGE_TO[terrain[y * w + x]];
  let mask = 0;
  const across: (TerrainId | null)[] = [null, null, null, null, null, null, null, null];
  for (let k = 0; k < 8; k++) {
    const nx = x + DX[k];
    const ny = y + DY[k];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    const u = terrain[ny * w + nx] as TerrainId;
    if (edgeBeside[u]) {
      mask |= 1 << k;
      across[k] = u;
    }
  }
  return mask ? { mask, across } : NO_EDGE;
}

/**
 * A number that names an edge's mask and the terrain across each set side. Equal codes paint equal tiles, so the
 * painter cache and the chunk signature key on it. Every value stays below 2^53.
 */
export function edgeCode(e: Edge): number {
  let acc = 0;
  for (let k = 0; k < 8; k++) acc = acc * 25 + (e.mask & (1 << k) && e.across[k] !== null ? (e.across[k] as number) + 1 : 0);
  return acc * 256 + e.mask;
}

/** Corner geometry: a masked corner blends on a radius `reach` inside a `quad` square, so a convex coast reads as a curve. */
const GEOM_CLOSE = { quad: 3, reach: 2.5 };
const GEOM_MID = { quad: 2, reach: 1.5 };
const geometry = (size: number) => (size === CLOSE_PX ? GEOM_CLOSE : GEOM_MID);

/**
 * The nearest masked side of a pixel, for a tile `size` px wide: its distance (a corner uses the Euclidean distance)
 * and the direction index k (0 N, 1 NE, 2 E, 3 SE, 4 S, 5 SW, 6 W, 7 NW). k is -1 when nothing is in reach.
 * Inside a masked corner's square, the two straight sides of that corner do not apply, so the corner is rounded.
 */
/** Shared result of nearestEdge: it runs per pixel, so each call overwrites this object (callers read d and k at once). */
const NEAR = { d: 99, k: -1 };

export function nearestEdge(mask: number, x: number, y: number, size = CLOSE_PX): { d: number; k: number } {
  const last = size - 1;
  const dN = y, dS = last - y, dE = last - x, dW = x;
  const { quad, reach } = geometry(size);
  const inNE = !!(mask & NE) && dN <= quad && dE <= quad;
  const inSE = !!(mask & SE) && dS <= quad && dE <= quad;
  const inSW = !!(mask & SW) && dS <= quad && dW <= quad;
  const inNW = !!(mask & NW) && dN <= quad && dW <= quad;
  let d = 99, k = -1;
  // the order and the strict < of the candidates are as before: the first equal distance wins
  if (inNE && Math.hypot(dN, dE) <= reach && Math.hypot(dN, dE) < d) { d = Math.hypot(dN, dE); k = 1; }
  if (inSE && Math.hypot(dS, dE) <= reach && Math.hypot(dS, dE) < d) { d = Math.hypot(dS, dE); k = 3; }
  if (inSW && Math.hypot(dS, dW) <= reach && Math.hypot(dS, dW) < d) { d = Math.hypot(dS, dW); k = 5; }
  if (inNW && Math.hypot(dN, dW) <= reach && Math.hypot(dN, dW) < d) { d = Math.hypot(dN, dW); k = 7; }
  if (mask & N && !inNE && !inNW && dN < d) { d = dN; k = 0; }
  if (mask & E && !inNE && !inSE && dE < d) { d = dE; k = 2; }
  if (mask & S && !inSE && !inSW && dS < d) { d = dS; k = 4; }
  if (mask & W && !inSW && !inNW && dW < d) { d = dW; k = 6; }
  NEAR.d = d;
  NEAR.k = k;
  return NEAR;
}

/** The blend of one border: the ramp it dithers toward, a fixed shade (wet sand) or none (own shade mapped), and its falling chance. */
interface Blend {
  ramp: readonly Rgb[];
  shade?: number;
  prob: readonly number[];
}

/** Chance in percent that a pixel at distance d (0..4) of a close border takes the target shade. */
const CLOSE_PROB = [90, 70, 50, 30, 15];
/** The mid border is 2 px deep, so its chance falls faster. */
const MID_PROB = [90, 50];
/** Foam on a mid shallow is a single row. */
const MID_FOAM_PROB = [100];

/**
 * What a tile of terrain t blends toward across the terrain u, or undefined for no blend. Land toward land takes the
 * ramp of u (rock and mountain edges read as scree, the stone ramp). Land beside water takes a wet-sand band on sand
 * and open ground. Water beside land takes foam (mid tier only; close foam is painted by paintWater); beside water it
 * fades (fadeToKin).
 */
const BLEND_CACHE = new Map<number, Blend | undefined>();
/** The blend is a pure function of (t, u, tier), so it is built once per key: blendFor runs per border pixel. */
function blendFor(t: TerrainId, u: TerrainId, size: number): Blend | undefined {
  const key = (t * TERRAIN_COUNT + u) * 2 + (size === CLOSE_PX ? 0 : 1);
  if (BLEND_CACHE.has(key)) return BLEND_CACHE.get(key);
  const b = buildBlend(t, u, size);
  BLEND_CACHE.set(key, b);
  return b;
}

function buildBlend(t: TerrainId, u: TerrainId, size: number): Blend | undefined {
  const mid = size !== CLOSE_PX;
  if (isWaterTerrain(t)) {
    if (!isWaterTerrain(u)) return mid ? { ramp: rampRgb('foam'), shade: 2, prob: MID_FOAM_PROB } : undefined;
    return undefined; // two waters: fadeToKin
  }
  if (isWaterTerrain(u)) {
    const g = groupOf(t);
    if (g !== 'sand' && g !== 'open') return undefined;
    const beach = rampRgb('beach');
    return { ramp: beach, shade: Math.floor(beach.length / 2) - 1, prob: mid ? [90, 50] : [90, 70, 50, 30] };
  }
  const target: Material = groupOf(u) === 'rock' ? 'stone' : materialOf(u);
  return { ramp: rampRgb(target), prob: mid ? MID_PROB : CLOSE_PROB };
}

/** How far a tile fades into its own kind, as a share of the tile: 12 of 32 px close, 3 of 8 at mid zoom. */
const FADE = 0.375;
/**
 * The colour of the neighbour of the same group at pixel (x, y), or null: a darker water takes the lighter one's, dry
 * grass the green one's. `step` is the pixel's own ramp step (-1: foam, left alone). Ground fades in tufts.
 */
function fadeToKin(t: TerrainId, edge: Edge, x: number, y: number, size: number, step: number, seed: number): Rgb | null {
  let d = FADE * size, u: TerrainId | null = null;
  for (let k = 0; k < 8; k++) {
    const v = edge.across[k];
    if (v === null || groupOf(v) !== groupOf(t)) continue;
    const dk = Math.hypot(DX[k] > 0 ? size - 1 - x : DX[k] < 0 ? x : 0, DY[k] > 0 ? size - 1 - y : DY[k] < 0 ? y : 0);
    if (dk < d) { d = dk; u = v; }
  }
  if (u === null || step < 0) return null;
  const water = isWaterTerrain(t), chance = 90 * (1 - d / (FADE * size));
  // tufts of 3 px inside clumps of 8: the line wanders instead of following the tile
  const tuft = water || size !== CLOSE_PX ? 0 : (hash3((x / 3) | 0, (y / 3) | 0, seed + 23) % 100 - 50) * 0.7 + (hash3((x + 3) >> 3, (y + 3) >> 3, seed + 29) % 100 - 50) * 0.8;
  if (hash3(x, y, seed + 17) % 100 >= chance + tuft) return null;
  // rounded down: rounding a shorter ramp up would make rubble a shade too pale
  if (!water) return tone(rampRgb(materialOf(u)), Math.floor((step * (rampRgb(materialOf(u)).length - 1)) / (rampRgb(materialOf(t)).length - 1)));
  // further out the lighter water's darkest step, which lies between the two; the open sea's is as dark as the deep sea
  return tone(rampRgb(materialOf(u)), d < (FADE * size) / 2 || TERRAIN[u].key === 'OCEAN' ? step : 0);
}

/** Does any side face the same group (so the tile fades there)? */
const facesKin = (t: TerrainId, edge: Edge) => edge.across.some((u) => u !== null && groupOf(u) === groupOf(t));

/** The sides of a mask that face another group: those borders are bands, the rest fades (fadeToKin). */
const otherGroups = (t: TerrainId, edge: Edge) => edge.across.reduce<number>((m, u, k) => (u !== null && groupOf(u) !== groupOf(t) ? m | (1 << k) : m), 0);

/**
 * Blend the close tile's borders by dithering toward the terrain across each masked side. A pixel takes the shade of
 * the target ramp with the same relative lightness as its own shade, so only ramp colours appear. Rock and ice keep a
 * dark 1 px seam where they meet water, and dither into other land.
 */
export function applyEdges(img: RgbaImage, t: TerrainId, edge: Edge, variant: number): void {
  if (!edge.mask) return;
  const own = rampRgb(materialOf(t));
  const seam = groupOf(t) === 'rock' || groupOf(t) === 'ice';
  const seed = seedOf(t, variant);
  const other = otherGroups(t, edge), fades = facesKin(t, edge);
  const stepAt = (o: number) => own.findIndex((c) => c[0] === img.data[o] && c[1] === img.data[o + 1] && c[2] === img.data[o + 2]);
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      const c = fades ? fadeToKin(t, edge, x, y, CLOSE_PX, stepAt((y * img.width + x) * 4), seed) : null;
      if (c) put(img, x, y, c);
      if (c || isWaterTerrain(t)) continue; // foam and shore are painted by paintWater
      const { d, k } = nearestEdge(other, x, y);
      if (k < 0) continue;
      const u = edge.across[k];
      if (seam && d === 0 && u !== null && isWaterTerrain(u)) {
        put(img, x, y, own[0]);
        continue;
      }
      const b = u === null ? undefined : blendFor(t, u, CLOSE_PX);
      if (!b || d >= b.prob.length || hash3(x, y, seed + 11) % 100 >= b.prob[Math.floor(d)]) continue;
      const i = stepAt((y * img.width + x) * 4);
      if (i >= 0) put(img, x, y, b.shade !== undefined ? tone(b.ramp, b.shade) : tone(b.ramp, Math.round((i * (b.ramp.length - 1)) / (own.length - 1))));
    }
}

/**
 * The water step of a shore band (style pass 1b-T, spec addendum 3): the dark step (ramp 0) where the land lies north
 * (directions N, NE, NW: its shadow under the top-left light), else the light step (ramp 2, one above the base).
 */
export const shoreTone = (k: number): number => (k === 0 || k === 1 || k === 7 ? 0 : 2);

/**
 * The mid tier's 8 px border (style pass 1b-T): a dithered band toward the neighbour ramp, drawn over the flat 8 px
 * sprite. Each entry is one pixel and its ramp colour. Pure, so it bakes into the cached chunk.
 */
export function midBorder(t: TerrainId, edge: Edge, variant: number): { x: number; y: number; c: Rgb }[] {
  const out: { x: number; y: number; c: Rgb }[] = [];
  if (!edge.mask) return out;
  const size = 8;
  const seed = seedOf(t, variant);
  // water beside land: a 2 px shore band past the foam (distances 1 and 2), see shoreTone
  let land = 0;
  if (isWaterTerrain(t)) edge.across.forEach((u, k) => { if (u !== null && !isWaterTerrain(u)) land |= 1 << k; });
  // corner-only land (a diagonal touch, no N, E, S or W side) gives no band: the foam corner dither stays
  if (!(land & (N | E | S | W))) land = 0;
  const R = rampRgb(materialOf(t));
  const flat = Math.floor(R.length / 2); // the flat colour of every terrain at this zoom (overviewRgb)
  const other = otherGroups(t, edge), fades = facesKin(t, edge);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      if (land) {
        const s = nearestEdge(land, x, y, size);
        if (s.d >= 1 && s.d < 3) {
          out.push({ x, y, c: tone(R, shoreTone(s.k)) });
          continue;
        }
      }
      const { d, k } = nearestEdge(other, x, y, size);
      const u = k < 0 ? null : edge.across[k];
      const b = u === null || u === undefined ? undefined : blendFor(t, u, size);
      if (b && d < b.prob.length && hash3(x, y, seed + 13) % 100 < b.prob[Math.floor(d)]) out.push({ x, y, c: tone(b.ramp, b.shade ?? Math.floor(b.ramp.length / 2)) });
      else if (fades) {
        const c = fadeToKin(t, edge, x, y, size, flat, seed);
        if (c) out.push({ x, y, c });
      }
    }
  return out;
}
