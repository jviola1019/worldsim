/**
 * Close-zoom housing art (art part 1, slice 1): hand-drawn grids for the home lots and the arcology.
 *
 * Keys: lot.<kind>.<band>.<v>.<front|back> (the homes city_lots generates) and bld32.ARCOLOGY.7.<front|back>.
 * Each body is drawn by hand. The 2 px hard shadow (SHADOW_KEY, style bible §2) is the body's own cast down-right, added
 * by `housing`; closeArt.ts lints it. A body's rows must share one width (`cast` throws otherwise).
 *
 * Materials (palette.ts), outline first: timber a b c d e; thatch Φ & * +; stone Σ s t u; tile Ξ # % ^; brick Γ = < >;
 * concrete Π [ ] { }; glass Ψ ( ) , ;; slate Θ _ ~ @; planted h i j k. Lit windows O, doors a, gates c, team accent T.
 * Bands (cityBlocks.ts): a = timber and thatch; b = stone, brick and tile; c = brick, concrete and glass; d = glass,
 * concrete, slate and planted roofs. Light comes from the top left. Storeys are 10 rows or fewer. Roofs are ¾ top-down.
 * The front door is on the south face; the back is the same face with a side gate and no door. Nothing is mirrored.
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

/** Centre `s` (exactly `w` cells) in a `total`-wide body row. */
function centre(total: number, w: number, s: string): string {
  if (s.length !== w) throw new Error(`centre: '${s}' is ${s.length} cells, not ${w}`);
  const left = Math.floor((total - w) / 2);
  return '.'.repeat(left) + s + '.'.repeat(total - w - left);
}

// ============================================ hut (band a), 11 px wide ============================================
// Thatch dome over a 10-row timber wall. Variant 1 has a lighter roof and a pale plaster wall.

const HUT_ROOF_0 = ['...ΦΦΦΦΦ...', '..Φ++*&&Φ..', '.Φ++**&&&Φ.', 'Φ+++***&&&Φ', 'Φ&&&&&&&&&Φ'];
const HUT_ROOF_1 = ['...ΦΦΦΦΦ...', '..Φ**&&&Φ..', '.Φ**&&&&&Φ.', 'Φ**&&&&&&&Φ', 'Φ&&&&&&&&&Φ'];
const HUT_WALL_0 = ['addcccccbba', 'addcccccbba', 'adOOccccbba', 'adOOccccbba', 'addcccccbba', 'addcccccbba'];
const HUT_WALL_1 = ['aeedddddcca', 'aeedddddcca', 'aeOOddddcca', 'aeOOddddcca', 'aeedddddcca', 'aeedddddcca'];
const HUT_DOOR_0 = ['addcaaccbba', 'addcaaccbba', 'addcaaccbba'];
const HUT_DOOR_1 = ['aeedaaddcca', 'aeedaaddcca', 'aeedaaddcca'];
const HUT_GATE_0 = ['addccccadda', 'addccccadda', 'addccccadda'];
const HUT_GATE_1 = ['aeeddddadda', 'aeeddddadda', 'aeeddddadda'];
const BASE_11 = 'aaaaaaaaaaa';

// ============================================ house (7 px wide), a gable roof over a 9-row wall ============================================

const GABLE_THATCH = ['..ΦΦΦ..', '.Φ+*&Φ.', 'Φ++*&&Φ', 'Φ+*&&&Φ', 'Φ&&&&&Φ'];
const GABLE_TIMBER = ['..aaa..', '.aedca.', 'aeeddca', 'aedddca', 'accccca'];
const GABLE_TILE = ['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^%##Ξ', 'Ξ^%##%Ξ', 'Ξ#####Ξ'];
const GABLE_SLATE = ['..ΘΘΘ..', '.Θ@~_Θ.', 'Θ@@~__Θ', 'Θ@~__~Θ', 'Θ_____Θ'];
const GABLE_PLANT = ['..hhh..', '.hkjih.', 'hkjjiih', 'hjjiiih', 'hiiiiih'];

