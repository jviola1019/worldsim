/**
 * Labelled contact sheet of EVERY registered sprite (all frames), grouped by
 * family, for visual review of the pixel art.
 *
 *   npm run sprites:sheet                 -> docs/images/sprites/contact-sheet.png
 *   npm run sprites:sheet -- --split      -> also tools/output/contact-<group>.png per group
 *   npm run sprites:sheet -- --prefix veh. --out tools/output/veh.png
 *   npm run sprites:sheet -- --tint #3a7bd5   (team colour slots tinted with that colour)
 *   npm run sprites:sheet -- --painters       -> docs/images/sprites/painters.png (32-px terrain painters, every terrain x edge masks)
 *   npm run sprites:sheet -- --ground grass   -> a 32-px tile of grass, sand (desert) or snow painted behind each sprite
 *   npm run sprites:sheet -- --era farmland --match '^(bld\.|bld32\.|lot\.(?!(tree|fence|hedge|car|bench|lamp|fountain|pool|park)\.))' -> building sprites in one era group's swaps (layer 3a)
 *
 * Node only: sprites go through the same DOM-free rasterizer the game atlas
 * uses (src/rendering/art/raster.ts), labels use tools/pixel-font.ts and the
 * PNG encoder is tools/png.ts, so no browser is needed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ALL_SPRITES } from '../src/rendering/art/index';
import { PALETTE, hexToRgb, teamShades } from '../src/rendering/art/palette';
import { validateSheet } from '../src/rendering/art/types';
import { rasterizeSprite } from '../src/rendering/art/raster';
import { ERA_SWAPS, isBuildingSprite, ERA_GROUPS, type EraGroup } from '../src/rendering/art/eraTheme';
import { drawText, textWidth, FONT_H } from './pixel-font';
import { encodePng } from './png';
import { SPORTS_VENUES } from '../src/rendering/art/select';
import { CLOSE_PX, NO_EDGE, edgeTo, paintTile } from '../src/rendering/painters/index';
import { overviewRgb } from '../src/rendering/painters/terrain';
import { silhouetteRects, SILHOUETTE_OUTLINE } from '../src/rendering/silhouette';
import { TERRAIN, T, type TerrainId } from '../src/world/terrain';

const args = process.argv.slice(2);
const opt = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const OUT = opt('--out') ?? 'docs/images/sprites/contact-sheet.png';
const PREFIX = opt('--prefix') ?? '';
const TINT = opt('--tint');
const SPLIT = args.includes('--split');
const ERA = opt('--era') as EraGroup | undefined; // layer 3a: the building sprites in one era group's material swaps
if (ERA !== undefined && !ERA_GROUPS.includes(ERA)) {
  console.error(`--era must be one of ${ERA_GROUPS.join(', ')} (got '${ERA}')`);
  process.exit(1);
}

const SCALE = Number(opt('--scale') ?? 3); // sprite magnification
const GROUND = opt('--ground');
/** --ground: the painted 32-px tile behind each sprite (the sprite stands on its bottom centre, at the sheet's scale). */
const GROUND_TERRAIN: Record<string, TerrainId> = { grass: T.GRASS as TerrainId, sand: T.DESERT as TerrainId, snow: T.SNOW as TerrainId };
if (GROUND !== undefined && !(GROUND in GROUND_TERRAIN)) {
  console.error(`--ground must be grass, sand or snow (got '${GROUND}')`);
  process.exit(1);
}
const GROUND_IMG = GROUND !== undefined ? paintTile(GROUND_TERRAIN[GROUND], NO_EDGE, 0, 0) : undefined;
const TILE_PX = CLOSE_PX * SCALE;
/** Height of a cell's sprite box: the sprite, or the ground tile when that is taller. */
const boxH = (d: { h: number }): number => (GROUND_IMG ? Math.max(d.h * SCALE, TILE_PX) : d.h * SCALE);
const LABEL = 2; // font magnification
const SHEET_W = 1680;
const PAD = 10;

