/**
 * Round 11 Foundations, the renderer split: the marks the game and the player put on the map: the highlight ring, the
 * sick-town markers, the selection outline, the tool brush and the hover hand. Moved from renderer.ts unchanged.
 * The game sets the state through the renderer's public fields (highlight, selection, brush, hand).
 */
import type { Sim } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { sickMarker } from '../fxMotion';
import { sickMarkerY } from '../fxLayout';
import type { DataSink, Layer, View } from './types';
import { unitScaleOf } from './util';
import { drawSilhouette, silhouetteBand, SILHOUETTE_OUTLINE } from '../silhouette';
import { HAND_SPRITE, grabPhase, handAnchorX, handAnchorY, type HandPose } from '../handPose';

export interface Brush {
  x: number;
  y: number;
  r: number;
  color: string;
  visible: boolean;
}

export class MarksLayer implements Layer {
  highlight: { x: number; y: number; t: number } | null = null;
  selection: { kind: string; id: number } | null = null;
  brush: Brush = { x: 0, y: 0, r: 1, color: '#5fd0c4', visible: false };
  /** label: founders, the text beside the hand ("next: woman, young adult"); '' draws none. pose: the tool's hand (handPose.ts). */
  hand: { x: number; y: number; visible: boolean; label: string; pose: HandPose; ring: number } = { x: 0, y: 0, visible: false, label: '', pose: 'open', ring: 0.6 };
  /** Seconds left of the finger press on the hover hand (set by a tap with a tap tool; render clock). */
  press = 0;

  constructor(public sim: Sim, public atlas: Atlas, private set: DataSink) {}

  setSim(sim: Sim): void {
    this.sim = sim;
  }

  /** Order as drawn: the far-tier silhouettes, the highlight ring, sick towns, the selection, the hover hand, the brush ring. */
  draw(ctx: CanvasRenderingContext2D, view: View): void {
    this.drawSilhouettes(ctx, view);
    this.drawHighlight(ctx, view);
    this.drawSickTowns(ctx, view);
    this.drawSelection(ctx, view);
    this.drawHoverHand(ctx, view); // before the brush ring, which stays on top
    this.drawBrush(ctx, view);
  }

  /**
   * Task 8: far tier only. Each settlement's skyline sits on its overview pixel, in CSS px (the context is reset to the
   * device scale, so the blocks are crisp). Off-screen settlements are skipped.
   */
  private drawSilhouettes(ctx: CanvasRenderingContext2D, view: View): void {
    if (view.tier !== 'far') return;
    const { cam } = view;
    ctx.save();
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    for (const s of this.sim.w.settlements.values()) {
      const sx = ((s.x + 0.5) * TILE - cam.x) * cam.zoom + cam.viewW / 2;
      const sy = ((s.y + 0.5) * TILE - cam.y) * cam.zoom + cam.viewH / 2;
      if (sx < -20 || sy < -40 || sx > cam.viewW + 20 || sy > cam.viewH + 20) continue;
      const band = silhouetteBand(s.pop);
      if (band === 0) continue; // hamlets (under 100 people) are most of the count and hid the terrain at far zoom
      const civ = this.sim.w.civs.get(s.civId);
      drawSilhouette(ctx, band, civ?.era ?? 0, sx, sy, civ?.color ?? '#ece2c8', SILHOUETTE_OUTLINE);
    }
    ctx.restore();
  }