// 7-wide walls by material: W = plain wall, WIN = lit window row, DOOR, GATE (back), BASE
const TIMBER7 = { W: 'addccba', WIN: 'adOOcba', DOOR: 'adaacba', GATE: 'adcadda', BASE: 'aaaaaaa' };
const STONE7 = { W: 'ΣsttuuΣ', WIN: 'ΣsaatuΣ', DOOR: 'ΣsaauuΣ', GATE: 'ΣsacctΣ', BASE: 'ΣΣΣΣΣΣΣ' };
const BRICK7 = { W: 'Γ>><<=Γ', WIN: 'Γ>OO<=Γ', DOOR: 'Γ>aa<=Γ', GATE: 'Γ>cc<=Γ', BASE: 'ΓΓΓΓΓΓΓ' };
const CONC7 = { W: 'Π{]]][Π', WIN: 'Π{,;]]Π', DOOR: 'Π{]((]Π', GATE: 'Π{]cc]Π', BASE: 'ΠΠΠΠΠΠΠ' };
const GLASS7 = { W: 'Ψ,(;),Ψ', WIN: 'Ψ,;;;,Ψ', DOOR: 'Ψ,(MM,Ψ', GATE: 'Ψ,(ii,Ψ', BASE: 'ΨΨΨΨΨΨΨ' };

/** A 7-wide house: nine wall rows, with the door (front) or gate (back) at the foot. */
function house7(roof: string[], m: typeof TIMBER7, back: boolean): string[] {
  const foot = back ? m.GATE : m.DOOR;
  return [...roof, m.W, m.WIN, m.W, m.W, m.W, m.W, foot, foot, m.BASE];
}

// ============================================ rowhouse (6 px wide), a 3-row roof over a 9-row wall ============================================

const ROW_ROOF_A = ['.aaaa.', '.aedca', 'aeddca'];
const ROW_ROOF_T = ['.ΦΦΦΦ.', '.Φ+*&Φ', 'Φ+*&&Φ'];
const ROW_ROOF_TILE = ['.ΞΞΞΞ.', '.Ξ^%#Ξ', 'Ξ#%%#Ξ'];
const ROW_ROOF_SLATE = ['.ΘΘΘΘ.', '.Θ@~_Θ', 'Θ@~__Θ'];
const ROW_ROOF_PLANT = ['..hh..', '.hkih.', 'hkjiih'];

const R_TIMBER = { W: 'addcca', WIN: 'aOOcca', DOOR: 'adaaca', GATE: 'adcada', BASE: 'aaaaaa' };
const R_TIMBER_L = { W: 'aeedca', WIN: 'aOOdca', DOOR: 'aeaaca', GATE: 'aeedda', BASE: 'aaaaaa' };
const R_STONE = { W: 'ΣttuuΣ', WIN: 'ΣaatuΣ', DOOR: 'ΣsaauΣ', GATE: 'ΣsacuΣ', BASE: 'ΣΣΣΣΣΣ' };
const R_BRICK = { W: 'Γ>><=Γ', WIN: 'Γ>O<=Γ', DOOR: 'Γ>aa=Γ', GATE: 'Γ>cc=Γ', BASE: 'ΓΓΓΓΓΓ' };
const R_CONC = { W: 'Π{]][Π', WIN: 'Π{,;]Π', DOOR: 'Π{](]Π', GATE: 'Π{cc]Π', BASE: 'ΠΠΠΠΠΠ' };
const R_GLASS = { W: 'Ψ,(;)Ψ', WIN: 'Ψ,;;,Ψ', DOOR: 'Ψ(MM)Ψ', GATE: 'Ψ(ii)Ψ', BASE: 'ΨΨΨΨΨΨ' };
const R_CONC_PLANT = { W: 'Π{]][Π', WIN: 'Π{,;]Π', DOOR: 'Π{](]Π', GATE: 'Π{ii]Π', BASE: 'ΠΠΠΠΠΠ' };

/** A 6-wide terrace: nine wall rows, with the door (front) or gate (back) at the foot. */
function row6(roof: string[], m: typeof R_TIMBER, back: boolean): string[] {
  const foot = back ? m.GATE : m.DOOR;
  return [...roof, m.W, m.WIN, m.WIN, m.W, m.W, foot, foot, foot, m.BASE];
}

// ============================================ apartment (8 px wide), 22 rows: two storeys over a 2-row cap ============================================