const RES_ORDER = ['CAMP', 'HUT', 'HOUSE', 'TOWNHOUSE', 'TENEMENT', 'APARTMENT', 'SUBURB', 'TOWER', 'ARCOLOGY'];
const RESIDENTIAL = new Set(RES_ORDER);
const GROUP_TITLES: Record<string, string> = {
  ter: 'Terrain tiles (ter.*)',
  mtn: 'Mountains (mtn.*)',
  veg: 'Vegetation (veg.*)',
  unit: 'Units (unit.*)',
  char: 'Characters and jobs (char.*)',
  ani: 'Animals (ani.*)',
  mon: 'Creatures (mon.*)',
  veh: 'Vehicles (veh.*)',
  fx: 'Effects (fx.*)',
  ico: 'Icons (ico.*)',
  'bld.res': 'Housing by tier, with variants (bld.<KEY>.<tier>[b|c|d])',
  'bld.style': 'Housing style sets by ethos (bld.<KEY>.atomic.<n>, bld.<KEY>.eco.<n>)',
  'bld.dist': 'Districts (bld.<KEY>.<tier>)',
  'bld.sport': 'Sports venues (bld.sport.*)',
  'bld.port': 'Ports by era (bld.port.*)',
  'bld.air': 'Airports by era (bld.air.*)',
};
const GROUP_ORDER = ['bld.res', 'bld.style', 'bld.dist', 'bld.sport', 'bld.port', 'bld.air', 'veh', 'char', 'unit', 'ani', 'mon', 'fx', 'ter', 'mtn', 'veg', 'ico'];

function groupOf(id: string): string {
  const parts = id.split('.');
  if (parts[0] !== 'bld') return parts[0];
  if (/^[a-z]/.test(parts[1])) return `bld.${parts[1]}`;
  if (parts.length >= 4) return 'bld.style';
  return RESIDENTIAL.has(parts[1]) ? 'bld.res' : 'bld.dist';
}

/** Natural sort so bld.HOUSE.2 < bld.HOUSE.10 and variants follow their base. */
/** Venues, ports and airports are listed in era order rather than alphabetically. */
const ERA_ORDER = [
  ...SPORTS_VENUES.map((v) => v.id),
  ...['jetty', 'sail_harbour', 'steam', 'container', 'sea_launch'].map((k) => `bld.port.${k}`),
  ...['airfield', 'regional', 'international', 'vertiport', 'spaceplane'].map((k) => `bld.air.${k}`),
];
const natural = (a: string, b: string) => {
  const ea = ERA_ORDER.indexOf(a);
  const eb = ERA_ORDER.indexOf(b);
  if (ea >= 0 && eb >= 0) return ea - eb;
  const ra = RES_ORDER.indexOf(a.split('.')[1] ?? '');
  const rb = RES_ORDER.indexOf(b.split('.')[1] ?? '');
  if (ra >= 0 && rb >= 0 && ra !== rb) return ra - rb;
  return a.localeCompare(b, 'en', { numeric: true });
};

const problems = validateSheet(ALL_SPRITES, PALETTE);
if (problems.length) {
  console.error(`VALIDATION PROBLEMS (${problems.length}):`);
  for (const p of problems.slice(0, 100)) console.error('  ' + p);
  process.exit(1);
}

const team = TINT ? teamShades(TINT) : undefined;
const MATCH = opt('--match'); // optional regex on the id, after the prefix (Task 10: the civic types only)
const ids = Object.keys(ALL_SPRITES).filter((id) => id.startsWith(PREFIX) && (!MATCH || new RegExp(MATCH).test(id)));
const groups = new Map<string, string[]>();
for (const id of ids) {
  const g = groupOf(id);
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g)!.push(id);
}
const orderedGroups = [...groups.keys()].sort((a, b) => {
  const ia = GROUP_ORDER.indexOf(a);
  const ib = GROUP_ORDER.indexOf(b);
  return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || natural(a, b);
});

