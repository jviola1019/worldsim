/**
 * The world news strip over the map (owner 2026-12-14: "constant news in the feed").
 * Measured before this change: about one world-postable event per simulated year (scripts/feed-rate.ts),
 * so at 1x (6 s a year) each 7-second post was replaced before it hid and the strip never left the screen.
 * Now routine news goes only to the Feed panel, and the strip rests for STRIP_GAP_MS between stories;
 * a major event (importance 4+) waits only MAJOR_GAP_MS. UI only: the simulation and the feed are unchanged.
 */
import type { HistoryEvent } from '../sim/types';
import { isPostable } from './feed';

/** The least time a story stays on the strip. */
export const STRIP_SHOW_MS = 7000;
/** The least real time between two strip stories (major events excepted). */
export const STRIP_GAP_MS = 40000;
/** The least real time before a major event (importance 4+) may replace the last story; longer than a story is shown. */
export const MAJOR_GAP_MS = 15000;

/** The least time an open feed stays as it is before it takes in new posts by itself. */
export const FEED_HOLD_MS = 10000;

/** Real ms a reader needs for `text`: a second to notice it, then three words a second; at least `least`. */
export const readingMs = (text: string, least: number): number => Math.max(least, 1000 + (text.split(/\s+/).length * 1000) / 3);
/** How long a story stays on the strip: as long as it takes to read, but gone before a major one may follow. */
export const stripMs = (text: string): number => Math.min(MAJOR_GAP_MS - 1000, readingMs(text, STRIP_SHOW_MS));
/** Whether an open feed takes in new posts by itself: its first post has been up long enough to read, and the reader has not scrolled away from it. */
export const feedTakesNew = (firstPost: string, heldMs: number, scrollTop: number): boolean => scrollTop < 40 && heldMs >= readingMs(firstPost, FEED_HOLD_MS);

/** Frequent, routine world news: kept in the Feed panel unless major. */
const ROUTINE = new Set(['tech_first', 'tech_lead', 'leader', 'succession_crisis', 'government_change', 'mission_success', 'ethos_change']);

/** Whether the strip shows this event now, given when it last showed a story (real ms). */
export function stripAccepts(ev: HistoryEvent, nowMs: number, lastShownMs: number): boolean {
  if (!isPostable(ev, 0)) return false;
  const quiet = nowMs - lastShownMs;
  if (ev.importance >= 4) return quiet >= MAJOR_GAP_MS;
  return !ROUTINE.has(ev.type) && quiet >= STRIP_GAP_MS;
}
