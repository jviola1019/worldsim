/**
 * Close-zoom housing art (art part 1, slice 1; hand shading, style pass layer 1b): hand-drawn grids for the home lots and the
 * arcology.
 *
 * Keys: lot.<kind>.<band>.<v>.<front|back> (the homes city_lots generates) and bld32.ARCOLOGY.7.<front|back>.
 * Each body is drawn by hand from wall and roof materials (palette.ts ramps). Light comes from the top left:
 *   - a wall's left column is lit (the ramp's next step up), its right column is in shade (the step below), and its mid is
 *     the face shade (ramp index 2 of a five-step ramp);
 *   - a roof plane is lit on its left, in shade on its right, with the one-pixel ridge highlight at the top left;
 *   - the storey under the eave is a recess (the shade step below), and the row above the plinth is the contact band
 *     (the darkest two non-outline shades), so the sprite sits on the ground.
 * The cast is see-through (SHADOW_SOFT_KEY, drawn at KEY_ALPHA): the body shifted down-right by castShadowLen(bodyHeight).
 * closeArt.ts lints it; sprites.test.ts checks each sprite's shading and contact band.
 *
 * Bands (cityBlocks.ts): a = timber and thatch; b = stone, brick and tile; c = brick, concrete and glass; d = glass,
 * concrete, slate and planted roofs. Roofs are ¾ top-down: a ridge, a sloping roof plane and an outlined eave.
 *
 * Houses (10 px wide) and rowhouses (8 px wide, a terraced front) are one 10-row storey under a full-width pitched roof.
 * Apartments and towers keep the storeys they already had. A hut keeps a 6-row wall (its typical lot is 14 px tall).
 *
 * Faces (`stampFoot`, one rule for every home): the front has a dark door (outline key `a`, two wide, four on a tower) under a
 * lit transom (`O`). The back has no door: two dark posts on the foot wall, and on houses and rowhouses a planted gate
 * (`j`) between them, above the contact row. Nothing is mirrored.
 */
import { S, type SpriteSheet, type SpriteDef } from './types';
import { SHADOW_KEY, SHADOW_SOFT_KEY, castShadowLen } from './palette';

/** The number of rows from a frame's first to its last body row (a row with any cell that is not '.'). */
export function bodyHeight(body: string[]): number {
  const rows = body.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
  return rows.length ? rows[rows.length - 1] - rows[0] + 1 : 0;
}

/**
 * The hard 2 px cast (civic and industry until their slices, style bible §2 before layer 1b): each body cell casts to the body
 * shifted (2, 2), drawn in SHADOW_KEY where the body is not. A body's rows must share one width (`cast` throws otherwise).
 */
export function cast(body: string[]): string[] {
  const W = body[0].length, H = body.length;
  if (body.some((r) => r.length !== W)) throw new Error(`ragged housing body: widths ${body.map((r) => r.length).join(',')}`);
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y][x] !== '.';
  const rows: string[] = [];
  for (let y = 0; y < H + 2; y++) {
    let r = '';
    for (let x = 0; x < W + 2; x++) {
      if (solid(x, y)) r += body[y][x];
      else r += solid(x - 2, y - 2) ? SHADOW_KEY : '.';
    }
    rows.push(r);
  }
  return rows;
}

/**
 * The see-through cast (housing, layer 1b): each body cell casts to the body shifted (L, L), drawn in SHADOW_SOFT_KEY where the
 * body is not, with L = castShadowLen(bodyHeight). The grid grows L columns and L rows.
 */
export function castSoft(body: string[]): string[] {
  const W = body[0].length, H = body.length;
  if (body.some((r) => r.length !== W)) throw new Error(`ragged housing body: widths ${body.map((r) => r.length).join(',')}`);
  const L = castShadowLen(bodyHeight(body));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && body[y][x] !== '.';
  const rows: string[] = [];
  for (let y = 0; y < H + L; y++) {
    let r = '';
    for (let x = 0; x < W + L; x++) {
      if (solid(x, y)) r += body[y][x];
      else r += solid(x - L, y - L) ? SHADOW_SOFT_KEY : '.';
    }
    rows.push(r);
  }
  return rows;
}

