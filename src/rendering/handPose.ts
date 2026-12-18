/**
 * Which god-hand pose a tool shows (owner request 2026-12-18). Placing tools open the hand, other taps point, brushes
 * lay a flat palm, and no tool (select and inspect) shows the open hand (the owner amendment dropped the pinch pose).
 * Rendering only: it reads the power table, never the sim.
 */
import { POWER_BY_ID, isPlacingPower } from '../powers/powers';
import { HAND_SPRITES } from './art/hand';
import { TILE } from './camera';

export type HandPose = 'open' | 'carry' | 'point' | 'palm';

/** The atlas sprite each pose draws with. */
export const HAND_SPRITE: Record<HandPose, string> = {
  open: 'fx.hand.open',
  carry: 'fx.hand.carry',
  point: 'fx.hand.point',
  palm: 'fx.hand.palm',
};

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
export function brushRingFor(powerId: string | null, brushSize: number, hovering: boolean): { r: number; visible: boolean } {
  const p = powerId === null ? undefined : POWER_BY_ID[powerId];
  return {
    r: p?.kind === 'brush' ? brushSize : 0.6,
    visible: hovering && !!p && !isPlacingPower(powerId as string),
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

/**
 * The lowest drawn row of each pose's sprite over all its frames (the soft cast counts). Sprites are 20 px tall and
 * anchored at y 19, so row r's bottom edge sits at anchor + (r - 18) * k.
 */
const LOWEST_ROW: Record<HandPose, number> = (() => {
  const low = {} as Record<HandPose, number>;
  for (const pose of Object.keys(HAND_SPRITE) as HandPose[]) {
    let row = -1;
    for (const frame of HAND_SPRITES[HAND_SPRITE[pose]].frames) {
      frame.forEach((r, y) => { if (/[^.]/.test(r)) row = Math.max(row, y); });
    }
    low[pose] = row;
  }
  return low;
})();

export function handAnchorX(tx: number): number {
  return tx * TILE + TILE / 2;
}

/**
 * Where the hover hand's sprite anchor sits (world px). The lowest drawn cell, with the worst bob (+k), must stay clear:
 * a palm's lowest cell rests on the ring's top edge (outside the ring); every other pose's lowest cell stays on the tile's
 * top quarter, so the tile centre (TILE / 2) is never covered.
 */
export function handAnchorY(pose: HandPose, ty: number, k: number, ring: number): number {
  const bottomOffset = (LOWEST_ROW[pose] - 17) * k; // anchor -> the lowest drawn edge at bob +k
  if (pose === 'palm') return ty * TILE + TILE / 2 - Math.max(0.5, ring) * TILE - bottomOffset;
  return ty * TILE + 2 - bottomOffset;
}
