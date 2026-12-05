/** Helpers shared by the layers (moved from renderer.ts unchanged). */
import type { Atlas } from '../atlas';
import { readableScale } from '../closeup';
import type { Tier, View } from './types';

/** Round 9: units, walkers and vehicles are drawn at a readable size from 20 px per tile up. */
export const unitScaleOf = (v: View): number => (v.tilePx >= 20 ? readableScale(v.cam.zoom) : 1);

/** Zoom tier of a tile size (px per tile): far below 2.6, close from 20. */
export const tierOf = (tilePx: number): Tier => (tilePx < 2.6 ? 'far' : tilePx >= 20 ? 'close' : 'mid');

/** A looping sprite's frame. Reduce motion: at most one step a second. */
export function frameIdx(v: View, fps = 4, seed = 0): number {
  return Math.floor(v.t * (v.reduceMotion ? Math.min(1, fps) : fps) + seed);
}

/** Draw a sprite scaled about its anchor point. */
export function drawScaled(ctx: CanvasRenderingContext2D, atlas: Atlas, id: string, x: number, y: number, frame: number, color: string | undefined, flip: boolean, k: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  atlas.draw(ctx, id, 0, 0, frame, color, flip);
  ctx.restore();
}
