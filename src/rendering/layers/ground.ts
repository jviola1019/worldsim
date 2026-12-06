/**
 * Round 11 Foundations, the renderer split: the ground. The far-zoom overview, or the cached map chunks (the map
 * without close-up buildings where the close-up is ready). Moved from renderer.ts unchanged.
 */
import type { Sim } from '../../sim/context';
import { CHUNK } from '../../sim/context';
import type { Atlas } from '../atlas';
import { TILE } from '../camera';
import { TerrainLayer, PAD } from '../terrainLayer';
import type { CloseLayer } from '../closeLayer';
import type { Layer, View } from './types';

export class GroundLayer implements Layer {
  constructor(public sim: Sim, public atlas: Atlas, public layer: TerrainLayer, public base: TerrainLayer, private close: CloseLayer) {}

  /** Returns the `unpainted` count: visible chunk rectangles that no ground source drew this frame. */
  draw(ctx: CanvasRenderingContext2D, view: View): number {
    const m = this.sim.w.map;
    if (view.tier === 'far') {
      this.layer.updateOverview();
      ctx.drawImage(this.layer.overview, 0, 0, m.w * TILE, m.h * TILE);
      return 0;
    }
    return this.drawChunks(ctx, view, view.closeAlpha >= 1 ? (k) => (this.close.readyForMapChunk(k) ? this.base : this.layer) : () => this.layer);
  }

  /** `layerFor(k)`: which map layer draws map chunk k (the base without city buildings only where the close-up is ready). */
  private drawChunks(ctx: CanvasRenderingContext2D, view: View, layerFor: (k: number) => TerrainLayer = () => this.layer): number {
    let unpainted = 0;
    const { cam } = view;
    const m = this.sim.w.map;
    const [tx0, ty0, tx1, ty1] = cam.visibleTiles(m.w, m.h, 1);
    const cx0 = Math.floor(tx0 / CHUNK);
    const cy0 = Math.floor(ty0 / CHUNK);
    const cx1 = Math.floor(tx1 / CHUNK);
    const cy1 = Math.min(Math.floor((ty1 + 3) / CHUNK), Math.ceil(m.h / CHUNK) - 1);
    const cxN = Math.ceil(m.w / CHUNK);
    const wanted: number[] = [];
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) wanted.push(cy * cxN + cx);
    // nearest to center first
    const ccx = cam.x / (CHUNK * TILE);
    const ccy = cam.y / (CHUNK * TILE);
    const sorted = [...wanted].sort((a, b) => ((a % cxN) - ccx) ** 2 + (Math.floor(a / cxN) - ccy) ** 2 - (((b % cxN) - ccx) ** 2 + (Math.floor(b / cxN) - ccy) ** 2));
    const onBase = sorted.filter((k) => layerFor(k) === this.base), onLayer = sorted.filter((k) => layerFor(k) !== this.base);
    if (onLayer.length) this.layer.refresh(onLayer, 4);
    if (onBase.length) this.base.refresh(onBase, 4);
    for (const k of wanted) {
      const layer = layerFor(k);
      const c = layer.get(k);
      const x = (k % cxN) * CHUNK * TILE;
      const y = Math.floor(k / cxN) * CHUNK * TILE;
      if (c) {
        ctx.drawImage(c, x, y - PAD);
        layer.touch(k);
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
