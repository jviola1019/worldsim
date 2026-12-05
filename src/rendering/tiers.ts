/**
 * Zoom tiers with hysteresis (round 11 Foundations). A tier changes only when the tile size crosses the far or close
 * band's far edge, so a wobble inside a band never flickers. The close cross-fade is timed, not zoom-driven.
 */
import type { Tier } from './layers/types';

export type { Tier };

/** Screen px per tile: enter far below FAR_ENTER, leave it above FAR_LEAVE. */
export const FAR_ENTER = 2.4, FAR_LEAVE = 2.8;
/** Enter close at CLOSE_ENTER or more, leave it below CLOSE_LEAVE. */
export const CLOSE_ENTER = 22, CLOSE_LEAVE = 18;
/** The close cross-fade takes this long (ms). */
export const FADE_MS = 150;

/** The tier for the next frame, given the previous tier and the tile size (px per tile). */
export function nextTier(prev: Tier, tilePx: number): Tier {
  if (tilePx >= CLOSE_ENTER) return 'close';
  if (prev === 'close') return tilePx < FAR_ENTER ? 'far' : tilePx < CLOSE_LEAVE ? 'mid' : 'close';
  if (prev === 'far') return tilePx > FAR_LEAVE ? 'mid' : 'far';
  return tilePx < FAR_ENTER ? 'far' : 'mid';
}

/** The fade alpha one frame later: linear, reaching the target in FADE_MS; instant under reduce motion. */
export function stepFade(alpha: number, target: 0 | 1, dtMs: number, reduceMotion: boolean): number {
  if (reduceMotion) return target;
  const step = dtMs / FADE_MS;
  return target > alpha ? Math.min(target, alpha + step) : Math.max(target, alpha - step);
}
