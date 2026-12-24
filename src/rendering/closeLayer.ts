/**
 * The close layer (round 11 Task 7): at close zoom every tile is drawn at 32 px (CLOSE_PX), not only the city districts.
 * Each 8×8-tile chunk is baked once into a canvas, in this order: the painted ground of every tile (painters/) with its
 * fields and rivers, the road and rail lines, the nature kit's decor at 1:1 (natureScatter.ts, layer 2), the nature and building sprites at
 * ×4 (placeholder scale until sub-project 2), then the city blocks of the district tiles
 * and the 2×2 landmarks. Chunks are invalidated by the simulation's dirty flags (mapped from 16-tile map chunks), baked
 * a few per frame nearest first (`budget`), and evicted least-recently-used. A chunk that is not ready is skipped, so
 * the mid terrain under it shows. The layer only reads the sim: its variants come from hash3 of the tile coordinates.
 */
import type { Sim } from '../sim/context';
import type { Atlas } from './atlas';
import { BLDF, HAZARD, type TileMap } from '../world/tilemap';
import { TERRAIN, T, isWaterTerrain, type TerrainId } from '../world/terrain';
import { hash3 } from '../core/rng';
import { CLOSE_PX, PainterCache, VARIANTS, neighbourMask, type Edge } from './painters/index';
import { blockContext, blockSignature, groundOf, isDetailTile, streetFor, streetsOn } from './cityBlocks';
import { citySides, edgePlants, landSides } from './cityEdge';
import { BlockPainter, DCHUNK, DPAD, DetailCache, detailChunksOf } from './cityLayer';
import { FrameStats } from './frameStats';
import { buildingShown, fieldSig, paintField, workShift } from './fields';
import { drawOps, networkOps, radiationOf, RADIATION_TINT, smogColor, smogOf, type NetOp } from './networks';
import { paintRivers, riverMask, riverSig } from './rivers';
import type { Quality } from './quality';
import { markPainted } from './gl/canvasVersion';
import { closeBuildingId, tileFacing } from './art/closeArt';
import { ERA_GROUPS, civEraStamp, tileEraGroup, type EraGroup } from './art/eraTheme';
import { decorAnchor, natureScatter, nearTownMaskOf, noSpotBlocked, treeStand, type Decor } from './natureScatter';
import { B, BUILDING_KEY_BY_ID } from '../civilizations/buildingTypes';
import { BUILDINGS } from '../civilizations/buildings';

/** Placeholder scale of the map sprites at close zoom (sub-project 2 replaces them with 32-px art). */
const SPRITE_SCALE = 4;
/** The mid layer draws 8 px per tile; the close layer draws the same line networks at this scale (32 px per tile). */
const LINE_SCALE = CLOSE_PX / 8;
/** Seeds of the per-tile hashes (kept apart from the mid layer's, so the two never line up by accident). */
const VARIANT_SEED = 91;
/** Spare canvases kept for reuse; the rest go to the garbage collector. */
const SPARE_MAX = 8;

/** One tile of a chunk, as the bake reads it: everything the painted look depends on (see planSignature). */
export interface TileEntry {
  i: number;
  x: number;
  y: number;
  terrain: TerrainId;
  /** The neighbour-aware edge: the sides that differ and the terrain across each (painters/edges.ts). */
  edge: Edge;
  variant: number;
  /** What the river water on this tile depends on (rivers.ts), 0 when there is none. */
  river: number;
  /** The tile's era group (eraTheme.ts): the owner's, or wild. Enters the bake signature. */
  era: EraGroup;
  /** The nature kit's pieces on this tile (natureScatter.ts), drawn 1:1: ground decor, then trees, peaks or a knoll. */
  decor: Decor[];
  bld: number;
  /** A city district: drawn as its close-up block. */
  city: boolean;
  blockSig: number;
  /** City tiles: the sides that meet land and the grounds across the straight sides, which shape the soft edge (cityEdge.ts). */
  edgeSig: number;
  /** Farm and quarry tiles: what the field or pit drawn here depends on (fields.ts), 0 elsewhere. */
  field: number;
  /** The town's main street over open land, or the streets round a 2 × 2 landmark (streetsOn), 0 when none. */
  street: number;
  /** Road and rail tiers, the smog band and radiation: the mid layer's line networks and tints (networks.ts). */
  road: number;
  rail: number;
  smog: number;
  rad: boolean;
}