interface Apt { cap: string[]; W: string; WIN: string; FLOOR: string; DOOR: string; GATE: string; BASE: string }
const APT_A: Apt = { cap: ['aaaaaaaa', 'acccccca'], W: 'addcccba', WIN: 'adOOccba', FLOOR: 'aaaaaaaa', DOOR: 'adaaccba', GATE: 'adccadda', BASE: 'aaaaaaaa' };
const APT_B: Apt = { cap: ['ΣΣΣΣΣΣΣΣ', 'ΣuuuuuuΣ'], W: 'ΣstttuuΣ', WIN: 'ΣsaatuaΣ', FLOOR: 'ΣΣΣΣΣΣΣΣ', DOOR: 'ΣstaauuΣ', GATE: 'ΣsacctuΣ', BASE: 'ΣΣΣΣΣΣΣΣ' };
const APT_BB: Apt = { cap: ['ΞΞΞΞΞΞΞΞ', 'Ξ%%%%%%Ξ'], W: 'Γ>><<<=Γ', WIN: 'Γ>OO<<=Γ', FLOOR: 'ΓΓΓΓΓΓΓΓ', DOOR: 'Γ>aa<<=Γ', GATE: 'Γ>cc<<=Γ', BASE: 'ΓΓΓΓΓΓΓΓ' };
const APT_C: Apt = { cap: ['ΠΠΠΠΠΠΠΠ', 'Π}}}}}}Π'], W: 'Π{]]][[Π', WIN: 'Π{,;,;[Π', FLOOR: 'ΠΠΠΠΠΠΠΠ', DOOR: 'Π{]((][Π', GATE: 'Π{]cc][Π', BASE: 'ΠΠΠΠΠΠΠΠ' };
const APT_CB: Apt = { cap: ['ΘΘΘΘΘΘΘΘ', 'Θ@~~~~@Θ'], W: 'Γ>><<<=Γ', WIN: 'Γ>,;<<=Γ', FLOOR: 'ΓΓΓΓΓΓΓΓ', DOOR: 'Γ>aa<<=Γ', GATE: 'Γ>cc<<=Γ', BASE: 'ΓΓΓΓΓΓΓΓ' };
const APT_D: Apt = { cap: ['hhhhhhhh', 'hkiiiijh'], W: 'Ψ,(()),Ψ', WIN: 'Ψ,;;;;,Ψ', FLOOR: 'hijjijjh', DOOR: 'Ψ,(MM),Ψ', GATE: 'Ψ,(ii),Ψ', BASE: 'ΨΨΨΨΨΨΨΨ' };
const APT_DP: Apt = { cap: ['hhhhhhhh', 'hkiiiijh'], W: 'Π{]]]][Π', WIN: 'Π{,;]][Π', FLOOR: 'hijjijjh', DOOR: 'Π{]((][Π', GATE: 'Π{]ii][Π', BASE: 'ΠΠΠΠΠΠΠΠ' };

/** An apartment: a storey, then a second storey ending in the door (front) or gate (back) and the plinth. */
function apartment(a: Apt, back: boolean): string[] {
  const storey = [a.W, a.WIN, a.W, a.WIN, a.W, a.FLOOR, a.W, a.WIN, a.W, a.FLOOR];
  const foot = back ? a.GATE : a.DOOR;
  const top = [a.W, a.WIN, a.W, a.WIN, a.W, a.FLOOR, a.W, a.WIN, foot, a.BASE];
  return [...a.cap, ...storey, ...top];
}

// ============================================ tower (22 px wide), 34 rows: a cap, three 8-row storeys, the door ============================================