/** One housing sprite: the hand-drawn body plus its see-through cast. */
function housing(body: string[]): SpriteDef {
  return S(castSoft(body));
}

/** Replace `n` cells of `row` from `at` with `ch`. */
function paint(row: string, at: number, n: number, ch: string): string {
  return row.slice(0, at) + ch.repeat(n) + row.slice(at + n);
}

/**
 * The face of a home, applied to the foot of its body: the last two wall rows (above the plinth row, which ends the body)
 * and the transom row above them. Front: a dark door under a lit transom. Back: two dark posts on the foot, and with
 * `gate`, a planted gate between them on the two rows above the contact row.
 */
function stampFoot(body: string[], back: boolean, gate: boolean, doorAt?: number): string[] {
  const n = body.length, W = body[0].length;
  const out = [...body];
  if (back) {
    if (gate) for (const y of [n - 4, n - 3]) out[y] = paint(out[y], 2, W - 4, 'j');
    for (const y of [n - 3, n - 2]) out[y] = paint(paint(out[y], 1, 1, 'a'), W - 2, 1, 'a');
  } else {
    const dw = W >= 16 ? 4 : 2, at = doorAt ?? Math.floor((W - dw) / 2);
    for (const y of [n - 3, n - 2]) out[y] = paint(out[y], at, dw, 'a');
    out[n - 4] = paint(out[n - 4], at, dw, 'O');
  }
  return out;
}

/** Centre `s` (exactly `w` cells) in a `total`-wide body row. */
function centre(total: number, w: number, s: string): string {
  if (s.length !== w) throw new Error(`centre: '${s}' is ${s.length} cells, not ${w}`);
  const left = Math.floor((total - w) / 2);
  return '.'.repeat(left) + s + '.'.repeat(total - w - left);
}

// ============================================ materials ============================================

/**
 * A wall: outline `e`, face mid `m` (ramp index 2), lit column `hi` (index 3), shade column `deep` (index 1), the recess under
 * the eave `recess` (index 1) and the window pair colour `win`.
 */
interface Mat { e: string; m: string; hi: string; deep: string; recess: string }
const TIMBER: Mat = { e: 'a', m: 'c', hi: 'd', deep: 'b', recess: 'b' };
const TIMBER_L: Mat = { e: 'a', m: 'd', hi: 'e', deep: 'c', recess: 'c' };
const TIMBER_D: Mat = { e: 'a', m: 'c', hi: 'd', deep: 'b', recess: 'b' };
const STONE: Mat = { e: 'Σ', m: 't', hi: 'u', deep: 's', recess: 's' };
const BRICK: Mat = { e: 'Γ', m: '<', hi: '>', deep: '=', recess: '=' };
const CONC: Mat = { e: 'Π', m: ']', hi: '{', deep: '[', recess: '[' };
const GLASS: Mat = { e: 'Ψ', m: ')', hi: ',', deep: '(', recess: '(' };

/** A roof: outline `o` for the ridge and the eave, and the plane's lit `hi`, mid `m` and shade `deep`. */
interface Roof { o: string; hi: string; m: string; deep: string }
const THATCH: Roof = { o: 'Φ', hi: '+', m: '*', deep: '&' };
const TIMBER_R: Roof = { o: 'a', hi: 'd', m: 'c', deep: 'b' };
const TILE_R: Roof = { o: 'Ξ', hi: '^', m: '%', deep: '#' };
const SLATE_R: Roof = { o: 'Θ', hi: '@', m: '~', deep: '_' };
const PLANT_R: Roof = { o: 'h', hi: 'k', m: 'j', deep: 'i' };

/** The concrete cap roof (tower C, apartment C): face ']' (step 2), lit '{' (3), shade '[' (1). */
const CONC_CAP: Roof = { o: 'Π', hi: '{', m: ']', deep: '[' };

/** Every wall and roof spec the housing sprites are built from (the test reads each one's declared steps). */
export const HOUSING_SPECS = {
  mats: { TIMBER, TIMBER_L, TIMBER_D, STONE, BRICK, CONC, GLASS },
  roofs: { THATCH, TIMBER_R, TILE_R, SLATE_R, PLANT_R, CONC_CAP },
};