/**
 * What stands on a tile without a building, by the mid layer's rules but small and many (house scale): two peaks on a
 * mountain, a knoll on every third hill, else trees by the drawn look: four, six in thick growth, two beside a road or rail.
 */
function standOf(m: TileMap, vegShown: Uint8Array, i: number, x: number, y: number): Decor[] {
  const t = m.terrain[i] as TerrainId, h = hash3(x, y, 20), col = x % DCHUNK, row = y % DCHUNK;
  const road = m.roadTier(i) > 0 || m.railTier(i) > 0;
  if (isDetailTile(m, i) || m.hazard[i] & HAZARD.VENT) return [];
  if (t === T.MOUNTAIN) return road ? [] : treeStand([m.temp[i] < 2 ? 'snowpeak' : 'peak'], 2, h, col, row); // a road goes through a pass
  if (t === T.HILLS && hash3(x, y, 11) % 3 === 0) return road ? [] : treeStand(['hill'], 1, h, col, row);
  const { water, trees } = TERRAIN[t];
  if (water || !trees.length || vegShown[i] < 2 || m.fire[i]) return [];
  const kinds = m.temp[i] < -2 && trees.includes('pine') ? ['snowpine'] : trees;
  return treeStand(kinds, road ? 2 : vegShown[i] === 4 ? 6 : 4, h, col, row, road);
}

/** A tile the nature kit leaves bare: buildings and city lots, streets and rails, water, and volcano vents. */
export function decorBlocked(m: TileMap, i: number): boolean {
  return !!m.bld[i] || isDetailTile(m, i) || m.roadTier(i) > 0 || m.railTier(i) > 0 || isWaterTerrain(m.terrain[i]) || !!(m.hazard[i] & HAZARD.VENT);
}

/** Whether a plant's foot (three pixels wide) stands in the river. */
const inWater = (wet: Uint8Array, d: Decor): boolean => [-1, 0, 1].some((a) => wet[Math.min(CLOSE_PX - 1, d.y) * CLOSE_PX + Math.min(CLOSE_PX - 1, Math.max(0, d.x + a))]);

