/**
 * Land painters at the close tier (32 px per tile). One motif per terrain group, drawn only from the
 * style-bible ramps. Pure: no canvas, no DOM, no sim. Light comes from the top left.
 */
import { TERRAIN, T, type TerrainId, type TerrainKey } from '../../world/terrain';
import { hash3 } from '../../core/rng';
import { PALETTE, RAMPS, hexToRgb, type Material } from '../art/palette';
import type { RgbaImage } from '../art/raster';
import { TERRAIN_SPRITES } from '../art/terrain';

export const CLOSE_PX = 32;
export const VARIANTS = 4;

export type Group = 'water' | 'sand' | 'open' | 'wood' | 'rock' | 'ice';
export type Rgb = [number, number, number];

const GROUP_OF: Record<TerrainKey, Group> = {
  DEEP: 'water', OCEAN: 'water', SHALLOW: 'water', LAKE: 'water',
  BEACH: 'sand', DESERT: 'sand',
  GRASS: 'open', STEPPE: 'open', SAVANNA: 'open', TUNDRA: 'open', ASH: 'open', ALIEN: 'open', ALIEN_GRASS: 'open',
  FOREST: 'wood', TAIGA: 'wood', JUNGLE: 'wood', SWAMP: 'wood',
  HILLS: 'rock', MOUNTAIN: 'rock', VOLCANIC: 'rock', CRYSTAL: 'rock', CORRUPT: 'rock',
  SNOW: 'ice', GLACIER: 'ice',
};

/**
 * The main ramp of each terrain. Task 8: look-alikes get their own ramp (tundra, savanna, volcanic, alien meadow,
 * jungle, forest, taiga, beach), so the overview and the mid tier tell them apart.
 */
const MATERIAL_OF: Record<TerrainKey, Material> = {
  DEEP: 'waterDeep', OCEAN: 'ocean', SHALLOW: 'waterShallow', LAKE: 'lake',
  BEACH: 'beach', DESERT: 'sand',
  GRASS: 'meadow', STEPPE: 'dryGrass', SAVANNA: 'savanna', TUNDRA: 'tundra', ASH: 'ash', ALIEN: 'alien', ALIEN_GRASS: 'alienMeadow',
  FOREST: 'forest', TAIGA: 'taiga', JUNGLE: 'jungle', SWAMP: 'soil',
  HILLS: 'stone', MOUNTAIN: 'rock', VOLCANIC: 'volcanic', CRYSTAL: 'crystal', CORRUPT: 'corrupt',
  SNOW: 'snow', GLACIER: 'ice',
};

/** Ramps as [r, g, b] so painters never parse hex per pixel. */
const RGB_TABLE = Object.fromEntries(
  Object.entries(RAMPS).map(([m, hexes]) => [m, hexes.map(hexToRgb)]),
) as Record<Material, Rgb[]>;

export const rampRgb = (m: Material): Rgb[] => RGB_TABLE[m];
/** Shade k of a ramp, clamped to the ramp (0 is the darkest). */
export const tone = (ramp: readonly Rgb[], k: number): Rgb => ramp[k < 0 ? 0 : k >= ramp.length ? ramp.length - 1 : k];

export const groupOf = (t: TerrainId): Group => GROUP_OF[TERRAIN[t].key];
export const materialOf = (t: TerrainId): Material => MATERIAL_OF[TERRAIN[t].key];

const seaRgb: Rgb[] = [];
/** The mean colour of a terrain's 8 px tiles, over all their looks and frames. */
function meanRgb(t: TerrainId): Rgb {
  const sum = [0, 0, 0];
  let n = 0;
  for (const [id, def] of Object.entries(TERRAIN_SPRITES)) {
    if (!id.startsWith(`ter.${TERRAIN[t].sprite}.`)) continue;
    const palette = { ...PALETTE, ...terrainSpritePalette(id, def.frames) };
    for (const c of def.frames.flat().join('')) { hexToRgb(palette[c]).forEach((v, k) => (sum[k] += v)); n++; }
  }
  return sum.map((v) => Math.round(v / n)) as unknown as Rgb;
}

/**
 * Overview and mid-tier colour rule (Task 8, one rule for every terrain): the mid shade of the terrain's ramp,
 * index floor(length / 2). Water is the exception (2026-12-25): it takes the mean of its drawn tiles, because an open sea shows the
 * overview next to them until a chunk is drawn, and the straight edge between the two was plain to see. Relief and river shading are applied on top by pixelCache.ts.
 */
