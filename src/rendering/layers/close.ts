/**
 * The close layer's draw (round 11 Task 7; was the round 6 city blocks): every visible chunk at 32 px per tile, faded by
 * the timed close tier (tiers.ts), and the city details over the map (chimney smoke, flags).
 */
import type { Sim } from '../../sim/context';
import { hash3 } from '../../core/rng';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { DCHUNK, DETAIL, DPAD, drawOrder } from '../cityLayer';
import { CloseLayer } from '../closeLayer';
import { isDetailTile, composeBlock, blockContext, blockSignature, type BlockPlan } from '../cityBlocks';
import { BUILDINGS } from '../../civilizations/buildings';
import { B } from '../../civilizations/buildingTypes';
import type { DataSink, Layer, View } from './types';
import { frameIdx, unitScaleOf } from './util';

/**
 * The composed street plan of a city tile, cached by its signature. Shared by the walkers and the traffic, which both
 * place things on the streets. Stateless with respect to the sim: the sim is passed in.
 */
export class BlockPlans {
  private plans = new Map<number, { sig: number; plan: BlockPlan }>();

  /** The composed block on tile i (cached by signature), or null when it is not a city block. */
  at(sim: Sim, i: number): BlockPlan | null {
    const c = blockContext(sim, i);
    if (!c) return null;
    const sig = blockSignature(c);
    const hit = this.plans.get(i);
    if (hit && hit.sig === sig) return hit.plan;
    if (this.plans.size > 4000) this.plans.clear();
    const plan = composeBlock(c);
    this.plans.set(i, { sig, plan });
    return plan;
  }
}

/** The close layer over the map: the baked chunks at the close cross-fade, and the details (smoke, flags). */
export class CloseTierLayer implements Layer {
  /** Close chunks drawn in the last frame (0 when the close tier is off); the renderer reads it for the e2e test. */
  drawn = 0;
  private cityYear = -1;
  /** The chunk-bake count the bake p95 was last published for. */
  private bakeShownAt = -1;

  constructor(public sim: Sim, public atlas: Atlas, private close: CloseLayer, private set: DataSink) {}

  /** The close chunks, at the timed cross-fade alpha (drawn only once the close tier has begun to fade in). */
  draw(ctx: CanvasRenderingContext2D, view: View): void {
    if (view.closeAlpha > 0) this.drawChunks(ctx, view, view.closeAlpha);
    else this.drawn = 0;
  }

  /** The visible chunks (baked nearest the centre first, a few per frame), drawn over the map at the given alpha. */
  private drawChunks(ctx: CanvasRenderingContext2D, view: View, alpha: number): void {
    const { cam } = view;
    const m = this.sim.w.map;
    if (this.sim.year !== this.cityYear) {
      if (this.cityYear >= 0) this.close.yearlyCheck();
      this.cityYear = this.sim.year;
    }
    const [tx0, ty0, tx1, ty1] = cam.visibleTiles(m.w, m.h, 1);
    const wanted: number[] = [];
    for (let cy = Math.floor(ty0 / DCHUNK); cy <= Math.min(this.close.cy - 1, Math.floor((ty1 + 2) / DCHUNK)); cy++)
      for (let cx = Math.floor(tx0 / DCHUNK); cx <= Math.min(this.close.cx - 1, Math.floor(tx1 / DCHUNK)); cx++) wanted.push(cy * this.close.cx + cx);
    const ccx = cam.x / (DCHUNK * TILE), ccy = cam.y / (DCHUNK * TILE);
    const d2 = (k: number) => ((k % this.close.cx) - ccx) ** 2 + (Math.floor(k / this.close.cx) - ccy) ** 2;
    const nearest = wanted.sort((a, b) => d2(a) - d2(b));
    this.close.refresh(nearest, this.close.budget);
    ctx.save();
    ctx.globalAlpha = alpha;
    const pad = DPAD / DETAIL; // the overhang, in world px (the canvas holds it in detail px)
    let drawn = 0, pending = 0;
    // top to bottom: a lower chunk's overhang (tall landmarks) must land on top of the chunk above it
    for (const k of drawOrder(nearest)) {
      const c = this.close.get(k);
      if (!c) { pending++; continue; } // not baked yet: the map beneath shows (ground layer)
      drawn++;
      const x = (k % this.close.cx) * DCHUNK * TILE;
      const y = Math.floor(k / this.close.cx) * DCHUNK * TILE;
      ctx.drawImage(c, x, y - pad, DCHUNK * TILE, DCHUNK * TILE + pad);
    }
    ctx.restore();
    this.drawn = drawn;
    this.set('cityPending', String(pending));
    this.set('cityRedraws', String(this.close.redraws));
    if (this.close.redraws !== this.bakeShownAt && this.close.bakeMs.count()) {
      this.bakeShownAt = this.close.redraws;
      this.set('bakeP95', this.close.bakeMs.p95().toFixed(2));
    }
  }

  /**
   * Round 9, the close zoom: chimney smoke over industry and power districts, flags in the nation's colours over
   * palaces, temples and civic districts. Animated; a still frame under Reduce motion.
   */
  drawDetails(ctx: CanvasRenderingContext2D, view: View): void {
    const { atlas } = this;
    const m = this.sim.w.map;
    const [x0, y0, x1, y1] = view.vis;
    const k = unitScaleOf(view);
    let n = 0;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const i = y * m.w + x;
        if (!isDetailTile(m, i)) continue;
        const def = BUILDINGS[m.bld[i]];
        const h = hash3(x, y, 71);
        const bx = x * TILE + 2 + (h % 4), by = y * TILE + 2;
        if (def.category === 'industry' || def.category === 'energy') {
          if (def.id === B.SOLAR || def.id === B.WIND || (h & 1)) continue; // every other chimney, light wisps
          ctx.globalAlpha = 0.55;
          atlas.draw(ctx, 'fx.smoke', bx, by, view.reduceMotion ? 0 : frameIdx(view, 2, h % 7), undefined, false, false, k * 0.4);
          ctx.globalAlpha = 1;
          n++;
        } else if (def.id === B.PALACE || def.id === B.TEMPLE || def.id === B.UNIVERSITY || def.category === 'civic' && (h & 3) === 0) {
          const own = m.owner[i] ? this.sim.w.civs.get(m.owner[i])?.color : undefined;
          atlas.draw(ctx, 'fx.flag', bx + 3, by + 2, view.reduceMotion ? 0 : frameIdx(view, 3, h % 5), own, false, false, k);
          n++;
        }
      }
    this.set('cityDetails', String(n));
  }
}
