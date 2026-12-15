import { describe, expect, it } from 'vitest';
import { frameGuard } from '../../src/ui/game/frameGuard';

describe('frameGuard: a draw that throws never stops the loop body after it', () => {
  it('swallows every throw, reports only the first, and keeps drawing', () => {
    const reports: unknown[] = [];
    const draw = frameGuard((e) => reports.push(e));
    let calls = 0;
    const bad = () => { calls++; throw new Error('boom'); };
    expect(() => draw(bad)).not.toThrow();
    expect(() => draw(bad)).not.toThrow();
    expect(calls).toBe(2); // each frame still tries to draw
    expect(reports).toHaveLength(1);
    expect((reports[0] as Error).message).toBe('boom');
  });

  it('a clean draw reports nothing', () => {
    const reports: unknown[] = [];
    const draw = frameGuard((e) => reports.push(e));
    let drawn = false;
    draw(() => { drawn = true; });
    expect(drawn).toBe(true);
    expect(reports).toHaveLength(0);
  });
});