export const overviewRgb = (t: TerrainId): Rgb => {
  if (TERRAIN[t].water) return (seaRgb[t] ??= meanRgb(t));
  const r = RGB_TABLE[materialOf(t)];
  return r[Math.floor(r.length / 2)];
};

const lumOf = (k: string): number => {
  const [r, g, b] = hexToRgb(PALETTE[k]);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/**
 * Mid-tier letter rule (Task 8). The material letters of one 8-px sprite, sorted darkest first, take consecutive shades
 * of the terrain's ramp, centred on its mid shade. A sprite keeps its light order and stays on one material.
 */
export function midLetterColours(t: TerrainId, letters: readonly string[]): Record<string, string> {
  const ramp = RAMPS[materialOf(t)];
  const mid = Math.floor(ramp.length / 2);
  const sorted = [...letters].sort((a, b) => lumOf(a) - lumOf(b) || (a < b ? -1 : a > b ? 1 : 0));
  const out: Record<string, string> = {};
  sorted.forEach((k, j) => {
    const i = mid + Math.floor(j - (sorted.length - 1) / 2); // floor, not round: two letters take mid-1 and mid, so water keeps its darkness
    out[k] = ramp[Math.min(ramp.length - 1, Math.max(0, i))];
  });
  return out;
}

/** The palette overrides of one ter.* sprite (its material letters only; the neutrals 0-7 keep PALETTE). */
export function terrainSpritePalette(id: string, frames: readonly (readonly string[])[]): Record<string, string> {
  const t = TERRAIN.find((d) => d.sprite === id.split('.')[1]);
  if (!t) throw new Error(`no terrain for sprite ${id}`);
  const letters = new Set<string>();
  for (const f of frames) for (const r of f) for (const ch of r) if (ch !== '.' && !'01234567'.includes(ch)) letters.add(ch);
  return midLetterColours(t.id, [...letters]);
}
export const seedOf = (t: TerrainId, variant: number): number => (t * 7919 + variant * 104729 + 12345) | 0;

export function blank(): RgbaImage {
  return { width: CLOSE_PX, height: CLOSE_PX, data: new Uint8ClampedArray(CLOSE_PX * CLOSE_PX * 4) };
}

export function put(img: RgbaImage, x: number, y: number, c: Rgb): void {
  const o = (y * img.width + x) * 4;
  img.data[o] = c[0];
  img.data[o + 1] = c[1];
  img.data[o + 2] = c[2];
  img.data[o + 3] = 255;
}

const H = (x: number, y: number, s: number): number => hash3(x, y, s);

/**
 * Land ground for one tile. Water is painted by paintWater; this is never called for water groups.
 * Edges and the river are added by the caller (index.ts paintTile).
 */
export function paintGround(t: TerrainId, variant: number): RgbaImage {
  const img = blank();
  const seed = seedOf(t, variant);
  const R = rampRgb(materialOf(t));
  switch (groupOf(t)) {
    case 'open':
      paintOpen(img, R, seed);
      break;
    case 'sand':
      paintSand(img, R, seed);
      break;
    case 'rock':
      paintRock(img, R, seed);
      break;
    case 'ice':
      paintIce(img, R, seed);
      break;
    case 'wood':
      // undergrowth in the terrain's own dark greens (the trees are sprites, natureScatter.ts); a swamp is mud, moss and puddles
      paintUndergrowth(img, R, t === T.SWAMP ? rampRgb('dryGrass') : R, seed, t === T.SWAMP);
      break;
    case 'water':
      throw new Error('paintGround: water tiles are painted by paintWater');
  }
  return img;
}

/** A few tufts on a quiet, lightly mottled base (one 2 px block in seven is a shade off). Also steppe, savanna, tundra, ash and alien ground. */
function paintOpen(img: RgbaImage, R: readonly Rgb[], seed: number): void {
  const n = R.length;
  const mid = Math.floor((n - 1) / 2);
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      const c = H(x >> 1, y >> 1, seed) % 14;
      put(img, x, y, tone(R, c === 0 ? mid - 1 : c === 1 ? mid + 1 : mid));
    }
  // a tuft is three pixels: a lit tip and two blades
  for (let y = 2; y < CLOSE_PX - 2; y++)
    for (let x = 1; x < CLOSE_PX - 2; x++)
      if (H(x, y, seed + 7) % 110 === 0) {
        put(img, x, y, tone(R, n - 2));
        put(img, x, y - 1, tone(R, n - 1));
        put(img, x + 1, y - 1, tone(R, n - 2));
      }
}

