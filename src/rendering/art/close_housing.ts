/**
 * Close-zoom housing art (art part 1, slice 1): hand-drawn grids for the home lots and the arcology.
 *
 * Keys: lot.<kind>.<band>.<v>.<front|back> (the homes city_lots generates) and bld32.ARCOLOGY.7.<front|back>.
 * Each body is drawn by hand. The 2 px hard shadow (SHADOW_KEY, style bible §2) is the body's own cast down-right, added
 * by `housing`; closeArt.ts lints it. A body's rows must share one width (`cast` throws otherwise).
 *
 * Materials (palette.ts), outline first: timber a b c d e; thatch Φ & * +; stone Σ s t u; tile Ξ # % ^; brick Γ = < >;
 * concrete Π [ ] { }; glass Ψ ( ) , ;; slate Θ _ ~ @; planted h i j k. Lit windows O, chimney Γ, team accent T.
 * Bands (cityBlocks.ts): a = timber and thatch; b = stone, brick and tile; c = brick, concrete and glass; d = glass,
 * concrete, slate and planted roofs. Light comes from the top left. Roofs are ¾ top-down: a ridge, a sloping roof plane
 * and an outlined eave, so the roof plane shows.
 *
 * Houses (10 px wide) and rowhouses (8 px wide, a terraced front) are one 10-row storey under a full-width pitched roof.
 * Their silhouettes are wide enough to read as a house, not a capsule (the rulings of 2026-12-15).
 * Apartments and towers keep the storeys they already had. A hut keeps a 6-row wall (its typical lot is 14 px tall).
 *
 * Faces (`stampFoot`, one rule for every home): the front has a dark door (outline key `a`, two wide, four on a tower) under a
 * lit transom (`O`). The back has no door: two dark posts on the foot wall, and on houses and rowhouses a planted gate
 * (`j`) between them. Nothing is mirrored.
 */
import { S, type SpriteSheet, type SpriteDef } from './types';
import { SHADOW_KEY } from './palette';

/** The hard 2 px cast: each body cell casts to the body shifted (2, 2), drawn in SHADOW_KEY where the body is not. */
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

/** One housing sprite: the hand-drawn body plus its cast. */
function housing(body: string[]): SpriteDef {
  return S(cast(body));
}

/** Replace `n` cells of `row` from `at` with `ch`. */
function paint(row: string, at: number, n: number, ch: string): string {
  return row.slice(0, at) + ch.repeat(n) + row.slice(at + n);
}

/**
 * The face of a home, applied to the foot of its body: the last two wall rows (above the plinth row, which ends the body)
 * and the transom row above them. Front: a dark door under a lit transom. Back: two dark posts on the foot, and with
 * `gate`, a planted gate between them.
 */