interface Tower { cap: string[]; W: string; WIN: string; FLOOR: string; DOOR: string; GATE: string; BASE: string }
const TOWER_A: Tower = {
  cap: ['a'.repeat(22), 'a' + 'c'.repeat(20) + 'a'],
  W: 'a' + 'dd' + 'c'.repeat(16) + 'bb' + 'a',
  WIN: 'a' + 'dd' + 'OO' + 'c'.repeat(6) + 'OO' + 'c'.repeat(6) + 'bb' + 'a',
  FLOOR: 'a'.repeat(22),
  DOOR: 'a' + 'dd' + 'c'.repeat(7) + 'aa' + 'c'.repeat(7) + 'bb' + 'a',
  GATE: 'a' + 'dd' + 'c'.repeat(7) + 'a' + 'dd' + 'c'.repeat(6) + 'bb' + 'a',
  BASE: 'a'.repeat(22),
};
const TOWER_B: Tower = {
  cap: ['ΣΣ.'.repeat(7) + 'Σ', 'Σ'.repeat(22)],
  W: 'Σ' + 'ss' + 't'.repeat(16) + 'uu' + 'Σ',
  WIN: 'Σ' + 'ss' + 'tt' + 'aa' + 'ttt' + 'aa' + 'ttt' + 'aa' + 'tttt' + 'Σ',
  FLOOR: 'Σ'.repeat(22),
  DOOR: 'Σ' + 's'.repeat(9) + 'aa' + 's'.repeat(9) + 'Σ',
  GATE: 'Σ' + 's'.repeat(8) + 'cccc' + 's'.repeat(8) + 'Σ',
  BASE: 'Σ'.repeat(22),
};
const TOWER_C: Tower = {
  cap: ['Π'.repeat(22), 'Π' + '}'.repeat(20) + 'Π'],
  W: 'Π' + ']'.repeat(10) + '['.repeat(10) + 'Π',
  WIN: 'Π' + ',;'.repeat(9) + ',,' + 'Π',
  FLOOR: 'Π'.repeat(22),
  DOOR: 'Π' + ']'.repeat(9) + '((' + ']'.repeat(9) + 'Π',
  GATE: 'Π' + ']'.repeat(9) + 'cc' + ']'.repeat(9) + 'Π',
  BASE: 'Π'.repeat(22),
};
const TOWER_D: Tower = {
  cap: ['Ψ'.repeat(22), 'Ψ' + ','.repeat(9) + 'GG' + ','.repeat(9) + 'Ψ'],
  W: 'Ψ' + ','.repeat(10) + ';'.repeat(10) + 'Ψ',
  WIN: 'Ψ' + '(;'.repeat(9) + '(;' + 'Ψ',
  FLOOR: 'Π'.repeat(22),
  DOOR: 'Ψ' + ';'.repeat(9) + 'MM' + ';'.repeat(9) + 'Ψ',
  GATE: 'Ψ' + ';'.repeat(9) + 'ii' + ';'.repeat(9) + 'Ψ',
  BASE: 'Π'.repeat(22),
};

/** A tower: three full storeys, then the last storey ends in the door (front) or gate (back) and the plinth. */
function tower(t: Tower, back: boolean): string[] {
  const storey = [t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, t.W, t.FLOOR];
  const foot = back ? t.GATE : t.DOOR;
  const top = [t.W, t.WIN, t.W, t.WIN, t.W, t.WIN, foot, t.BASE];
  return [...t.cap, ...storey, ...storey, ...storey, ...top];
}

// ============================================ the arcology (60 px wide, 63 rows) ============================================
// A spire over a glass tower, two planted terraces and a concrete plinth. The entrance is on the south face (front);
// the back has a service gate.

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
  const door = 'Π' + ']'.repeat(25) + (back ? 'cccccc' : 'aaaaaa') + ']'.repeat(23) + 'Π';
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
    'Ψ' + ','.repeat(54) + 'Ψ',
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

