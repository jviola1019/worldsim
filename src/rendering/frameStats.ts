/** A frame at or above this many ms is a pause (a hidden tab, a debugger), not a slow frame, so it is not counted. */
export const GAP_MS = 1000;

/** The last `capacity` frame times in a ring buffer; percentiles use nearest rank on a sorted copy. */
export class FrameStats {
  private buf: number[] = [];
  private next = 0;

  constructor(private readonly capacity = 600) {}

  push(ms: number): void {
    if (!(ms < GAP_MS)) return;
    if (this.buf.length < this.capacity) this.buf.push(ms);
    else this.buf[this.next] = ms;
    this.next = (this.next + 1) % this.capacity;
  }

  private sorted(): number[] {
    return [...this.buf].sort((a, b) => a - b);
  }

  private rank(p: number): number {
    const s = this.sorted();
    return s.length ? s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] : 0;
  }

  p50(): number {
    return this.rank(50);
  }

  p95(): number {
    return this.rank(95);
  }

  max(): number {
    return this.buf.length ? Math.max(...this.buf) : 0;
  }

  fps(): number {
    if (!this.buf.length) return 0;
    const mean = this.buf.reduce((a, b) => a + b, 0) / this.buf.length;
    return mean > 0 ? 1000 / mean : 0;
  }

  count(): number {
    return this.buf.length;
  }

  reset(): void {
    this.buf = [];
    this.next = 0;
  }
}

/**
 * Work time per render pass (Task 12): one FrameStats per pass name. A pass's sample is held until commitFrame, so a
 * frame that GAP_MS drops drops its pass samples too.
 */
export class PassTimes {
  private stats = new Map<string, FrameStats>();
  private starts = new Map<string, number>();
  private pending = new Map<string, number>();

  constructor(private readonly now: () => number = () => performance.now()) {}

  begin(name: string): void {
    this.starts.set(name, this.now());
  }

  end(name: string): void {
    const t = this.starts.get(name);
    if (t === undefined) return;
    this.starts.delete(name);
    this.pending.set(name, this.now() - t);
  }

  /** Close the frame: its pass samples count only if the frame itself is not a gap. */
  commitFrame(frameMs: number): void {
    if (frameMs < GAP_MS) {
      for (const [name, ms] of this.pending) {
        let s = this.stats.get(name);
        if (!s) this.stats.set(name, (s = new FrameStats()));
        s.push(ms);
      }
    }
    this.pending.clear();
  }

  p95s(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [name, s] of this.stats) out[name] = s.p95();
    return out;
  }

  reset(): void {
    this.stats.clear();
    this.starts.clear();
    this.pending.clear();
  }
}

/** The frame-rate readout line: presented fps (from rAF deltas), the draw-time p50 and p95, and the renderer drawing. */
export function formatFrameReadout(fps: number, p50: number, p95: number, backend: 'webgl' | 'canvas'): string {
  return `${fps.toFixed(1)} fps · draw p50 ${p50.toFixed(1)} ms, p95 ${p95.toFixed(1)} ms · ${backend === 'webgl' ? 'WebGL' : 'Canvas'}`;
}
