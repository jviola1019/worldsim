/**
 * Static world layer, cached per 16x16-tile chunk. Each chunk canvas holds
 * ground tiles, relief shading, rivers, roads/rails, vegetation, relief
 * sprites and buildings (with top padding for overhang). Chunks are redrawn
 * only when the simulation marks them dirty, a few per frame, nearest first.
 * At far zoom an overview image (1 px per tile) is used instead.
 */
import type { Sim } from '../sim/context';
import { CHUNK, pollutionLook } from '../sim/context';
import { TILE } from './camera';
import type { Atlas } from './atlas';
import { TERRAIN, TERRAIN_COUNT, T, isWaterTerrain, type TerrainId } from '../world/terrain';
import { hash3 } from '../core/rng';
import { BLDF, HAZARD } from '../world/tilemap';
import { BUILDING_KEY_BY_ID, B } from '../civilizations/buildingTypes';
import { BUILDINGS } from '../civilizations/buildings';
import { overviewRgb } from './painters/terrain';
import { midBorder, neighbourMask, type Edge } from './painters/index';
import { edgeCode } from './painters/edges';
import { hillId } from './art/terrain';
import { vegVariants } from './art/vegetation';
import { sportsVenueSprite, eraVenueSprite, airportSprite, portSprite, housingStyleForEthos, type Sport } from './art/select';
import type { SportKey } from '../culture/sports';
import { isDetailTile, streetColor, streetFor, streetsOn } from './cityBlocks';
import { REACH, townStamp } from './townPlan';
import { RADIATION_TINT, drawOps, networkOps, smogColor, type NetOp } from './networks';
import { ChunkSweep, chunkRect, paintOverview, OVERVIEW_GROW } from './pixelCache';
import { rebakeAllowed } from './closeLayer';
import { buildingShown, isOpenWork, paintField, workShift } from './fields';
import { paintRivers } from './rivers';
import { civEraStamp, eraLook, lateBand, renewed, tileLook } from './art/eraTheme';
import { LATE_LOOKS, LATE_MAP_KEYS } from './art/future';
import { midDecorOf } from './midDecor';
import type { Quality } from './quality';
import { markPainted } from './gl/canvasVersion';

/** Which venue sprite each simulated sport plays in. */
const SPORT_VENUE: Record<SportKey, Sport> = {
  wrestling: 'arena', ballgame: 'ballgame', chariot: 'chariot', football: 'football', baseball: 'baseball', basketball: 'basketball',
  gridiron: 'football', hockey: 'hockey', esports: 'basketball', drone: 'athletics', gravball: 'grav',
};

export const PAD = 24; // overhang padding above each chunk (px)
export class TerrainLayer {
  chunks: (HTMLCanvasElement | null)[];
  dirty: Uint8Array;
  /** Per chunk: the render time (ms) of its last bake (Low's rebake wait, rebakeAllowed). */
  private bakedAt: Float64Array;
  /** Per chunk: the era-group signature at its last bake (a nation's era change rebuilds the mid chunk, layer 2). */
  private eraSig: Uint32Array;
  /** The civ-era stamp at the last era check: the full chunk walk runs only when some nation changed era (cheap per year). */
  private eraStamp = 0;
  /** Per chunk: its mid decor stamp (a canvas of the decor drawn once) and the hash of the decor list it holds. */
  private readonly decorStamps = new Map<number, { sig: number; canvas: HTMLCanvasElement }>();
  /** Mid decor stamps rendered so far (test and perf hook): a re-bake with an unchanged list renders none. */
  midStampRenders = 0;
  /** Mid-tier coast borders per terrain, by edge code and variant (pixel lists, no canvas per key). */
  private readonly borders: Map<number, ReturnType<typeof midBorder>>[] = Array.from({ length: TERRAIN_COUNT }, () => new Map());
  /** Per settlement: the town stamp its chunks were last drawn for. */
  private towns = new Map<number, number>();
  /** The chunk's border pixels, stamped once per bake (one putImageData, one drawImage). */
  private readonly borderCanvas: HTMLCanvasElement;
  private readonly borderCtx: CanvasRenderingContext2D;
  private readonly borderPx: ImageData;
  overview: HTMLCanvasElement;
  private overviewData: ImageData;
  private overviewDirty = true;
  /** Chunks whose overview pixels are stale. */
  private overviewZones: ChunkSweep;
  /** Overview chunks repainted so far (test and perf hook). */
  overviewRepaints = 0;
  private cx: number;
  private cy: number;
  private lru: number[] = [];
  maxCached = 220;