export const CLOSE_HOUSING_SPRITES: SpriteSheet = {
  // hut, band a
  'lot.hut.a.0.front': housing([...HUT_ROOF_0, ...HUT_WALL_0, ...HUT_DOOR_0, BASE_11]),
  'lot.hut.a.0.back': housing([...HUT_ROOF_0, ...HUT_WALL_0, ...HUT_GATE_0, BASE_11]),
  'lot.hut.a.1.front': housing([...HUT_ROOF_1, ...HUT_WALL_1, ...HUT_DOOR_1, BASE_11]),
  'lot.hut.a.1.back': housing([...HUT_ROOF_1, ...HUT_WALL_1, ...HUT_GATE_1, BASE_11]),

  // house, band a: thatch (v0), timber shingle (v1), dark thatch (v2)
  'lot.house.a.0.front': housing(house7(GABLE_THATCH, TIMBER7, false)),
  'lot.house.a.0.back': housing(house7(GABLE_THATCH, TIMBER7, true)),
  'lot.house.a.1.front': housing(house7(GABLE_TIMBER, { ...TIMBER7, W: 'aeddcca', WIN: 'aeOOdca', DOOR: 'aeaadca', GATE: 'aedadda', BASE: 'aaaaaaa' }, false)),
  'lot.house.a.1.back': housing(house7(GABLE_TIMBER, { ...TIMBER7, W: 'aeddcca', WIN: 'aeOOdca', DOOR: 'aeaadca', GATE: 'aedadda', BASE: 'aaaaaaa' }, true)),
  'lot.house.a.2.front': housing(house7(GABLE_THATCH, { ...TIMBER7, W: 'accbbba', WIN: 'aOObbba', DOOR: 'abaabba', GATE: 'acbadda', BASE: 'aaaaaaa' }, false)),
  'lot.house.a.2.back': housing(house7(GABLE_THATCH, { ...TIMBER7, W: 'accbbba', WIN: 'aOObbba', DOOR: 'abaabba', GATE: 'acbadda', BASE: 'aaaaaaa' }, true)),

  // house, band b: stone with tile (v0), brick with tile (v1), stone with a red chimney (v2)
  'lot.house.b.0.front': housing(house7(GABLE_TILE, STONE7, false)),
  'lot.house.b.0.back': housing(house7(GABLE_TILE, STONE7, true)),
  'lot.house.b.1.front': housing(house7(GABLE_TILE, BRICK7, false)),
  'lot.house.b.1.back': housing(house7(GABLE_TILE, BRICK7, true)),
  'lot.house.b.2.front': housing(house7(['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^m##Ξ', 'Ξ^%m#%Ξ', 'Ξ#####Ξ'], STONE7, false)),
  'lot.house.b.2.back': housing(house7(['..ΞΞΞ..', '.Ξ^%#Ξ.', 'Ξ^^m##Ξ', 'Ξ^%m#%Ξ', 'Ξ#####Ξ'], STONE7, true)),

  // house, band c: brick with slate (v0), concrete with glass (v1), brick under a concrete parapet (v2)
  'lot.house.c.0.front': housing(house7(GABLE_SLATE, BRICK7, false)),
  'lot.house.c.0.back': housing(house7(GABLE_SLATE, BRICK7, true)),
  'lot.house.c.1.front': housing(house7(GABLE_SLATE, CONC7, false)),
  'lot.house.c.1.back': housing(house7(GABLE_SLATE, CONC7, true)),
  'lot.house.c.2.front': housing(house7(['ΠΠΠΠΠΠΠ', 'Π}}}}}Π', 'Π}}}}}Π', 'Π{{{{{Π', 'ΠΠΠΠΠΠΠ'], BRICK7, false)),
  'lot.house.c.2.back': housing(house7(['ΠΠΠΠΠΠΠ', 'Π}}}}}Π', 'Π}}}}}Π', 'Π{{{{{Π', 'ΠΠΠΠΠΠΠ'], BRICK7, true)),

  // house, band d: glass with a planted roof (v0), concrete with a planted roof (v1), slate with glass (v2)
  'lot.house.d.0.front': housing(house7(GABLE_PLANT, GLASS7, false)),
  'lot.house.d.0.back': housing(house7(GABLE_PLANT, GLASS7, true)),
  'lot.house.d.1.front': housing(house7(GABLE_PLANT, CONC7, false)),
  'lot.house.d.1.back': housing(house7(GABLE_PLANT, CONC7, true)),
  'lot.house.d.2.front': housing(house7(GABLE_SLATE, GLASS7, false)),
  'lot.house.d.2.back': housing(house7(GABLE_SLATE, GLASS7, true)),

  // rowhouse, band a: timber (v0), timber with a thatch roof (v1)
  'lot.rowhouse.a.0.front': housing(row6(ROW_ROOF_A, R_TIMBER, false)),
  'lot.rowhouse.a.0.back': housing(row6(ROW_ROOF_A, R_TIMBER, true)),
  'lot.rowhouse.a.1.front': housing(row6(ROW_ROOF_T, R_TIMBER_L, false)),
  'lot.rowhouse.a.1.back': housing(row6(ROW_ROOF_T, R_TIMBER_L, true)),
  // rowhouse, band b: stone with tile (v0), brick with tile (v1)
  'lot.rowhouse.b.0.front': housing(row6(ROW_ROOF_TILE, R_STONE, false)),
  'lot.rowhouse.b.0.back': housing(row6(ROW_ROOF_TILE, R_STONE, true)),
  'lot.rowhouse.b.1.front': housing(row6(ROW_ROOF_TILE, R_BRICK, false)),
  'lot.rowhouse.b.1.back': housing(row6(ROW_ROOF_TILE, R_BRICK, true)),
  // rowhouse, band c: brick with slate (v0), concrete with glass (v1)
  'lot.rowhouse.c.0.front': housing(row6(ROW_ROOF_SLATE, R_BRICK, false)),
  'lot.rowhouse.c.0.back': housing(row6(ROW_ROOF_SLATE, R_BRICK, true)),
  'lot.rowhouse.c.1.front': housing(row6(ROW_ROOF_SLATE, R_CONC, false)),
  'lot.rowhouse.c.1.back': housing(row6(ROW_ROOF_SLATE, R_CONC, true)),
  // rowhouse, band d: glass with a planted roof (v0), concrete with a planted roof (v1)
  'lot.rowhouse.d.0.front': housing(row6(ROW_ROOF_PLANT, R_GLASS, false)),
  'lot.rowhouse.d.0.back': housing(row6(ROW_ROOF_PLANT, R_GLASS, true)),
  'lot.rowhouse.d.1.front': housing(row6(ROW_ROOF_PLANT, R_CONC_PLANT, false)),
  'lot.rowhouse.d.1.back': housing(row6(ROW_ROOF_PLANT, R_CONC_PLANT, true)),

  // apartment, bands a to d (two variants each)
  'lot.apartment.a.0.front': housing(apartment(APT_A, false)),
  'lot.apartment.a.0.back': housing(apartment(APT_A, true)),
  'lot.apartment.a.1.front': housing(apartment({ ...APT_A, W: 'aeeddcca', WIN: 'aeOOdcca', DOOR: 'aeaaccea', GATE: 'aeedadda' }, false)),
  'lot.apartment.a.1.back': housing(apartment({ ...APT_A, W: 'aeeddcca', WIN: 'aeOOdcca', DOOR: 'aeaaccea', GATE: 'aeedadda' }, true)),
  'lot.apartment.b.0.front': housing(apartment(APT_B, false)),
  'lot.apartment.b.0.back': housing(apartment(APT_B, true)),
  'lot.apartment.b.1.front': housing(apartment(APT_BB, false)),
  'lot.apartment.b.1.back': housing(apartment(APT_BB, true)),
  'lot.apartment.c.0.front': housing(apartment(APT_C, false)),
  'lot.apartment.c.0.back': housing(apartment(APT_C, true)),
  'lot.apartment.c.1.front': housing(apartment(APT_CB, false)),
  'lot.apartment.c.1.back': housing(apartment(APT_CB, true)),
  'lot.apartment.d.0.front': housing(apartment(APT_D, false)),
  'lot.apartment.d.0.back': housing(apartment(APT_D, true)),
  'lot.apartment.d.1.front': housing(apartment(APT_DP, false)),
  'lot.apartment.d.1.back': housing(apartment(APT_DP, true)),

  // tower, one per band
  'lot.tower.a.0.front': housing(tower(TOWER_A, false)),
  'lot.tower.a.0.back': housing(tower(TOWER_A, true)),
  'lot.tower.b.0.front': housing(tower(TOWER_B, false)),
  'lot.tower.b.0.back': housing(tower(TOWER_B, true)),
  'lot.tower.c.0.front': housing(tower(TOWER_C, false)),
  'lot.tower.c.0.back': housing(tower(TOWER_C, true)),
  'lot.tower.d.0.front': housing(tower(TOWER_D, false)),
  'lot.tower.d.0.back': housing(tower(TOWER_D, true)),

  // the arcology (2 tiles, 64 x 64 + 16)
  'bld32.ARCOLOGY.7.front': housing(arcology(false)),
  'bld32.ARCOLOGY.7.back': housing(arcology(true)),
};
