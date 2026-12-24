/**
 * Close-up block helpers (round 6, generalized in round 11 Task 7). The chunk cache and the per-frame bake moved to
 * closeLayer.ts (CloseLayer, every tile at 32 px); this file keeps the chunk geometry, the LRU cache and BlockPainter,
 * which paints one city tile as its 32×32 block (streets, plots, yards, amenities, trees: see cityBlocks.ts).
 */
import type { Sim } from '../sim/context';
import { CHUNK } from '../sim/context';
import { TILE } from './camera';
import type { Atlas } from './atlas';
import { BLDF, type TileMap } from '../world/tilemap';
import { BUILDINGS } from '../civilizations/buildings';
import { blockContext, composeBlock, blockSignature, isDetailTile, keepOffRiver, lawnOf, streetColor, streetFor, streetRuns, streetsOn, STREET_COLORS, BLOCK, HOME_KINDS, type BlockContext, type BlockPlan, type Feature } from './cityBlocks';
import { hash3 } from '../core/rng';
import type { StreetSeg } from './cityBlocks';
import type { Line } from './townPlan';
import { closeBuildingId, closeLotId, lotFacing, northWestStreets, tileFacing } from './art/closeArt';
import { tileEraGroup } from './art/eraTheme';
import { RAMPS } from './art/palette';
import { BUILDING_KEY_BY_ID, type BuildingKey } from '../civilizations/buildingTypes';
import { blendSide, edgePlants, fadeHoles, landSides, softFill } from './cityEdge';
import { decorAnchor } from './natureScatter';
import { riverMask } from './rivers';

/** Detail pixels per map art pixel. */
export const DETAIL = 4;
/** Tiles per detail chunk side. */
export const DCHUNK = 8;
/** Overhang padding above each detail chunk, in detail px (tall towers). */
/** Overhang above each close-up chunk: arcologies rise 64 detail px above their 2×2 footprint (round 8, was 32). */
export const DPAD = 64;

export function detailAlpha(tilePx: number): number {
  if (tilePx <= 20) return 0;
  if (tilePx >= 26) return 1;
  return (tilePx - 20) / 6;
}

/** The detail chunks inside map chunk k (2×2, fewer on a ragged right or bottom edge). */
export function detailChunksOf(k: number, mapW: number, mapH = Infinity): number[] {
  const cxMap = Math.ceil(mapW / CHUNK);
  const cxD = Math.ceil(mapW / DCHUNK);
  const cyD = Math.ceil(mapH / DCHUNK);
  const mx = k % cxMap, my = Math.floor(k / cxMap);
  const out: number[] = [];
  const per = CHUNK / DCHUNK;
  for (let dy = 0; dy < per; dy++)
    for (let dx = 0; dx < per; dx++) {
      const x = mx * per + dx, y = my * per + dy;
      if (x < cxD && y < cyD) out.push(y * cxD + x);
    }
  return out;
}

/** The first `cap` chunks of `wanted` (sorted nearest first) that hold any city block. */
export function selectDetailChunks(wanted: number[], empty: (k: number) => boolean, cap: number): number[] {
  const out: number[] = [];
  for (const k of wanted) {
    if (out.length >= cap) break;
    if (!empty(k)) out.push(k);
  }
  return out;
}

/** True when detail chunk k (cx detail chunks across) holds at least one close-up city tile. */
export function chunkHasDetail(m: TileMap, k: number, cx: number): boolean {
  const x0 = (k % cx) * DCHUNK, y0 = Math.floor(k / cx) * DCHUNK;
  for (let y = y0; y < Math.min(m.h, y0 + DCHUNK); y++)
    for (let x = x0; x < Math.min(m.w, x0 + DCHUNK); x++) if (isDetailTile(m, y * m.w + x)) return true;
  return false;
}

/** Animation clock: under reduce motion it steps once a second. */
export function motionTime(time: number, reduce: boolean): number {
  return reduce ? Math.floor(time) : time;
}