/** The tile entries of detail chunk k (fewer on a ragged right or bottom edge). Pure: reads the sim, never mutates it. */
export function planChunk(sim: Sim, k: number): TileEntry[] {
  const m = sim.w.map;
  const cx = Math.ceil(m.w / DCHUNK);
  const x0 = (k % cx) * DCHUNK, y0 = Math.floor(k / cx) * DCHUNK;
  const out: TileEntry[] = [];
  const near = nearTownMaskOf(sim);
  // each block's ground is asked for by up to four neighbours, so it is worked out once per plan (the colour as a number)
  const grounds = new Map<number, number>();
  const groundAt = (x: number, y: number): number => {
    if (!m.inBounds(x, y)) return 0;
    const j = y * m.w + x;
    let g = grounds.get(j);
    if (g === undefined) { const c = blockContext(sim, j); grounds.set(j, (g = c ? parseInt(groundOf(c).slice(1), 16) : 0)); }
    return g;
  };
  const edgeSignature = (x: number, y: number): number =>
    [groundAt(x, y - 1), groundAt(x + 1, y), groundAt(x, y + 1), groundAt(x - 1, y)].reduce((h, g) => Math.imul(h ^ g, 16777619), landSides(m, x, y) + 1);
  for (let y = y0; y < Math.min(m.h, y0 + DCHUNK); y++)
    for (let x = x0; x < Math.min(m.w, x0 + DCHUNK); x++) {
      const i = y * m.w + x;
      const city = isDetailTile(m, i);
      const c = city ? blockContext(sim, i) : null;
      // decorBlocked is per tile (every spot of a blocked tile is blocked), so a blocked tile skips the scatter
      const stand = m.bld[i] ? [] : standOf(m, sim.vegShown, i, x, y);
      const decor = m.terrain[i] === T.MOUNTAIN || decorBlocked(m, i) ? [] : [
        ...natureScatter(m.terrain[i], stand.length > 2 ? 0 : m.fert[i], tileEraGroup(sim, i), near[i] === 1, hash3(x, y, 13), noSpotBlocked),
        ...edgePlants(m.terrain[i], citySides(m, x, y), hash3(x, y, 67), noSpotBlocked), // the city's greenery spills over its border
      ];
      decor.push(...stand); // under the trees the ground carries little (fertility 0), so the wood shows no pattern
      const river = riverSig(m, i), wet = river && decor.length ? riverMask(m, i) : null;
      const st = c && BUILDINGS[c.b].footprint !== 2 ? null : streetsOn(sim, i), wide = st ? streetFor(st.tier, 3).w : 0;
      out.push({
        i,
        x,
        y,
        terrain: m.terrain[i] as TerrainId,
        edge: neighbourMask(m.terrain, m.w, m.h, x, y),
        variant: hash3(x, y, VARIANT_SEED) % VARIANTS,
        river,
        era: tileEraGroup(sim, i),
        decor: decor.filter((d) => !(st?.e && d.x >= CLOSE_PX - wide) && !(st?.s && d.y >= CLOSE_PX - wide) && !(wet && inWater(wet, d))), // nothing stands on the street or in the river
        bld: m.bld[i],
        city,
        blockSig: c ? blockSignature(c) : 0,
        edgeSig: city || m.bldFlags[i] & BLDF.PART ? edgeSignature(x, y) : 0,
        field: fieldSig(m, i),
        street: st && (st.e || st.s) ? 1 + st.tier * 16 + st.e * 4 + st.s : 0,
        road: m.roadTier(i),
        rail: m.railTier(i),
        smog: smogOf(m, i),
        rad: radiationOf(m, i),
      });
    }
  return out;
}

/** A hash of a chunk's plan: equal plans give equal signatures, so a yearly check can spot a changed chunk. */
export function planSignature(es: readonly TileEntry[]): number {
  let h = 2166136261;
  const mix = (v: number) => { h = Math.imul(h ^ v, 16777619); };
  for (const e of es) {
    mix(e.terrain); mix(e.edge.mask); for (const u of e.edge.across) mix(u === null ? 0 : u + 1); mix(e.variant); mix(e.river); mix(e.bld); mix(e.blockSig); mix(e.edgeSig); mix(e.field); mix(e.street); mix(e.city ? 1 : 0);
    mix(e.road); mix(e.rail); mix(e.smog); mix(e.rad ? 1 : 0);
    mix(ERA_GROUPS.indexOf(e.era));
    for (const d of e.decor) { for (let c = 0; c < d.id.length; c++) mix(d.id.charCodeAt(c)); mix(d.x); mix(d.y); }
    mix(0x100); // separates one tile's fields from the next
  }
  return h >>> 0;
}

/** Task 12 fix round 1: at Low, a dirty chunk that already has a bake is rebaked at most once per this many ms. */
export const LOW_REBAKE_MS = 2000;

/**
 * Whether a dirty, already-baked chunk may be rebaked now. Only Low waits; a time that went back (a reset clock) is allowed.
 * Never-baked chunks are not asked: refresh bakes them under the budget.
 */
export function rebakeAllowed(quality: Quality, nowMs: number, lastBakeMs: number): boolean {
  if (quality !== 'low' || nowMs < lastBakeMs) return true;
  return nowMs - lastBakeMs >= LOW_REBAKE_MS;
}

/** The close layer's painter cache capacity (keys are terrain, edge code, variant). */
export const CLOSE_PAINTER_CAP = 4096;

export class CloseLayer {
  /** The cache never holds fewer chunks than this; it grows to 1.5 × the visible chunks (capacityFor). */
  static readonly CAP = 48;

  /** Cache capacity for `visible` visible chunks: at least CAP, and room for 50 % more so a pan does not thrash. */
  static capacityFor(visible: number): number {
    return Math.max(CloseLayer.CAP, Math.ceil(1.5 * visible));
  }

