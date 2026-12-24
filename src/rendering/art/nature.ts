/**
 * The nature kit (style pass layer 2): outlined decor sprites for close zoom (and the larger kinds at mid zoom).
 * Trees and bushes are hand-drawn crowns (`crown`) in three greens; peaks and knolls are slopes (`peak`, `crown`); the small
 * ground pieces are simple shapes (an ellipse, a diamond, a column). All are then hand-shaded by the vegetation pass (shadeFaces): lit and dark steps, a contact band
 * and a see-through round cast. Outlines are the darkest ramp shade.
 * Ids: nat.<kind>.<variant>; the kinds and variant counts are in natureScatter.ts (NATURE_VARIANTS).
 */
import { S, type SpriteSheet } from './types';
import { shadeFaces, type VegFace } from './vegetation';

type Canvas = string[][];
const blank = (w: number, h: number): Canvas => Array.from({ length: h }, () => Array<string>(w).fill('.'));
const rowsOf = (c: Canvas): string[] => c.map((r) => r.join(''));
/** Copy the non-transparent cells of rows onto the canvas at (x0, y0). */
function paste(c: Canvas, rows: string[], x0: number, y0: number): void {
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.' && c[y0 + y]?.[x0 + x] !== undefined) c[y0 + y][x0 + x] = ch; }));
}
/** A solid shape: cells inside `inside` are the face, those with an outside 4-neighbour are the outline. */
function shape(w: number, h: number, inside: (x: number, y: number) => boolean, face: string, edge: string): string[] {
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && inside(x, y);
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    if (!at(x, y)) return '.';
    return !at(x - 1, y) || !at(x + 1, y) || !at(x, y - 1) || !at(x, y + 1) ? edge : face;
  }).join(''));
}
const ellipse = (w: number, h: number, face: string, edge: string) =>
  shape(w, h, (x, y) => ((x + 0.5 - w / 2) / (w / 2)) ** 2 + ((y + 0.5 - h / 2) / (h / 2)) ** 2 <= 1, face, edge);
const diamond = (w: number, h: number, face: string, edge: string) =>
  shape(w, h, (x, y) => Math.abs(x + 0.5 - w / 2) / (w / 2) + Math.abs(y + 0.5 - h / 2) / (h / 2) <= 1, face, edge);
/** A trunk three cells wide: outline sides and base, timber centre. */
const trunk = (h: number): string[] => [...Array<string>(h - 1).fill('aca'), 'aaa'];
/** A tree: a canopy (odd width) on a three-wide trunk of trunkH rows, centred. */
function tree(canopy: string[], trunkH: number): string[] {
  const W = canopy[0].length, c = blank(W, canopy.length + trunkH);
  paste(c, canopy, 0, 0);
  paste(c, trunk(trunkH), (W - 3) / 2, canopy.length);
  return rowsOf(c);
}
/** Two shapes side by side on one canvas (a pair of narrow blobs, the orchard's crowns). */
function row(parts: string[][], gap: number): string[] {
  const H = Math.max(...parts.map((p) => p.length)), W = parts.reduce((n, p) => n + p[0].length, 0) + gap * (parts.length - 1);
  const c = blank(W, H);
  let x = 0;
  for (const p of parts) { paste(c, p, x, H - p.length); x += p[0].length + gap; }
  return rowsOf(c);
}

const GREEN: VegFace = ['j', 'k', 'i'];
const LEAF: VegFace = ['Ł', 'ł', 'Ɣ'];
const FOREST: VegFace = ['Ƙ', 'ƙ', 'Ļ'];
const DEEP: VegFace = ['c', 'd', 'b'];
const SNOW: VegFace = ['6', '7', '5'];
const STONE: VegFace = ['t', 'u', 's'];
const SHADE: VegFace = ['3', '4', 'ɡ']; // the side of a peak that faces away from the light
const DRY: VegFace = ['Y', 'ʄ', 'X'];
const POND: VegFace = ['ŉ', 'q', 'z'];
const CAP: VegFace = ['%', '^', '#'];
const GLASS: VegFace = [')', ',', '('];

