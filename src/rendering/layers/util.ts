/** Helpers shared by the layers (moved from renderer.ts unchanged). */
import type { Camera } from '../camera';
import { CHUNK } from '../../sim/context';
import { readableScale } from '../closeup';
import type { View } from './types';

/** The close view's largest figures: half their old size, so they fit the houses (owner 2026-12-23, "House scale"). */
export const HOUSE_SCALE = 0.5;
/** Units, walkers, animals and vehicles. At the closest zoom (96 px a tile) READABLE_PX makes one figure pixel exactly one house pixel, 1/32 tile. */
export const unitScaleOf = (v: View): number => (v.tier === 'close' ? Math.min(HOUSE_SCALE, readableScale(v.cam.zoom)) : 1);
/** The god hand is a pointer, not a thing in the world: it keeps the readable size in the close tier. */
export const handScaleOf = (v: View): number => (v.tier === 'close' ? readableScale(v.cam.zoom) : 1);

/** A looping sprite's frame. Reduce motion: at most one step a second. */
export function frameIdx(v: View, fps = 4, seed = 0): number {
  return Math.floor(v.t * (v.reduceMotion ? Math.min(1, fps) : fps) + seed);
}

/**
 * The map chunks the ground draws in this view: those under the camera, 1 tile of margin across and 3 below. The close
 * layer bakes exactly the detail chunks of these, so a mid chunk the close layer covers is never left without a drawing.
 */
export function visibleMapChunks(cam: Camera, m: { w: number; h: number }): number[] {
  const [tx0, ty0, tx1, ty1] = cam.visibleTiles(m.w, m.h, 1);
  const cxN = Math.ceil(m.w / CHUNK);
  const cx0 = Math.floor(tx0 / CHUNK), cy0 = Math.floor(ty0 / CHUNK);
  const cx1 = Math.floor(tx1 / CHUNK), cy1 = Math.min(Math.floor((ty1 + 3) / CHUNK), Math.ceil(m.h / CHUNK) - 1);
  const out: number[] = [];
  for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) out.push(cy * cxN + cx);
  return out;
}