/** A window: a pair of cells at column `at` of a wall row. */
type Win = [number, string];

/** The wall row of W cells: lit left column, shade right column, mid between, and any windows (pairs of cells). */
function wallRow(mt: Mat, W: number, wins: Win[] = []): string {
  const r = Array.from({ length: W }, (_, x) => (x === 0 || x === W - 1 ? mt.e : x === 1 ? mt.hi : x === W - 2 ? mt.deep : mt.m));
  for (const [at, pair] of wins) {
    r[at] = pair[0];
    r[at + 1] = pair[1];
  }
  return r.join('');
}

/** The sill under each window of a wall row: the shade step at the window's two cells, so the window reads as a recess. */
function sillRow(mt: Mat, W: number, wins: Win[]): string {
  const r = wallRow(mt, W).split('');
  for (const [at] of wins) {
    r[at] = mt.deep;
    r[at + 1] = mt.deep;
  }
  return r.join('');
}

/** The recess under an eave or a floor slab: the shade step across the wall, outlined at both ends. */
const recessRow = (mt: Mat, W: number): string => mt.e + mt.recess.repeat(W - 2) + mt.e;

/** The contact band: the wall's darkest two steps across, outlined at both ends, on the row above the plinth. */
const contactRow = (mt: Mat, W: number): string => mt.e + mt.deep.repeat(W - 2) + mt.e;

/**
 * A pitched roof, three rows: a four-cell ridge, the roof plane under it (lit on the left, shade on the right, the ridge
 * highlight at the top left), and the outlined eave across the full width. The chimney stands on the ridge's right shoulder.
 */
function pitched(r: Roof, W: number, chimney: boolean, chimneyCol = W - 2): string[] {
  const top = centre(W, 4, r.o.repeat(4)).split('');
  if (chimney) top[chimneyCol] = 'Γ';
  const plane = r.hi + r.m + r.m + r.deep;
  return [top.join(''), centre(W, 8, r.o.repeat(2) + plane + r.o.repeat(2)), r.o.repeat(W)];
}

/** One storey of W cells: the recess under the eave, a lit window row with its sill, five plain rows, the contact band and the plinth. */
function storey(mt: Mat, W: number, a: number): string[] {
  const win: Win[] = [[a, 'OO']];
  return [recessRow(mt, W), wallRow(mt, W, win), sillRow(mt, W, win), wallRow(mt, W), wallRow(mt, W), wallRow(mt, W), wallRow(mt, W), wallRow(mt, W), contactRow(mt, W), mt.e.repeat(W)];
}

/** A house: a 3-row pitched roof over one 10-row storey. */
function house(r: Roof, mt: Mat, chimney = false): string[] {
  return [...pitched(r, 10, chimney), ...storey(mt, 10, 2)];
}

/** A rowhouse: a 3-row pitched roof over one 10-row storey, 8 wide. The chimney stands on the party wall (the last column). */
function rowhouse(r: Roof, mt: Mat, chimney = false): string[] {
  return [...pitched(r, 8, chimney, 7), ...storey(mt, 8, 1)];
}

// ============================================ hut (band a), 11 px wide ============================================
// Thatch dome over a 6-row timber wall (kept short: see the header). Variant 1 has a lighter roof and a pale plaster wall.

const HUT_ROOF_0 = ['...ΦΦΦΦΦ...', '..Φ++*&&Φ..', '.Φ++**&&&Φ.', 'Φ+++***&&&Φ', 'Φ&&&&&&&&&Φ'];
const HUT_ROOF_1 = ['...ΦΦΦΦΦ...', '..Φ**&&&Φ..', '.Φ**&&&&&Φ.', 'Φ**&&&&&&&Φ', 'Φ&&&&&&&&&Φ'];
const BASE_11 = 'aaaaaaaaaaa';

/** The hut wall: recess, plain, a window (two rows), its sill, the contact band. */
function hutWall(mt: Mat): string[] {
  const W = 11, win: Win[] = [[2, 'OO']];
  return [recessRow(mt, W), wallRow(mt, W), wallRow(mt, W, win), wallRow(mt, W, win), sillRow(mt, W, win), contactRow(mt, W)];
}