function stampFoot(body: string[], back: boolean, gate: boolean, doorAt?: number): string[] {
  const n = body.length, W = body[0].length;
  const out = [...body];
  if (back) {
    for (const y of [n - 3, n - 2]) {
      if (gate) out[y] = paint(out[y], 2, W - 4, 'j');
      out[y] = paint(paint(out[y], 1, 1, 'a'), W - 2, 1, 'a');
    }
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

// ============================================ hut (band a), 11 px wide ============================================
// Thatch dome over a 6-row timber wall (kept short: see the header). Variant 1 has a lighter roof and a pale plaster wall.

const HUT_ROOF_0 = ['...ΦΦΦΦΦ...', '..Φ++*&&Φ..', '.Φ++**&&&Φ.', 'Φ+++***&&&Φ', 'Φ&&&&&&&&&Φ'];
const HUT_ROOF_1 = ['...ΦΦΦΦΦ...', '..Φ**&&&Φ..', '.Φ**&&&&&Φ.', 'Φ**&&&&&&&Φ', 'Φ&&&&&&&&&Φ'];
const HUT_WALL_0 = ['addcccccbba', 'addcccccbba', 'adOOccccbba', 'adOOccccbba', 'addcccccbba', 'addcccccbba'];
const HUT_WALL_1 = ['aeedddddcca', 'aeedddddcca', 'aeOOddddcca', 'aeOOddddcca', 'aeedddddcca', 'aeedddddcca'];
const BASE_11 = 'aaaaaaaaaaa';

// ============================================ house (10 px wide) and rowhouse (8 px wide) ============================================

/** A wall material: outline edge `e`, mid `m`, lit window `win`. */
interface Mat { e: string; m: string; win: string }
const TIMBER: Mat = { e: 'a', m: 'c', win: 'O' };
const TIMBER_L: Mat = { e: 'a', m: 'e', win: 'O' };
const TIMBER_D: Mat = { e: 'a', m: 'b', win: 'O' };
const STONE: Mat = { e: 'Σ', m: 't', win: 'O' };
const BRICK: Mat = { e: 'Γ', m: '>', win: 'O' };
const CONC: Mat = { e: 'Π', m: ']', win: 'O' };
const GLASS: Mat = { e: 'Ψ', m: ',', win: 'O' };

/** A roof: outline `o` for the ridge and the eave, mid `m` for the roof plane. */
interface Roof { o: string; m: string }
const THATCH: Roof = { o: 'Φ', m: '&' };
const TIMBER_R: Roof = { o: 'a', m: 'd' };
const TILE_R: Roof = { o: 'Ξ', m: '%' };
const SLATE_R: Roof = { o: 'Θ', m: '@' };
const PLANT_R: Roof = { o: 'h', m: 'k' };

/**
 * A pitched roof, three rows: a four-cell ridge, the roof plane under it (outlined at its sides, so no mid cell is an
 * edge), and the outlined eave across the full width. The chimney stands on the ridge's right shoulder.
 */
function pitched(r: Roof, W: number, chimney: boolean, chimneyCol = W - 2): string[] {
  const top = centre(W, 4, r.o.repeat(4)).split('');
  if (chimney) top[chimneyCol] = 'Γ';
  return [top.join(''), centre(W, 8, r.o.repeat(2) + r.m.repeat(4) + r.o.repeat(2)), r.o.repeat(W)];
}

/** One storey of W cells: a plain wall, a lit row, seven plain rows and the plinth. `a` is the lit window's column. */
function storey(mt: Mat, W: number, a: number): string[] {
  const plain = mt.e + mt.m.repeat(W - 2) + mt.e;
  const lit = mt.e + mt.m.repeat(a) + mt.win.repeat(2) + mt.m.repeat(W - 4 - a) + mt.e;
  return [plain, lit, plain, plain, plain, plain, plain, plain, plain, mt.e.repeat(W)];
}

/** A house: a 3-row pitched roof over one 10-row storey. */
function house(r: Roof, mt: Mat, chimney = false): string[] {
  return [...pitched(r, 10, chimney), ...storey(mt, 10, 2)];
}

/** A rowhouse: a 3-row pitched roof over one 10-row storey, 8 wide. The chimney stands on the party wall (the last column). */
function rowhouse(r: Roof, mt: Mat, chimney = false): string[] {
  return [...pitched(r, 8, chimney, 7), ...storey(mt, 8, 1)];
}

// ============================================ apartment (8 px wide), 22 rows: a 2-row cap, two 10-row storeys ============================================

interface Apt { cap: string[]; W: string; WIN: string; FLOOR: string; BASE: string }
const APT_A: Apt = { cap: ['aaaaaaaa', 'acccccca'], W: 'addcccba', WIN: 'adOOccba', FLOOR: 'aaaaaaaa', BASE: 'aaaaaaaa' };
const APT_B: Apt = { cap: ['ΣΣΣΣΣΣΣΣ', 'ΣuuuuuuΣ'], W: 'ΣstttuuΣ', WIN: 'ΣsaatuaΣ', FLOOR: 'ΣΣΣΣΣΣΣΣ', BASE: 'ΣΣΣΣΣΣΣΣ' };
const APT_BB: Apt = { cap: ['ΞΞΞΞΞΞΞΞ', 'Ξ%%%%%%Ξ'], W: 'Γ>><<<=Γ', WIN: 'Γ>OO<<=Γ', FLOOR: 'ΓΓΓΓΓΓΓΓ', BASE: 'ΓΓΓΓΓΓΓΓ' };
const APT_C: Apt = { cap: ['ΠΠΠΠΠΠΠΠ', 'Π}}}}}}Π'], W: 'Π{]]][[Π', WIN: 'Π{,;,;[Π', FLOOR: 'ΠΠΠΠΠΠΠΠ', BASE: 'ΠΠΠΠΠΠΠΠ' };
const APT_CB: Apt = { cap: ['ΘΘΘΘΘΘΘΘ', 'Θ@~~~~@Θ'], W: 'Γ>><<<=Γ', WIN: 'Γ>,;<<=Γ', FLOOR: 'ΓΓΓΓΓΓΓΓ', BASE: 'ΓΓΓΓΓΓΓΓ' };
const APT_D: Apt = { cap: ['hhhhhhhh', 'hkiiiijh'], W: 'Ψ,(()),Ψ', WIN: 'Ψ,;;;;,Ψ', FLOOR: 'hijjijjh', BASE: 'ΨΨΨΨΨΨΨΨ' };
const APT_DP: Apt = { cap: ['hhhhhhhh', 'hkiiiijh'], W: 'Π{]]]][Π', WIN: 'Π{,;]][Π', FLOOR: 'hijjijjh', BASE: 'ΠΠΠΠΠΠΠΠ' };

/** An apartment: a cap, a storey, then a second storey ending in the plinth. */
function apartment(a: Apt): string[] {
  const storey = [a.W, a.WIN, a.W, a.WIN, a.W, a.FLOOR, a.W, a.WIN, a.W, a.FLOOR];
  const top = [a.W, a.WIN, a.W, a.WIN, a.W, a.FLOOR, a.W, a.WIN, a.W, a.BASE];
  return [...a.cap, ...storey, ...top];
}

// ============================================ tower (22 px wide), 42 rows: a 2-row cap, three 10-row storeys, a 10-row top ============================================

interface Tower { cap: string[]; W: string; WIN: string; FLOOR: string; BASE: string }
const TOWER_A: Tower = {
  cap: ['a'.repeat(22), 'a' + 'c'.repeat(20) + 'a'],
  W: 'a' + 'dd' + 'c'.repeat(16) + 'bb' + 'a',
  WIN: 'a' + 'dd' + 'OO' + 'c'.repeat(6) + 'OO' + 'c'.repeat(6) + 'bb' + 'a',
  FLOOR: 'a'.repeat(22),
  BASE: 'a'.repeat(22),
};
const TOWER_B: Tower = {
  cap: ['ΣΣ.'.repeat(7) + 'Σ', 'Σ'.repeat(22)],
  W: 'Σ' + 'ss' + 't'.repeat(16) + 'uu' + 'Σ',
  WIN: 'Σ' + 'ss' + 'tt' + 'aa' + 'ttt' + 'aa' + 'ttt' + 'aa' + 'tttt' + 'Σ',
  FLOOR: 'Σ'.repeat(22),
  BASE: 'Σ'.repeat(22),
};
const TOWER_C: Tower = {
  cap: ['Π'.repeat(22), 'Π' + '}'.repeat(20) + 'Π'],
  W: 'Π' + ']'.repeat(10) + '['.repeat(10) + 'Π',
  WIN: 'Π' + ',;'.repeat(9) + ',,' + 'Π',
  FLOOR: 'Π'.repeat(22),
  BASE: 'Π'.repeat(22),
};
const TOWER_D: Tower = {
  cap: ['Ψ'.repeat(22), 'Ψ' + ','.repeat(9) + 'GG' + ','.repeat(9) + 'Ψ'],
  W: 'Ψ' + ','.repeat(10) + ';'.repeat(10) + 'Ψ',
  WIN: 'Ψ' + '(;'.repeat(9) + '(;' + 'Ψ',
  FLOOR: 'Π'.repeat(22),
  BASE: 'Π'.repeat(22),
};

/** A tower: a cap, three storeys, then the top storey ending in the plinth. */
function tower(t: Tower): string[] {
  const storey = [t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, t.W, t.FLOOR];
  const top = [t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, t.W, t.BASE];
  return [...t.cap, ...storey, ...storey, ...storey, ...top];
}

// ============================================ the arcology (60 px wide, 63 rows) ============================================
// A spire over a glass tower, two planted terraces and a concrete plinth. The front has a dark entrance with a lit transom;
// the back has a service gate: two dark posts and no door.

function arcology(back: boolean): string[] {
  const towerRows: string[] = ['Ψ'.repeat(14)];
  for (let k = 0; k < 4; k++) towerRows.push('Ψ' + ';('.repeat(6) + 'Ψ', 'Ψ' + ',O'.repeat(6) + 'Ψ', 'Ψ' + ';('.repeat(6) + 'Ψ', 'Ψ' + ',O'.repeat(6) + 'Ψ', 'Π'.repeat(14));
  towerRows.push('Ψ'.repeat(14));
  const terrace1 = [
    'Π'.repeat(26),
    'Ψ' + ';('.repeat(12) + 'Ψ',
    'Ψ' + ',O'.repeat(12) + 'Ψ',
    'Ψ' + ';('.repeat(12) + 'Ψ',
    'h' + 'ij'.repeat(12) + 'h',
    'Π'.repeat(26),
    'Ψ' + ';('.repeat(12) + 'Ψ',
    'Ψ' + ',O'.repeat(12) + 'Ψ',
  ];
  const terrace2 = [
    'Π'.repeat(40),
    'Ψ' + ';('.repeat(19) + 'Ψ',
    'Ψ' + ',O'.repeat(19) + 'Ψ',
    'Ψ' + ';('.repeat(19) + 'Ψ',
    'h' + 'ij'.repeat(19) + 'h',
    'Π'.repeat(40),
    'Ψ' + ',O'.repeat(19) + 'Ψ',
    'Ψ' + ';('.repeat(19) + 'Ψ',
    'Ψ' + ',O'.repeat(19) + 'Ψ',
    'Π'.repeat(40),
  ];
  // the entrance (front): a lit transom over a dark door; the service gate (back): two dark posts, no door
  const transom = 'Ψ' + ','.repeat(25) + (back ? ','.repeat(6) : 'OOOOOO') + ','.repeat(23) + 'Ψ';
  const door = back
    ? 'Π' + ']'.repeat(24) + 'a' + ']'.repeat(4) + 'a' + ']'.repeat(24) + 'Π'
    : 'Π' + ']'.repeat(25) + 'aaaaaa' + ']'.repeat(23) + 'Π';
  const plinth = [
    'Π'.repeat(56),
    'Π' + '{'.repeat(54) + 'Π',
    'Ψ' + ','.repeat(54) + 'Ψ',
    'Ψ' + ';'.repeat(54) + 'Ψ',
    'Ψ' + ','.repeat(54) + 'Ψ',
    'Π' + ']'.repeat(54) + 'Π',
    'Π' + '{'.repeat(54) + 'Π',
    'Ψ' + ',O'.repeat(27) + 'Ψ',
    'Ψ' + ';('.repeat(27) + 'Ψ',
    'Ψ' + ',O'.repeat(27) + 'Ψ',
    'Π' + ']'.repeat(54) + 'Π',
    'Π' + '{'.repeat(54) + 'Π',
    'Ψ' + ';'.repeat(54) + 'Ψ',
    transom,
    door,
    'Π' + ']'.repeat(54) + 'Π',
    'Π'.repeat(56),
  ];
  const spire = [
    centre(60, 1, 'Θ'),
    centre(60, 3, 'ΘΘΘ'),
    centre(60, 4, 'ΘΘΘΘ'),
    centre(60, 4, 'ΘMMΘ'),
    centre(60, 4, 'ΘMMΘ'),
    centre(60, 6, 'ΘΘΘΘΘΘ'),
  ];
  return [
    ...spire,
    ...towerRows.map((r) => centre(60, 14, r)),
    ...terrace1.map((r) => centre(60, 26, r)),
    ...terrace2.map((r) => centre(60, 40, r)),
    ...plinth.map((r) => centre(60, 56, r)),
  ];
}

// ============================================ the sprites ============================================

/** A home sprite: the hand-drawn body with its face and cast. `gate` puts the planted gate on the back (houses, rowhouses). */
const home = (body: string[], back: boolean, gate = false, doorAt?: number): SpriteDef => housing(stampFoot(body, back, gate, doorAt));

export const CLOSE_HOUSING_SPRITES: SpriteSheet = {
  // hut, band a (a 6-row wall: see the header)
  'lot.hut.a.0.front': home([...HUT_ROOF_0, ...HUT_WALL_0, BASE_11], false),
  'lot.hut.a.0.back': home([...HUT_ROOF_0, ...HUT_WALL_0, BASE_11], true),
  'lot.hut.a.1.front': home([...HUT_ROOF_1, ...HUT_WALL_1, BASE_11], false),
  'lot.hut.a.1.back': home([...HUT_ROOF_1, ...HUT_WALL_1, BASE_11], true),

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
  'lot.apartment.a.1.front': home(apartment({ ...APT_A, W: 'aeeddcca', WIN: 'aeOOdcca' }), false),
  'lot.apartment.a.1.back': home(apartment({ ...APT_A, W: 'aeeddcca', WIN: 'aeOOdcca' }), true),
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
