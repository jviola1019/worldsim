/**
 * Round 11 Foundations: the frame-time window behind the Show frame rate readout and the data-frame-* hooks.
 */
import { describe, it, expect } from 'vitest';
import { FrameStats, GAP_MS, PassTimes, formatFrameReadout } from '../../src/rendering/frameStats';

describe('FrameStats', () => {
  it('p95 of 1..100 is 95 (nearest rank), p50 is 50, max is 100', () => {
    const s = new FrameStats();
    for (let i = 1; i <= 100; i++) s.push(i);
    expect(s.p95()).toBe(95);
    expect(s.p50()).toBe(50);
    expect(s.max()).toBe(100);
  });

  it('keeps only the last 600 frames', () => {
    const s = new FrameStats();
    for (let i = 0; i < 700; i++) s.push(10);
    for (let i = 0; i < 600; i++) s.push(20);
    expect(s.p50()).toBe(20);
    expect(s.count()).toBe(600);
  });

  it('ignores a hidden-tab gap (frames of GAP_MS or more are dropped)', () => {
    expect(GAP_MS).toBe(1000);
    const s = new FrameStats();
    for (let i = 0; i < 10; i++) s.push(16);
    s.push(5000);
    expect(s.max()).toBe(16);
    expect(s.count()).toBe(10);
  });

  it('fps is 1000 / mean frame time', () => {
    const s = new FrameStats();
    for (let i = 0; i < 10; i++) s.push(20);
    expect(s.fps()).toBeCloseTo(50, 9);
  });

  it('reads zero when empty and clears on reset', () => {
    const s = new FrameStats();
    expect([s.p50(), s.p95(), s.max(), s.fps(), s.count()]).toEqual([0, 0, 0, 0, 0]);
    s.push(16);
    s.reset();
    expect(s.count()).toBe(0);
    expect(s.max()).toBe(0);
  });
});

describe('formatFrameReadout', () => {
  it('shows presented fps, the draw p50 and p95, and the renderer, one decimal each', () => {
    expect(formatFrameReadout(59.94, 12.34, 21.06, 'webgl')).toBe('59.9 fps · draw p50 12.3 ms, p95 21.1 ms · WebGL');
    expect(formatFrameReadout(59.94, 12.34, 21.06, 'canvas')).toMatch(/ · Canvas$/);
    expect(formatFrameReadout(0, 0, 0, 'canvas')).toBe('0.0 fps · draw p50 0.0 ms, p95 0.0 ms · Canvas');
  });
});

describe('PassTimes', () => {
  /** A clock the test moves by hand: begin/end read it. */
  function clock() {
    let t = 0;
    return { now: () => t, advance: (ms: number) => (t += ms) };
  }

  /** One frame: each pass takes its ms, then the frame closes with frameMs. */
  function frame(p: PassTimes, c: ReturnType<typeof clock>, passes: Record<string, number>, frameMs: number) {
    for (const [name, ms] of Object.entries(passes)) {
      p.begin(name);
      c.advance(ms);
      p.end(name);
    }
    p.commitFrame(frameMs);
  }

  it('p95 per pass name over the pushed frames (nearest rank)', () => {
    const c = clock();
    const p = new PassTimes(c.now);
    for (let i = 1; i <= 100; i++) frame(p, c, { ground: i, fx: 2 * i }, i);
    expect(p.p95s()).toEqual({ ground: 95, fx: 190 });
  });

  it('reset() empties every pass', () => {
    const c = clock();
    const p = new PassTimes(c.now);
    frame(p, c, { ground: 5 }, 5);
    p.reset();
    expect(p.p95s()).toEqual({});
  });

  it('a gap frame (GAP_MS or more) discards its pass samples too', () => {
    const c = clock();
    const p = new PassTimes(c.now);
    for (let i = 0; i < 10; i++) frame(p, c, { ground: 4 }, 16);
    frame(p, c, { ground: 900 }, GAP_MS);
    expect(p.p95s()).toEqual({ ground: 4 });
  });

  it('an end() without a begin() is ignored', () => {
    const c = clock();
    const p = new PassTimes(c.now);
    p.end('ghost');
    p.commitFrame(1);
    expect(p.p95s()).toEqual({});
  });
});