interface Cell {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Section {
  title: string;
  y: number;
  cells: Cell[];
}

function cellSize(id: string): [number, number] {
  const d = ALL_SPRITES[id];
  const frames = Math.min(d.frames.length, 4);
  const fw = frames * d.w * SCALE + (frames - 1) * 6;
  const label = textWidth(id) * LABEL;
  return [Math.max(fw, label, 64, GROUND_IMG ? TILE_PX : 0) + PAD * 2, boxH(d) + FONT_H * LABEL + PAD * 3];
}

function layout(groupIds: string[]): { sections: Section[]; height: number } {
  const sections: Section[] = [];
  let y = PAD;
  for (const g of groupIds) {
    const list = groups.get(g)!.sort(natural);
    const sec: Section = { title: `${GROUP_TITLES[g] ?? g}  -  ${list.length} sprites`, y, cells: [] };
    y += FONT_H * 3 + PAD * 2;
    let x = PAD;
    let shelf = 0;
    for (const id of list) {
      const [w, h] = cellSize(id);
      if (x + w > SHEET_W - PAD && x > PAD) {
        x = PAD;
        y += shelf + 4;
        shelf = 0;
      }
      sec.cells.push({ id, x, y, w, h });
      x += w + 4;
      shelf = Math.max(shelf, h);
    }
    y += shelf + PAD * 2;
    sections.push(sec);
  }
  return { sections, height: y };
}

function render(groupIds: string[], out: string): void {
  const { sections, height } = layout(groupIds);
  const W = SHEET_W;
  const H = height;
  const px = new Uint8Array(W * H * 4);
  const fill = (x0: number, y0: number, w: number, h: number, rgb: [number, number, number]) => {
    for (let y = Math.max(0, y0); y < Math.min(H, y0 + h); y++)
      for (let x = Math.max(0, x0); x < Math.min(W, x0 + w); x++) {
        const i = (y * W + x) * 4;
        px[i] = rgb[0];
        px[i + 1] = rgb[1];
        px[i + 2] = rgb[2];
        px[i + 3] = 255;
      }
  };
  fill(0, 0, W, H, [20, 24, 36]);
  for (const sec of sections) {
    fill(0, sec.y, W, FONT_H * 3 + PAD, [40, 48, 70]);
    drawText(px, W, H, sec.title, PAD, sec.y + 5, 3, [240, 214, 140]);
    for (const c of sec.cells) {
      const d = ALL_SPRITES[c.id];
      const spriteH = d.h * SCALE;
      const box = boxH(d);
      // checkerboard so transparency and dark outlines both read
      for (let y = c.y; y < c.y + box + PAD * 2; y++)
        for (let x = c.x; x < c.x + c.w; x++) {
          const chk = (Math.floor((x - c.x) / (SCALE * 2)) + Math.floor((y - c.y) / (SCALE * 2))) % 2;
          const v = chk ? 92 : 104;
          fill(x, y, 1, 1, [v, v + 10, v + 4]);
        }
      fill(c.x, c.y + box + PAD * 2, c.w, c.h - box - PAD * 2, [30, 36, 52]);
      if (GROUND_IMG) {
        // the ground tile at close-zoom scale, its bottom centre on the sprite's (sprites stand on the bottom of the box)
        const tx = c.x + Math.floor((c.w - TILE_PX) / 2), ty = c.y + PAD + box - TILE_PX;
        for (let y = 0; y < CLOSE_PX; y++)
          for (let x = 0; x < CLOSE_PX; x++) {
            const o = (y * CLOSE_PX + x) * 4;
            fill(tx + x * SCALE, ty + y * SCALE, SCALE, SCALE, [GROUND_IMG.data[o], GROUND_IMG.data[o + 1], GROUND_IMG.data[o + 2]]);
          }
      }
      const top = c.y + PAD + box - spriteH;
      const img = rasterizeSprite(d, team, ERA && isBuildingSprite(c.id) ? ERA_SWAPS[ERA] : undefined);
      const frames = Math.min(d.frames.length, 4);
      const fwTotal = frames * d.w * SCALE + (frames - 1) * 6;
      let ox = c.x + Math.floor((c.w - fwTotal) / 2);
      for (let f = 0; f < frames; f++) {
        for (let y = 0; y < d.h; y++)
          for (let x = 0; x < d.w; x++) {
            const o = (y * img.width + f * d.w + x) * 4;
            if (!img.data[o + 3]) continue;
            fill(ox + x * SCALE, top + y * SCALE, SCALE, SCALE, [img.data[o], img.data[o + 1], img.data[o + 2]]);
          }
        ox += d.w * SCALE + 6;
      }
      drawText(px, W, H, c.id, c.x + Math.floor((c.w - textWidth(c.id) * LABEL) / 2), c.y + box + PAD * 2 + 4, LABEL, [230, 230, 236]);
      if (d.frames.length > 1) drawText(px, W, H, `${d.frames.length}f`, c.x + 3, c.y + 3, 1, [255, 240, 150]);
    }
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, encodePng(W, H, px));
  console.log(`wrote ${out} (${W}x${H}), ${sections.reduce((n, s) => n + s.cells.length, 0)} sprites`);
}

/** --painters: every terrain (rows) under no edge and under N, E, S, W and all four (columns), at 3x. */
function renderPainters(out: string): void {
  const MASKS: [string, number][] = [['none', 0], ['N', 1], ['E', 4], ['S', 16], ['W', 64], ['all', 255]];
  const S = 3;
  const CELL = CLOSE_PX * S + 8;
  const LABEL_W = 200;
  const HEAD = 16;
  const W = PAD * 2 + LABEL_W + MASKS.length * CELL;
  // Task 8: the placeholder nature the close layer draws at x4 (veg.* sprites, frame 0), in rows under the painter tiles
  const NATURE = Object.keys(ALL_SPRITES).filter((id) => id.startsWith('veg.')).sort();
  const NS = 4, NCELL = 16 * NS + 8, NPER = Math.floor((W - PAD * 2) / NCELL);
  const NTOP = PAD + HEAD + TERRAIN.length * CELL + 30;
  const H = NTOP + Math.ceil(NATURE.length / NPER) * NCELL + PAD;
  const px = new Uint8Array(W * H * 4);
  const set = (x: number, y: number, rgb: [number, number, number]) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    px[i] = rgb[0];
    px[i + 1] = rgb[1];
    px[i + 2] = rgb[2];
    px[i + 3] = 255;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) set(x, y, [20, 24, 36]);
  MASKS.forEach(([name], c) => drawText(px, W, H, name, PAD + LABEL_W + c * CELL + 8, PAD, 2, [240, 214, 140]));
  for (const def of TERRAIN) {
    const y0 = PAD + HEAD + def.id * CELL;
    drawText(px, W, H, def.name, PAD, y0 + 8, 2, [230, 230, 236]);
    MASKS.forEach(([, mask], c) => {
      const img = paintTile(def.id, edgeTo(mask, T.GRASS), 0, 0);
      const x0 = PAD + LABEL_W + c * CELL + 4;
      for (let y = 0; y < CLOSE_PX; y++)
        for (let x = 0; x < CLOSE_PX; x++) {
          const o = (y * CLOSE_PX + x) * 4;
          for (let dy = 0; dy < S; dy++)
            for (let dx = 0; dx < S; dx++) set(x0 + x * S + dx, y0 + y * S + dy, [img.data[o], img.data[o + 1], img.data[o + 2]]);
        }
    });
  }
  drawText(px, W, H, 'Placeholder nature (veg.*, x4, frame 0)', PAD, NTOP - 22, 2, [240, 214, 140]);
  NATURE.forEach((id, k) => {
    const def = ALL_SPRITES[id];
    const img = rasterizeSprite(def);
    const x0 = PAD + (k % NPER) * NCELL + 4;
    const y0 = NTOP + Math.floor(k / NPER) * NCELL + 4;
    for (let y = 0; y < def.h; y++)
      for (let x = 0; x < def.w; x++) {
        const o = (y * img.width + x) * 4;
        if (img.data[o + 3] === 0) continue;
        for (let dy = 0; dy < NS; dy++)
          for (let dx = 0; dx < NS; dx++) set(x0 + x * NS + dx, y0 + y * NS + dy, [img.data[o], img.data[o + 1], img.data[o + 2]]);
      }
  });
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, encodePng(W, H, px));
  console.log(`wrote ${out} (${W}x${H}), ${TERRAIN.length} terrains x ${MASKS.length} edge masks, ${NATURE.length} nature sprites`);
}