/** A crown's silhouette in a green: '#' leaves, 'o' a dark gap between leaf clumps (the pass lights the leaves beside it). */
function crown([face, , dark]: VegFace, edge: string, rows: string[]): string[] {
  const body = shape(rows[0].length, rows.length, (x, y) => rows[y][x] !== '.', face, edge);
  return body.map((r, y) => [...r].map((c, x) => (c === face && rows[y][x] === 'o' ? dark : c)).join(''));
}
const ROUND = [
  '..####...',
  '.#######.',
  '#########',
  '###o#####',
  '######o##',
  '.########',
  '..#####..',
];
const SPREADING = [
  '....####.....',
  '..#######.##.',
  '.############',
  '#####o#######',
  '####o###o####',
  '########o####',
  '###o#########',
  '.####..#####.',
];
const TALL_OVAL = [
  '...#...',
  '..###..',
  '.#####.',
  '.#####.',
  '.##o##.',
  '#######',
  '####o##',
  '##o####',
  '#######',
  '####o##',
  '.#####.',
  '..###..',
];
const LAYERED = [
  '....#####....',
  '..#########..',
  '.###########.',
  '...##ooo##...',
  '.###########.',
  '#############',
  '####o###o####',
  '.####...####.',
];
const TWIN = [
  '..###......',
  '.#####.##..',
  '#######.###',
  '###o#######',
  '#######o###',
  '.###o######',
  '..#########',
  '...######..',
];
const SAPLING = [
  '.###.',
  '#####',
  '#####',
  '.###.',
];
const SPRUCE = [
  '.....#.....',
  '....###....',
  '....###....',
  '...#####...',
  '..#######..',
  '...#####...',
  '..#######..',
  '.#########.',
  '...##o##...',
  '..#######..',
  '.####o####.',
  '###########',
];
const SLIM_SPRUCE = [
  '...#...',
  '..###..',
  '..###..',
  '.#####.',
  '..###..',
  '.#####.',
  '.#####.',
  '..###..',
  '.#####.',
  '#######',
  '.##o##.',
  '#######',
];
const YOUNG_SPRUCE = [
  '..#..',
  '.###.',
  '.###.',
  '#####',
  '.###.',
  '#####',
];
const HIGH_PINE = [
  '..####...',
  '.######..',
  '#########',
  '####o####',
  '..#######',
];
const PALM = [
  '..###.###..',
  '.#########.',
  '###########',
  '##.#####.##',
  '#...###...#',
];
const PALM_BENT = [
  '...####....',
  '.########..',
  '##########.',
  '##..######.',
  '#..###..##.',
  '...####..#.',
];
const JUNGLE_DOME = [
  '....#####....',
  '..#########..',
  '.####o######.',
  '#############',
  '###o####o####',
  '######o######',
  '#############',
  '.##o#####o##.',
  '..####.####..',
];
const JUNGLE_TIERS = [
  '...#####...',
  '.#########.',
  '###########',
  '..##ooo##..',
  '.#########.',
  '###########',
  '####o##o###',
  '.###...###.',
];
const JUNGLE_LEAN = [
  '...######..',
  '.##########',
  '###o#######',
  '#######o###',
  '.####o####.',
  '..######...',
  '...####....',
];
const MOUND = [
  '..###..',
  '.#####.',
  '#######',
  '###o###',
  '.#####.',
];
const LOW_BUSH = [
  '..###......',
  '.#####.###.',
  '###########',
  '####o###o##',
  '.#########.',
];
const TINY_BUSH = [
  '.###.',
  '#####',
  '#####',
  '.###.',
];
const TALL_BUSH = [
  '..###..',
  '.#####.',
  '.###o#.',
  '#######',
  '##o####',
  '#######',
  '.#####.',
];
const BERRY_BUSH = [
  '.##.##.',
  '#######',
  '###o###',
  '.#####.',
  '..###..',
];
/** Red berries on a drawn bush, at (x, y) cells inside its outline. */
const berries = (rows: string[], at: readonly (readonly [number, number])[]) =>
  rows.map((r, y) => [...r].map((c, x) => (at.some(([bx, by]) => bx === x && by === y) ? 'n' : c)).join(''));
