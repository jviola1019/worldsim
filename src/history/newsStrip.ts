/**
 * The world news strip over the map (owner 2026-12-14: "constant news in the feed").
 * Measured before this change: about one world-postable event per simulated year (scripts/feed-rate.ts),
 * so at 1x (6 s a year) each 7-second post was replaced before it hid and the strip never left the screen.
 * Now routine news goes only to the Feed panel, and the strip rests for STRIP_GAP_MS between stories;
 * a major event (importance 4+) waits only MAJOR_GAP_MS. UI only: the simulation and the feed are unchanged.
 */
import type { HistoryEvent } from '../sim/types';
import { isPostable } from './feed';

/** How long a story stays on the strip. */
export const STRIP_SHOW_MS = 7000;
/** The least real time between two strip stories (major events excepted). */
export const STRIP_GAP_MS = 40000;
/** The least real time before a major event (importance 4+) may replace the last story; longer than a story is shown. */
export const MAJOR_GAP_MS = 15000;

/** Frequent, routine world news: kept in the Feed panel unless major. */
const ROUTINE = new Set(['tech_first', 'tech_lead', 'leader', 'succession_crisis', 'government_change', 'mission_success', 'ethos_change']);

/** Whether the strip shows this event now, given when it last showed a story (real ms). */
export function stripAccepts(ev: HistoryEvent, nowMs: number, lastShownMs: number): boolean {
  if (!isPostable(ev, 0)) return false;
  const quiet = nowMs - lastShownMs;
  if (ev.importance >= 4) return quiet >= MAJOR_GAP_MS;
  return !ROUTINE.has(ev.type) && quiet >= STRIP_GAP_MS;
}