  /**
   * `skipDetail`: leave out the buildings of close-up city tiles (drawn by CityLayer instead), so
   * their 8-px sprites do not poke out above the 32-px blocks at close zoom.
   */
  constructor(private sim: Sim, private atlas: Atlas, private opts: { skipDetail?: boolean; maxCached?: number } = {}) {
    if (opts.maxCached) this.maxCached = opts.maxCached;
    const m = sim.w.map;
    this.cx = Math.ceil(m.w / CHUNK);
    this.cy = Math.ceil(m.h / CHUNK);
    this.chunks = new Array(this.cx * this.cy).fill(null);
    this.dirty = new Uint8Array(this.cx * this.cy).fill(1);
    this.bakedAt = new Float64Array(this.cx * this.cy);
    this.eraSig = new Uint32Array(this.cx * this.cy);
    this.overview = document.createElement('canvas');
    this.overview.width = m.w;
    this.overview.height = m.h;
    this.overviewData = this.overview.getContext('2d')!.createImageData(m.w, m.h);
    this.overviewZones = new ChunkSweep(this.cx * this.cy);
    this.borderCanvas = document.createElement('canvas');
    this.borderCanvas.width = this.borderCanvas.height = CHUNK * TILE;
    // a CPU-side staging canvas: it is written with putImageData once per bake, and a GPU canvas would upload each time
    this.borderCtx = this.borderCanvas.getContext('2d', { willReadFrequently: true })!;
    this.borderPx = this.borderCtx.createImageData(CHUNK * TILE, CHUNK * TILE);
  }

  /** Pull dirty flags from the simulation; `onDirty` lets other layers follow the same changes. */
  syncDirty(onDirty?: (k: number) => void): void {
    const sd = this.sim.chunkDirty;
    for (let k = 0; k < sd.length; k++)
      if (sd[k]) {
        this.dirty[k] = 1;
        sd[k] = 0;
        this.overviewDirty = true;
        this.overviewZones.mark(k);
        onDirty?.(k);
      }
  }

  markDirty(k: number): void {
    this.dirty[k] = 1;
  }

  invalidateAll(): void {
    this.dirty.fill(1);
    this.overviewDirty = true;
    this.overviewZones.markAll();
  }

  /** Rewrite only the overview pixels of chunks that changed (WorldBox-style), one dirty rectangle each. */
  updateOverview(): number {
    if (!this.overviewDirty) return 0;
    this.overviewDirty = false;
    const m = this.sim.w.map;
    const ks = this.overviewZones.take();
    const ctx = this.overview.getContext('2d')!;
    for (const k of ks) {
      const r = chunkRect(m, k, OVERVIEW_GROW);
      paintOverview(m, this.overviewData.data, r, this.sim.vegShown);
      ctx.putImageData(this.overviewData, 0, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0);
      markPainted(this.overview, { x: r.x0, y: r.y0, w: r.x1 - r.x0, h: r.y1 - r.y0 });
    }
    this.overviewRepaints += ks.length;
    return ks.length;
  }

  /** Redraw up to `budget` dirty chunks among `wanted` (visible) ones. */
  /** Bakes up to `budget` wanted chunks that are dirty or missing. At Low a baked dirty chunk waits for rebakeAllowed (2026-12-10). */
  refresh(wanted: number[], budget: number, quality: Quality = 'high', nowMs = 0): void {
    const stamp = civEraStamp(this.sim);
    if (stamp !== this.eraStamp) {
      this.eraStamp = stamp;
      this.eraCheck();
    }
    this.townCheck();
    let n = 0;
    for (const k of wanted) {
      if (n >= budget) break;
      const has = !!this.chunks[k];
      if (!this.dirty[k] && has) continue;
      if (has && !rebakeAllowed(quality, nowMs, this.bakedAt[k])) continue; // keeps its last bake meanwhile
      this.drawChunk(k);
      this.dirty[k] = 0;
      this.bakedAt[k] = nowMs;
      n++;
    }
  }

