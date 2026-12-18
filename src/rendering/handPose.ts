/**
 * Which god-hand pose a tool shows (owner request 2026-12-18). Placing tools open the hand, other taps point, brushes
 * lay a flat palm, and no tool (select and inspect) shows the open hand (the owner amendment dropped the pinch pose).
 * Rendering only: it reads the power table, never the sim.
 */
import { POWER_BY_ID, isPlacingPower } from '../powers/powers';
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
 * Where the hover hand sits (world px). The sprite is anchored at its bottom centre (atlas default: x = 10, y = 19 of 20),
 * so the 17 px body spans from `anchor - 10 * k` to `anchor + 7 * k` across and from `anchor - 19 * k` to `anchor - 2 * k`
 * down. The soft cast below is not part of the hand. Brushes rest the palm's heel on the ring's top edge (outside the ring);
 * every other pose sits with its fingertips at the tile's top edge, so the tile centre (TILE / 2) stays visible.
 */
export function handAnchorX(tx: number): number {
  return tx * TILE + TILE / 2;
}
export function handAnchorY(pose: HandPose, ty: number, k: number, brushR: number): number {
  const cy = ty * TILE + TILE / 2;
  if (pose === 'palm') return cy - Math.max(0.5, brushR) * TILE + 2 * k;
  return ty * TILE + 4 * k;
}
/** The body box of the hand (the drawn hand without its cast), in world px. */
export function handBox(pose: HandPose, tx: number, ty: number, k: number, brushR: number): { x0: number; y0: number; x1: number; y1: number } {
  const X = handAnchorX(tx);
  const Y = handAnchorY(pose, ty, k, brushR);
  return { x0: X - 10 * k, y0: Y - 19 * k, x1: X + 7 * k, y1: Y - 2 * k };
}
