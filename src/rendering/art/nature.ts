/**
 * The nature kit (style pass layer 2): round, outlined decor sprites for close zoom (and the larger kinds at mid zoom).
 * Each is drawn in code from a shape (an ellipse, a triangle, a diamond, a column) and then hand-shaded by the vegetation
 * pass (shadeFaces): lit and dark steps, a contact band and a see-through round cast. Outlines are the darkest ramp shade.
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
/** A conifer: a triangle that widens toward its base. */
const conifer = (w: number, h: number, face: string, edge: string) =>
  shape(w, h, (x, y) => Math.abs(x + 0.5 - w / 2) <= ((y + 0.5) / h) * (w / 2), face, edge);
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
const DEEP: VegFace = ['c', 'd', 'b'];
const SNOW: VegFace = ['6', '7', '5'];
const STONE: VegFace = ['t', 'u', 's'];
const DRY: VegFace = ['Y', 'ʄ', 'X'];
const POND: VegFace = ['ŉ', 'q', 'z'];
const CAP: VegFace = ['%', '^', '#'];
const GLASS: VegFace = [')', ',', '('];

/** The sprites' raw rows and their shading faces (the faces are the body materials; the rest of the body is outline). */
const RAW: Record<string, { rows: string[]; faces: VegFace[] }> = {
  'nat.tree_broad.0': { rows: tree(ellipse(9, 8, 'j', 'h'), 3), faces: [GREEN, DEEP] },
  'nat.tree_broad.1': { rows: tree(ellipse(11, 10, 'j', 'h'), 3), faces: [GREEN, DEEP] },
  'nat.tree_broad.2': { rows: tree(ellipse(13, 11, 'j', 'h'), 4), faces: [GREEN, DEEP] },
  'nat.tree_conifer.0': { rows: tree(conifer(9, 10, 'j', 'g'), 2), faces: [GREEN, DEEP] },
  'nat.tree_conifer.1': { rows: tree(conifer(7, 12, 'j', 'g'), 2), faces: [GREEN, DEEP] },
  'nat.tree_palm.0': { rows: tree(ellipse(13, 4, 'j', 'h'), 8), faces: [GREEN, DEEP] },
  'nat.tree_jungle.0': { rows: tree(ellipse(13, 12, 'j', 'g'), 3), faces: [GREEN, DEEP] },
  'nat.tree_dead.0': { rows: tree(ellipse(7, 5, 'c', 'a'), 4), faces: [DEEP] },
  'nat.tree_snow.0': { rows: tree(conifer(9, 10, '6', 'Ă'), 2), faces: [SNOW, DEEP] },
  'nat.bush.0': { rows: ellipse(7, 5, 'j', 'h'), faces: [GREEN] },
  'nat.bush.1': { rows: ellipse(6, 4, 'j', 'h'), faces: [GREEN] },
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
  'nat.orchard.0': { rows: row([ellipse(5, 5, 'j', 'h'), ellipse(5, 5, 'j', 'h'), ellipse(5, 5, 'j', 'h')], 1), faces: [GREEN] },
  'nat.hedgerow.0': { rows: shape(12, 5, () => true, 'j', 'h'), faces: [GREEN] },
  'nat.field.0': { rows: shape(10, 4, () => true, 'Y', 'ʂ'), faces: [DRY] },
  'nat.avenue_tree.0': { rows: tree(ellipse(7, 10, 'j', 'h'), 3), faces: [GREEN, DEEP] },
  'nat.planter.0': { rows: [...ellipse(7, 3, 'j', 'h'), ...shape(7, 3, () => true, 'c', 'a')], faces: [GREEN, DEEP] },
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
