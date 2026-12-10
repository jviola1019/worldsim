/**
 * Round 11 Foundations, the renderer split: the ground. The far-zoom overview, or the cached map chunks. At close zoom
 * (closeAlpha 1) a map chunk whose four detail chunks are baked is covered by the close layer and is not drawn here.
 */
import type { Sim } from '../../sim/context';
import { CHUNK } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { TerrainLayer, PAD } from '../terrainLayer';
import type { CloseLayer } from '../closeLayer';
import type { Layer, View } from './types';
import { visibleMapChunks } from './util';

export class GroundLayer implements Layer {
  constructor(public sim: Sim, public atlas: Atlas, public layer: TerrainLayer, private close: CloseLayer) {}

  /** Returns the `unpainted` count: visible chunk rectangles that no ground source drew this frame. */
  draw(ctx: CanvasRenderingContext2D, view: View): number {
    const m = this.sim.w.map;
    if (view.tier === 'far') {
      this.layer.updateOverview();
      ctx.drawImage(this.layer.overview, 0, 0, m.w * TILE, m.h * TILE);
      return 0;
    }
    // at full close alpha the close chunks paint over the mid ground: a covered chunk is skipped (it still counts as painted)
    return this.drawChunks(ctx, view, view.closeAlpha >= 1 ? (k) => this.close.readyForMapChunk(k) : () => false);
  }

  /** Terrain chunks baked per frame: four, or one at Low (Task 12; each bake is the pass's cost, High is unchanged). */
  static bakeBudget(quality: View['quality']): number {
    return quality === 'low' ? 1 : 4;
  }

  /** `covered(k)`: map chunk k is painted by the close layer this frame, so the mid chunk is not drawn. */
  private drawChunks(ctx: CanvasRenderingContext2D, view: View, covered: (k: number) => boolean): number {
    let unpainted = 0;
    const { cam } = view;
    const m = this.sim.w.map;
    const cxN = Math.ceil(m.w / CHUNK);
    const wanted = visibleMapChunks(cam, m);
    // nearest to centre first
    const ccx = cam.x / (CHUNK * TILE);
    const ccy = cam.y / (CHUNK * TILE);
    const d2 = (a: number) => ((a % cxN) - ccx) ** 2 + (Math.floor(a / cxN) - ccy) ** 2;
    const sorted = [...wanted].sort((a, b) => d2(a) - d2(b));
    const coveredSet = new Set(sorted.filter((k) => covered(k))); // covered(k) is evaluated once per chunk
    const onLayer = sorted.filter((k) => !coveredSet.has(k));
    if (onLayer.length) this.layer.refresh(onLayer, GroundLayer.bakeBudget(view.quality), view.quality, view.t * 1000);
    for (const k of wanted) {
      if (coveredSet.has(k)) continue;
      const x = (k % cxN) * CHUNK * TILE;
      const y = Math.floor(k / cxN) * CHUNK * TILE;
      const c = this.layer.get(k);
      if (c) {
        ctx.drawImage(c, x, y - PAD);
        this.layer.touch(k);
      } else {
        // not yet drawn: show the overview patch (an unsized overview paints nothing: counted as unpainted)
        this.layer.updateOverview();
        if (this.layer.overview.width === 0) { unpainted++; continue; }
        ctx.drawImage(this.layer.overview, k % cxN * CHUNK, Math.floor(k / cxN) * CHUNK, CHUNK, CHUNK, x, y, CHUNK * TILE, CHUNK * TILE);
      }
    }
    return unpainted;
  }
}