// ============================================ apartment (8 px wide), 22 rows: a 2-row cap, two 10-row storeys ============================================

/** A flat cap: the roof's outline row, then its plane (lit left, shade right). */
function cap(r: Roof, W: number): string[] {
  return [r.o.repeat(W), r.o + r.hi + r.m.repeat(W - 4) + r.deep + r.o];
}

/** One apartment storey: windows on the 2nd, 4th and 8th rows (each with its sill), a floor slab (or the plinth) at the foot. */
function aptStorey(mt: Mat, W: number, pair: string, slab: string, foot: string): string[] {
  const w: Win[] = [[2, pair]];
  return [recessRow(mt, W), wallRow(mt, W, w), sillRow(mt, W, w), wallRow(mt, W, w), sillRow(mt, W, w), slab, recessRow(mt, W), wallRow(mt, W, w), contactRow(mt, W), foot];
}

interface Apt { cap: string[]; mt: Mat; pair: string; FLOOR: string; BASE: string }
const APT_A: Apt = { cap: cap(TIMBER_R, 8), mt: TIMBER, pair: 'OO', FLOOR: 'a'.repeat(8), BASE: 'a'.repeat(8) };
const APT_B: Apt = { cap: cap(SLATE_R, 8), mt: STONE, pair: 'aa', FLOOR: 'Σ'.repeat(8), BASE: 'Σ'.repeat(8) };
const APT_BB: Apt = { cap: cap(TILE_R, 8), mt: BRICK, pair: 'OO', FLOOR: 'Γ'.repeat(8), BASE: 'Γ'.repeat(8) };
const APT_C: Apt = { cap: cap(CONC_CAP, 8), mt: CONC, pair: ',;', FLOOR: 'Π'.repeat(8), BASE: 'Π'.repeat(8) };
const APT_CB: Apt = { cap: cap(SLATE_R, 8), mt: BRICK, pair: ',;', FLOOR: 'Γ'.repeat(8), BASE: 'Γ'.repeat(8) };
const APT_D: Apt = { cap: cap(PLANT_R, 8), mt: GLASS, pair: ';;', FLOOR: 'hijjijjh', BASE: 'Ψ'.repeat(8) };
const APT_DP: Apt = { cap: cap(PLANT_R, 8), mt: CONC, pair: ',;', FLOOR: 'hijjijjh', BASE: 'Π'.repeat(8) };

/** An apartment: a cap, a storey, then a second storey ending in the plinth. */
function apartment(a: Apt): string[] {
  return [...a.cap, ...aptStorey(a.mt, 8, a.pair, a.FLOOR, a.FLOOR), ...aptStorey(a.mt, 8, a.pair, a.FLOOR, a.BASE)];
}

// ============================================ tower (22 px wide), 38 rows: a 2-row cap, three 9-row storeys, a 9-row top ============================================

interface Tower { cap: string[]; mt: Mat; wins: Win[]; FLOOR: string; BASE: string }
const TW = 22;
const TOWER_A: Tower = { cap: cap(TIMBER_R, TW), mt: TIMBER, wins: [[3, 'OO'], [11, 'OO']], FLOOR: 'a'.repeat(TW), BASE: 'a'.repeat(TW) };
const TOWER_B: Tower = {
  cap: ['ΣΣ.'.repeat(7) + 'Σ', 'Σ'.repeat(TW)], mt: STONE, wins: [[5, 'aa'], [10, 'aa'], [15, 'aa']], FLOOR: 'Σ'.repeat(TW), BASE: 'Σ'.repeat(TW),
};
const TOWER_C: Tower = {
  cap: cap(CONC_CAP, TW), mt: CONC, wins: Array.from({ length: 10 }, (_, i) => [1 + 2 * i, ',;'] as Win),
  FLOOR: 'Π'.repeat(TW), BASE: 'Π'.repeat(TW),
};
const TOWER_D: Tower = {
  cap: ['Ψ'.repeat(TW), 'Ψ' + ','.repeat(9) + 'GG' + ','.repeat(9) + 'Ψ'], mt: GLASS, wins: Array.from({ length: 5 }, (_, i) => [2 + 4 * i, '(;'] as Win), // spaced, so the glass face shows its mid between the panes
  FLOOR: 'Π'.repeat(TW), BASE: 'Π'.repeat(TW),
};

