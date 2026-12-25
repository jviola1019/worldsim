/** The picture on the New World screen: the real map, one pixel per tile, in the colours of the zoomed-out game. */
import { vegLook } from '../sim/context';
import type { TileMap } from '../world/tilemap';
import { paintOverview } from './pixelCache';

export function previewPixels(map: TileMap): Uint8ClampedArray<ArrayBuffer> {
  const d = new Uint8ClampedArray(map.n * 4);
  paintOverview(map, d, { x0: 0, y0: 0, x1: map.w, y1: map.h }, Uint8Array.from(map.veg, vegLook));
  return d;
}

export function drawPreview(map: TileMap): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = map.w;
  c.height = map.h;
  c.getContext('2d')!.putImageData(new ImageData(previewPixels(map), map.w, map.h), 0, 0);
  return c;
}
