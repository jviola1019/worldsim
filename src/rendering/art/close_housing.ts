/**
 * Close-zoom housing art (art part 1, slice 1): hand-drawn grids for the home lots and the arcology.
 *
 * Keys: lot.<kind>.<band>.<v>.<front|back> (the homes city_lots generates) and bld32.ARCOLOGY.7.<front|back>.
 * Each body is drawn by hand. The 2 px hard shadow (SHADOW_KEY, style bible §2) is the body's own cast down-right, added
 * by `housing`; closeArt.ts lints it. A body's rows must share one width (`cast` throws otherwise).
 *
 * Materials (palette.ts), outline first: timber a b c d e; thatch Φ & * +; stone Σ s t u; tile Ξ # % ^; brick Γ = < >;
 * concrete Π [ ] { }; glass Ψ ( ) , ;; slate Θ _ ~ @; planted h i j k. Lit windows O, team accent T.
 * Bands (cityBlocks.ts): a = timber and thatch; b = stone, brick and tile; c = brick, concrete and glass; d = glass,
 * concrete, slate and planted roofs. Light comes from the top left. Roofs are ¾ top-down.
 *
 * Faces (`stampFoot`, one rule for every home): the front has a dark door (outline key `a`, two wide, four on a tower)
 * with a lit transom (`O`) above it; the back has no door, only two dark posts on the foot wall. Both facings differ in
 * the dark key, so they read apart at contact-sheet scale. Nothing is mirrored.
 *
 * Storeys: house, rowhouse, apartment and tower walls are 10 rows (the lot heights allow it). A hut keeps a 6-row wall
 * (its typical lot is 14 px tall and a hut that tall would read as a house). See the spec's correction.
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
 * and the transom row above them. Front: a dark door under a lit transom. Back: two dark posts on the foot.
 */
