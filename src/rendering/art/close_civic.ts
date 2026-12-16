/**
 * Close-zoom art for the seven new buildings (art sub-project 2, Task 8): bld32.<TYPE>.<tier>.<front|back> grids.
 *
 * One body per tier, drawn by hand from palette keys. Its two faces are stamped on the foot, as the homes are
 * (close_housing.ts): the front has the entrance (a bay door, a vault door, an entrance) under a lit transom; the back has
 * two dark posts on the foot and no entrance (a planted gate on the plaza's planters). Nothing is mirrored.
 *
 * Pattern codes (one char per cell, `run`): W wall, V light wall, G glass, E outline, N lit window, K blue band,
 * Q blue lens, R red bay door, Y gold, H planting, T team accent. Any other char is a literal palette key.
 * Materials: brick Γ = > (fire, police, guild, mint), concrete Π [ ] (fire, police, mint), stone Σ s u (lighthouse base,
 * exchange, mint, plaza), glass Ψ , ; (glass tiers), timber a c d (guild, tier 3).
 * Storeys are 10-12 rows; exceptions: the lighthouse lamp room and dome, and the plaza (a flat paved square).
 */
import { S, type SpriteDef, type SpriteSheet } from './types';
import { cast } from './close_housing';

interface Mat { o: string; w: string; l: string; g: string }
const BRICK: Mat = { o: 'Γ', w: '=', l: '>', g: ')' };
const CONCRETE: Mat = { o: 'Π', w: '[', l: ']', g: ')' };
const STONE: Mat = { o: 'Σ', w: 's', l: 'u', g: ')' };
const GLASS: Mat = { o: 'Ψ', w: ',', l: ';', g: '(' };
const TIMBER: Mat = { o: 'a', w: 'c', l: 'd', g: ')' };

const codes = (m: Mat): Record<string, string> => ({ W: m.w, V: m.l, G: m.g, E: m.o, N: 'O', K: 'y', Q: 'z', R: 'm', Y: 'o', H: 'i', T: 'T' });

/** A row of pattern cells, optionally indented by transparent cells. */
function run(m: Mat, pattern: string, indent = 0): string {
  const map = codes(m);
  return '.'.repeat(indent) + [...pattern].map((c) => map[c] ?? c).join('');
}
/** A full-width wall: outline at both ends, the pattern between. */
const wall = (m: Mat, inner: string): string => run(m, `E${inner}E`);
/** A tower row (inner pattern between outline), indented to its place on the roof. */
const tower = (m: Mat, indent: number, inner: string): string => run(m, `E${inner}E`, indent);
/** A centred gable: `n` rows of widths 1, 3, 5, ... with outline edges and a fill inside. */
function gable(outline: string, fill: string, W: number, n: number): string[] {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    const width = Math.min(2 * k + 1, W);
    const left = Math.floor((W - width) / 2);
    const s = width === 1 ? outline : outline + fill.repeat(width - 2) + outline;
    out.push('.'.repeat(left) + s + '.'.repeat(W - width - left));
  }
  return out;
}
const plain = (ch: string, W: number): string => ch.repeat(W);

/** The face, stamped on the body's foot: an entrance (front) or two posts with a planted gate (back). */
interface Door { at: number; w: number; key: string; transom: string; h?: number }

function face(body: string[], door: Door | null, front: boolean, gate: boolean): string[] {
  const n = body.length, W = body[0].length;
  const out = [...body];
  const h = door?.h ?? 2; // the entrance's height in rows, above the plinth; the transom is the row above it
  if (door && front) {
    for (let y = n - 1 - h; y <= n - 2; y++) out[y] = out[y].slice(0, door.at) + door.key.repeat(door.w) + out[y].slice(door.at + door.w);
    const t = n - 2 - h;
    out[t] = out[t].slice(0, door.at) + door.transom.repeat(door.w) + out[t].slice(door.at + door.w);
  } else if (!front) {
    for (let y = n - 1 - h; y <= n - 2; y++) {
      let r = out[y];
      if (gate && door) r = r.slice(0, door.at) + 'i'.repeat(door.w) + r.slice(door.at + door.w);
      out[y] = r.slice(0, 1) + 'a' + r.slice(2, W - 2) + 'a' + r.slice(W - 1);
    }
  }
  return out;
}

