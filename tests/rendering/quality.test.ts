/** Round 11 Task 10: the Graphics quality guard, the stable Low halving and the device budgets. */
import { describe, it, expect } from 'vitest';
import { BUDGET_MS, QualityGuard, deviceClass, lowSkips } from '../../src/rendering/quality';
import { FrameStats } from '../../src/rendering/frameStats';
import { hash3 } from '../../src/core/rng';

/** Tick the guard every `step` ms from `from` for `ms` ms (the game ticks once per frame); returns the last level. */
function run(g: QualityGuard, from: number, ms: number, p95: number, step = 100): string {
  let level = g.level;
  for (let t = step; t <= ms; t += step) level = g.tick(from + t, p95);
  return level;
}

describe('QualityGuard (Auto)', () => {
  const BUDGET = BUDGET_MS.desktop;
  const OVER = BUDGET + 5;
  const UNDER = 0.7 * BUDGET - 1;

  it('drops after 5 s over budget, not before', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    expect(run(g, 0, 4900, OVER)).toBe('high');
    expect(run(g, 4900, 200, OVER)).toBe('low');
  });

  it('rises only after 30 s under 70 %', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 5000, OVER); // dropped to low
    expect(g.level).toBe('low');
    expect(run(g, 5000, 29900, UNDER)).toBe('low');
    expect(run(g, 34900, 200, UNDER)).toBe('high');
  });

  it('a 4.9 s spike then recovery does not drop', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 4900, OVER);
    run(g, 4900, 1000, BUDGET * 0.85); // recovery inside the band (70 % to 100 %) resets the count
    expect(run(g, 5900, 4900, OVER)).toBe('high');
  });

  it('alternating over/under each second never changes level', () => {
    const g = new QualityGuard(BUDGET);
    const levels = new Set<string>();
    g.tick(0, OVER);
    for (let s = 1; s <= 60; s++) {
      levels.add(run(g, (s - 1) * 1000, 1000, s % 2 ? OVER : UNDER));
    }
    expect(levels).toEqual(new Set(['high']));
  });

  it('after a hidden-tab gap the guard does not drop (FrameStats drops the gap, the guard ignores it)', () => {
    const stats = new FrameStats();
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 3000, OVER); // 3 s over budget
    for (let i = 0; i < 30; i++) stats.push(OVER);
    stats.push(5000); // the hidden tab: not a frame
    expect(stats.p95()).toBe(OVER);
    // the tab comes back 5 s later: that gap is not 5 s over budget
    expect(g.tick(8000, stats.p95())).toBe('high');
    expect(run(g, 8000, 1900, OVER)).toBe('high'); // 3 s + 1.9 s would drop if the gap had counted
  });

  it('paused time does not accumulate: idle() restarts the clock', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 4000, OVER); // 4 s over
    g.idle(); // paused: no ticks for a minute
    expect(g.tick(60000, OVER)).toBe('high'); // the first tick after idle adds nothing
    expect(run(g, 60000, 900, OVER)).toBe('high'); // 4.9 s total would drop; 0.9 s of new time does not
    expect(run(g, 60900, 4200, OVER)).toBe('low'); // 5 s of new time does
  });
});

describe('device budgets', () => {
  it('deviceClass(true) is phone', () => {
    expect(deviceClass(true)).toBe('phone');
    expect(deviceClass(false)).toBe('desktop');
    expect(BUDGET_MS).toEqual({ phone: 33, desktop: 16.7 });
  });
});

describe('lowSkips (stable halving)', () => {
  it('the same id gives the same keep/skip answer on repeated calls', () => {
    for (let id = 0; id < 500; id++) {
      const first = lowSkips(hash3(id, 3, 9));
      for (let rep = 0; rep < 5; rep++) expect(lowSkips(hash3(id, 3, 9))).toBe(first);
    }
  });

  it('skips about every second thing', () => {
    let skipped = 0;
    for (let id = 0; id < 2000; id++) if (lowSkips(hash3(id, 1, 9))) skipped++;
    expect(skipped / 2000).toBeGreaterThan(0.45);
    expect(skipped / 2000).toBeLessThan(0.55);
  });
});