function stampFoot(body: string[], back: boolean): string[] {
  const n = body.length, W = body[0].length;
  const out = [...body];
  if (back) {
    for (const y of [n - 3, n - 2]) out[y] = paint(paint(out[y], 1, 1, 'a'), W - 2, 1, 'a');
  } else {
    const dw = W >= 16 ? 4 : 2, at = Math.floor((W - dw) / 2);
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

// ============================================ house (7 px wide), a gable roof over a 10-row wall ============================================

const GABLE_THATCH = ['..ΦΦΦ..', '.Φ+*&Φ.', 'Φ++*&&Φ', 'Φ+*&&&Φ', 'Φ&&&&&Φ'];
const GABLE_TIMBER = ['..aaa..', '.aedca.', 'aeeddca', 'aedddca', 'accccca'];
const GABLE_TILE = ['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^%##Ξ', 'Ξ^%##%Ξ', 'Ξ#####Ξ'];
const GABLE_SLATE = ['..ΘΘΘ..', '.Θ@~_Θ.', 'Θ@@~__Θ', 'Θ@~__~Θ', 'Θ_____Θ'];
const GABLE_PLANT = ['..hhh..', '.hkjih.', 'hkjjiih', 'hjjiiih', 'hiiiiih'];

// 7-wide walls by material: W = plain wall, WIN = lit window row, BASE = plinth
const TIMBER7 = { W: 'addccba', WIN: 'adOOcba', BASE: 'aaaaaaa' };
const STONE7 = { W: 'ΣsttuuΣ', WIN: 'ΣsaatuΣ', BASE: 'ΣΣΣΣΣΣΣ' };
const BRICK7 = { W: 'Γ>><<=Γ', WIN: 'Γ>OO<=Γ', BASE: 'ΓΓΓΓΓΓΓ' };
const CONC7 = { W: 'Π{]]][Π', WIN: 'Π{,;]]Π', BASE: 'ΠΠΠΠΠΠΠ' };
const GLASS7 = { W: 'Ψ,(;),Ψ', WIN: 'Ψ,;;;,Ψ', BASE: 'ΨΨΨΨΨΨΨ' };

/** A 7-wide house: a roof, then ten wall rows (the last is the plinth). */
function house7(roof: string[], m: { W: string; WIN: string; BASE: string }): string[] {
  return [...roof, m.W, m.WIN, m.W, m.W, m.W, m.W, m.W, m.W, m.W, m.BASE];
}

// ============================================ rowhouse (6 px wide), a 3-row roof over a 10-row wall ============================================

const ROW_ROOF_A = ['.aaaa.', '.aedca', 'aeddca'];
const ROW_ROOF_T = ['.ΦΦΦΦ.', '.Φ+*&Φ', 'Φ+*&&Φ'];
const ROW_ROOF_TILE = ['.ΞΞΞΞ.', '.Ξ^%#Ξ', 'Ξ#%%#Ξ'];
const ROW_ROOF_SLATE = ['.ΘΘΘΘ.', '.Θ@~_Θ', 'Θ@~__Θ'];
const ROW_ROOF_PLANT = ['..hh..', '.hkih.', 'hkjiih'];

const R_TIMBER = { W: 'addcca', WIN: 'aOOcca', BASE: 'aaaaaa' };
const R_TIMBER_L = { W: 'aeedca', WIN: 'aOOdca', BASE: 'aaaaaa' };
const R_STONE = { W: 'ΣttuuΣ', WIN: 'ΣaatuΣ', BASE: 'ΣΣΣΣΣΣ' };
const R_BRICK = { W: 'Γ>><=Γ', WIN: 'Γ>O<=Γ', BASE: 'ΓΓΓΓΓΓ' };
const R_CONC = { W: 'Π{]][Π', WIN: 'Π{,;]Π', BASE: 'ΠΠΠΠΠΠ' };
const R_GLASS = { W: 'Ψ,(;)Ψ', WIN: 'Ψ,;;,Ψ', BASE: 'ΨΨΨΨΨΨ' };

/** A 6-wide terrace: a roof, then ten wall rows (the last is the plinth). */
function row6(roof: string[], m: { W: string; WIN: string; BASE: string }): string[] {
  return [...roof, m.W, m.WIN, m.WIN, m.W, m.W, m.W, m.W, m.W, m.W, m.BASE];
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

/** A home sprite: the hand-drawn body with its face (front door or back posts) and cast. */
const home = (body: string[], back: boolean): SpriteDef => housing(stampFoot(body, back));

export const CLOSE_HOUSING_SPRITES: SpriteSheet = {
  // hut, band a (a 6-row wall: see the header)
  'lot.hut.a.0.front': home([...HUT_ROOF_0, ...HUT_WALL_0, BASE_11], false),
  'lot.hut.a.0.back': home([...HUT_ROOF_0, ...HUT_WALL_0, BASE_11], true),
  'lot.hut.a.1.front': home([...HUT_ROOF_1, ...HUT_WALL_1, BASE_11], false),
  'lot.hut.a.1.back': home([...HUT_ROOF_1, ...HUT_WALL_1, BASE_11], true),

  // house, band a: thatch (v0), timber shingle (v1), dark thatch (v2)
  'lot.house.a.0.front': home(house7(GABLE_THATCH, TIMBER7), false),
  'lot.house.a.0.back': home(house7(GABLE_THATCH, TIMBER7), true),
  'lot.house.a.1.front': home(house7(GABLE_TIMBER, { W: 'aeddcca', WIN: 'aeOOdca', BASE: 'aaaaaaa' }), false),
  'lot.house.a.1.back': home(house7(GABLE_TIMBER, { W: 'aeddcca', WIN: 'aeOOdca', BASE: 'aaaaaaa' }), true),
  'lot.house.a.2.front': home(house7(GABLE_THATCH, { W: 'accbbba', WIN: 'aOObbba', BASE: 'aaaaaaa' }), false),
  'lot.house.a.2.back': home(house7(GABLE_THATCH, { W: 'accbbba', WIN: 'aOObbba', BASE: 'aaaaaaa' }), true),

  // house, band b: stone with tile (v0), brick with tile (v1), stone with a red chimney (v2)
  'lot.house.b.0.front': home(house7(GABLE_TILE, STONE7), false),
  'lot.house.b.0.back': home(house7(GABLE_TILE, STONE7), true),
  'lot.house.b.1.front': home(house7(GABLE_TILE, BRICK7), false),
  'lot.house.b.1.back': home(house7(GABLE_TILE, BRICK7), true),
  'lot.house.b.2.front': home(house7(['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^m##Ξ', 'Ξ^%m#%Ξ', 'Ξ#####Ξ'], STONE7), false),
  'lot.house.b.2.back': home(house7(['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^m##Ξ', 'Ξ^%m#%Ξ', 'Ξ#####Ξ'], STONE7), true),

  // house, band c: brick with slate (v0), concrete with glass (v1), brick under a concrete parapet (v2)
  'lot.house.c.0.front': home(house7(GABLE_SLATE, BRICK7), false),
  'lot.house.c.0.back': home(house7(GABLE_SLATE, BRICK7), true),
  'lot.house.c.1.front': home(house7(GABLE_SLATE, CONC7), false),
  'lot.house.c.1.back': home(house7(GABLE_SLATE, CONC7), true),
  'lot.house.c.2.front': home(house7(['ΠΠΠΠΠΠΠ', 'Π}}}}}Π', 'Π}}}}}Π', 'Π{{{{{Π', 'ΠΠΠΠΠΠΠ'], BRICK7), false),
  'lot.house.c.2.back': home(house7(['ΠΠΠΠΠΠΠ', 'Π}}}}}Π', 'Π}}}}}Π', 'Π{{{{{Π', 'ΠΠΠΠΠΠΠ'], BRICK7), true),

  // house, band d: glass with a planted roof (v0), concrete with a planted roof (v1), slate with glass (v2)
  'lot.house.d.0.front': home(house7(GABLE_PLANT, GLASS7), false),
  'lot.house.d.0.back': home(house7(GABLE_PLANT, GLASS7), true),
  'lot.house.d.1.front': home(house7(GABLE_PLANT, CONC7), false),
  'lot.house.d.1.back': home(house7(GABLE_PLANT, CONC7), true),
  'lot.house.d.2.front': home(house7(GABLE_SLATE, GLASS7), false),
  'lot.house.d.2.back': home(house7(GABLE_SLATE, GLASS7), true),

  // rowhouse, band a: timber (v0), timber with a thatch roof (v1)
  'lot.rowhouse.a.0.front': home(row6(ROW_ROOF_A, R_TIMBER), false),
  'lot.rowhouse.a.0.back': home(row6(ROW_ROOF_A, R_TIMBER), true),
  'lot.rowhouse.a.1.front': home(row6(ROW_ROOF_T, R_TIMBER_L), false),
  'lot.rowhouse.a.1.back': home(row6(ROW_ROOF_T, R_TIMBER_L), true),
  // rowhouse, band b: stone with tile (v0), brick with tile (v1)
  'lot.rowhouse.b.0.front': home(row6(ROW_ROOF_TILE, R_STONE), false),
  'lot.rowhouse.b.0.back': home(row6(ROW_ROOF_TILE, R_STONE), true),
  'lot.rowhouse.b.1.front': home(row6(ROW_ROOF_TILE, R_BRICK), false),
  'lot.rowhouse.b.1.back': home(row6(ROW_ROOF_TILE, R_BRICK), true),
  // rowhouse, band c: brick with slate (v0), concrete with glass (v1)
  'lot.rowhouse.c.0.front': home(row6(ROW_ROOF_SLATE, R_BRICK), false),
  'lot.rowhouse.c.0.back': home(row6(ROW_ROOF_SLATE, R_BRICK), true),
  'lot.rowhouse.c.1.front': home(row6(ROW_ROOF_SLATE, R_CONC), false),
  'lot.rowhouse.c.1.back': home(row6(ROW_ROOF_SLATE, R_CONC), true),
  // rowhouse, band d: glass with a planted roof (v0), concrete with a planted roof (v1)
  'lot.rowhouse.d.0.front': home(row6(ROW_ROOF_PLANT, R_GLASS), false),
  'lot.rowhouse.d.0.back': home(row6(ROW_ROOF_PLANT, R_GLASS), true),
  'lot.rowhouse.d.1.front': home(row6(ROW_ROOF_PLANT, R_CONC), false),
  'lot.rowhouse.d.1.back': home(row6(ROW_ROOF_PLANT, R_CONC), true),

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