/**
 * Task 8, far tier: each terrain's overview swatch (the mid shade of its ramp), and the city silhouettes by band,
 * at era 3 (top row) and era 9 (bottom row). The body colour is a sample nation colour.
 */
function renderFar(out: string): void {
  const COLS = 3, CELL_W = 300, CELL_H = 40, SW = 28, HEAD = 20, SIL = 96, S = 3;
  const rows = Math.ceil(TERRAIN.length / COLS);
  const silTop = PAD + HEAD + rows * CELL_H + 40;
  const W = PAD * 2 + COLS * CELL_W;
  const H = silTop + 2 * SIL + PAD;
  const px = new Uint8Array(W * H * 4);
  const set = (x: number, y: number, rgb: readonly number[]) => {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 4;
    px[i] = rgb[0];
    px[i + 1] = rgb[1];
    px[i + 2] = rgb[2];
    px[i + 3] = 255;
  };
  const fill = (x: number, y: number, w: number, h: number, rgb: readonly number[]) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) set(xx, yy, rgb);
  };
  fill(0, 0, W, H, [20, 24, 36]);
  drawText(px, W, H, 'Overview: mid shade of each terrain ramp', PAD, PAD, 2, [240, 214, 140]);
  TERRAIN.forEach((def, i) => {
    const x = PAD + (i % COLS) * CELL_W;
    const y = PAD + HEAD + Math.floor(i / COLS) * CELL_H;
    fill(x, y, SW, SW, overviewRgb(def.id));
    drawText(px, W, H, def.name, x + SW + 8, y + 10, 2, [230, 230, 236]);
  });
  drawText(px, W, H, 'City silhouettes: smallest to largest band; era 3 (top), era 9 (bottom)', PAD, silTop - 24, 2, [240, 214, 140]);
  for (let band = 0; band < 5; band++)
    for (let row = 0; row < 2; row++) {
      const era = row === 0 ? 3 : 9;
      const cx = PAD + band * SIL + SIL / 2;
      const base = silTop + row * SIL + SIL - 12;
      for (const r of silhouetteRects(band, era)) fill(cx + r.x * S - S, base + r.y * S - S, (r.w + 2) * S, (r.h + 1) * S, hexToRgb(SILHOUETTE_OUTLINE));
      for (const r of silhouetteRects(band, era)) fill(cx + r.x * S, base + r.y * S, r.w * S, r.h * S, [201, 70, 61]);
    }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, encodePng(W, H, px));
  console.log(`wrote ${out} (${W}x${H}), ${TERRAIN.length} overview swatches, 10 silhouettes`);
}

const TIER = opt('--tier');
if (TIER === 'far') renderFar(opt('--out') ?? 'docs/images/sprites/tier-far.png');
else if (TIER === 'mid') render(['ter', 'mtn', 'veg', 'bld.res', 'bld.dist'], opt('--out') ?? 'docs/images/sprites/tier-mid.png');
else if (TIER === 'close') renderPainters(opt('--out') ?? 'docs/images/sprites/tier-close.png');
else if (args.includes('--painters')) renderPainters(opt('--out') ?? 'docs/images/sprites/painters.png');
else {
  render(orderedGroups, OUT);
  if (SPLIT) for (const g of orderedGroups) render([g], `tools/output/contact-${g.replace(/[^a-z0-9]/gi, '_')}.png`);
}
