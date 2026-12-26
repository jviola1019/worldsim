/**
 * Round 11 Foundations, the renderer split: the screen-space layer, drawn last in CSS px: the town and
 * nation labels (fading under tall effects), the names of disasters and the full-screen flash tint.
 */
import type { Sim } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { DisasterNames, EDGE, PLATE, PLATE_ALPHA, WORDS, type NameLabel } from '../disasterNames';
import { labelFade } from '../fxLayout';
import { flagCanvas } from '../flag';
import type { DataSink, Layer, View } from './types';
import type { FxLayer } from './fx';

/** Full-screen tints for the biggest concepts ('sick': the pale green-grey of the sickness pall). */
const FLASH_RGB: Record<string, string> = { white: '255,255,255', red: '230,60,40', green: '90,220,120', sick: '170,186,128' };

const NAME_FONT = '15px "Pixelify Sans", ui-monospace, monospace';

export class ScreenLayer implements Layer {
  /** CSS px of the view hidden under the top HUD (set by the game); the name of a disaster without a place stands just below it. */
  topInset = 0;
  showLabels = true;
  private names = new DisasterNames();

  constructor(public sim: Sim, public atlas: Atlas, private fx: FxLayer, private set: DataSink) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    ctx.font = NAME_FONT;
    const names = this.showLabels ? this.names.labels(this.sim.fx, view.t, view.cam, this.topInset, (s) => ctx.measureText(s).width) : [];
    if (this.showLabels) this.drawLabels(ctx, view, names);
    this.drawFlash(ctx, view);
    this.drawNames(ctx, names);
  }

  /** The names of disasters, on dark plates over everything else on the map. */
  private drawNames(ctx: CanvasRenderingContext2D, names: readonly NameLabel[]): void {
    ctx.font = NAME_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const n of names) {
      const x = Math.round(n.x - n.w / 2), y = Math.round(n.y - n.h), w = Math.round(n.w);
      ctx.globalAlpha = PLATE_ALPHA;
      ctx.fillStyle = PLATE;
      ctx.fillRect(x, y, w, n.h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = EDGE;
      ctx.fillRect(x, y + n.h - 2, w, 2);
      ctx.fillStyle = WORDS;
      ctx.fillText(n.text, n.x, y + n.h / 2);
    }
    this.set('dislabel', names.map((n) => n.text).join('|'));
  }

  /** Town labels (large or capital) and nation labels (far): one that would overlap a placed label or a disaster's name is skipped. */
  private drawLabels(ctx: CanvasRenderingContext2D, view: View, names: readonly NameLabel[]): void {
    const tilePx = view.tilePx;
    const w = this.sim.w;
    const cam = view.cam;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    // labels are placed largest-first; one that would overlap an already placed label is skipped
    const placed: number[][] = names.map((n) => [n.x - n.w / 2, n.y - n.h, n.x + n.w / 2, n.y]);
    const free = (x0: number, y0: number, x1: number, y1: number) => {
      for (const r of placed) if (x0 < r[2] && x1 > r[0] && y0 < r[3] && y1 > r[1]) return false;
      placed.push([x0, y0, x1, y1]);
      return true;
    };
    // fix round 1: a label under a tall effect (an ash column, a fireball, a storm) fades so the effect shows
    const covers = this.fx.covers.map((c) => {
      const [x0, y0] = cam.worldToScreen(c.x0, c.y0);
      const [x1, y1] = cam.worldToScreen(c.x1, c.y1);
      return { x0, y0, x1, y1 };
    });
    let faded = 0;
    const fade = (x0: number, y0: number, x1: number, y1: number) => {
      const a = covers.length ? labelFade({ x0, y0, x1, y1 }, covers) : 1;
      if (a < 1) faded++;
      ctx.globalAlpha = a;
    };
    if (tilePx >= 5) {
      ctx.font = `${tilePx >= 12 ? 13 : 11}px "Pixelify Sans", ui-monospace, monospace`;
      for (const s of [...w.settlements.values()].sort((a, b) => Number(b.capital) - Number(a.capital) || b.pop - a.pop)) {
        if (s.pop < (tilePx >= 10 ? 0 : 500)) continue;
        const [sx, sy] = cam.worldToScreen((s.x + 0.5) * TILE, s.y * TILE - 10);
        if (sx < -60 || sx > cam.viewW + 60 || sy < -20 || sy > cam.viewH + 20) continue;
        const civ = w.civs.get(s.civId);
        const text = s.capital ? `★ ${s.name}` : s.name;
        ctx.fillStyle = 'rgba(13,20,36,0.75)';
        const tw = ctx.measureText(text).width;
        if (!free(sx - tw / 2 - (s.capital ? 20 : 4), sy - 15, sx + tw / 2 + 4, sy)) continue;
        fade(sx - tw / 2 - (s.capital ? 20 : 4), sy - 15, sx + tw / 2 + 4, sy);
        ctx.fillRect(sx - tw / 2 - 4, sy - 15, tw + 8, 15);
        if (s.capital && civ) {
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(flagCanvas(civ), Math.round(sx - tw / 2 - 19), sy - 14, 15, 10);
        }
        ctx.fillStyle = civ?.color ?? '#ece2c8';
        ctx.fillRect(sx - tw / 2 - 4, sy - 2, tw + 8, 2);
        ctx.fillStyle = '#ece2c8';
        ctx.fillText(text, sx, sy - 2);
      }
    } else {
      ctx.font = '12px "Pixelify Sans", ui-monospace, monospace';
      for (const civ of [...w.civs.values()].filter((c) => c.alive).sort((a, b) => b.population - a.population)) {
        const cap = w.settlements.get(civ.capital);
        if (!cap) continue;
        const [sx, sy] = cam.worldToScreen(cap.x * TILE, cap.y * TILE);
        ctx.fillStyle = 'rgba(13,20,36,0.7)';
        const tw = ctx.measureText(civ.name).width;
        if (!free(sx - tw / 2 - 22, sy - 16, sx + tw / 2 + 4, sy)) continue;
        fade(sx - tw / 2 - 22, sy - 16, sx + tw / 2 + 4, sy);
        ctx.fillRect(sx - tw / 2 - 22, sy - 16, tw + 26, 15);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(flagCanvas(civ), Math.round(sx - tw / 2 - 19), Math.round(sy - 14), 15, 10);
        ctx.fillStyle = civ.color;
        ctx.fillRect(sx - tw / 2 - 22, sy - 2, tw + 26, 2);
        ctx.fillStyle = '#ece2c8';
        ctx.fillText(civ.name, sx + 2, sy - 3);
      }
    }
    ctx.globalAlpha = 1;
    this.set('labelsFaded', String(faded));
  }

  /** The full-screen tint of a flash (0.25 opacity, fading over 400 ms). */
  private drawFlash(ctx: CanvasRenderingContext2D, view: View): void {
    const fx = this.fx;
    if (fx.flashT > 0) {
      // full-screen tint (0.25 opacity, fading over 400 ms)
      const rgb = FLASH_RGB[fx.flashColor] ?? FLASH_RGB.white;
      ctx.fillStyle = `rgba(${rgb},${(0.25 * fx.flashT) / 0.4})`;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      fx.flashT = Math.max(0, fx.flashT - view.dt);
    }
    this.set('flash', fx.flashT > 0 ? fx.flashColor : '');
  }
}
