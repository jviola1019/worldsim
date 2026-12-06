/** Round 11 Task 10: the Graphics quality guard, the tick gate, the stable Low halving and the device budgets. */
import { describe, it, expect } from 'vitest';
import { BUDGET_MS, QualityGuard, deviceClass, lowSkips, shouldTick } from '../../src/rendering/quality';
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

  it('a single 5000 ms gap resets the over timer instead of adding to it', () => {
    // without the gap rule, 4000 ms over + the 5000 ms gap would drop at the gap tick (9000 >= 5000)
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 4000, OVER);
    expect(g.tick(9000, OVER)).toBe('high');
    expect(run(g, 9000, 1000, OVER)).toBe('high'); // 1000 ms of new over time is not 5000 ms
  });

  it('a single 5000 ms gap resets the under timer instead of adding to it', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 5000, OVER); // dropped to low
    run(g, 5000, 25000, UNDER); // 25 s under, 5 s short of a rise
    expect(g.tick(35000, UNDER)).toBe('low'); // a 30 s gap must not count as under time
    expect(run(g, 35000, 1000, UNDER)).toBe('low');
  });

  it('p95 exactly equal to the budget is not over budget and resets the over timer', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 4000, OVER); // 4 s over
    run(g, 4000, 100, BUDGET); // exactly the budget: not over
    expect(run(g, 4100, 4900, OVER)).toBe('high'); // the 4 s before do not count any more
    expect(run(g, 9000, 100, OVER)).toBe('low'); // 5 s of new over time does
  });

  it('p95 exactly at 0.7 × budget is not under budget and resets the under timer', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 5000, OVER); // dropped to low
    run(g, 5000, 25000, UNDER); // 25 s under
    run(g, 30000, 100, 0.7 * BUDGET); // exactly 70 %: not under
    expect(run(g, 30100, 4900, UNDER)).toBe('low'); // the 25 s before do not count any more
    expect(run(g, 35000, 25100, UNDER)).toBe('high'); // 30 s of new under time does
  });

  it('a 5000 ms clock gap from a hidden tab resets the guard clock: the guard does not drop on it', () => {
    const g = new QualityGuard(BUDGET);
    g.tick(0, OVER);
    run(g, 0, 3000, OVER); // 3 s over budget
    expect(g.tick(8000, OVER)).toBe('high'); // the 5 s gap is not 5 s over budget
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

describe('FrameStats gap handling (the input the guard reads)', () => {
  it('a 5000 ms hidden-tab frame is not stored: the count does not grow and a minority gap does not move p95', () => {
    const stats = new FrameStats();
    for (let i = 0; i < 20; i++) stats.push(10);
    expect(stats.count()).toBe(20);
    stats.push(5000); // with GAP handling removed this would be stored and p95 would jump to 5000
    expect(stats.count()).toBe(20);
    expect(stats.p95()).toBe(10);
  });
});

describe('shouldTick (the Game loop gate)', () => {
  it('ticks only in Auto, while running, with the tab visible', () => {
    expect(shouldTick('auto', 1, true)).toBe(true);
  });
  it('does not tick while paused (speed 0)', () => {
    expect(shouldTick('auto', 0, true)).toBe(false);
  });
  it('does not tick while the tab is hidden', () => {
    expect(shouldTick('auto', 1, false)).toBe(false);
  });
  it('does not tick when High or Low is forced', () => {
    expect(shouldTick('high', 1, true)).toBe(false);
    expect(shouldTick('low', 1, true)).toBe(false);
  });
});

describe('device budgets', () => {
  it('deviceClass(true) is phone', () => {
    expect(deviceClass(true)).toBe('phone');
    expect(deviceClass(false)).toBe('desktop');
    expect(BUDGET_MS).toEqual({ phone: 33, desktop: 16.7 });
  });
});

describe('lowSkips', () => {
  it('lowSkips is a pure function of the id: the same id gives the same answer on repeated calls', () => {
    for (let id = 0; id < 500; id++) {
      const first = lowSkips(hash3(id, 3, 9));
      for (let rep = 0; rep < 5; rep++) expect(lowSkips(hash3(id, 3, 9))).toBe(first);
    }
  });

  it('lowSkips skips about half of the ids', () => {
    let skipped = 0;
    for (let id = 0; id < 2000; id++) if (lowSkips(hash3(id, 1, 9))) skipped++;
    expect(skipped / 2000).toBeGreaterThan(0.45);
    expect(skipped / 2000).toBeLessThan(0.55);
  });
});
