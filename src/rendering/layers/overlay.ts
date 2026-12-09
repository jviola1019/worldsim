/**
 * Round 11 Foundations, the renderer split: the map overlay (its canvas refreshed every 0.4 s) and the trade routes.
 * Moved from renderer.ts unchanged. The timer survives a new sim, as it did on the renderer.
 */
import type { Sim } from '../../sim/context';
import { TILE } from '../camera';
import type { OverlayLayer } from '../overlays';
import type { Layer, View } from './types';

export class OverlayPass implements Layer {
  private timer = 0;

  constructor(public sim: Sim, public overlay: OverlayLayer) {}

  /** A new sim (and its overlay); the timer carries over, as before. */
  setSim(sim: Sim, overlay: OverlayLayer): void {
    this.sim = sim;
    this.overlay = overlay;
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    const m = this.sim.w.map;
    this.timer -= view.dt;
    if (this.overlay.mode !== 'terrain' && this.timer <= 0) {
      this.overlay.update(false, view.quality);
      this.timer = 0.4;
    }
    if (this.overlay.mode !== 'terrain') ctx.drawImage(this.overlay.canvas, 0, 0, m.w * TILE, m.h * TILE);
    if (this.overlay.mode === 'trade') this.drawTradeRoutes(ctx);
  }

  private drawTradeRoutes(ctx: CanvasRenderingContext2D): void {
    const m = this.sim.w.map;
    ctx.lineCap = 'round';
    for (const r of this.sim.w.routes.values()) {
      if (!r.active || r.path.length < 2) continue;
      ctx.strokeStyle = r.volume > 0 ? 'rgba(240,200,90,0.9)' : 'rgba(150,150,150,0.5)';
      ctx.lineWidth = Math.min(4, 1 + Math.log10(r.volume + 1) * 0.6);
      ctx.beginPath();
      for (let k = 0; k < r.path.length; k++) {
        const i = r.path[k];
        const x = m.xOf(i) * TILE + 4;
        const y = m.yOf(i) * TILE + 4;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}