  /** Time of each chunk bake (ms); the renderer publishes its p95 as data-bake-p95. */
  readonly bakeMs = new FrameStats();
  /** Chunk bakes so far (the e2e test: it must stop rising once the view settles). */
  redraws = 0;
  /** Chunks baked per frame at most (quality Low uses 1, Task 10). */
  budget = 2;
  readonly cx: number;
  readonly cy: number;
  private cache: DetailCache<HTMLCanvasElement>;
  private cap = CloseLayer.CAP;
  private spare: HTMLCanvasElement[] = [];
  /** Per detail chunk: 1 when it must be baked again before it is drawn. */
  dirty: Uint8Array;
  /** Per detail chunk: 1 when the dirty came from a map change (player or disaster); it skips Low's rebake wait. */
  private urgent: Uint8Array;
  /** Per detail chunk: the plan signature at its last bake. */
  private sig: Uint32Array;
  /** The era stamp at the last era check (shared with the mid layer, eraTheme.civEraStamp). */
  private eraStamp = 0;
  /** Chunks re-planned by era checks so far (test hook: a change inside one era group re-plans none). */
  eraReplans = 0;
  /** Per detail chunk: the render time (ms) of its last bake (Low's rebake wait, rebakeAllowed). */
  private bakedAt: Float64Array;
// shortcut: cap 4096 x 4 KB tiles = 16 MB worst case (a computed bound; the bytes are not measured on a device); grown maps use 3,265 to 3,276 keys (eras 3, 6, 10: docs/data/round11/art/gate/final-fix/painter-keys.txt). If phones run short of memory, key the blend on the edge group instead of the terrain.
  private painters = new PainterCache(CLOSE_PAINTER_CAP);
  private blocks: BlockPainter;

  constructor(
    private sim: Sim,
    private atlas: Atlas,
    private spriteIdFor: (i: number) => string | undefined,
    private newCanvas: () => HTMLCanvasElement = () => document.createElement('canvas'),
  ) {
    const m = sim.w.map;
    this.cx = Math.ceil(m.w / DCHUNK);
    this.cy = Math.ceil(m.h / DCHUNK);
    this.dirty = new Uint8Array(this.cx * this.cy).fill(1);
    this.urgent = new Uint8Array(this.cx * this.cy);
    this.sig = new Uint32Array(this.cx * this.cy);
    this.bakedAt = new Float64Array(this.cx * this.cy);
    this.cache = new DetailCache<HTMLCanvasElement>(this.cap);
    this.blocks = new BlockPainter(sim, atlas, spriteIdFor);
  }

  /** Current cache capacity (CAP or more, see capacityFor). */
  capacity(): number {
    return this.cap;
  }

  /** Chunk k is baked and may be drawn (a dirty chunk keeps its last bake until it is rebaked). */
  ready(k: number): boolean {
    return this.cache.has(k);
  }

  /** Every detail chunk inside map chunk k is ready, so the map underneath may leave out its city buildings. */
  readyForMapChunk(k: number): boolean {
    const m = this.sim.w.map;
    return detailChunksOf(k, m.w, m.h).every((d) => this.ready(d));
  }

  /** A map chunk changed: its detail chunks are baked again. An urgent change (a player or disaster) skips Low's rebake wait. */
  markMapChunk(k: number, urgent = false): void {
    const m = this.sim.w.map;
    for (const d of detailChunksOf(k, m.w, m.h)) {
      this.dirty[d] = 1;
      if (urgent) this.urgent[d] = 1;
    }
  }

  /** Forget every bake (a new sim): the canvases are kept for reuse, nothing from the old world is drawn again. */
  invalidateAll(): void {
    this.dirty.fill(1);
    this.release(this.cache.clear());
  }

  /**
   * Every frame (fix round 1, review focus 3): when a nation changes era group, re-plan the cached chunks and mark dirty those
   * whose signature moved, so the close tier never shows an old era look while the mid tier shows the new one. Cheap when
   * nothing changed: one stamp compare.
   */
  eraCheck(): void {
    const stamp = civEraStamp(this.sim);
    if (stamp === this.eraStamp) return;
    this.eraStamp = stamp;
    for (let k = 0; k < this.dirty.length; k++) {
      if (!this.cache.has(k) || this.dirty[k]) continue;
      this.eraReplans++;
      if (planSignature(planChunk(this.sim, k)) !== this.sig[k]) this.dirty[k] = 1;
    }
  }