/** Least-recently-used cache with a hard cap. */
export class DetailCache<V> {
  private m = new Map<number, V>();
  evicted: number[] = [];
  constructor(private max: number) {}
  has(k: number): boolean {
    return this.m.has(k);
  }
  get(k: number): V | undefined {
    return this.m.get(k);
  }
  want(k: number): void {
    const v = this.m.get(k);
    if (v === undefined) return;
    this.m.delete(k);
    this.m.set(k, v);
  }
  /** Insert; returns the values evicted to stay under the cap (canvases to reuse). */
  put(k: number, v: V): V[] {
    this.m.delete(k);
    this.m.set(k, v);
    const out: V[] = [];
    while (this.m.size > this.max) {
      const oldest = this.m.keys().next().value as number;
      out.push(this.m.get(oldest)!);
      this.m.delete(oldest);
      this.evicted.push(oldest);
    }
    return out;
  }
  /** Change the cap (it can only grow or shrink the held set); returns the values evicted to fit. */
  setMax(max: number): V[] {
    this.max = max;
    const out: V[] = [];
    while (this.m.size > this.max) {
      const oldest = this.m.keys().next().value as number;
      out.push(this.m.get(oldest)!);
      this.m.delete(oldest);
      this.evicted.push(oldest);
    }
    return out;
  }
  /** Drop every value; returns them so their canvases can be reused. */
  clear(): V[] {
    const out = [...this.m.values()];
    this.m.clear();
    return out;
  }
  size(): number {
    return this.m.size;
  }
}

/** The pixels a ground leaves out: where it fades into the land, and the river. */
function without(holes: Uint8Array | null, wet: Uint8Array | null): Uint8Array | null {
  return holes && wet ? holes.map((v, k) => v | wet[k]) : holes ?? wet;
}

const YARD: Record<string, string> = { grass: '#7aa456', dirt: '#957f58', paved: '#9b9892', garden: '#88a05c' };

/**
 * The composed street plan of a city tile, cached per tile (the signature keeps out the tile hash, which is fixed per
 * tile). Shared by the walkers and the traffic, which place things on the streets, and by the block painter.
 */
export class BlockPlans {
  private plans = new Map<number, { sig: number; plan: BlockPlan }>();

  /** The composed block of tile i for its context c (cached by signature). */
  of(m: TileMap, i: number, c: BlockContext): BlockPlan {
    const sig = blockSignature(c);
    const hit = this.plans.get(i);
    if (hit && hit.sig === sig) return hit.plan;
    if (this.plans.size > 4000) this.plans.clear();
    const plan = composeBlock(c), wet = c.river ? riverMask(m, i) : null;
    if (wet) keepOffRiver(plan, wet);
    this.plans.set(i, { sig, plan });
    return plan;
  }

  /** The composed block on tile i, or null when it is not a city block. */
  at(sim: Sim, i: number): BlockPlan | null {
    const c = blockContext(sim, i);
    return c ? this.of(sim.w.map, i, c) : null;
  }
}

/** Paints the close-up blocks (streets, plots, yards, amenities, landmarks) for the close layer and the aerial photo. */
export class BlockPainter {
  constructor(private sim: Sim, private atlas: Atlas, private spriteIdFor: (i: number) => string | undefined, private plans = new BlockPlans()) {}

  /** Draw the 2×2 building (a city landmark, an airport, an air base) anchored on tile i whose origin is (ox, oy); no-op for other tiles. */
  drawLandmark(ctx: CanvasRenderingContext2D, i: number, ox: number, oy: number): boolean {
    const m = this.sim.w.map;
    if (m.bldFlags[i] & BLDF.PART || BUILDINGS[m.bld[i]].footprint !== 2) return false;
    // the building stands clear of the streets on its plot's east and south edges
    const [ne, sw, se] = [i + 1, i + m.w, i + m.w + 1].map((j) => streetsOn(this.sim, j));
    const width = (l: Line) => (l ? streetFor(se?.tier ?? 0, l).w : 0);
    ox -= Math.max(width(ne?.e ?? 0), width(se?.e ?? 0)) >> 1;
    oy -= Math.max(width(sw?.s ?? 0), width(se?.s ?? 0));
    const hand = closeBuildingId(this.atlas, BUILDING_KEY_BY_ID[m.bld[i]], m.bldFlags[i] & BLDF.TIER_MASK, tileFacing(m, i));
    if (hand) {
      // a hand-drawn 64×64 (+16) grid at 1:1, its anchor on the bottom centre of the 2×2 footprint
      this.atlas.draw(ctx, hand, ox + BLOCK, oy + 2 * BLOCK - 1, 0, this.ownerColor(i), false, true, 1, tileEraGroup(this.sim, i));
      return true;
    }
    const id = this.spriteIdFor(i);
    const spr = id ? this.atlas.get(id, this.ownerColor(i), true, tileEraGroup(this.sim, i)) : undefined;
    if (!spr) return false;
    // anchor at the bottom-centre of the 2×2 footprint, scaled ×DETAIL
    const bx = ox + BLOCK, by = oy + 2 * BLOCK;
    ctx.drawImage(spr.canvas, 0, 0, spr.w, spr.h, bx - spr.ax * DETAIL, by - (spr.ay + 1) * DETAIL, spr.w * DETAIL, spr.h * DETAIL);
    return true;
  }

