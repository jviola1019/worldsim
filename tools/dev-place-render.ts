/**
 * Render-only: copy a grown save and place one building of a type on a free land tile inside a live capital's
 * settlement, so the close-zoom art of a type the world never built can be shot. The sim does not run on the output
 * (the settlement's building counts are not updated), so this file is for screenshots only, never for state hashes.
 *   npx tsx tools/dev-place-render.ts <in.epoch> <out.epoch> <KEY> [maxCapitals=1]
 * Prints a JSON analysis line (the placed building and the capital) for capture-industry.mjs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { unpackWorld, packWorld } from '../src/persistence/serialize';
import { B, type BuildingKey } from '../src/civilizations/buildingTypes';
import { BUILDINGS } from '../src/civilizations/buildings';
import { isWaterTerrain } from '../src/world/terrain';

const [file, out, key] = process.argv.slice(2);
if (!file || !out || !key) throw new Error('usage: dev-place-render.ts <in.epoch> <out.epoch> <KEY>');
const def = BUILDINGS[B[key as BuildingKey]];
if (!def) throw new Error(`unknown building ${key}`);
const w = await unpackWorld(new Uint8Array(readFileSync(file)));
const m = w.map;
const fp = def.footprint ?? 1;
const tier = Math.max(...def.tiers);

const free = (x: number, y: number): boolean => {
  for (let dy = 0; dy < fp; dy++) for (let dx = 0; dx < fp; dx++) {
    if (!m.inBounds(x + dx, y + dy)) return false;
    const i = m.idx(x + dx, y + dy);
    if (isWaterTerrain(m.terrain[i]) || m.bld[i] !== 0) return false;
  }
  return true;
};

let placed: { key: string; x: number; y: number; tier: number } | null = null;
let capital: { name: string; cx: number; cy: number } | null = null;
for (const civ of w.civs.values()) {
  if (!civ.alive) continue;
  const cap = w.settlements.get(civ.capital);
  if (!cap) continue;
  // a free spot inside this capital's own settlement, within 8 tiles of the capital
  for (let r = 1; r <= 8 && !placed; r++) for (let dy = -r; dy <= r && !placed; dy++) for (let dx = -r; dx <= r && !placed; dx++) {
    const x = cap.x + dx, y = cap.y + dy;
    if (!m.inBounds(x, y) || !free(x, y)) continue;
    if (m.settle[m.idx(x, y)] !== cap.id) continue;
    placed = { key, x, y, tier };
    capital = { name: civ.name, cx: cap.x, cy: cap.y };
    const anchor = m.idx(x, y);
    for (let dy2 = 0; dy2 < fp; dy2++) for (let dx2 = 0; dx2 < fp; dx2++) {
      const i = m.idx(x + dx2, y + dy2);
      m.bld[i] = B[key as BuildingKey];
      m.bldFlags[i] = (tier & 7) | (i !== anchor ? 8 : 0);
    }
    m.cond[anchor] = 255;
  }
  if (placed) break;
}
if (!placed || !capital) throw new Error(`no free land tile in any capital's settlement for ${key}`);
writeFileSync(out, await packWorld(w));
console.log(JSON.stringify({ all: [placed], targets: [{ name: capital.name, cx: capital.cx, cy: capital.cy }] }));