/** Both faces of one tier. `door` is the entrance; the back gets posts, and a gate when `gate` is set. */
function faces(id: string, body: string[], door: Door | null, gate = false): SpriteSheet {
  return {
    [`${id}.front`]: S(cast(face(body, door, true, gate))),
    [`${id}.back`]: S(cast(face(body, door, false, gate))),
  };
}

/** The plaza's faces: front has steps across its foot, back has planters at each end. */
function plazaFaces(id: string, body: string[]): SpriteSheet {
  const n = body.length, W = body[0].length;
  const front = [...body], back = [...body];
  for (const y of [n - 3, n - 2]) {
    front[y] = front[y].slice(0, 1) + 'u'.repeat(W - 2) + front[y].slice(W - 1);
    back[y] = back[y].slice(0, 1) + 'ii' + back[y].slice(3, W - 3) + 'ii' + back[y].slice(W - 1);
  }
  return { [`${id}.front`]: S(cast(front)), [`${id}.back`]: S(cast(back)) };
}

// ───────────────────────────── FIRE STATION (65): wide bay doors and a hose tower ─────────────────────────────

/** Tier 5 brick: a hose tower on the right, tile roof, two red bays. */
function fire5(): string[] {
  const m = BRICK;
  return [
    '........' + 'ΞΞΞΞΞ',
    tower(m, 8, 'WWW'), tower(m, 8, 'WWW'), tower(m, 8, 'WNW'), tower(m, 8, 'WWW'), tower(m, 8, 'WWW'),
    tower(m, 8, 'WNW'),
    plain('Ξ', 13),
    'Ξ' + '%'.repeat(11) + 'Ξ',
    plain('Ξ', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Σ', 13),
  ];
}
/** Tier 6 concrete: a flat roof with a parapet, a glass-topped hose tower, ribbon windows, red bays. */
function fire6(): string[] {
  const m = CONCRETE;
  return [
    '........' + 'ΠΠΠΠΠ',
    tower(m, 8, 'GGG'), tower(m, 8, 'GNG'), tower(m, 8, 'GGG'), tower(m, 8, 'EEE'), tower(m, 8, 'WWW'), tower(m, 8, 'WWW'),
    tower(m, 8, 'WNW'),
    plain('Π', 13),
    'Π' + '{'.repeat(11) + 'Π',
    plain('Π', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGGGGGGGGW'), wall(m, 'WGGGGGGGGGW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Π', 13),
  ];
}
/** Tier 7 glass and slate: a glass tower, a slate roof, mullioned curtain walls. */
function fire7(): string[] {
  const m = GLASS;
  return [
    '........' + 'ΘΘΘΘΘ',
    tower(m, 8, 'GGG'), tower(m, 8, 'GNG'), tower(m, 8, 'GGG'), tower(m, 8, 'EEE'), tower(m, 8, 'GGG'), tower(m, 8, 'GGG'),
    tower(m, 8, 'GNG'),
    plain('Θ', 13),
    'Θ' + '_'.repeat(11) + 'Θ',
    plain('Θ', 13),
    wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'),
    wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'),
    wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'), wall(m, 'WEWWEWWEWWW'),
    plain('Ψ', 13),
  ];
}

// ───────────────────────────── POLICE STATION (66): a roof lamp and a blue band ─────────────────────────────

/** The roof lamp: a slate-framed lens, blue. */
const LAMP: string[] = ['.....' + 'ΘΘΘ' + '.....', '.....' + 'ΘQΘ' + '.....'];

/** Tier 5 brick, one storey: blue band across the upper wall, red-free, door in the foot. */
function police5(): string[] {
  const m = BRICK;
  return [
    ...LAMP,
    plain('Ξ', 13), 'Ξ' + '%'.repeat(11) + 'Ξ', plain('Ξ', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'KKKKKKKKKKK'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Γ', 13),
  ];
}
/** Tier 6 concrete, two storeys with a blue band between: blue lamp, blue glass in the upper storey. */
function police6(): string[] {
  const m = CONCRETE;
  const upper = [wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW')];
  const ground = Array.from({ length: 10 }, () => wall(m, 'WWWWWWWWWWW'));
  return [...LAMP, plain('Π', 13), 'Π' + '{'.repeat(11) + 'Π', plain('Π', 13), ...upper, wall(m, 'KKKKKKKKKKK'), ...ground, plain('Π', 13)];
}
/** Tier 7 glass: a glass front with blue lenses, a slate lamp. */
function police7(): string[] {
  const m = GLASS;
  const row = wall(m, 'WEWKKEWEWWW');
  const upper = [row, row, row, wall(m, 'WEWWEWWEWWW'), row, row, row, wall(m, 'WEWWEWWEWWW'), row, row];
  const ground = Array.from({ length: 10 }, () => wall(m, 'WEWWEWWEWWW'));
  return [...LAMP, plain('Θ', 13), 'Θ' + '_'.repeat(11) + 'Θ', plain('Θ', 13), ...upper, wall(m, 'KKKKKKKKKKK'), ...ground, plain('Ψ', 13)];
}

// ───────────────────────────── LIGHTHOUSE (67): a banded tower and a lamp room (lone tile, 9 px wide) ─────────────────────────────

/** A lighthouse of `h` rows: dome, lamp room, gallery, red and white bands, a stone base (four rows, the plinth last). */
function lighthouse(h: number): string[] {
  const W = 9;
  // the lamp room's outer cells sit under no dome cell, so they are outline (the glass is inside them)
  const top: string[] = [...gable('Θ', '_', W, 3), run(GLASS, 'EEGNNNGEE'), plain('Θ', W)];
  const base: string[] = [run(STONE, 'EWWWWWWWE'), run(STONE, 'EWWWWWWWE'), run(STONE, 'EWWWWWWWE'), plain('Σ', W)];
  const shaft = h - top.length - base.length;
  const bands: string[] = [];
  for (let i = 0; i < shaft; i++) bands.push(run(BRICK, `E${(Math.floor(i / 3) % 2 === 0 ? 'n' : '6').repeat(7)}E`));
  return [...top, ...bands, ...base];
}

// ───────────────────────────── GUILD HALL (68): a gabled hall and a hanging team sign ─────────────────────────────

/** Tier 3 timber: a gable, a timber-framed hall, a team sign on the wall. */
function guild3(): string[] {
  const m = TIMBER;
  return [
    ...gable('a', 'c', 13, 4), plain('a', 13),
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'),
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWWTTTWWWWW'), wall(m, 'WWWTTTWWWWW'), wall(m, 'WWEWWWEWWWW'),
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'),
    plain('a', 13),
  ];
}
/** Tier 4 brick: a tile gable above a brick hall, the same sign. */
function guild4(): string[] {
  const m = BRICK;
  return [
    ...gable('Ξ', '%', 13, 4), plain('Ξ', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'WWWTTTWWWWW'), wall(m, 'WWWTTTWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'),
    wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Γ', 13),
  ];
}

// ───────────────────────────── STOCK EXCHANGE (69): a columned front under a pediment ─────────────────────────────

/** A columned front: a pediment, an entablature, pillars across the storey (the pillars sit at 0, 3, 7 and 10). */
function exchange(m: Mat, glass: boolean): string[] {
  const col = glass ? 'VGGVWGGWVGV' : 'VWWVWWWVWWV';
  const storey = Array.from({ length: 10 }, () => wall(m, col));
  return [...gable(m.o, m.l, 13, 4), plain(m.o, 13), wall(m, 'VVVVVVVVVVV'), ...storey, plain(m.o, 13)];
}

// ───────────────────────────── MINT (70): a strongroom, a stack, gold ─────────────────────────────

/** A strongroom: a stone block with slit windows and a slate vault door. Tier 2 has no stack. */
function mint(tier: number): string[] {
  const m = tier >= 5 ? CONCRETE : STONE;
  const rows: string[] = [];
  if (tier >= 3) for (let i = 0; i < 7; i++) rows.push(run(BRICK, i === 0 ? 'EEEE' : 'EWWE', 9));
  rows.push(plain(m.o, 13));
  // from tier 4 a gold coin (a five-cell disc, three rows) hangs in the upper wall
  const coin = ['WWWWYYYWWWW', 'WWWYYYYYWWW', 'WWWWYYYWWWW'];
  for (let i = 0; i < 11; i++) {
    if (tier >= 4 && i >= 3 && i <= 5) rows.push(wall(m, coin[i - 3]));
    else if (tier >= 6 && (i === 2 || i === 3)) rows.push(wall(m, 'WGGGGGGGGGW'));
    else rows.push(wall(m, 'WΘWWWWWWΘWW'));
  }
  rows.push(plain(m.o, 13));
  return rows;
}

// ───────────────────────────── PLAZA (71): a paved square with a fountain ─────────────────────────────

/** A paved square: a checker of pavers with a basin and a jet, one body for every tier (a flat square, not storeyed). */
function plaza(tier: number): string[] {
  const paver = tier >= 5 ? BRICK : STONE;
  const rows: string[] = [];
  rows.push(plain(paver.o, 13)); // the top edge of the square
  for (let y = 1; y < 13; y++) {
    let r = run(paver, `E${y % 2 === 0 ? 'WVWVWVWVWVW' : 'VWVWVWVWVWV'}E`);
    // the fountain: a basin (rows 6-9) and a jet (rows 3-5), set over the paving
    if (y >= 3 && y <= 5) r = r.slice(0, 5) + run(paver, 'EQE') + r.slice(8);
    if (y >= 6 && y <= 9) r = r.slice(0, 3) + run(paver, y === 6 || y === 9 ? 'EEEEEEE' : 'EKKKKKE') + r.slice(10);
    rows.push(r);
  }
  rows.push(plain(paver.o, 13));
  return rows;
}

/** Every new building, keyed by the building key and tier. */
export const CLOSE_CIVIC_SPRITES: SpriteSheet = {
  ...faces('bld32.FIRE_STATION.5', fire5(), { at: 3, w: 6, key: 'm', transom: 'O', h: 4 }),
  ...faces('bld32.FIRE_STATION.6', fire6(), { at: 3, w: 6, key: 'm', transom: 'O', h: 4 }),
  ...faces('bld32.FIRE_STATION.7', fire7(), { at: 3, w: 6, key: 'm', transom: 'O', h: 4 }),
  ...faces('bld32.POLICE_STATION.5', police5(), { at: 5, w: 3, key: 'Θ', transom: 'z' }),
  ...faces('bld32.POLICE_STATION.6', police6(), { at: 5, w: 3, key: 'Θ', transom: 'z' }),
  ...faces('bld32.POLICE_STATION.7', police7(), { at: 5, w: 3, key: 'Θ', transom: 'z' }),
  ...faces('bld32.LIGHTHOUSE.2', lighthouse(22), { at: 3, w: 3, key: 'a', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.4', lighthouse(26), { at: 3, w: 3, key: 'a', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.5', lighthouse(28), { at: 3, w: 3, key: 'a', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.6', lighthouse(30), { at: 3, w: 3, key: 'a', transom: 'O' }),
  ...faces('bld32.GUILD_HALL.3', guild3(), { at: 5, w: 3, key: 'a', transom: 'O' }, true),
  ...faces('bld32.GUILD_HALL.4', guild4(), { at: 5, w: 3, key: 'Γ', transom: 'O' }, true),
  ...faces('bld32.STOCK_EXCHANGE.4', exchange(STONE, false), { at: 5, w: 3, key: 'Θ', transom: 'o' }),
  ...faces('bld32.STOCK_EXCHANGE.5', exchange(STONE, true), { at: 5, w: 3, key: 'Θ', transom: 'o' }),
  ...faces('bld32.STOCK_EXCHANGE.6', exchange(CONCRETE, true), { at: 5, w: 3, key: 'Θ', transom: 'o' }),
  ...faces('bld32.STOCK_EXCHANGE.7', exchange(GLASS, true), { at: 5, w: 3, key: 'Θ', transom: 'o' }),
  ...faces('bld32.MINT.2', mint(2), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...faces('bld32.MINT.3', mint(3), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...faces('bld32.MINT.4', mint(4), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...faces('bld32.MINT.5', mint(5), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...faces('bld32.MINT.6', mint(6), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...plazaFaces('bld32.PLAZA.1', plaza(1)),
  ...plazaFaces('bld32.PLAZA.3', plaza(3)),
  ...plazaFaces('bld32.PLAZA.5', plaza(5)),
  ...plazaFaces('bld32.PLAZA.6', plaza(6)),
};

export type { SpriteDef };