  /** Once a simulated year: bake again the cached chunks whose plan signature changed (terrain, city size band, ethos). */
  yearlyCheck(): void {
    for (let k = 0; k < this.dirty.length; k++) {
      if (!this.cache.has(k) || this.dirty[k]) continue;
      if (planSignature(planChunk(this.sim, k)) !== this.sig[k]) this.dirty[k] = 1;
    }
  }

  /**
   * Bake up to `budget` chunks among `wanted` (the visible ones, nearest first). The cache grows to fit `wanted`.
   * At Low, a dirty chunk that already has a bake waits for rebakeAllowed (it keeps its last bake meanwhile).
   */
  refresh(wanted: number[], budget: number, quality: Quality = 'high', nowMs = 0): void {
    const cap = CloseLayer.capacityFor(wanted.length);
    if (cap !== this.cap) {
      this.cap = cap;
      this.release(this.cache.setMax(cap));
    }
    let n = 0;
    for (const k of wanted) {
      if (n >= budget) break;
      if (this.dirty[k] || !this.cache.has(k)) {
        if (this.cache.has(k) && !this.urgent[k] && !rebakeAllowed(quality, nowMs, this.bakedAt[k])) continue;
        this.bake(k, nowMs);
        this.dirty[k] = 0;
        this.urgent[k] = 0;
        n++;
      }
    }
  }

  get(k: number): HTMLCanvasElement | null {
    const c = this.cache.get(k);
    if (c) this.cache.want(k);
    return c ?? null;
  }

  private release(canvases: HTMLCanvasElement[]): void {
    this.spare.push(...canvases);
    if (this.spare.length > SPARE_MAX) this.spare.length = SPARE_MAX;
    this.cache.evicted.length = 0;
  }

  private alloc(k: number): HTMLCanvasElement {
    const have = this.cache.get(k);
    if (have) return have;
    const c = this.spare.pop() ?? this.newCanvas();
    c.width = DCHUNK * CLOSE_PX;
    c.height = DCHUNK * CLOSE_PX + DPAD;
    markPainted(c); // setting width clears the canvas, reused spares included
    this.release(this.cache.put(k, c));
    return c;
  }

