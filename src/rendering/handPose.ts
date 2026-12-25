/**
 * Which god-hand pose a tool shows (owner request 2026-12-18). Placing tools open the hand, other taps point, brushes
 * lay a flat palm, and no tool (select and inspect) shows the open hand (the owner amendment dropped the pinch pose).
 * Rendering only: it reads the power table and where an entity stands, and writes nothing.
 */
import { POWER_BY_ID, isPlacingPower } from '../powers/powers';
import type { Simulation } from '../sim/simulation';
import { BREATH, HAND_FPS, OPENING } from './art/hand';
import { TILE } from './camera';

export type HandPose = 'open' | 'carry' | 'point' | 'palm';

/** The frame of an idle hand's slow breath at time t (s); a still hand holds frame 0. */
export const breathAt = (t: number, still: boolean): number => (still ? 0 : Math.floor(t * HAND_FPS) % BREATH);

/** The pose for the active tool. `null` is no tool; an unknown id is treated the same way. */
export function handPoseFor(powerId: string | null): HandPose {
  if (powerId === null) return 'open';
  if (isPlacingPower(powerId)) return 'open';
  const kind = POWER_BY_ID[powerId]?.kind;
  if (kind === 'tap') return 'point';
  if (kind === 'brush') return 'palm';
  return 'open';
}

/**
 * The drawn brush ring for a tool: its radius (tiles) and whether it shows. The one rule for both the hover and a tool
 * switch, so they cannot drift apart. Brushes use their size, other tools 0.6; placing tools, inspect and no tool hide it.
 * `hovering` is the pointer over the map.
 */
export function brushRingFor(powerId: string | null, brushSize: number, hovering: boolean): { r: number; visible: boolean; color: string } {
  const p = powerId === null ? undefined : POWER_BY_ID[powerId];
  return {
    r: p?.kind === 'brush' ? brushSize : 0.6,
    visible: hovering && !!p && !isPlacingPower(powerId as string),
    color: p?.destructive ? '#e2654e' : '#5fd0c4',
  };
}

/** The hand for a tool: its pose and the ring radius (tiles) a palm must stay outside. */
export function handFor(powerId: string | null, brushSize: number): { pose: HandPose; ring: number } {
  return { pose: handPoseFor(powerId), ring: brushRingFor(powerId, brushSize, false).r };
}

/** The hover hand: shown for a mouse hover only (touch never shows it), with the tool's pose and ring. */
export function hoverHand(powerId: string | null, brushSize: number, hovering: boolean, fine: boolean): { visible: boolean; pose: HandPose; ring: number } {
  return { visible: hovering && fine, ...handFor(powerId, brushSize) };
}

export function handAnchorX(tx: number): number {
  return tx * TILE + TILE / 2;
}

/**
 * Where the hover hand's sprite anchor (its lowest drawn row, art/hand.ts) sits, in world px. With the worst bob (+k)
 * a palm rests on the ring's top edge (outside the ring); every other pose stays on the tile's top quarter, so the tile
 * centre (TILE / 2) is never covered.
 */
export function handAnchorY(pose: HandPose, ty: number, k: number, ring: number): number {
  const bottomOffset = 2 * k; // anchor -> the lowest drawn edge at bob +k
  if (pose === 'palm') return ty * TILE + TILE / 2 - Math.max(0.5, ring) * TILE - bottomOffset;
  return ty * TILE + 2 - bottomOffset;
}

/** The drop, as shares of its time: the closed hand is down, it has opened, it lifts off again. */
export const DROP = { down: 0.2, open: 0.34, lift: 0.76 };

/**
 * One of the `of` people or animals the hand drops, `p` of the way through (0 to 1): below 0 still in the hand, 0 to 1 falling,
 * above 1 landing (2 is the end of it). Null: standing on the ground. They leave the hand one after another.
 */
export function dropPhase(p: number, n: number, of: number): { fall: number } | null {
  const release = DROP.down + 0.05 + (of > 1 ? (n / (of - 1)) * 0.36 : 0.05);
  const fall = (p - release) / 0.2;
  return fall < 0 ? { fall: -1 } : fall < 1.5 ? { fall: fall < 1 ? fall : 1 + (fall - 1) * 2 } : null;
}

/** Seconds a grab is held as one still under Reduce motion (its full length is HAND_GRAB in sim/conceptFx.ts). */
export const GRAB_STILL = 0.5;
/** Seconds the finger press shows on a tap with a tap tool (mouse hover only). */
export const PRESS_SECONDS = 0.15;

/** The entities a map tap can select and grab. A tile, a nation and a religion never grab. */
const GRABBED = new Set(['person', 'settlement', 'army', 'herd', 'band']);

/**
 * Where a grab plays (a tile corner, like a tapped tile), or null for none. A map tap with no tool in use (the inspect
 * state) grabs the entity it selects. A person drawn up close has no simple position and a town is wide, with a name label
 * over its centre: both are grabbed at the tapped tile.
 */
export function grabSpot(sim: Simulation, tool: string, sel: { kind: string; id: number } | null, tx: number, ty: number): { x: number; y: number } | null {
  if (!sel || !GRABBED.has(sel.kind) || POWER_BY_ID[tool]) return null;
  const w = sim.w;
  const e: { x: number; y: number } | undefined =
    sel.kind === 'army' ? w.armies.get(sel.id) :
    sel.kind === 'herd' ? w.herds.get(sel.id) :
    sel.kind === 'band' ? w.bands.get(sel.id) : undefined;
  return e ? { x: e.x - 0.5, y: e.y - 0.5 } : { x: tx, y: ty }; // a moving entity's x, y is its centre
}

/**
 * One frame of the grab at progress p (0 to 1). Closing (0 to 0.4): the opening frames played backward, fist last (stage 0
 * to OPENING - 1), dipping from above onto the top edge; the selection pops 1 to 1.15 to 1. Then (0.4 to 1): the closed hand
 * (stage OPENING) lifts and fades. dy is in px above (negative) the anchor. Reduce motion: the closed hand on the anchor, held still.
 */
export function grabPhase(p: number, reduce: boolean): { pose: 'opening' | 'carry'; frame: number; stage: number; dy: number; alpha: number; pop: number } {
  if (reduce) return { pose: 'carry', frame: 0, stage: OPENING, dy: 0, alpha: 1, pop: 1 };
  if (p < 0.4) {
    const q = p / 0.4;
    const stage = Math.min(OPENING - 1, Math.floor(q * OPENING));
    return { pose: 'opening', frame: OPENING - 1 - stage, stage, dy: -14 * (1 - q) ** 2, alpha: 1, pop: 1 + 0.15 * Math.sin(Math.PI * q) };
  }
  const q = Math.min(1, (p - 0.4) / 0.6);
  return { pose: 'carry', frame: 0, stage: OPENING, dy: -12 * q * q, alpha: p > 0.7 ? Math.max(0, 1 - (p - 0.7) / 0.3) : 1, pop: 1 };
}
