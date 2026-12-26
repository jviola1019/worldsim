import { describe, expect, it } from 'vitest';
import { FEED_HOLD_MS, MAJOR_GAP_MS, STRIP_GAP_MS, STRIP_SHOW_MS, feedTakesNew, readingMs, stripAccepts, stripMs } from '../../src/history/newsStrip';
import type { HistoryEvent } from '../../src/sim/types';

const ev = (type: string, importance: number, cat: HistoryEvent['cat'] = 'politics'): HistoryEvent =>
  ({ id: 1, tick: 0, year: 10, type, cat, title: 't', text: '', civs: [1], settlements: [], persons: [], x: 0, y: 0, importance }) as HistoryEvent;

describe('world news strip pacing (owner 2026-12-14: no constant news)', () => {
  it('routine world news stays in the feed panel, not the strip', () => {
    for (const t of ['tech_first', 'leader', 'succession_crisis', 'government_change', 'mission_success', 'ethos_change', 'tech_lead'])
      expect(stripAccepts(ev(t, 3), 1e9, -Infinity)).toBe(false);
  });
  it('a war or disaster shows when the strip has been quiet', () => {
    expect(stripAccepts(ev('war_declared', 3, 'war'), 1e9, -Infinity)).toBe(true);
    expect(stripAccepts(ev('disaster', 3, 'disaster'), 1e9, -Infinity)).toBe(true);
  });
  it('a second story waits for the quiet gap', () => {
    const shownAt = 100_000;
    expect(stripAccepts(ev('war_declared', 3, 'war'), shownAt + 5_000, shownAt)).toBe(false);
    expect(stripAccepts(ev('war_declared', 3, 'war'), shownAt + STRIP_GAP_MS, shownAt)).toBe(true);
  });
  it('a major event (importance 4+) skips the long gap, routine type or not, but never cuts off the story on screen', () => {
    expect(stripAccepts(ev('pandemic', 4, 'disaster'), 100_000 + MAJOR_GAP_MS, 100_000)).toBe(true);
    expect(stripAccepts(ev('tech_first', 4, 'technology'), 100_000 + MAJOR_GAP_MS, 100_000)).toBe(true);
    expect(stripAccepts(ev('pandemic', 4, 'disaster'), 100_000 + STRIP_SHOW_MS - 1, 100_000)).toBe(false);
    expect(MAJOR_GAP_MS).toBeGreaterThan(STRIP_SHOW_MS);
    expect(MAJOR_GAP_MS).toBeLessThan(STRIP_GAP_MS);
  });
  it('minor events never reach the world strip', () => {
    expect(stripAccepts(ev('war_declared', 2, 'war'), 1e9, -Infinity)).toBe(false);
  });
  it('a story stays as long as it takes to read, and never past the next major one (owner 2026-12-25: not too fast)', () => {
    const words = (n: number) => Array(n).fill('word').join(' ');
    expect(readingMs(words(3), 3200)).toBe(3200);
    expect(readingMs(words(30), 3200)).toBe(11_000); // a second to notice it, then three words a second
    expect(stripMs(words(5))).toBe(STRIP_SHOW_MS);
    expect(stripMs(words(30))).toBe(11_000);
    expect(stripMs(words(300))).toBeLessThan(MAJOR_GAP_MS);
  });
  it('an open feed holds still: it takes in new posts only at its top, and only once the first post can have been read', () => {
    expect(feedTakesNew('short', FEED_HOLD_MS, 0)).toBe(true);
    expect(feedTakesNew('short', FEED_HOLD_MS - 1, 0)).toBe(false);
    expect(feedTakesNew('short', 1e9, 300)).toBe(false); // the reader has scrolled down
    expect(feedTakesNew(Array(60).fill('word').join(' '), FEED_HOLD_MS, 0)).toBe(false);
  });
  it('the gap leaves the strip empty most of the time', () => {
    expect(STRIP_GAP_MS).toBeGreaterThanOrEqual(30_000);
  });
});