/** Wind ripples: a lit crest line and a dark trough line, offset by the seed. */
function paintSand(img: RgbaImage, R: readonly Rgb[], seed: number): void {
  const mid = Math.floor((R.length - 1) / 2);
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      let k = H(x >> 2, y >> 2, seed) % 5 === 0 ? mid - 1 : mid;
      if ((y + (seed & 3)) % 6 === 0 && ((x + y) & 7) < 5) k = mid - 1;
      else if ((y + 3 + (seed & 3)) % 6 === 0 && ((x + 2 * y) & 7) < 3) k = mid + 1;
      else if (H(x, y, seed + 4) % 13 === 0) k = mid + 2;
      put(img, x, y, tone(R, k));
    }
}

/**
 * Rock: irregular stones about 8 px wide (each pixel belongs to its nearest site), lit on the rim toward the top left and
 * shaded on the rim toward the bottom right. The outer sites sit in the same place in every variant, so the stones run on
 * across tile borders.
 */
function paintRock(img: RgbaImage, R: readonly Rgb[], seed: number): void {
  const inner = (c: number) => c === 1 || c === 2;
  const site = (cx: number, cy: number) => {
    const mx = cx & 3, my = cy & 3, s = inner(mx) && inner(my) ? seed : 977;
    return { x: cx * 8 + 1 + (H(mx, my, s) % 7), y: cy * 8 + 1 + (H(mx, my, s + 1) % 7), base: H(mx, my, s + 2) % 3 === 0 ? 1 : 2 };
  };
  const sites = Array.from({ length: 36 }, (_, i) => site((i % 6) - 1, Math.floor(i / 6) - 1));
  // the stone of each pixel, with a 1 px border round the tile so that rims are found at its edges too
  const G = CLOSE_PX + 2;
  const near = new Uint8Array(G * G);
  for (let y = -1; y <= CLOSE_PX; y++)
    for (let x = -1; x <= CLOSE_PX; x++) {
      let best = 0, bd = 1e9;
      const cx = x >> 3, cy = y >> 3; // -1..4: the site grid starts at -1
      for (let j = Math.max(0, cy); j <= Math.min(5, cy + 2); j++)
        for (let i = Math.max(0, cx); i <= Math.min(5, cx + 2); i++) {
          const q = sites[j * 6 + i], dx = q.x - x, dy = q.y - y, d = dx * dx + dy * dy;
          if (d < bd) { bd = d; best = j * 6 + i; }
        }
      near[(y + 1) * G + x + 1] = best;
    }
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      const o = (y + 1) * G + x + 1, k = near[o], { base } = sites[k];
      const shaded = near[o + 1] !== k || near[o + G] !== k;
      const lit = near[o - 1] !== k || near[o - G] !== k;
      put(img, x, y, tone(R, shaded ? base - 1 : lit ? base + 1 : base));
    }
}

/** Snow and glacier: a flat bright base with a few blue-shadow hollows and sparkle. */
function paintIce(img: RgbaImage, R: readonly Rgb[], seed: number): void {
  const n = R.length;
  for (let y = 0; y < CLOSE_PX; y++)
    for (let x = 0; x < CLOSE_PX; x++) {
      let c = tone(R, H(x >> 2, y >> 2, seed) % 4 === 0 ? n - 3 : n - 2);
      if (H(x, y, seed + 6) % 23 === 0) c = tone(R, n - 4);
      if (H(x, y, seed + 5) % 41 === 0) c = tone(R, n - 1);
      put(img, x, y, c);
    }
}

/** The floor of a wood: a dark mottled ground (ramp step 1), bare soil here and there, low ferns, and puddles where it is wet. */
function paintUndergrowth(img: RgbaImage, R: readonly Rgb[], fern: readonly Rgb[], seed: number, wet: boolean): void {
  const n = CLOSE_PX, soil = rampRgb('soil'), water = rampRgb('waterShallow');
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const c = H(x >> 1, y >> 1, seed) % 32;
      const puddle = wet && H((x + (y >> 1)) >> 2, y >> 1, seed + 5) % 9 === 0;
      put(img, x, y, puddle ? tone(water, y & 1) : c === 0 ? tone(soil, 1) : tone(R, c <= 4 ? 0 : c <= 6 ? 2 : 1));
    }
  // a fern is three pixels: a lit tip and two fronds
  for (let y = 1; y < n; y++)
    for (let x = 1; x < n - 1; x++)
      if (H(x, y, seed + 7) % 60 === 0) {
        put(img, x, y - 1, tone(fern, 2));
        put(img, x - 1, y, tone(fern, wet ? 1 : 2));
        put(img, x + 1, y, tone(fern, wet ? 1 : 2));
      }
}
