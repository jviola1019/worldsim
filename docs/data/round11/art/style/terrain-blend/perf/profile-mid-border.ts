// Per-step CPU timing of the mid-tier coast/foothill border work over a 256x256 synthetic map (no canvas).
// Steps: (a) neighbourMask per tile, (b) midBorder per tile, (c) midBorder cached per (terrain, edge code).
// Synthetic terrain: value-noise blobs of water, sand, grass, hills and mountains, so edges occur at a realistic rate.
import { midBorder, neighbourMask, type Edge } from '../../../../../../../src/rendering/painters/index';
import { edgeCode } from '../../../../../../../src/rendering/painters/edges';
import { T, type TerrainId } from '../../../../../../../src/world/terrain';
import { hash3 } from '../../../../../../../src/core/rng';

const W = 256, H = 256;
const pick = [T.DEEP, T.OCEAN, T.SHALLOW, T.BEACH, T.GRASS, T.FOREST, T.HILLS, T.MOUNTAIN];
const terrain = new Uint8Array(W * H);
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    // two octaves of lattice noise, quantised to 8 bands
    const n = (hash3(x >> 4, y >> 4, 3) % 1000) * 0.6 + (hash3(x >> 2, y >> 2, 5) % 1000) * 0.4;
    terrain[y * W + x] = pick[Math.floor((n / 1000) * pick.length) % pick.length];
  }

const time = (fn: () => void, reps: number) => {
  const t0 = performance.now();
  for (let r = 0; r < reps; r++) fn();
  return (performance.now() - t0) / reps;
};

const REPS = 5;
let edgesCount = 0;
const edges: Edge[] = new Array(W * H);
const aMs = time(() => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) edges[y * W + x] = neighbourMask(terrain, W, H, x, y);
}, REPS);
for (const e of edges) if (e.mask) edgesCount++;

let borderPixels = 0;
const bMs = time(() => {
  borderPixels = 0;
  for (let i = 0; i < W * H; i++) borderPixels += midBorder(terrain[i] as TerrainId, edges[i], i % 3).length;
}, REPS);

const cache = new Map<string, ReturnType<typeof midBorder>>();
const cMs = time(() => {
  cache.clear();
  for (let i = 0; i < W * H; i++) {
    const key = `${terrain[i]}|${edgeCode(edges[i])}|${i % 3}`;
    let v = cache.get(key);
    if (!v) { v = midBorder(terrain[i] as TerrainId, edges[i], i % 3); cache.set(key, v); }
  }
}, REPS);

console.log(`map ${W}x${H} tiles=${W * H} edged tiles=${edgesCount} border pixels=${borderPixels} reps=${REPS}`);
console.log(`(a) neighbourMask for all tiles: ${aMs.toFixed(1)} ms per map pass`);
console.log(`(b) midBorder for all tiles (uncached): ${bMs.toFixed(1)} ms per map pass`);
console.log(`(c) midBorder with per-(terrain,edge,variant) cache: ${cMs.toFixed(1)} ms per map pass, ${cache.size} keys`);
