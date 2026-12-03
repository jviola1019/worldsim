/** Round 11 (building condition): the inspector's Condition and Rushed rows, and the feed's condition posts. */
import { describe, it, expect } from 'vitest';
import { conditionLabel } from '../../src/civilizations/condition';
import { headlineFor } from '../../src/history/newspaper';
import { isPostable } from '../../src/history/feed';
import { makeSim } from '../helpers';
import type { HistoryEvent } from '../../src/sim/types';

const ev = (o: Partial<HistoryEvent>): HistoryEvent => ({ id: 1, tick: 0, year: 10, type: 'rush_start', cat: 'economy', title: 'Kesh rushes its building as the city overflows', text: '', civs: [3], settlements: [], persons: [], x: 0, y: 0, importance: 1, ...o } as HistoryEvent);

describe('inspector condition row', () => {
  it('shows the condition as a word and a percent', () => {
    expect(conditionLabel(0.58)).toBe('Fair · 58 %');
    expect(conditionLabel(0.9)).toBe('Good · 90 %');
  });
});

describe('feed posts for condition events', () => {
  it('a collapse or a rush start or end gets a headline and is postable to its nation', () => {
    const sim = makeSim('feed-cond');
    for (const type of ['building_collapse', 'rush_start', 'rush_end']) {
      const e = ev({ type });
      expect(headlineFor(sim, e)).toContain(e.title);
      expect(isPostable(e, 3)).toBe(true);
    }
  });
  it('other importance-1 events are still not postable', () => {
    expect(isPostable(ev({ type: 'trade' }), 3)).toBe(false);
  });
});