  /** Draw tile i as a close-up block at (ox, oy) (plazas for 2×2 parts); returns true when a block was drawn. */
  drawTileBlock(ctx: CanvasRenderingContext2D, i: number, ox: number, oy: number): boolean {
    const m = this.sim.w.map;
    const x = m.xOf(i), y = m.yOf(i);
    if (m.bldFlags[i] & BLDF.PART && m.settle[i]) {
      const a = this.anchorOf(x, y);
      if (a >= 0 && isDetailTile(m, a)) { this.plaza(ctx, ox, oy, x, y); this.openStreets(ctx, i, ox, oy); return true; }
      return false;
    }
    const cx = blockContext(this.sim, i);
    if (!cx) return false;
    if (!isComposedBlock(m, i)) { this.plaza(ctx, ox, oy, x, y); this.openStreets(ctx, i, ox, oy); return true; }
    this.drawPlan(ctx, this.plans.of(m, i, cx), ox, oy, cx.color, cx.tier, x, y, this.spriteIdFor(i), BUILDING_KEY_BY_ID[cx.b]);
    return true;
  }

  private anchorOf(x: number, y: number): number {
    const m = this.sim.w.map;
    for (const [dx, dy] of [[-1, 0], [0, -1], [-1, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (!m.inBounds(xx, yy)) continue;
      const j = yy * m.w + xx;
      if (m.bld[j] === m.bld[y * m.w + x] && !(m.bldFlags[j] & BLDF.PART)) return j;
    }
    return -1;
  }

  private drawFeature(ctx: CanvasRenderingContext2D, f: Feature, ox: number, oy: number, x: number, y: number): void {
    const X = ox + f.x, Y = oy + f.y;
    if (f.kind === 'garden') {
      ctx.fillStyle = RAMPS.soil[2];
      ctx.fillRect(X, Y, f.w, f.h);
      ctx.fillStyle = RAMPS.grass[1];
      for (let j = 1; j < f.h; j += 2) for (let a = 0; a < f.w; a++) if (hash3(x * BLOCK + f.x + a, y * BLOCK + f.y + j, 29) % 4) ctx.fillRect(X + a, Y + j, 1, 1);
    } else if (f.kind === 'field') {
      ctx.fillStyle = '#5e9a48';
      ctx.fillRect(X, Y, f.w, f.h);
      ctx.fillStyle = '#e8eee0';
      ctx.fillRect(X + 1, Y + 1, f.w - 2, 1);
      ctx.fillRect(X + 1, Y + f.h - 2, f.w - 2, 1);
      ctx.fillRect(X + 1, Y + 1, 1, f.h - 2);
      ctx.fillRect(X + f.w - 2, Y + 1, 1, f.h - 2);
      ctx.fillRect(X + 1, Y + (f.h >> 1), f.w - 2, 1);
    } else if (f.kind === 'parking') {
      ctx.fillStyle = '#77757a';
      ctx.fillRect(X, Y, f.w, f.h);
      ctx.fillStyle = '#d8d6d0';
      for (let j = Y + 1; j < Y + f.h - 1; j += 4) ctx.fillRect(X + 1, j, f.w - 2, 1);
      for (let j = Y + 2, n = 0; j < Y + f.h - 2; j += 4, n++) if (hash3(x * 7 + n, y, 19) % 3) this.atlas.draw(ctx, `lot.car.h.${n % 3}`, X + 3 + (n % 2) * 4, j + 2);
    } else if (f.kind === 'yard') {
      ctx.fillStyle = '#9a9184';
      ctx.fillRect(X, Y, f.w, f.h);
      ctx.fillStyle = '#5b5348';
      for (let n = 0; n < 3; n++) {
        const hh = hash3(x, y * 5 + n, 23);
        ctx.fillRect(X + 1 + (hh % Math.max(1, f.w - 4)), Y + 1 + ((hh >> 8) % Math.max(1, f.h - 3)), 3, 2);
      }
    } else {
      ctx.fillStyle = '#b9ae98';
      ctx.fillRect(X, Y, f.w, f.h);
      ctx.fillStyle = '#978c7c';
      ctx.fillRect(X, Y, f.w, 1);
      ctx.fillRect(X, Y + f.h - 1, f.w, 1);
    }
  }

  private plaza(ctx: CanvasRenderingContext2D, ox: number, oy: number, x: number, y: number): void {
    const m = this.sim.w.map, wet = riverMask(m, m.idx(x, y));
    ctx.fillStyle = YARD.paved;
    softFill(ctx, ox, oy, 0, 0, BLOCK, BLOCK, without(fadeHoles(landSides(m, x, y), hash3(x, y, 67)), wet));
    const l = lawnOf(this.sim, m.idx(x, y));
    if (!l) return;
    ctx.fillStyle = YARD.grass;
    softFill(ctx, ox, oy, l.x, l.y, l.w, l.h, wet);
    for (let n = 0; n < 4; n++) { // a tree in each quarter of the lawn
      const h = hash3(x * 4 + n, y, 73), size = h % 3, a = l.x + 3 + (n & 1 ? l.w >> 1 : 0) + ((h >> 3) % 3), b = l.y + 6 + (n >> 1 ? l.h >> 1 : 0) + size;
      if (!wet?.[b * BLOCK + a]) this.atlas.draw(ctx, `lot.tree.${size}`, ox + a, oy + b);
    }
  }

  /** Side k (0 N, 2 E, 4 S, 6 W): the ground of the block across it, when that differs and no street runs between the two. */
  private groundAcross(plan: BlockPlan, x: number, y: number, k: 0 | 2 | 4 | 6): string | null {
    const m = this.sim.w.map;
    const nx = x + (k === 2 ? 1 : k === 6 ? -1 : 0), ny = y + (k === 4 ? 1 : k === 0 ? -1 : 0);
    if (!m.inBounds(nx, ny) || !isComposedBlock(m, m.idx(nx, ny))) return null;
    const there = this.plans.at(this.sim, m.idx(nx, ny));
    // a block owns its east ('v') and south ('h') streets, so the west and north sides look at the neighbour's
    const owner = k === 2 || k === 4 ? plan : there;
    if (!there || there.ground === plan.ground || owner!.streets.some((s) => s.axis === (k === 2 || k === 6 ? 'v' : 'h'))) return null;
    return there.ground;
  }

  private ownerColor(i: number): string | undefined {
    const o = this.sim.w.map.owner[i];
    return o ? this.sim.w.civs.get(o)?.color : undefined;
  }

  /** The north and west neighbours' streets for the block of tile (x, y), in this block's coordinates (closeArt northWestStreets). */
  private neighbourStreets(x: number, y: number): StreetSeg[] {
    return neighbourStreetsAt(this.sim.w.map, x, y, (i) => this.plans.at(this.sim, i));
  }

  private drawStreets(ctx: CanvasRenderingContext2D, streets: readonly StreetSeg[], ox: number, oy: number, wet: Uint8Array | null): void {
    for (const s of streets) {
      ctx.fillStyle = streetColor(s.surface);
      ctx.fillRect(ox + s.x, oy + s.y, s.w, s.h);
      const vert = s.w < s.h;
      if (s.sidewalk) {
        ctx.fillStyle = STREET_COLORS[3];
        if (vert) { ctx.fillRect(ox + s.x, oy + s.y, 1, s.h); ctx.fillRect(ox + s.x + s.w - 1, oy + s.y, 1, s.h); }
        else { ctx.fillRect(ox + s.x, oy + s.y, s.w, 1); ctx.fillRect(ox + s.x, oy + s.y + s.h - 1, s.w, 1); }
      } else if (Math.min(s.w, s.h) >= 5) { // kerbs mark a main street in towns without pavements
        ctx.fillStyle = RAMPS.stone[1];
        if (vert) { ctx.fillRect(ox + s.x, oy + s.y, 1, s.h); ctx.fillRect(ox + s.x + s.w - 1, oy + s.y, 1, s.h); }
        else { ctx.fillRect(ox + s.x, oy + s.y, s.w, 1); ctx.fillRect(ox + s.x, oy + s.y + s.h - 1, s.w, 1); }
      }
      const mid = vert ? s.x + (s.w >> 1) : s.y + (s.h >> 1);
      if (s.surface === 'transit') {
        // future streets: a pale deck with two guide rails for shared autonomous pods
        ctx.fillStyle = STREET_COLORS[6];
        if (vert) { ctx.fillRect(ox + mid - 1, oy + s.y, 1, s.h); ctx.fillRect(ox + mid + 1, oy + s.y, 1, s.h); }
        else { ctx.fillRect(ox + s.x, oy + mid - 1, s.w, 1); ctx.fillRect(ox + s.x, oy + mid + 1, s.w, 1); }
      } else if (s.lanes === 4) {
        // divided highway: a green median and a dashed line on each carriageway
        ctx.fillStyle = STREET_COLORS[7];
        if (vert) ctx.fillRect(ox + mid, oy + s.y, 1, s.h);
        else ctx.fillRect(ox + s.x, oy + mid, s.w, 1);
        ctx.fillStyle = STREET_COLORS[4];
        for (const off of [-2, 2]) {
          if (vert) for (let j = 2; j < s.h; j += 6) ctx.fillRect(ox + mid + off, oy + s.y + j, 1, 3);
          else for (let j = 2; j < s.w; j += 6) ctx.fillRect(ox + s.x + j, oy + mid + off, 3, 1);
        }
      } else if (s.sidewalk || s.lanes) {
        // centre lane marks
        ctx.fillStyle = STREET_COLORS[4];
        if (vert) for (let j = 2; j < s.h; j += 6) ctx.fillRect(ox + mid, oy + s.y + j, 1, 3);
        else for (let j = 2; j < s.w; j += 6) ctx.fillRect(ox + s.x + j, oy + mid, 3, 1);
      }
      if (!wet) continue;
      ctx.fillStyle = s.surface === 'dirt' ? RAMPS.timber[1] : RAMPS.stone[0]; // over the river the street is a bridge: a rail on each side
      for (let t = 0; t < (vert ? s.h : s.w); t++)
        for (const side of [0, (vert ? s.w : s.h) - 1]) {
          const a = s.x + (vert ? side : t), b = s.y + (vert ? t : side);
          if (wet[b * BLOCK + a]) ctx.fillRect(ox + a, oy + b, 1, 1);
        }
    }
  }

  /** The town's streets on a tile that is not a city block: over open land, or on the plaza round a 2 × 2 landmark. */
  openStreets(ctx: CanvasRenderingContext2D, i: number, ox: number, oy: number): void {
    const m = this.sim.w.map, t = streetsOn(this.sim, i);
    if (t) this.drawStreets(ctx, streetRuns(t.tier, t.e, t.s, m.xOf(i), m.yOf(i)), ox, oy, riverMask(m, i));
  }

  /** Paint one composed block at (ox, oy) in detail pixels. Also used by the aerial photo. */
  drawPlan(ctx: CanvasRenderingContext2D, plan: BlockPlan, ox: number, oy: number, color: string | undefined, tier: number, x: number, y: number, mapSpriteId?: string, key?: BuildingKey): void {
    const land = landSides(this.sim.w.map, x, y), h = hash3(x, y, 67);
    const wet = riverMask(this.sim.w.map, this.sim.w.map.idx(x, y)), holes = without(fadeHoles(land, h), wet);
    ctx.fillStyle = plan.ground;
    softFill(ctx, ox, oy, 0, 0, BLOCK, BLOCK, holes);
    this.drawStreets(ctx, plan.streets, ox, oy, wet);
    for (const e of plan.edges) {
      if (e.kind === 'quay') {
        ctx.fillStyle = '#978c7c';
        const flat = e.side === 1 || e.side === 3;
        softFill(ctx, ox, oy, e.side === 0 ? BLOCK - 2 : 0, e.side === 1 ? BLOCK - 2 : 0, flat ? BLOCK : 2, flat ? 2 : BLOCK, wet); // open where a river runs out
        continue;
      }
      const horiz = e.side === 1 || e.side === 3;
      const id = `lot.${e.kind === 'hedge' ? 'hedge' : 'fence'}.${horiz ? 'h' : 'v'}`;
      for (let t = 0; t < BLOCK; t += 8) {
        if (hash3(h, e.side * 4 + t / 8, 71) % 5 >= 2) continue; // broken pieces: a whole line would frame the block again
        const far = e.side < 2 ? BLOCK - 1 : 0;
        if (wet && [0, 4, 7].some((a) => wet[horiz ? far * BLOCK + t + a : (t + a) * BLOCK + far])) continue;
        if (horiz) this.atlas.draw(ctx, id, ox + t + 4, oy + (e.side === 1 ? BLOCK - 1 : 1));
        else this.atlas.draw(ctx, id, ox + (e.side === 0 ? BLOCK - 1 : 0), oy + t + 7);
      }
    }
    for (const l of plan.lots) {
      if (l.yard !== 'paved' && l.kind !== 'park') continue; // gardens run into one another on the block's own ground
      ctx.fillStyle = YARD[l.yard];
      softFill(ctx, ox, oy, l.x, l.y, l.w, l.h, holes);
    }
    const onStreet = (a: number, b: number, w = 1, hh = 1) => plan.streets.some((s) => a < s.x + s.w && s.x < a + w && b < s.y + s.h && s.y < b + hh);
    for (const k of [0, 2, 4, 6] as const) {
      const ground = this.groundAcross(plan, x, y, k);
      if (ground) blendSide(ctx, ox, oy, k, ground, h, (a, b) => onStreet(a, b) || !!wet?.[b * BLOCK + a]);
    }
    for (const f of plan.features) this.drawFeature(ctx, f, ox, oy, x, y);
    // the edge's plants stand behind the buildings, so none covers a wall or a door
    const taken = (a: number, b: number, w: number, hh: number) => onStreet(a, b, w, hh) || !!wet?.[Math.min(BLOCK - 1, b + hh - 1) * BLOCK + a + (w >> 1)] || plan.features.some((f) => a < f.x + f.w && f.x < a + w && b < f.y + f.h && f.y < b + hh);
    for (const d of edgePlants(this.sim.w.map.terrain[y * this.sim.w.map.w + x], land, h, taken)) { const a = decorAnchor(d); this.atlas.draw(ctx, d.id, ox + a.x, oy + a.y); }
    // layer 3b: street dressing down the streets, after the grounds and before the buildings, so every building (its doors
    // too) is drawn over it. The sprite's foot sits on its footprint; a team-coloured banner takes the nation colour.
    for (const d of plan.dressing) {
      const ax = ox + d.x + (d.w > 1 ? d.w >> 1 : 0), ay = oy + d.y + (d.h > 1 ? d.h - 1 : 0);
      this.atlas.draw(ctx, d.id, ax, ay, 0, color);
    }
    // the north and west neighbours' streets border this block's top and left edges (a lot touching only those is back)
    const nb = this.neighbourStreets(x, y);
    const era = tileEraGroup(this.sim, y * this.sim.w.map.w + x);
    for (const l of plan.lots) {
      if (l.kind === 'park') {
        this.atlas.draw(ctx, l.sprite, ox + l.x + (l.w >> 1), oy + l.y + l.h - 1);
        continue;
      }
      if (l.mapSprite && mapSpriteId) {
        const hand = key ? closeBuildingId(this.atlas, key, tier, lotFacing(plan, l, nb)) : null;
        if (hand) {
          // the district's hand-drawn building at 1:1, standing on its grounds
          this.atlas.draw(ctx, hand, ox + l.x + (l.w >> 1), oy + l.y + l.h - 1, 0, color, false, true, 1, era);
          continue;
        }
        // the district's own map sprite at double size, standing on its grounds
        const spr = this.atlas.get(mapSpriteId, color, true, era);
        if (spr) {
          const k = Math.max(1, Math.min(2, Math.floor((l.w + 4) / spr.w)));
          ctx.drawImage(spr.canvas, 0, 0, spr.w, spr.h, ox + l.x + (l.w >> 1) - spr.ax * k, oy + l.y + l.h - (spr.ay + 1) * k, spr.w * k, spr.h * k);
          continue;
        }
      }
      const home = HOME_KINDS.has(l.kind) ? closeLotId(this.atlas, l.sprite, lotFacing(plan, l, nb)) : l.sprite;
      this.atlas.draw(ctx, home, ox + l.x + (l.w >> 1), oy + l.y + l.h - 1, 0, color, false, true, 1, era);
      // a pool in some modern back yards, a parked car by modern homes
      const h = hash3(x * 32 + l.x, y * 32 + l.y, 7);
      if (l.kind === 'house' && tier >= 6 && h % 4 === 0 && l.w >= 9) this.atlas.draw(ctx, 'lot.pool.0', ox + l.x + 2, oy + l.y + 3);
      if ((l.kind === 'house' || l.kind === 'apartment') && tier >= 5 && h % 3 === 0) this.atlas.draw(ctx, `lot.car.h.${h % 3}`, ox + l.x + l.w - 3, oy + l.y + l.h - 1);
    }
    // worn: a 25 % dark wash over the roofs and crack lines; a repair in progress: scaffold poles and bars round each home
    if (plan.worn) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (const w of plan.wash ?? []) ctx.fillRect(ox + w.x, oy + w.y, w.w, w.h);
      ctx.fillStyle = '#2b2622';
      for (const k of plan.cracks ?? []) ctx.fillRect(ox + k.x, oy + k.y, 1, 3);
    }
    const main = plan.lots.some((l) => l.mapSprite); // the simulation repairs the main building, not the houses drawn round it
    if (plan.scaffold) for (const l of plan.lots) {
      if (main && !l.mapSprite) continue;
      ctx.fillStyle = '#a0743f';
      ctx.fillRect(ox + l.x, oy + l.y, 1, l.h);
      ctx.fillRect(ox + l.x + l.w - 1, oy + l.y, 1, l.h);
      ctx.fillRect(ox + l.x, oy + l.y + (l.h >> 1), l.w, 1);
    }
    for (const t of plan.trees) this.atlas.draw(ctx, `lot.tree.${t.size}`, ox + t.x, oy + t.y + 3 + t.size * 2);
  }
}

/**
 * True when tile i is drawn as a composed block: a city district that is not a 2×2 footprint. A 2×2 anchor is drawn as a
 * plaza (BlockPainter.drawTileBlock), so its composed plan is never drawn and must not shape a neighbour's facing.
 */
export function isComposedBlock(m: TileMap, i: number): boolean {
  return isDetailTile(m, i) && BUILDINGS[m.bld[i]].footprint !== 2;
}

/** The north and west neighbour streets of the block at tile (x, y), counting only neighbours drawn as composed blocks. */
export function neighbourStreetsAt(m: TileMap, x: number, y: number, planAt: (i: number) => BlockPlan | null): StreetSeg[] {
  const at = (xx: number, yy: number) => (m.inBounds(xx, yy) && isComposedBlock(m, m.idx(xx, yy)) ? planAt(m.idx(xx, yy)) : null);
  return northWestStreets(at(x, y - 1), at(x - 1, y));
}

/** Close-up chunks in row order (chunk keys grow left to right, then top to bottom), so overhangs stack correctly. */
export function drawOrder(keys: readonly number[]): number[] {
  return [...keys].sort((a, b) => a - b);
}
