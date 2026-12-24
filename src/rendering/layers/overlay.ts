/**
 * Round 11 Foundations, the renderer split: the map overlay (its canvas refreshed every 0.4 s) and the trade routes.
 * Moved from renderer.ts unchanged. The timer survives a new sim, as it did on the renderer.
 */
import type { Sim } from '../../sim/context';
import { TILE } from '../camera';
import { CHUNK } from '../../sim/context';
import type { OverlayLayer } from '../overlays';
import { borderLines, type BorderLine } from '../borders';
import { snapRect } from '../gl/quads';
import { PALETTE } from '../art/palette';
import type { View } from './types';
import type { DrawSink } from './sink';

/** Not a Layer: the trade routes take the raw ctx as well as the sink (the one exception). */
export class OverlayPass {
  private timer = 0;
  /** The close view's border lines, dark ones first, kept until the view or the land in it changes. */
  private lines: (BorderLine & { color: string | null })[] = [];
  private linesKey = '';

  constructor(public sim: Sim, public overlay: OverlayLayer) {}

  /** A new sim (and its overlay); the timer carries over, as before. */
  setSim(sim: Sim, overlay: OverlayLayer): void {
    this.sim = sim;
    this.overlay = overlay;
    this.linesKey = '';
  }

  draw(out: DrawSink, ctx: CanvasRenderingContext2D, view: View): void {
    const m = this.sim.w.map;
    // every frame repaints at most zoneLimit changed zones (2026-12-10: a 0.4 s burst of every dirty zone was an 89 ms
    // frame on the emulated phone); the rolling safety sweep stays on its 0.4 s timer
    this.timer -= view.dt;
    const due = this.timer <= 0;
    if (due) this.timer = 0.4;
    if (this.overlay.mode !== 'terrain') this.overlay.update(false, view.quality, this.inView(view), due, OverlayPass.zoneLimit(view.quality), view.tier === 'close');
    if (this.overlay.mode !== 'terrain') out.image(this.overlay.canvas, 0, 0, this.overlay.canvas.width, this.overlay.canvas.height, 0, 0, m.w * TILE, m.h * TILE);
    if (view.closeAlpha > 0 && this.overlay.hasBorders) this.drawBorders(out, view);
    if (this.overlay.mode === 'trade') this.drawTradeRoutes(ctx);
  }

  /** The thin borders of the close view, faded in with it. */
  private drawBorders(out: DrawSink, view: View): void {
    const key = `${view.vis} ${this.overlay.repaints}`; // land that changes hands repaints its overlay zone
    if (key !== this.linesKey) {
      this.linesKey = key;
      const lines = borderLines(this.sim.w.map, ...view.vis).map((l) => ({ ...l, color: l.dark ? PALETTE['0'] : this.overlay.lineColor(l.tile) }));
      this.lines = [...lines.filter((l) => l.dark), ...lines.filter((l) => !l.dark)];
    }
    const k = TILE / 32, prevAlpha = out.alpha, z = view.cam.zoom * view.dpr, [sx, sy] = view.cam.worldToScreen(0, 0);
    const t = { z, tx: sx * view.dpr, ty: sy * view.dpr };
    out.alpha = view.closeAlpha;
    for (const l of this.lines) {
      if (!l.color) continue;
      const [x, y, w, h] = snapRect(t, l.x * k, l.y * k, l.w * k, l.h * k); // whole screen pixels: a thin line would blur on Canvas
      out.rect((x - t.tx) / z, (y - t.ty) / z, w / z, h / z, l.color);
    }
    out.alpha = prevAlpha;
  }

  /** Changed overlay zones repainted per frame: 3 at Low, 8 at High (about 2 ms a zone on the emulated phone). */
  static zoneLimit(quality: View['quality']): number {
    return quality === 'low' ? 3 : 8;
  }

  /** Overlay zones (map chunks) on screen plus one chunk around: only these are repainted (2026-12-10 frame budget). */
  private inView(view: View): (k: number) => boolean {
    const m = this.sim.w.map;
    const [tx0, ty0, tx1, ty1] = view.cam.visibleTiles(m.w, m.h, 1);
    const cx0 = Math.floor(tx0 / CHUNK) - 1, cy0 = Math.floor(ty0 / CHUNK) - 1;
    const cx1 = Math.floor(tx1 / CHUNK) + 1, cy1 = Math.floor(ty1 / CHUNK) + 1;
    const n = this.sim.chunksX;
    return (k) => {
      const cx = k % n, cy = Math.floor(k / n);
      return cx >= cx0 && cx <= cx1 && cy >= cy0 && cy <= cy1;
    };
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