/** A tower: a cap, three 9-row storeys, then the top storey ending in the plinth (38 rows, so the 6 px cast fits the lot). */
function tower(t: Tower): string[] {
  const storeyRows = (foot: string) => [recessRow(t.mt, TW), wallRow(t.mt, TW, t.wins), sillRow(t.mt, TW, t.wins), wallRow(t.mt, TW, t.wins), sillRow(t.mt, TW, t.wins), wallRow(t.mt, TW, t.wins), sillRow(t.mt, TW, t.wins), contactRow(t.mt, TW), foot];
  return [...t.cap, ...storeyRows(t.FLOOR), ...storeyRows(t.FLOOR), ...storeyRows(t.FLOOR), ...storeyRows(t.BASE)];
}

// ============================================ the arcology (58 px wide, 63 rows) ============================================
// A spire over a glass tower, two planted terraces and a concrete plinth. The front has a dark entrance with a lit transom;
// the back has a service gate: two dark posts and no door. The outer width is 58 so the 6 px cast fits the 64 px limit.

const AW = 58;

function arcology(back: boolean): string[] {
  const towerRows: string[] = ['Ψ'.repeat(12)];
  for (let k = 0; k < 4; k++) towerRows.push('Ψ' + ';)'.repeat(5) + 'Ψ', 'Ψ' + ',O'.repeat(5) + 'Ψ', 'Ψ' + ';('.repeat(5) + 'Ψ', 'Ψ' + ',O'.repeat(5) + 'Ψ', 'Π'.repeat(12));
  towerRows.push('Ψ'.repeat(12));
  const terrace1 = [
    'Π'.repeat(24),
    'Ψ' + ';('.repeat(11) + 'Ψ',
    'Ψ' + ',O'.repeat(11) + 'Ψ',
    'Ψ' + ';('.repeat(11) + 'Ψ',
    'h' + 'ij'.repeat(11) + 'h',
    'Π'.repeat(24),
    'Ψ' + ';('.repeat(11) + 'Ψ',
    'Ψ' + ',O'.repeat(11) + 'Ψ',
  ];
  const terrace2 = [
    'Π'.repeat(38),
    'Ψ' + ';('.repeat(18) + 'Ψ',
    'Ψ' + ',O'.repeat(18) + 'Ψ',
    'Ψ' + ';('.repeat(18) + 'Ψ',
    'h' + 'ij'.repeat(18) + 'h',
    'Π'.repeat(38),
    'Ψ' + ',O'.repeat(18) + 'Ψ',
    'Ψ' + ';('.repeat(18) + 'Ψ',
    'Ψ' + ',O'.repeat(18) + 'Ψ',
    'Π'.repeat(38),
  ];
  // the entrance (front): a lit transom over a dark door; the service gate (back): two dark posts, no door
  const transom = 'Ψ' + ','.repeat(23) + (back ? ','.repeat(6) : 'OOOOOO') + ','.repeat(23) + 'Ψ';
  const door = back
    ? 'Π' + ']'.repeat(23) + 'a' + ']'.repeat(4) + 'a' + ']'.repeat(23) + 'Π'
    : 'Π' + ']'.repeat(24) + 'aaaaaa' + ']'.repeat(22) + 'Π';
  const plinth = [
    'Π'.repeat(54),
    'Π' + '{'.repeat(52) + 'Π',
    'Ψ' + ','.repeat(52) + 'Ψ',
    'Ψ' + ';'.repeat(52) + 'Ψ',
    'Ψ' + ','.repeat(52) + 'Ψ',
    'Π' + ']'.repeat(52) + 'Π',
    'Π' + '{'.repeat(52) + 'Π',
    'Ψ' + ',O'.repeat(26) + 'Ψ',
    'Ψ' + ';('.repeat(26) + 'Ψ',
    'Ψ' + ',O'.repeat(26) + 'Ψ',
    'Π' + ']'.repeat(52) + 'Π',
    'Π' + '{'.repeat(52) + 'Π',
    'Ψ' + ';'.repeat(52) + 'Ψ',
    transom,
    door,
    'Π' + ']'.repeat(52) + 'Π',
    'Π'.repeat(54),
  ];
  const spire = [
    centre(AW, 1, 'Θ'),
    centre(AW, 3, 'ΘΘΘ'),
    centre(AW, 4, 'ΘΘΘΘ'),
    centre(AW, 4, 'ΘMMΘ'),
    centre(AW, 4, 'ΘMMΘ'),
    centre(AW, 6, 'ΘΘΘΘΘΘ'),
  ];
  return [
    ...spire,
    ...towerRows.map((r) => centre(AW, 12, r)),
    ...terrace1.map((r) => centre(AW, 24, r)),
    ...terrace2.map((r) => centre(AW, 38, r)),
    ...plinth.map((r) => centre(AW, 54, r)),
  ];
}