/** A bare tree: a forked dark stem with a lit bark centre. */
const BARE = [
  '.a.....a.',
  '.aa...aa.',
  '..aa.aa..',
  'a..aaca..',
  'aaaacca..',
  '..aacca.a',
  '...accaaa',
  '...aca...',
  '...aca...',
  '...aca...',
  '...aaa...',
];

/** The wander of a slope, a ridge or a snow line, read from a different place for each peak. */
const WANDER = [0, 1, 1, 0, -1, 0, 1, 2, 1, 0, 0, -1, -2, -1, 0, 1, 0, -1, -1, 0];
/**
 * A peak w cells wide and h tall, its top at column `top`: a lit stone slope to the left of a wandering ridge, a shaded one to
 * the right, dark gullies running down from the ridge, and snow down to row `snow` with a ragged lower edge.
 */
function peak(w: number, h: number, top: number, seed: number, snow = 0): string[] {
  const at = (k: number) => WANDER[(k + seed * 7) % WANDER.length];
  const inside = (x: number, y: number) => {
    const t = (y + 1) / h;
    return x >= Math.round(top - top * t ** 0.85) + (y > 2 && y < h - 2 ? Math.max(0, at(y)) : 0) && x <= Math.round(top + (w - 1 - top) * t ** 0.95) - (y > 2 && y < h - 2 ? Math.max(0, at(y + 9)) : 0);
  };
  return shape(w, h, inside, 't', 'Σ').map((r, y) => {
    const ridge = top + Math.round(y * 0.12) + at(y >> 1);
    return [...r].map((c, x) => {
      if (c !== 't') return c;
      const lit = x <= ridge, white = y < snow + at(x * 3) * 2;
      const gully = (x + (lit ? y : -y) + 60 + seed) % 7 === 0 && at(x + (y >> 2)) > 0;
      if (white) return lit ? '6' : '5';
      return lit ? (gully ? 's' : 't') : gully ? 'ɡ' : '3';
    }).join('');
  });
}
/** Knolls: grassy rises, wide and low, two with bare stone showing. */
const KNOLL = [
  '......#######.......',
  '...############.....',
  '.################...',
  '##################..',
  '###################.',
  '####################',
  '.##################.',
];
const KNOLL_TWIN = [
  '..............####....',
  '....######...#######..',
  '..##########o########.',
  '.############o########',
  '#############o########',
  '######################',
  '.####################.',
];
const KNOLL_LOW = [
  '.....######......',
  '..############...',
  '.##############..',
  '################.',
  '#################',
  '.###############.',
];
const KNOLL_ROCK = [
  '.....#####........',
  '..##########......',
  '.#############....',
  '################..',
  '#################.',
  '##################',
  '.################.',
];
/** Bare stone on a knoll's right foot. */
const stony = (rows: string[], x0: number, y0: number): string[] => rows.map((r, y) => [...r].map((c, x) => (c === 'Y' && y >= y0 && x >= x0 && x < x0 + 5 ? 't' : c)).join(''));

