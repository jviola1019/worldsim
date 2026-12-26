/**
 * Sim: the runtime context passed to every system function. It wraps the
 * serializable WorldState with a live RNG and non-serialized caches/hooks.
 * Caches can always be rebuilt from WorldState (rebuildCaches), so saving and
 * loading never changes future results.
 */
import type { Rng } from '../core/rng';
import type { HistoryEvent, WorldState } from './types';

export const CHUNK = 16; // tiles per render chunk side

export interface Sim {
  w: WorldState;
  rng: Rng;
  /** Current calendar year (cached, updated each tick). */
  year: number;
  /** Render invalidation flags per chunk (1 = needs redraw). A render hint: not digested, not saved. */
  chunkDirty: Uint8Array;
  /** Per chunk: 1 when the dirty came from a player or disaster change (markTileUrgent). A render hint, like chunkDirty. */
  chunkUrgent: Uint8Array;
  /** Per tile: the vegetation look the map caches draw (vegShownLook). A render hint, like chunkDirty: not saved, not in the digest. */
  vegShown: Uint8Array;
  chunksX: number;
  chunksY: number;
  /** Ownership/overlay invalidation per chunk. */
  overlayDirty: Uint8Array;
  /** Settlement center tile -> settlement id. */
  centers: Map<number, number>;
  /** Event listeners (UI toasts, newspaper). */
  listeners: ((e: HistoryEvent) => void)[];
  /** Short-lived visual effects requested by systems (renderer consumes). */
  fx: VisualFx[];
  /** Settlements whose territory must be recomputed. */
  territoryDirty: Set<number>;
  /** Monotonic counter bumped whenever map hydrology/terrain changes globally. */
  terrainVersion: number;
  /** Module-private derived caches (rebuildable from WorldState; never serialized). */
  cache: Record<string, any>;
}

export interface VisualFx {
  kind: string;
  x: number;
  y: number;
  t: number; // remaining seconds
  dur: number;
  data?: number;
  /** Radius in tiles of the area ring drawn around the effect (0 or absent: none). */
  ring?: number;
  /** Played at the same place when this one ends (meteor, then explosion, then smoke). */
  then?: FxSpec;
  /** A brief screen tint (never under Reduce motion). */
  flash?: FxFlash;
  /** Round 10 addendum: the sprite an effect carries (the placing hand drops it). */
  sprite?: string;
  /** The people and herds this effect brought into the world: first and last id of each (last < first: none). */
  placed?: { person: [number, number]; herd: [number, number] };
  /** The name shown over it for its first seconds ("Flood"). */
  label?: string;
  /** The struck tiles, for a disaster that follows the land (floods, tsunamis). */
  tiles?: ReadonlySet<number>;
  /** A tornado's path: x, y pairs in world px. */
  path?: number[];
}

/** Screen tints: 'sick' is the pale green-grey of the sickness pall (a world pandemic). */
export type FxFlash = 'white' | 'red' | 'green' | 'sick';

/** What a concept shows on the map (see sim/conceptFx.ts). */
export interface FxSpec {
  kind: string;
  dur: number;
  /** Draw an area ring sized to the power or event radius. */
  area?: boolean;
  then?: FxSpec;
  /** Events only: skip below this importance (default 2). */
  minImportance?: number;
  flash?: FxFlash;
  /** Round 10 second addendum: belongs to the whole world, not to a place (the northern lights). Placeless events play it too. */
  world?: boolean;
  /** Fixed ring radius in tiles (events carry no radius). */
  radius?: number;
  /** At most this many of the same effect alive within 2 tiles (default 3). */
  cap?: number;
  /** Round 10 addendum: a sprite the effect carries (the placing hand drops the placed people or animals). */
  sprite?: string;
  /** The name shown over it for its first seconds ("Flood"). */
  label?: string;
}

/**
 * A drawn field of tile i changed. Its chunk is redrawn, and so is the chunk next door when i sits on a
 * chunk edge: neighbours read this tile too (road joins, shorelines, relief shading).
 */
export function markTile(sim: Sim, i: number): void {
  tileDirty(sim, i, false);
}

