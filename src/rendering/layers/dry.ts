/** The dried-out ground of a drought, laid on the land under people, animals and names. One picture per state of the weather, faded in and out. */
import type { Sim, VisualFx } from '../../sim/context';
import { markPainted } from '../gl/canvasVersion';
import { DRY_SHOWN, dryTiles } from '../disasters/dry';
import { DisasterStage } from '../disasters/stage';
import type { DrawSink } from './sink';
import type { Layer, View } from './types';

/** Real seconds between looks at the weather, and of a fade. */
const LOOK_EVERY = 1.5, FADE = 1.2;

export class DryLayer implements Layer<DrawSink> {
  private stage = new DisasterStage(undefined, markPainted);
  /** The present picture last; the ones before it are fading out. */
  private shown: { f: VisualFx; alpha: number }[] = [];
  private key = '';
  private looked = -Infinity;

  constructor(private sim: Sim) {}

  setSim(sim: Sim): void {
    this.sim = sim;
    this.shown = [];
    this.key = '';
    this.looked = -Infinity;
  }

  /** Pictures painted so far (a test hook). */
  get pictures(): number { return this.stage.pictures; }

  draw(out: DrawSink, view: View): void {
    if (view.t - this.looked >= LOOK_EVERY) { this.looked = view.t; this.look(); }
    if (!this.shown.length) return;
    this.stage.prepare(this.sim.w.map, this.shown.map((s) => s.f), view);
    const step = view.reduceMotion ? 1 : view.dt / FADE, last = this.shown[this.shown.length - 1];
    for (const s of this.shown) {
      const pics = this.stage.shownOf(s.f), stays = s === last && !!this.key;
      if (stays && !pics.length) continue; // not painted yet, or out of view
      s.alpha = Math.max(0, Math.min(1, s.alpha + (stays ? step : -step)));
      out.alpha = s.alpha;
      for (const { canvas, win } of pics) out.image(canvas, 0, 0, win.w, win.h, win.x0, win.y0, win.w * win.cell, win.h * win.cell);
    }
    out.alpha = 1;
    this.shown = this.shown.filter((s) => s.alpha > 0 || (s === last && this.key));
  }

  /** Reads the weather; a new picture only when a cell has clearly become drier or wetter. */
  private look(): void {
    const { w } = this.sim, c = w.climate, driest = Math.min(...c.rain);
    const key = driest <= DRY_SHOWN ? c.rain.map((v) => (v < -0.3 ? Math.round(v * 5) : 0)).join() : '';
    if (key === this.key) return;
    this.key = key;
    const tiles = key ? dryTiles(w.map, c) : new Set<number>();
    if (!tiles.size) { this.key = ''; return; }
    let x0 = Infinity, y0 = Infinity, x1 = 0, y1 = 0;
    for (const i of tiles) { const x = w.map.xOf(i), y = w.map.yOf(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const r = Math.max(x1 - x0, y1 - y0) / 2 + 1, p = Math.min(1, (0.4 - driest) / 1.2); // -0.6 is mild, -0.8 a full drought
    this.shown.push({ f: { kind: 'dis.drought', x: (x0 + x1) / 2, y: (y0 + y1) / 2, ring: r, t: 1 - p, dur: 1, tiles } as VisualFx, alpha: 0 });
  }
}