// ============================================ the sprites ============================================

/** A home sprite: the hand-drawn body with its face and cast. `gate` puts the planted gate on the back (houses, rowhouses). */
const home = (body: string[], back: boolean, gate = false, doorAt?: number): SpriteDef => housing(stampFoot(body, back, gate, doorAt));

export const CLOSE_HOUSING_SPRITES: SpriteSheet = {
  // hut, band a (a 6-row wall: see the header)
  'lot.hut.a.0.front': home([...HUT_ROOF_0, ...hutWall(TIMBER), BASE_11], false),
  'lot.hut.a.0.back': home([...HUT_ROOF_0, ...hutWall(TIMBER), BASE_11], true),
  'lot.hut.a.1.front': home([...HUT_ROOF_1, ...hutWall(TIMBER_L), BASE_11], false),
  'lot.hut.a.1.back': home([...HUT_ROOF_1, ...hutWall(TIMBER_L), BASE_11], true),

  // house, band a: thatch (v0), timber shingle (v1), dark thatch (v2)
  'lot.house.a.0.front': home(house(THATCH, TIMBER), false),
  'lot.house.a.0.back': home(house(THATCH, TIMBER), true, true),
  'lot.house.a.1.front': home(house(TIMBER_R, TIMBER_L), false),
  'lot.house.a.1.back': home(house(TIMBER_R, TIMBER_L), true, true),
  'lot.house.a.2.front': home(house(THATCH, TIMBER_D), false),
  'lot.house.a.2.back': home(house(THATCH, TIMBER_D), true, true),

  // house, band b: stone with tile (v0), brick with tile (v1), stone with a chimney (v2)
  'lot.house.b.0.front': home(house(TILE_R, STONE), false),
  'lot.house.b.0.back': home(house(TILE_R, STONE), true, true),
  'lot.house.b.1.front': home(house(TILE_R, BRICK), false),
  'lot.house.b.1.back': home(house(TILE_R, BRICK), true, true),
  'lot.house.b.2.front': home(house(TILE_R, STONE, true), false),
  'lot.house.b.2.back': home(house(TILE_R, STONE, true), true, true),

  // house, band c: brick with slate (v0), concrete with slate (v1), brick with a chimney (v2)
  'lot.house.c.0.front': home(house(SLATE_R, BRICK), false),
  'lot.house.c.0.back': home(house(SLATE_R, BRICK), true, true),
  'lot.house.c.1.front': home(house(SLATE_R, CONC), false),
  'lot.house.c.1.back': home(house(SLATE_R, CONC), true, true),
  'lot.house.c.2.front': home(house(SLATE_R, BRICK, true), false),
  'lot.house.c.2.back': home(house(SLATE_R, BRICK, true), true, true),

  // house, band d: glass with a planted roof (v0), concrete with a planted roof (v1), glass with slate (v2)
  'lot.house.d.0.front': home(house(PLANT_R, GLASS), false),
  'lot.house.d.0.back': home(house(PLANT_R, GLASS), true, true),
  'lot.house.d.1.front': home(house(PLANT_R, CONC), false),
  'lot.house.d.1.back': home(house(PLANT_R, CONC), true, true),
  'lot.house.d.2.front': home(house(SLATE_R, GLASS), false),
  'lot.house.d.2.back': home(house(SLATE_R, GLASS), true, true),

  // rowhouse, band a: timber (v0), timber with a thatch roof (v1)
  'lot.rowhouse.a.0.front': home(rowhouse(TIMBER_R, TIMBER), false, false, 1),
  'lot.rowhouse.a.0.back': home(rowhouse(TIMBER_R, TIMBER), true, true),
  'lot.rowhouse.a.1.front': home(rowhouse(THATCH, TIMBER_L), false, false, 1),
  'lot.rowhouse.a.1.back': home(rowhouse(THATCH, TIMBER_L), true, true),
  // rowhouse, band b: stone with tile (v0), brick with tile (v1)
  'lot.rowhouse.b.0.front': home(rowhouse(TILE_R, STONE, true), false, false, 1),
  'lot.rowhouse.b.0.back': home(rowhouse(TILE_R, STONE, true), true, true),
  'lot.rowhouse.b.1.front': home(rowhouse(TILE_R, BRICK, true), false, false, 1),
  'lot.rowhouse.b.1.back': home(rowhouse(TILE_R, BRICK, true), true, true),
  // rowhouse, band c: brick with slate (v0), concrete with slate (v1)
  'lot.rowhouse.c.0.front': home(rowhouse(SLATE_R, BRICK, true), false, false, 1),
  'lot.rowhouse.c.0.back': home(rowhouse(SLATE_R, BRICK, true), true, true),
  'lot.rowhouse.c.1.front': home(rowhouse(SLATE_R, CONC, true), false, false, 1),
  'lot.rowhouse.c.1.back': home(rowhouse(SLATE_R, CONC, true), true, true),
  // rowhouse, band d: glass with a planted roof (v0), concrete with a planted roof (v1)
  'lot.rowhouse.d.0.front': home(rowhouse(PLANT_R, GLASS), false, false, 1),
  'lot.rowhouse.d.0.back': home(rowhouse(PLANT_R, GLASS), true, true),
  'lot.rowhouse.d.1.front': home(rowhouse(PLANT_R, CONC), false, false, 1),
  'lot.rowhouse.d.1.back': home(rowhouse(PLANT_R, CONC), true, true),

  // apartment, bands a to d (two variants each)
  'lot.apartment.a.0.front': home(apartment(APT_A), false),
  'lot.apartment.a.0.back': home(apartment(APT_A), true),
  'lot.apartment.a.1.front': home(apartment({ ...APT_A, mt: TIMBER_L }), false),
  'lot.apartment.a.1.back': home(apartment({ ...APT_A, mt: TIMBER_L }), true),
  'lot.apartment.b.0.front': home(apartment(APT_B), false),
  'lot.apartment.b.0.back': home(apartment(APT_B), true),
  'lot.apartment.b.1.front': home(apartment(APT_BB), false),
  'lot.apartment.b.1.back': home(apartment(APT_BB), true),
  'lot.apartment.c.0.front': home(apartment(APT_C), false),
  'lot.apartment.c.0.back': home(apartment(APT_C), true),
  'lot.apartment.c.1.front': home(apartment(APT_CB), false),
  'lot.apartment.c.1.back': home(apartment(APT_CB), true),
  'lot.apartment.d.0.front': home(apartment(APT_D), false),
  'lot.apartment.d.0.back': home(apartment(APT_D), true),
  'lot.apartment.d.1.front': home(apartment(APT_DP), false),
  'lot.apartment.d.1.back': home(apartment(APT_DP), true),

  // tower, one per band
  'lot.tower.a.0.front': home(tower(TOWER_A), false),
  'lot.tower.a.0.back': home(tower(TOWER_A), true),
  'lot.tower.b.0.front': home(tower(TOWER_B), false),
  'lot.tower.b.0.back': home(tower(TOWER_B), true),
  'lot.tower.c.0.front': home(tower(TOWER_C), false),
  'lot.tower.c.0.back': home(tower(TOWER_C), true),
  'lot.tower.d.0.front': home(tower(TOWER_D), false),
  'lot.tower.d.0.back': home(tower(TOWER_D), true),

  // the arcology (2 tiles, 64 x 64 + 16)
  'bld32.ARCOLOGY.7.front': housing(arcology(false)),
  'bld32.ARCOLOGY.7.back': housing(arcology(true)),
};
