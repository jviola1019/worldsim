/**
 * How long one picture of each painted disaster takes (rendering/disasters/).
 *   npx tsx benchmarks/disaster-paint.ts
 * Prints the median ms of 15 whole pictures per disaster, radius and zoom, and the slowest. In the game a picture that takes longer than
 * PAINT_MS is painted over several frames (stage.ts), so these numbers set how often it moves, not how long a frame takes.
 */
import { TileMap } from '../src/world/tilemap';
import { T } from '../src/world/terrain';
import { DISASTER_ART } from '../src/rendering/disasters/art';
import { landOf } from '../src/rendering/disasters/land';
import { boxOf, paintWindow, sceneOf, windowOf } from '../src/rendering/disasters/stage';

const m = new TileMap(128, 128);
for (let i = 0; i < m.n; i++) { const sea = i % 128 < 60; m.terrain[i] = sea ? T.OCEAN : T.GRASS; m.elev[i] = sea ? -0.3 : 0.05; }
const view = { x0: 64 * 8 - 70, y0: 64 * 8 - 60, x1: 64 * 8 + 70, y1: 64 * 8 + 60 }, all = { x0: 0, y0: 0, x1: 1024, y1: 1024 };
const median = (a: number[]) => a.sort((x, y) => x - y)[a.length >> 1];
let worst = 0;
console.log('kind            ' + ['r3 mid', 'r5 mid', 'r10 mid', 'r5 close', 'r10 close'].map((h) => h.padStart(12)).join(''));
for (const [kind, art] of Object.entries(DISASTER_ART)) {
  const row = ([[3, 'mid'], [5, 'mid'], [10, 'mid'], [5, 'close'], [10, 'close']] as const).map(([r, tier]) => {
    const f = { kind, x: 64, y: 64, ring: r, data: r, t: 5, dur: 5, path: kind === 'dis.tornado' ? [58.75, 65, 61.25, 64.75, 64.4, 64, 67.5, 63.1] : undefined };
    const box = boxOf(art, sceneOf(f, 0, m), m), win = windowOf(box, art.bands ? { ...view, y0: 0, y1: 120, ...(tier === 'close' ? {} : { x0: 0, x1: 1024 }) } : tier === 'close' ? view : all, tier, tier === 'close' ? 6.6 : 2.2)!;
    const land = landOf(m, box.x0, Math.max(0, box.y0), box.x1, box.y1), out = new Uint32Array(win.w * win.h), ms: number[] = [];
    land.shore(520, 520);
    for (let k = 0; k < 15; k++) { const a = performance.now(); paintWindow(art, sceneOf(f, 0.3 + k * 0.03, m, win.cell), land, win, out); ms.push(performance.now() - a); }
    const v = median(ms);
    worst = Math.max(worst, v);
    return `${v.toFixed(1)}/${Math.round((win.w * win.h) / 1000)}k`.padStart(12);
  });
  console.log(kind.padEnd(16) + row.join(''));
}
console.log(`slowest median: ${worst.toFixed(1)} ms`);
