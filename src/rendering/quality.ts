/**
 * Graphics quality (round 11 Task 10). Quality changes rendering only: it never touches sim state, sim.rng or anything
 * that is saved or digested. Low draws half of the ambient things (walkers, herd animals, street vehicles, chimney smoke)
 * and bakes one close chunk per frame; High draws everything. Auto drops to Low and rises back with QualityGuard.
 */
import { GAP_MS } from './frameStats';

export type Quality = 'high' | 'low';
export const QUALITY_PREFS = ['auto', 'high', 'low'] as const;
export type QualityPref = (typeof QUALITY_PREFS)[number];

/** The frame budget per device class (ms of renderer work per frame): 33 ms is 30 fps on a phone, 16.7 ms is 60 fps on a desktop. */
export const BUDGET_MS = { phone: 33, desktop: 16.7 } as const;

export function deviceClass(coarse: boolean): 'phone' | 'desktop' {
  return coarse ? 'phone' : 'desktop';
}

/**
 * Low keeps the things whose hash is even and skips the odd ones. The hash is per thing (its id), so the same walker
 * is skipped in every frame: no flicker.
 */
export function lowSkips(hash: number): boolean {
  return (hash & 1) === 1;
}

/**
 * Whether the guard is ticked this frame: only in Auto, while the game runs and the tab is visible. Forced High or Low,
 * a pause (speed 0) and a hidden tab are not frame-budget time, so the guard idles instead (QualityGuard.idle).
 */
export function shouldTick(mode: QualityPref, speed: number, visible: boolean): boolean {
  return mode === 'auto' && speed > 0 && visible;
}

/**
 * Auto quality. Drops to Low after p95 > budget for 5 s in a row; rises to High after p95 < 70 % of budget for 30 s in a
 * row. The input is the renderer's own frame() work time (FrameStats.p95, the CPU time of the draw), NOT the presented
 * rAF interval: rAF deltas are capped at the 16.7 ms vsync interval on desktop, so a 16.7 ms budget would flap.
 * Time is the caller's clock (performance.now). A gap longer than GAP_MS between ticks is a pause, not time over or
 * under budget, and is not counted; the game also calls idle() while paused or hidden.
 */
export class QualityGuard {
  level: Quality = 'high';
  private last = -1;
  private over = 0;
  private under = 0;

  constructor(readonly budgetMs: number) {}

  /** Not ticking (paused, hidden or forced): the next tick starts a new clock and nothing is counted for the gap. */
  idle(): void {
    this.last = -1;
    this.over = 0;
    this.under = 0;
  }

  tick(nowMs: number, p95: number): Quality {
    const dt = this.last < 0 ? 0 : nowMs - this.last;
    this.last = nowMs;
    if (dt <= 0 || dt > GAP_MS) {
      this.over = 0;
      this.under = 0;
    } else if (p95 > this.budgetMs) {
      this.under = 0;
      this.over += dt;
      if (this.level === 'high' && this.over >= 5000) {
        this.level = 'low';
        this.over = 0;
      }
    } else if (p95 < 0.7 * this.budgetMs) {
      this.over = 0;
      this.under += dt;
      if (this.level === 'low' && this.under >= 30000) {
        this.level = 'high';
        this.under = 0;
      }
    } else {
      this.over = 0;
      this.under = 0;
    }
    return this.level;
  }
}
