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

/** The frame-rate readout line: presented fps (from rAF deltas) and the renderer's draw-time p95. */
export function formatFrameReadout(fps: number, drawP95: number): string {
  return `${fps.toFixed(1)} fps · draw p95 ${drawP95.toFixed(1)} ms`;
}
