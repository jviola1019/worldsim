/**
 * Round 11 Foundations, the renderer split: the screen-space layer, drawn last in CSS px: the aurora band, the town and
 * nation labels (fading under tall effects) and the full-screen flash tint. Moved from renderer.ts unchanged.
 */
import type { Sim } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { fxFrame, auroraAlpha } from '../fxMotion';
import { labelFade } from '../fxLayout';
import { flagCanvas } from '../flag';
import type { DataSink, Layer, View } from './types';
import type { FxLayer } from './fx';
import type { GLSink } from '../gl/glSink';
import { markPainted } from '../gl/canvasVersion';

/** Full-screen tints for the biggest concepts ('sick': the pale green-grey of the sickness pall). */
const FLASH_RGB: Record<string, string> = { white: '255,255,255', red: '230,60,40', green: '90,220,120', sick: '170,186,128' };

export class ScreenLayer implements Layer {
  /** CSS px of the view hidden under the top HUD (set by the game); the aurora hangs just below it. */
  topInset = 0;
  showLabels = true;
  /** WebGL: the aurora is drawn by drawAuroraGL in the GL pass, so draw() leaves the 2D aurora out. */
  glAurora = false;
  /** The 1 px wide sky wash, baked when its inputs change (skyKey); the GL pass uploads it as an image. */
  private sky?: HTMLCanvasElement;
  private skyKey = '';

  constructor(public sim: Sim, public atlas: Atlas, private fx: FxLayer, private set: DataSink) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  draw(ctx: CanvasRenderingContext2D, view: View): void {
    if (!this.glAurora) this.drawAurora(ctx, view);
    if (this.showLabels) this.drawLabels(ctx, view);
    this.drawFlash(ctx, view);
  }

  /**
   * Round 10 second addendum: a geomagnetic storm's aurora, a band of light across the top of the view for the
   * storm's duration, over a dark night-sky wash so it reads on any land. Screen space, 4 px per art pixel. Fades in and
   * out; one still frame at a fixed opacity under Reduce motion.
   */
  private drawAurora(ctx: CanvasRenderingContext2D, view: View): void {
    const a = this.fx.aurora;
    if (!a) { this.set('aurora', ''); return; }
    const { atlas } = this;
    const spr = atlas.get('fx.aurora');
    if (!spr) return;
    const alpha = auroraAlpha(a.p, view.reduceMotion);
    const k = 4;
    const h = spr.h * k;
    const top = Math.min(this.topInset, view.cam.viewH / 3);
    ctx.save();
    // the sky darkens from the top of the view down past the curtains (under the HUD too: it hangs from above)
    const bottom = top + h + 24;
    const sky = ctx.createLinearGradient(0, 0, 0, bottom);
    sky.addColorStop(0, `rgba(8,12,26,${0.95 * alpha})`);
    sky.addColorStop((top + h * 0.8) / bottom, `rgba(8,12,26,${0.9 * alpha})`);
    sky.addColorStop(1, 'rgba(8,12,26,0)');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.cam.viewW, bottom);
    // light adds to the night sky: the curtains glow instead of painting over it
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = false;
    const frame = fxFrame('fx.aurora', spr.frames, a.p, view.t, view.reduceMotion);
    for (let x = 0; x < view.cam.viewW; x += spr.w * k) atlas.draw(ctx, 'fx.aurora', x, top + 2, frame, undefined, false, false, k);
    ctx.restore();
    this.set('aurora', `${frame}:${alpha.toFixed(2)}`);
  }

  /**
   * The aurora in the GL pass (WebGL mode): the sky wash as a source-over image, then the curtains added (ONE, ONE), the
   * same two steps as drawAurora. `gl` switches the blend; the sink is screen-space.
   */
  drawAuroraGL(sink: GLSink, gl: { setAdditive(on: boolean): void }, view: View): void {
    const a = this.fx.aurora;
    if (!a) { this.set('aurora', ''); return; }
    const spr = this.atlas.get('fx.aurora');
    if (!spr) return;
    const alpha = auroraAlpha(a.p, view.reduceMotion);
    const k = 4;
    const h = spr.h * k;
    const top = Math.min(this.topInset, view.cam.viewH / 3);
    const bottom = top + h + 24;
    this.paintSky(alpha, top, h, bottom, view.dpr);
    sink.alpha = 1;
    sink.image(this.sky!, 0, 0, 1, this.sky!.height, 0, 0, view.cam.viewW, bottom);
    gl.setAdditive(true);
    sink.alpha = alpha;
    const frame = fxFrame('fx.aurora', spr.frames, a.p, view.t, view.reduceMotion);
    for (let x = 0; x < view.cam.viewW; x += spr.w * k) sink.sprite('fx.aurora', x, top + 2, frame, undefined, false, false, k);
    sink.alpha = 1;
    gl.setAdditive(false);
    this.set('aurora', `${frame}:${alpha.toFixed(2)}`);
  }

  /** Bakes the sky wash (the drawAurora gradient) into the 1 px canvas, in CSS px scaled by dpr; repaints only on change. */
  private paintSky(alpha: number, top: number, h: number, bottom: number, dpr: number): void {
    const key = `${alpha}:${top}:${bottom}:${dpr}`;
    if (key === this.skyKey) return;
    this.skyKey = key;
    const c = (this.sky ??= document.createElement('canvas'));
    c.width = 1;
    c.height = Math.ceil(bottom * dpr);
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, bottom);
    sky.addColorStop(0, `rgba(8,12,26,${0.95 * alpha})`);
    sky.addColorStop((top + h * 0.8) / bottom, `rgba(8,12,26,${0.9 * alpha})`);
    sky.addColorStop(1, 'rgba(8,12,26,0)');
    g.fillStyle = sky;
    g.fillRect(0, 0, 1, bottom);
    markPainted(c);
  }

  /** Town labels (large or capital) and nation labels (far): one that would overlap a placed label is skipped. */
  private drawLabels(ctx: CanvasRenderingContext2D, view: View): void {
    const tilePx = view.tilePx;
    const w = this.sim.w;
    const cam = view.cam;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    // labels are placed largest-first; one that would overlap an already placed label is skipped
    const placed: number[][] = [];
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