  private bake(k: number, nowMs: number): void {
    const t0 = performance.now();
    this.redraws++;
    this.bakedAt[k] = nowMs;
    const m = this.sim.w.map;
    const c = this.alloc(k);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const x0 = (k % this.cx) * DCHUNK, y0 = Math.floor(k / this.cx) * DCHUNK;
    const es = planChunk(this.sim, k);
    this.sig[k] = planSignature(es);
    const ops: NetOp[] = [];
    // 1. the painted ground of every tile, assembled in one buffer and put once (rows of 32 px per tile)
    const W = DCHUNK * CLOSE_PX;
    const ground = ctx.createImageData(W, W);
    for (const e of es) {
      const img = this.painters.get(e.terrain, e.edge, e.variant);
      const bx = (e.x - x0) * CLOSE_PX, by = (e.y - y0) * CLOSE_PX;
      for (let r = 0; r < CLOSE_PX; r++) ground.data.set(img.data.subarray(r * CLOSE_PX * 4, (r + 1) * CLOSE_PX * 4), ((by + r) * W + bx) * 4);
      if (e.field) paintField(ground.data, W, bx, by, m, e.i, 1);
    }
    if (es.some((e) => e.river)) paintRivers(ground.data, W, m, x0, y0, DCHUNK, DCHUNK, 1);
    ctx.putImageData(ground, 0, DPAD);
    // 1b. the land tints (smog, radiation) as the mid layer draws them over the ground
    for (const e of es) {
      if (isWaterTerrain(e.terrain)) continue;
      const ox = (e.x - x0) * CLOSE_PX, oy = (e.y - y0) * CLOSE_PX + DPAD;
      if (e.smog) { ctx.fillStyle = smogColor(e.smog); ctx.fillRect(ox, oy, CLOSE_PX, CLOSE_PX); }
      if (e.rad) { ctx.fillStyle = RADIATION_TINT; ctx.fillRect(ox, oy, CLOSE_PX, CLOSE_PX); }
    }
    // 1c. the roads and rails: the mid layer's rules (networks.ts), drawn at LINE_SCALE
    for (const e of es) {
      drawOps(ctx, networkOps(m, e.x, e.y, ops), (e.x - x0) * CLOSE_PX, (e.y - y0) * CLOSE_PX + DPAD, LINE_SCALE);
      if (e.street && !e.city) this.blocks.openStreets(ctx, e.i, (e.x - x0) * CLOSE_PX, (e.y - y0) * CLOSE_PX + DPAD);
    }
    // 2. nature, then the buildings of one tile that are not city blocks (step 4 draws every 2×2 building)
    for (const e of es) {
      const ox = (e.x - x0) * CLOSE_PX, oy = (e.y - y0) * CLOSE_PX + DPAD;
      for (const d of e.decor) { const a = decorAnchor(d); this.atlas.draw(ctx, d.id, ox + a.x, oy + a.y); } // the nature kit's scatter (layer 2)
      if (e.bld && !e.city && BUILDINGS[e.bld].footprint === 1 && buildingShown(m, e.i, e.street > 0)) {
        // a hand-drawn 32×32 (+16) grid at 1:1, else the map sprite scaled (closeCoverage.test.ts: no type needs it today)
        const hand = closeBuildingId(this.atlas, BUILDING_KEY_BY_ID[e.bld], m.bldFlags[e.i] & BLDF.TIER_MASK, tileFacing(m, e.i));
        const at = workShift(m, e.i, e.street > 0);
        if (hand) this.atlas.draw(ctx, hand, ox + CLOSE_PX / 2 + at.x, oy + CLOSE_PX - 1 + at.y, 0, this.ownerColor(e.i), false, true, 1, e.era);
        else {
          const id = this.spriteIdFor(e.i);
          if (id) this.stamp(ctx, id, this.ownerColor(e.i), true, ox, oy, e.era);
        }
      }
    }
    // 3. city blocks of the district tiles (and the plazas of 2×2 parts)
    for (const e of es) {
      if (e.city || (m.bldFlags[e.i] & BLDF.PART && m.settle[e.i])) this.blocks.drawTileBlock(ctx, e.i, (e.x - x0) * CLOSE_PX, (e.y - y0) * CLOSE_PX + DPAD);
    }
    // 4. the 2×2 buildings, including ones anchored just outside this chunk
    for (let y = y0 - 1; y < y0 + DCHUNK; y++)
      for (let x = x0 - 1; x < x0 + DCHUNK; x++) {
        if (!m.inBounds(x, y)) continue;
        this.blocks.drawLandmark(ctx, y * m.w + x, (x - x0) * CLOSE_PX, (y - y0) * CLOSE_PX + DPAD);
      }
    markPainted(c); // the whole chunk was cleared and drawn
    this.bakeMs.push(performance.now() - t0);
  }

  /** A sprite at ×SPRITE_SCALE, its anchor on the tile's bottom centre (ox, oy is the tile's top left). */
  private stamp(ctx: CanvasRenderingContext2D, id: string, tint: string | undefined, muted: boolean, ox: number, oy: number, group?: EraGroup): void {
    const spr = this.atlas.get(id, tint, muted, group);
    if (!spr) return;
    ctx.drawImage(spr.canvas, 0, 0, spr.w, spr.h, ox + CLOSE_PX / 2 - spr.ax * SPRITE_SCALE, oy + CLOSE_PX - spr.ay * SPRITE_SCALE, spr.w * SPRITE_SCALE, spr.h * SPRITE_SCALE);
  }

  private ownerColor(i: number): string | undefined {
    const o = this.sim.w.map.owner[i];
    return o ? this.sim.w.civs.get(o)?.color : undefined;
  }
}