  /** The ring a clicked place flashes (it fades in its last 1 s). */
  private drawHighlight(ctx: CanvasRenderingContext2D, view: View): void {
    if (this.highlight) {
      this.highlight.t -= view.dt;
      if (this.highlight.t <= 0) this.highlight = null;
      else {
        ctx.strokeStyle = `rgba(216,165,72,${Math.min(1, this.highlight.t)})`;
        ctx.lineWidth = 2 / view.cam.zoom;
        const r = 10 + (1 - (this.highlight.t % 1)) * 14;
        ctx.beginPath();
        ctx.arc(this.highlight.x * TILE + 4, this.highlight.y * TILE + 4, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /**
   * Round 10 second addendum: while more than 1% of a town is infected, a small red plague cross stands just right
   * of its centre, pulsing slowly (still under Reduce motion). It keeps a readable size (about 11 px) at any zoom.
   */
  private drawSickTowns(ctx: CanvasRenderingContext2D, view: View): void {
    const { atlas } = this;
    const { cam } = view;
    const m = this.sim.w.map;
    const [x0, y0, x1, y1] = cam.visibleTiles(m.w, m.h, 2);
    const k = Math.max(unitScaleOf(view), 11 / (7 * cam.zoom)); // about 11 screen px tall
    let n = 0;
    let pulse = '';
    const ids: number[] = []; // every sick town in the world, on screen or not, so the e2e cannot mistake "scrolled away" for "recovered"
    for (const s of this.sim.w.settlements.values()) {
      const mark = sickMarker(s, view.t, view.reduceMotion);
      if (!mark) continue;
      ids.push(s.id);
      if (s.x < x0 || s.x > x1 || s.y < y0 || s.y > y1) continue;
      ctx.save();
      ctx.globalAlpha = mark.alpha;
      atlas.draw(ctx, 'fx.sick', (s.x + 0.5) * TILE + 6 * k, sickMarkerY(s.y, k, cam.zoom), 0, undefined, false, false, k); // right of the centre, below the label
      ctx.restore();
      if (!n) pulse = mark.alpha.toFixed(2);
      n++;
    }
    this.set('sick', String(n));
    this.set('sickIds', ids.join(',')); // lets the e2e follow the plagued town itself, not every outbreak
    this.set('sickPulse', pulse);
  }

  private drawSelection(ctx: CanvasRenderingContext2D, view: View): void {
    const sel = this.selection;
    if (!sel) return;
    const w = this.sim.w;
    let x = -1;
    let y = -1;
    let r = 1.5;
    if (sel.kind === 'settlement') {
      const s = w.settlements.get(sel.id);
      if (s) [x, y, r] = [s.x + 0.5, s.y + 0.5, Math.max(1.5, s.radius)];
    } else if (sel.kind === 'army') {
      const a = w.armies.get(sel.id);
      if (a) [x, y] = [a.x, a.y];
    } else if (sel.kind === 'herd') {
      const h = w.herds.get(sel.id);
      if (h) [x, y] = [h.x, h.y];
    } else if (sel.kind === 'band') {
      const b = w.bands.get(sel.id);
      if (b) [x, y] = [b.x, b.y];
    }
    if (x < 0) return;
    const z = view.cam.zoom;
    const pop = this.grabPop(x, y, view.reduceMotion);
    ctx.strokeStyle = '#5fd0c4';
    ctx.setLineDash([3 / z * 2, 2 / z * 2]);
    ctx.lineWidth = 1.5 / z;
    ctx.beginPath();
    ctx.ellipse(x * TILE, y * TILE, r * TILE * pop, r * TILE * 0.8 * pop, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** The selection pop (task 3): the outline scales 1 to 1.15 to 1 while the grab that selected it closes. */
  private grabPop(x: number, y: number, reduce: boolean): number {
    for (const f of this.sim.fx) {
      if (f.kind === 'fx.grab' && Math.abs(f.x - x) <= 0.5 && Math.abs(f.y - y) <= 0.5) return grabPhase(1 - f.t / f.dur, reduce).pop;
    }
    return 1;
  }

  private drawBrush(ctx: CanvasRenderingContext2D, view: View): void {
    const b = this.brush;
    if (!b.visible) return;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = 1.5 / view.cam.zoom;
    ctx.fillStyle = b.color + '22';
    ctx.beginPath();
    ctx.arc((b.x + 0.5) * TILE, (b.y + 0.5) * TILE, Math.max(0.5, b.r) * TILE, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  /**
   * Round 10 addendum, god hand task 2: the hover hand under the pointer for every tool (the game clears `visible` for touch).
   * It bobs about 2 Hz and flexes its fingers for 0.3 s every 4 s, both from the render clock; reduced motion holds frame 0
   * with no bob. A drop playing near the pointer is drawn instead of a second hand.
   */
  private drawHoverHand(ctx: CanvasRenderingContext2D, view: View): void {
    const h = this.hand;
    // while a drop or a grab plays near the pointer, only that hand is drawn (two hands at once read as clutter)
    const dropping = this.sim.fx.some((f) => (f.kind === 'fx.hand' || f.kind === 'fx.grab') && Math.abs(f.x - h.x) <= 2 && Math.abs(f.y - h.y) <= 2);
    this.set('hand', h.visible ? 'on' : 'off');
    this.set('handPose', h.pose);
    const pressing = !view.reduceMotion && this.press > 0; // the finger press: 150 ms, no press under Reduce motion
    if (this.press > 0) this.press = Math.max(0, this.press - view.dt);
    if (!h.visible || dropping) return;
    const k = unitScaleOf(view);
    const still = view.reduceMotion;
    const bob = still ? 0 : Math.round(Math.sin(4 * Math.PI * view.t)) * k; // 1 px at about 2 Hz, scaled with the hand
    const flex = !still && view.t % 4 < 0.3 ? 1 : 0; // the finger flex: frame 1 for 0.3 s every 4 s
    const X = handAnchorX(h.x);
    // a press is the point's frame 1, one row lower (the anchor's worst bob, so the tile centre stays clear)
    const Y = handAnchorY(h.pose, h.y, k, h.ring) + bob + (pressing ? k : 0);
    ctx.save();
    ctx.globalAlpha = 0.8;
    this.atlas.draw(ctx, HAND_SPRITE[h.pose], X, Y, pressing ? 1 : flex, undefined, false, false, k);
    ctx.restore();
    if (h.label) this.drawHandLabel(ctx, k, X, Y, h.label);
  }

  /** Founders: a dark tag beside the hand; the text carries the meaning, so colour is not the only cue. */
  private drawHandLabel(ctx: CanvasRenderingContext2D, k: number, x: number, y: number, text: string): void {
    ctx.save();
    ctx.font = `${Math.round(12 * k)}px "Pixelify Sans", ui-monospace, monospace`;
    const pad = 4 * k;
    const w = ctx.measureText(text).width + pad * 2;
    const h = 16 * k;
    const left = x + 22 * k;
    const top = y - h / 2 + 6 * k;
    ctx.fillStyle = 'rgba(20,28,48,.92)';
    ctx.fillRect(left, top, w, h);
    ctx.fillStyle = '#ece2c8';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, left + pad, top + h / 2);
    ctx.restore();
  }
}
