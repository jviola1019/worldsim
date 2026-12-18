/**
 * Which god-hand pose a tool shows (owner request 2026-12-18). Placing tools open the hand, other taps point, brushes
 * lay a flat palm, and no tool (select and inspect) shows the open hand (the owner amendment dropped the pinch pose).
 * Rendering only: it reads the power table, never the sim.
 */
import { POWER_BY_ID, isPlacingPower } from '../powers/powers';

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
