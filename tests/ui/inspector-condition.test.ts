/** Round 11 (building condition): the inspector's Condition and Rushed rows, and the feed's condition posts. */
import { describe, it, expect } from 'vitest';
import { headlineFor } from '../../src/history/newspaper';
import { isPostable } from '../../src/history/feed';
import { ConditionRows } from '../../src/ui/panels/Inspector';
import { repairsQueued } from '../../src/civilizations/condition';
import { makeSim } from '../helpers';
import { B } from '../../src/civilizations/buildingTypes';
import type { HistoryEvent, Settlement } from '../../src/sim/types';

const ev = (o: Partial<HistoryEvent>): HistoryEvent => ({ id: 1, tick: 0, year: 10, type: 'rush_start', cat: 'economy', title: 'Kesh rushes new buildings as the city overflows', text: '', civs: [3], settlements: [], persons: [], x: 0, y: 0, importance: 1, ...o } as HistoryEvent);

/** Expand a Preact vnode tree (function components included) to its visible text: no DOM needed. */
function textOf(n: unknown): string {
  if (n === null || n === undefined || typeof n === 'boolean') return '';
  if (typeof n === 'string' || typeof n === 'number') return String(n);
  if (Array.isArray(n)) return n.map(textOf).join(' ');
  const v = n as { type?: unknown; props?: Record<string, unknown> };
  if (typeof v.type === 'function') return textOf((v.type as (p: unknown) => unknown)(v.props));
  return textOf(v.props?.children);
}

/** A capital of one standing house at (10,10), with the given condition (0..1). */
function cityWith(cond: number, standing: boolean) {
  const sim = makeSim('inspector-cond');
  const m = sim.w.map;
  const i = m.idx(10, 10);
  m.bld[i] = standing ? B.HOUSE : B.NONE;
  m.settle[i] = 1;
  const s = { id: 1, name: 'Kesh', x: 10, y: 10, bld: [], cond } as unknown as Settlement;
  sim.w.settlements.set(1, s);
  return { sim, s };
}

describe('inspector condition row', () => {
  it('shows the city tab Condition as a word and a percent', () => {
    const { sim, s } = cityWith(0.58, true);
    expect(textOf(ConditionRows({ sim: sim as never, s }))).toContain('Fair · 58 %');
  });
  it('counts repairs queued: standing buildings below the repair line, and shows the row', () => {
    const { sim, s } = cityWith(0.3, true);
    sim.w.map.cond[sim.w.map.idx(10, 10)] = Math.round(0.3 * 255);
    expect(repairsQueued(sim as never, s)).toBe(1);
    expect(textOf(ConditionRows({ sim: sim as never, s }))).toContain('Repairs queued');
    const healthy = cityWith(0.58, true);
    healthy.sim.w.map.cond[healthy.sim.w.map.idx(10, 10)] = Math.round(0.58 * 255);
    expect(repairsQueued(healthy.sim as never, healthy.s)).toBe(0);
  });
  it('shows no Condition for a city with no standing buildings (never "Failing · 0 %")', () => {
    const { sim, s } = cityWith(1, false);
    expect(ConditionRows({ sim: sim as never, s })).toBeNull();
  });
});

describe('feed posts for condition events', () => {
  it('headlines a rush in its plain sentence, era-wrapped', () => {
    const sim = makeSim('feed-cond');
    expect(headlineFor(sim, ev({ type: 'rush_start' }))).toBe('It is recorded in the year 10: Kesh rushes new buildings as the city overflows.');
    expect(headlineFor(sim, ev({ type: 'rush_end', title: "Kesh's new rulers halt the rushed building programme" }))).toBe("It is recorded in the year 10: Kesh's new rulers halt the rushed building programme.");
  });
  it('a collapse, a rush start or end is postable to its nation; other importance-1 events are not', () => {
    for (const type of ['building_collapse', 'rush_start', 'rush_end']) expect(isPostable(ev({ type }), 3)).toBe(true);
    expect(isPostable(ev({ type: 'trade' }), 3)).toBe(false);
  });
});
