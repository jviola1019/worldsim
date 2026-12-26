/** The flames of one burning tile: scattered, mirrored and out of step, so a wildfire is a ragged front and not a grid of torches. */
import { hash3 } from '../core/rng';

/** `dx`, `dy`: the foot of the flame on its tile (world px); `seed`: where in its flicker it starts. */
export interface Flame { id: 'fx.fire' | 'fx.fire_big'; dx: number; dy: number; k: number; flip: boolean; seed: number }

/** Up close a tile burns in up to six spots (three across, two deep); from afar one flame stands for it. `heat`: 0..255. */
export function flamesAt(x: number, y: number, heat: number, close: boolean): Flame[] {
  const big = heat > 150, out: Flame[] = [];
  const add = (n: number, dx: number, dy: number, k: number) => {
    const h = hash3(x, y, 71 + n);
    out.push({ id: big && (!close || h % 3 > 0) ? 'fx.fire_big' : 'fx.fire', dx, dy, k, flip: (h & 64) > 0, seed: (h >>> 8) % 12 });
  };
  const h = hash3(x, y, 70);
  if (!close) add(0, 2 + (h % 5), 6 + ((h >>> 4) % 2), 1);
  else for (let n = 0; n < 6; n++) {
    const at = hash3(x, y, 80 + n);
    if (!big && (n + h) % 2) continue;
    add(n, 1 + (n % 3) * 2 + (at % 8) / 4, 3 + (n > 2 ? 3 : 0) + ((at >>> 4) % 8) / 4, 1 / 4);
  }
  return out.sort((a, b) => a.dy - b.dy);
}