  get(k: number): HTMLCanvasElement | null {
    return this.chunks[k];
  }

  /** A hash of the era groups of chunk k's tiles: it changes when a nation changes era group (style pass layer 2). */
  private eraSignature(k: number): number {
    const m = this.sim.w.map;
    const x0 = (k % this.cx) * CHUNK, y0 = Math.floor(k / this.cx) * CHUNK;
    let h = 2166136261;
    for (let y = y0; y < Math.min(m.h, y0 + CHUNK); y++)
      for (let x = x0; x < Math.min(m.w, x0 + CHUNK); x++) h = Math.imul(h ^ this.lookAt(y * m.w + x), 16777619);
    return h >>> 0;
  }

  /** Marks a baked chunk dirty when its era signature moved (only when a nation changed era). */
  private eraCheck(): void {
    for (let k = 0; k < this.chunks.length; k++)
      if (this.chunks[k] && this.eraSignature(k) !== this.eraSig[k]) this.dirty[k] = 1;
  }

  /** A town that grew or shrank a whole step, or changed its building tier, shows other streets: its chunks are drawn again. */
  private townCheck(): void {
    for (const s of this.sim.w.settlements.values()) {
      const stamp = townStamp(this.sim, s);
      if (this.towns.get(s.id) === stamp) continue;
      this.towns.set(s.id, stamp);
      const at = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v / CHUNK)));
      for (let cy = at(s.y - REACH, this.cy); cy <= at(s.y + REACH, this.cy); cy++)
        for (let cx = at(s.x - REACH, this.cx); cx <= at(s.x + REACH, this.cx); cx++) this.dirty[cy * this.cx + cx] = 1;
    }
  }

  /** A main street of the town crosses this open tile. */
  private onStreet(i: number): boolean {
    const st = streetsOn(this.sim, i);
    return !!st && (st.e > 0 || st.s > 0);
  }

  private alloc(k: number): HTMLCanvasElement {
    let c = this.chunks[k];
    if (c) return c;
    if (this.lru.length >= this.maxCached) {
      const old = this.lru.shift()!;
      c = this.chunks[old];
      this.chunks[old] = null;
      this.decorStamps.delete(old);
      this.dirty[old] = 1;
    }
    if (!c) {
      c = document.createElement('canvas');
      c.width = CHUNK * TILE;
      c.height = CHUNK * TILE + PAD;
      markPainted(c); // the resize cleared the canvas
    }
    this.chunks[k] = c;
    this.lru.push(k);
    return c;
  }

  touch(k: number): void {
    const i = this.lru.indexOf(k);
    if (i >= 0 && i < this.lru.length - 1) {
      this.lru.splice(i, 1);
      this.lru.push(k);
    }
  }

  /**
   * Writes the tile's 8 px coast and foothill border into the chunk's overlay at (ox, oy). Border pixels are opaque ramp
   * colours, so one putImageData and one drawImage per chunk give the same pixels as 64 fillRects per tile.
   * Returns false when the tile has no border.
   */
  private stampBorder(t: TerrainId, edge: Edge, v: number, ox: number, oy: number): boolean {
    const px = (this.borders[t].get(edgeCode(edge) * 3 + v) ?? this.cacheBorder(t, edge, v));
    if (!px.length) return false;
    const data = this.borderPx.data, row = CHUNK * TILE;
    for (const p of px) {
      const o = ((oy + p.y) * row + ox + p.x) * 4;
      data[o] = p.c[0];
      data[o + 1] = p.c[1];
      data[o + 2] = p.c[2];
      data[o + 3] = 255;
    }
    return true;
  }

  /** Computes a border once per (terrain, edge code, variant); edgeCode is injective (base 25 over 24 terrains). */
  private cacheBorder(t: TerrainId, edge: Edge, v: number): ReturnType<typeof midBorder> {
    const px = midBorder(t, edge, v);
    this.borders[t].set(edgeCode(edge) * 3 + v, px);
    return px;
  }

  private drawChunk(k: number): void {
    const c = this.alloc(k);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const m = this.sim.w.map;
    const x0 = (k % this.cx) * CHUNK;
    const y0 = Math.floor(k / this.cx) * CHUNK;
    const x1 = Math.min(m.w, x0 + CHUNK);
    const y1 = Math.min(m.h, y0 + CHUNK);
    const seed = 7;
    this.eraSig[k] = this.eraSignature(k);
    this.borderPx.data.fill(0);
    let stamped = false;
    // pass 1: ground
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * m.w + x;
        const def = TERRAIN[m.terrain[i]];
        const px = (x - x0) * TILE;
        const py = (y - y0) * TILE + PAD;
        const v = hash3(x, y, seed) % 3;
        const spr = this.atlas.get(`ter.${def.sprite}.${v}`);
        if (spr) ctx.drawImage(spr.canvas, 0, 0, 8, 8, px, py, 8, 8);
        else {
          // same overview colour rule as the far tier; reached only if the atlas has no ter.* entry for this terrain
          const [fr, fg, fb] = overviewRgb(m.terrain[i] as TerrainId);
          ctx.fillStyle = `rgb(${fr},${fg},${fb})`;
          ctx.fillRect(px, py, 8, 8);
        }
        if (isOpenWork(m.bld[i])) { paintField(this.borderPx.data, CHUNK * TILE, (x - x0) * TILE, (y - y0) * TILE, m, i, 4); stamped = true; }
      }
    // the crop fields and quarry pits (fields.ts), under the relief and the tints
    if (stamped) {
      this.borderCtx.putImageData(this.borderPx, 0, 0);
      ctx.drawImage(this.borderCanvas, 0, PAD);
      this.borderPx.data.fill(0);
      stamped = false;
    }
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * m.w + x, v = hash3(x, y, seed) % 3;
        const px = (x - x0) * TILE, py = (y - y0) * TILE + PAD;
        if (!TERRAIN[m.terrain[i]].water) {
          // relief shading from the north-west light
          const up = y > 0 ? m.elev[i - m.w] : m.elev[i];
          const left = x > 0 ? m.elev[i - 1] : m.elev[i];
          const s = (m.elev[i] - (up + left) / 2) * 6;
          if (Math.abs(s) > 0.03) {
            ctx.fillStyle = s > 0 ? `rgba(255,255,230,${Math.min(0.22, s)})` : `rgba(20,10,30,${Math.min(0.3, -s)})`;
            ctx.fillRect(px, py, 8, 8);
          }
          const smog = pollutionLook(m.pollution[i]);
          if (smog) {
            ctx.fillStyle = smogColor(smog);
            ctx.fillRect(px, py, 8, 8);
          }
          if (m.hazard[i] & HAZARD.RADIATION) {
            ctx.fillStyle = RADIATION_TINT;
            ctx.fillRect(px, py, 8, 8);
          }
        }
        // coast, sand band and foothill border: ramp-dithered pixels toward the terrain across (style pass 1b-T)
        const edge = neighbourMask(m.terrain, m.w, m.h, x, y);
        if (edge.mask && this.stampBorder(m.terrain[i] as TerrainId, edge, v, (x - x0) * TILE, (y - y0) * TILE)) stamped = true;
      }
    // the borders sit inside their own tiles and nothing later in pass 1 touches them, so one stamp here is the same pixels
    if (stamped) {
      this.borderCtx.putImageData(this.borderPx, 0, 0);
      ctx.drawImage(this.borderCanvas, 0, PAD);
    }
    // the mid decor (the nature kit's larger kinds, at a quarter of the close offsets), listed by midDecorOf: a sprite
    // whose footprint covers a blocked tile is dropped, so no seam or draw order can put a crown over a street (review focus 4).
    // It is stamped once BEFORE the streets (pass 2), a second layer of protection.
    const midDecor = midDecorOf(this.sim, k, PAD);
    if (midDecor.length) this.stampMidDecor(c, ctx, k, midDecor);
    // pass 2: rivers (rivers.ts), then roads and rails (networks.ts)
    this.borderPx.data.fill(0);
    if (paintRivers(this.borderPx.data, CHUNK * TILE, m, x0, y0, CHUNK, CHUNK, 4)) {
      this.borderCtx.putImageData(this.borderPx, 0, 0);
      ctx.drawImage(this.borderCanvas, 0, PAD);
    }
    const ops: NetOp[] = [];
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * m.w + x;
        networkOps(m, x, y, ops);
        drawOps(ctx, ops, (x - x0) * TILE, (y - y0) * TILE + PAD);
        // the town's main and side streets (the close layer's, without the lanes), on the tile's east and south edges
        const st = streetsOn(this.sim, i);
        for (const l of [2, 3] as const) { // a main street runs over a side street
          if (!st || (st.e !== l && st.s !== l)) continue;
          const px = (x - x0) * TILE, py = (y - y0) * TILE + PAD, w = l - 1;
          ctx.fillStyle = streetColor(streetFor(st.tier, l).surface);
          if (st.e === l) ctx.fillRect(px + 8 - w, py, w, 8);
          if (st.s === l) ctx.fillRect(px, py + 8 - w, 8, w);
        }
      }
    // pass 3: standing things (trees, peaks, buildings) in row order for overlap
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const i = y * m.w + x;
        const bx = (x - x0) * TILE + 4;
        const by = (y - y0) * TILE + 7 + PAD;
        const b = m.bld[i];
        if (b) {
          if (m.bldFlags[i] & BLDF.PART) continue;
          if (this.opts.skipDetail && (isDetailTile(m, i) || BUILDINGS[b].footprint === 2)) continue; // BlockPainter draws these
          const onStreet = this.onStreet(i);
          if (!buildingShown(m, i, onStreet)) continue; // open field or pit
          const key = BUILDING_KEY_BY_ID[b];
          const tier = m.bldFlags[i] & BLDF.TIER_MASK;
          const id = this.spriteFor(i, x, y, b, key, tier);
          if (id) {
            const spr = this.atlas.get(id, this.ownerColor(i), true, this.keptOld(i, key) ? 'modern' : tileLook(this.sim, i));
            if (spr) {
              // multi-tile buildings: anchor at the bottom-center of the footprint
              const at = workShift(m, i, onStreet);
              const ox = spr.fw > 1 ? bx + 4 : bx + Math.round(at.x / 4);
              const oy = spr.fh > 1 ? by + 8 : by + Math.round(at.y / 4);
              ctx.drawImage(spr.canvas, 0, 0, spr.w, spr.h, ox - spr.ax, oy - spr.ay, spr.w, spr.h);
            }
          }
          continue;
        }
        const def = TERRAIN[m.terrain[i]];
        if (def.water) continue;
        const h = hash3(x, y, 11);
        if (m.terrain[i] === T.MOUNTAIN) {
          const snow = m.temp[i] < 2;
          this.atlas.draw(ctx, `mtn.${snow ? 'snowpeak' : 'peak'}.${h % 3}`, bx, by);
          continue;
        }
        if (m.terrain[i] === T.HILLS && h % 3 === 0) {
          this.atlas.draw(ctx, hillId(h), bx, by);
          continue;
        }
        if (m.hazard[i] & HAZARD.VENT) continue; // animated volcano drawn per frame
        const look = this.sim.vegShown[i]; // the drawn look (vegShownLook): 1 flowers, 2 a tree, 4 two trees
        if (def.trees.length && look >= 2 && !m.fire[i] && !this.onStreet(i)) {
          const kinds = m.temp[i] < -2 && def.trees.includes('pine') ? ['snowpine'] : def.trees;
          const kind = kinds[h % kinds.length];
          const count = look === 4 ? 2 : 1;
          for (let t = 0; t < count; t++) {
            const hh = hash3(x, y, 20 + t);
            const variants = vegVariants(kind);
            const id = `veg.${kind}.${hh % variants}`;
            const dx = count === 2 ? (t === 0 ? -2 : 2) : (hh % 3) - 1;
            const dy = count === 2 ? (t === 0 ? -2 : 0) : 0;
            this.atlas.draw(ctx, id, bx + dx, by + dy);
          }
        } else if (look >= 1 && h % 7 === 0 && (m.terrain[i] === T.GRASS || m.terrain[i] === T.SAVANNA)) {
          this.atlas.draw(ctx, 'veg.flowers.0', bx, by);
        }
      }
    markPainted(c); // the whole chunk was cleared and drawn
  }

  /**
   * Draws a chunk's mid decor. The decor is rendered into the chunk's stamp canvas only when its list changed (the
   * hash of ids and offsets); otherwise the cached stamp is drawn with one drawImage.
   */
  private stampMidDecor(c: HTMLCanvasElement, ctx: CanvasRenderingContext2D, k: number, list: readonly { id: string; px: number; py: number }[]): void {
    let sig = 2166136261;
    for (const d of list) {
      for (let j = 0; j < d.id.length; j++) sig = Math.imul(sig ^ d.id.charCodeAt(j), 16777619);
      sig = Math.imul(sig ^ (d.px + 65536), 16777619);
      sig = Math.imul(sig ^ (d.py + 65536), 16777619);
    }
    sig >>>= 0;
    let hit = this.decorStamps.get(k);
    if (!hit || hit.sig !== sig) {
      const canvas = hit?.canvas ?? document.createElement('canvas');
      canvas.width = c.width;
      canvas.height = c.height;
      const sctx = canvas.getContext('2d')!;
      sctx.imageSmoothingEnabled = false;
      for (const d of list) this.atlas.draw(sctx, d.id, d.px, d.py);
      hit = { sig, canvas };
      this.decorStamps.set(k, hit);
      this.midStampRenders++;
    }
    ctx.drawImage(hit.canvas, 0, 0);
  }

  /**
   * The sprite for a building: arenas show the venue of the sport the city's team plays (or the
   * era's venue), airports and harbours follow the era (a big port spreads over open water, else a
   * jetty), homes take the owner's ethos style (atomic-age or ecological) from the modern tier on.
   */
  /** The map sprite id of the building on tile i (used by the close-up layer for 2×2 landmarks). */
  spriteIdFor(i: number): string | undefined {
    const m = this.sim.w.map;
    const b = m.bld[i];
    if (!b) return undefined;
    return this.spriteFor(i, m.xOf(i), m.yOf(i), b, BUILDING_KEY_BY_ID[b], m.bldFlags[i] & BLDF.TIER_MASK);
  }

  private spriteFor(i: number, x: number, y: number, b: number, key: string, tier: number): string | undefined {
    const m = this.sim.w.map;
    const civ = m.owner[i] ? this.sim.w.civs.get(m.owner[i]) : undefined;
    const h = hash3(x, y, 3);
    if (b === B.ARENA) {
      const sid = m.settle[i];
      for (const lg of this.sim.w.leagues.values()) if (lg.active && lg.teams.some((t) => t.settlementId === sid)) return sportsVenueSprite(SPORT_VENUE[lg.sport]);
      return eraVenueSprite(tier, h);
    }
    if (b === B.AIRPORT && civ) return airportSprite(Math.max(1, civ.caps.airTier), tier, civ.caps.spaceTier, h) ?? this.atlas.buildingId(key, tier, h);
    if (b === B.HARBOR && civ && tier >= 3) {
      const water = (xx: number, yy: number) => m.inBounds(xx, yy) && m.isWater(m.idx(xx, yy)) && !m.bld[m.idx(xx, yy)];
      return water(x + 1, y) && water(x, y + 1) && water(x + 1, y + 1) ? portSprite(tier, civ.caps.spaceTier) : 'bld.port.jetty';
    }
    const late = civ && LATE_MAP_KEYS.has(key) ? lateBand(civ.era) : null;
    if (late && !this.keptOld(i, key)) return `bld.${key}.late${late}${h % LATE_LOOKS}`;
    return this.atlas.buildingId(key, tier, h, housingStyleForEthos(civ?.ethos?.key));
  }

  /** In a late era, a home, shop or office that keeps its old drawing and its old colours. */
  private keptOld(i: number, key: string): boolean {
    const era = this.eraAt(i);
    return lateBand(era) !== null && LATE_MAP_KEYS.has(key) && !renewed(era, hash3(i, 78, 5));
  }

  private eraAt(i: number): number {
    const o = this.sim.w.map.owner[i];
    return (o && this.sim.w.civs.get(o)?.era) || 0;
  }

  private lookAt(i: number): number {
    return eraLook(this.eraAt(i));
  }

  private ownerColor(i: number): string | undefined {
    const o = this.sim.w.map.owner[i];
    return o ? this.sim.w.civs.get(o)?.color : undefined;
  }
}