/** markTile for a player or disaster change: the same chunks, also flagged urgent (a Low close view rebakes them at once). */
export function markTileUrgent(sim: Sim, i: number): void {
  tileDirty(sim, i, true);
}

function tileDirty(sim: Sim, i: number, urgent: boolean): void {
  const x = i % sim.w.map.w;
  const y = (i / sim.w.map.w) | 0;
  const cx = (x / CHUNK) | 0, cy = (y / CHUNK) | 0;
  const lx = x - cx * CHUNK, ly = y - cy * CHUNK;
  const set = (k: number) => { sim.chunkDirty[k] = 1; if (urgent) sim.chunkUrgent[k] = 1; };
  set(cy * sim.chunksX + cx);
  if (lx !== 0 && lx !== CHUNK - 1 && ly !== 0 && ly !== CHUNK - 1) return;
  const x0 = lx === 0 && cx > 0 ? cx - 1 : cx, x1 = lx === CHUNK - 1 && cx < sim.chunksX - 1 ? cx + 1 : cx;
  const y0 = ly === 0 && cy > 0 ? cy - 1 : cy, y1 = ly === CHUNK - 1 && cy < sim.chunksY - 1 ? cy + 1 : cy;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) set(yy * sim.chunksX + xx);
}

/** How the maps draw vegetation: none, flowers (> 40), a tree (> 70), dense on the overview (> 150), two trees (> 200). */
export const vegLook = (v: number): number => (v > 200 ? 4 : v > 150 ? 3 : v > 70 ? 2 : v > 40 ? 1 : 0);
/** How the map draws pollution: smog from 40, in steps of 0.05 opacity up to 0.45. */
export const pollutionLook = (p: number): number => (p > 40 ? Math.min(9, Math.ceil((p / 400) * 20)) : 0);

/** Set a tile's vegetation; the map is redrawn there only when its drawn look changes. */
/** Veg units a value must pass a threshold by before the drawn look follows it (2026-12-10 frame budget). */
export const VEG_MARGIN = 8;

/**
 * The drawn look after a veg change: it follows vegLook only once the value is VEG_MARGIN past the threshold, so grazing
 * and regrowth that wobble a tile across a threshold do not re-dirty its chunk. Always within the margin of the true look.
 */
export function vegShownLook(shown: number, v: number): number {
  const target = vegLook(v);
  if (target > shown) return Math.max(shown, vegLook(v - VEG_MARGIN));
  if (target < shown) return Math.min(shown, vegLook(v + VEG_MARGIN));
  return shown;
}

/** Set a tile's vegetation; the map is redrawn there only when its drawn look (sim.vegShown) changes. */
export function setVeg(sim: Sim, i: number, v: number): void {
  sim.w.map.veg[i] = v;
  const s = vegShownLook(sim.vegShown[i], v);
  if (s !== sim.vegShown[i]) {
    sim.vegShown[i] = s;
    markTile(sim, i);
  }
}

/** Set a tile's pollution; the map is redrawn there only when its drawn smog changes. */
export function setPollution(sim: Sim, i: number, p: number): void {
  const m = sim.w.map;
  const old = m.pollution[i];
  m.pollution[i] = p;
  if (pollutionLook(old) !== pollutionLook(m.pollution[i])) markTile(sim, i);
}

export function markOverlay(sim: Sim, i: number): void {
  const x = i % sim.w.map.w;
  const y = (i / sim.w.map.w) | 0;
  sim.overlayDirty[((y / CHUNK) | 0) * sim.chunksX + ((x / CHUNK) | 0)] = 1;
}

export function markAllDirty(sim: Sim): void {
  sim.chunkDirty.fill(1);
  sim.overlayDirty.fill(1);
}

/** Low-level effect push. Systems call emitFx (sim/conceptFx.ts) instead, so the registry stays the one source. */
export function addFx(sim: Sim, kind: string, x: number, y: number, dur = 1, data?: number, extra?: Pick<VisualFx, 'ring' | 'then' | 'flash' | 'sprite' | 'placed' | 'label' | 'tiles' | 'path'>): void {
  if (sim.fx.length > 400) return;
  sim.fx.push({ kind, x, y, t: dur, dur, data, ...extra });
}