/** The sprites' raw rows and their shading faces (the faces are the body materials; the rest of the body is outline). */
const RAW: Record<string, { rows: string[]; faces: VegFace[] }> = {
  'nat.tree_broad.0': { rows: tree(crown(LEAF, 'h', ROUND), 3), faces: [LEAF, DEEP] },
  'nat.tree_broad.1': { rows: tree(crown(GREEN, 'h', SPREADING), 3), faces: [GREEN, DEEP] },
  'nat.tree_broad.2': { rows: tree(crown(FOREST, 'g', LAYERED), 4), faces: [FOREST, DEEP] },
  'nat.tree_broad.3': { rows: tree(crown(LEAF, 'h', TALL_OVAL), 3), faces: [LEAF, DEEP] },
  'nat.tree_broad.4': { rows: tree(crown(FOREST, 'g', TWIN), 3), faces: [FOREST, DEEP] },
  'nat.tree_broad.5': { rows: tree(crown(GREEN, 'h', SAPLING), 2), faces: [GREEN, DEEP] },
  'nat.tree_conifer.0': { rows: tree(crown(FOREST, 'g', SPRUCE), 2), faces: [FOREST, DEEP] },
  'nat.tree_conifer.1': { rows: tree(crown(LEAF, 'h', SLIM_SPRUCE), 2), faces: [LEAF, DEEP] },
  'nat.tree_conifer.2': { rows: tree(crown(LEAF, 'h', YOUNG_SPRUCE), 2), faces: [LEAF, DEEP] },
  'nat.tree_conifer.3': { rows: tree(crown(FOREST, 'g', HIGH_PINE), 7), faces: [FOREST, DEEP] },
  'nat.tree_palm.0': { rows: tree(crown(LEAF, 'h', PALM), 7), faces: [LEAF, DEEP] },
  'nat.tree_palm.1': { rows: tree(crown(GREEN, 'h', PALM_BENT), 5), faces: [GREEN, DEEP] },
  'nat.tree_jungle.0': { rows: tree(crown(LEAF, 'g', JUNGLE_DOME), 3), faces: [LEAF, DEEP] },
  'nat.tree_jungle.1': { rows: tree(crown(FOREST, 'g', JUNGLE_TIERS), 4), faces: [FOREST, DEEP] },
  'nat.tree_jungle.2': { rows: tree(crown(GREEN, 'g', JUNGLE_LEAN), 5), faces: [GREEN, DEEP] },
  'nat.tree_dead.0': { rows: BARE, faces: [DEEP] },
  'nat.tree_snow.0': { rows: tree(crown(SNOW, 'Ă', SPRUCE), 2), faces: [SNOW, DEEP] },
  'nat.bush.0': { rows: crown(LEAF, 'h', MOUND), faces: [LEAF] },
  'nat.bush.1': { rows: crown(FOREST, 'g', LOW_BUSH), faces: [FOREST] },
  'nat.bush.2': { rows: crown(GREEN, 'h', TINY_BUSH), faces: [GREEN] },
  'nat.bush.3': { rows: berries(crown(FOREST, 'g', BERRY_BUSH), [[2, 1], [4, 2], [3, 3]]), faces: [FOREST] },
  'nat.bush.4': { rows: crown(LEAF, 'h', TALL_BUSH), faces: [LEAF] },
  'nat.rock.0': { rows: ellipse(6, 4, 't', 'Σ'), faces: [STONE] },
  'nat.rock.1': { rows: ellipse(8, 5, 't', 'Σ'), faces: [STONE] },
  'nat.flowers.0': { rows: ellipse(7, 5, 'j', 'h').map((r, y) => (y === 2 ? r.slice(0, 2) + 'n' + r.slice(3, 4) + 'o' + r.slice(5) : r)), faces: [GREEN] },
  'nat.flowers.1': { rows: ellipse(7, 5, 'j', 'h').map((r, y) => (y === 2 ? r.slice(0, 2) + 'O' + r.slice(3) : r)), faces: [GREEN] },
  'nat.tallgrass.0': { rows: ellipse(5, 3, 'Y', 'ʂ'), faces: [DRY] },
  'nat.tallgrass.1': { rows: ellipse(6, 3, 'Y', 'ʂ'), faces: [DRY] },
  'nat.reeds.0': { rows: row([ellipse(3, 6, 'Y', 'ʂ'), ellipse(3, 7, 'Y', 'ʂ'), ellipse(3, 5, 'Y', 'ʂ')], 1), faces: [DRY] },
  'nat.pond.0': { rows: ellipse(11, 5, 'ŉ', 'y'), faces: [POND] },
  'nat.mushroom.0': { rows: ellipse(5, 3, '%', 'Ξ'), faces: [CAP] },
  'nat.cactus.0': { rows: shape(3, 7, () => true, 'j', 'h'), faces: [GREEN] },
  'nat.orchard.0': { rows: row([ellipse(5, 5, 'Ł', 'h'), ellipse(5, 5, 'Ł', 'h'), ellipse(5, 5, 'Ł', 'h')], 1), faces: [LEAF] },
  'nat.hedgerow.0': { rows: crown(FOREST, 'g', ['.###.#####..', '############', '###o####o###', '############', '############']), faces: [FOREST] },
  'nat.field.0': { rows: shape(10, 4, () => true, 'Y', 'ʂ'), faces: [DRY] },
  'nat.avenue_tree.0': { rows: tree(ellipse(7, 10, 'Ł', 'h'), 3), faces: [LEAF, DEEP] },
  'nat.planter.0': { rows: [...ellipse(7, 3, 'j', 'h'), ...shape(7, 3, () => true, 'c', 'a')], faces: [GREEN, DEEP] },
  'nat.peak.0': { rows: peak(35, 36, 15, 0), faces: [STONE, SHADE] },
  'nat.peak.1': { rows: peak(29, 28, 11, 1), faces: [STONE, SHADE] },
  'nat.peak.2': { rows: peak(39, 32, 22, 2), faces: [STONE, SHADE] },
  'nat.peak.3': { rows: peak(23, 21, 10, 3), faces: [STONE, SHADE] },
  'nat.peak.4': { rows: peak(33, 42, 14, 4), faces: [STONE, SHADE] },
  'nat.snowpeak.0': { rows: peak(35, 36, 15, 0, 14), faces: [STONE, SHADE, SNOW] },
  'nat.snowpeak.1': { rows: peak(29, 28, 11, 1, 10), faces: [STONE, SHADE, SNOW] },
  'nat.snowpeak.2': { rows: peak(39, 32, 22, 2, 13), faces: [STONE, SHADE, SNOW] },
  'nat.snowpeak.3': { rows: peak(23, 21, 10, 3, 7), faces: [STONE, SHADE, SNOW] },
  'nat.snowpeak.4': { rows: peak(33, 42, 14, 4, 18), faces: [STONE, SHADE, SNOW] },
  'nat.hill.0': { rows: crown(DRY, 'ʂ', KNOLL), faces: [DRY] },
  'nat.hill.1': { rows: crown(DRY, 'ʂ', KNOLL_TWIN), faces: [DRY] },
  'nat.hill.2': { rows: stony(crown(DRY, 'ʂ', KNOLL_LOW), 10, 2), faces: [DRY, STONE] },
  'nat.hill.3': { rows: stony(crown(DRY, 'ʂ', KNOLL_ROCK), 11, 3), faces: [DRY, STONE] },
  'nat.crystal.0': { rows: diamond(5, 11, ')', 'Ψ'), faces: [GLASS] },
};

/** Declared shading faces per nat sprite id (a test checks each is drawn in its sprite). */
export const NAT_FACES: Readonly<Record<string, readonly VegFace[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.faces]));
/** The hand-drawn rows before shading (a test checks each declared face is drawn in them). */
export const NAT_RAW: Readonly<Record<string, readonly string[]>> = Object.fromEntries(Object.entries(RAW).map(([id, r]) => [id, r.rows]));

// Shaded with the shifted cast, so each sprite passes lintCloseSprite (the cast is castShadowLen down-right of its body).
const N: SpriteSheet = {};
/** Each sprite's drawn size, anchor x and lift: the cast grows the sprite down by `lift` rows under its body base. */
export const NAT_DIMS: Record<string, { w: number; h: number; ax: number; lift: number }> = {};
for (const [id, { rows, faces }] of Object.entries(RAW)) {
  const raw = S(rows);
  const sh = shadeFaces(raw, faces, 'shifted');
  N[id] = sh;
  NAT_DIMS[id] = { w: sh.w, h: sh.h, ax: Math.floor(sh.w / 2), lift: sh.h - raw.h };
}
export const NATURE_SPRITES: SpriteSheet = N;
