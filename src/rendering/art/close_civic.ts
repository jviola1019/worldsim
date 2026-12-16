/**
 * Close-zoom art for the seven new buildings (art sub-project 2, Task 8): bld32.<TYPE>.<tier>.<front|back> grids.
 *
 * One body per tier, drawn by hand from palette keys. Its two faces are stamped on the foot, as the homes are
 * (close_housing.ts): the front has the building's entrance (a bay door, a vault door, a door) under a lit transom; the
 * back has two dark posts on the foot and no entrance (a planted gate on the plaza's planters). Nothing is mirrored.
 * Fix round 1: each entrance has its own key (CIVIC_ENTRANCE), so a test can check the faces without a threshold.
 *
 * Pattern codes (one char per cell, `run`): W wall, V light wall, G glass, E outline, N lit cell, K blue band,
 * Q blue lens, R red trim, Y gold, H planting, T team accent. Any other char is a literal palette key.
 * Materials: brick Γ = > (fire, police, guild, mint), concrete Π [ ] (fire, police, mint, exchange 6), stone Σ s u
 * (lighthouse base, exchange 6 and 7 columns, mint, plaza), glass Ψ , ; (fire 7 walls, exchange 4 and 5), slate Θ _ ~ @
 * (fire 7 tower, the police lamp), timber a c d (guild, tier 3). Fire bays use the key 'n' (CIVIC_ENTRANCE), not the trim 'm'.
 * Storeys are 10-12 rows; exceptions: the lighthouse lamp room and dome, and the plaza (a flat paved square).
 */
import { S, type SpriteDef, type SpriteSheet } from './types';
import { cast } from './close_housing';

interface Mat { o: string; w: string; l: string; g: string }
const BRICK: Mat = { o: 'Γ', w: '=', l: '>', g: ')' };
const CONCRETE: Mat = { o: 'Π', w: '[', l: ']', g: ')' };
const STONE: Mat = { o: 'Σ', w: 's', l: 'u', g: ')' };
const GLASS: Mat = { o: 'Ψ', w: ',', l: ';', g: '(' };
const SLATE: Mat = { o: 'Θ', w: '_', l: '~', g: '@' };
const TIMBER: Mat = { o: 'a', w: 'c', l: 'd', g: ')' };

/** Each building's entrance key (its door or bays), stamped on the front foot. Fire bays use 'n' (bright red), not the trim's 'm'. */
export const CIVIC_ENTRANCE: Record<string, string> = {
  FIRE_STATION: 'n', POLICE_STATION: 'Θ', LIGHTHOUSE: 'Φ', GUILD_HALL: 'b', STOCK_EXCHANGE: 'Γ', MINT: 'Θ',
};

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
/** Write `s` into `row` starting at column `at`. */
const put = (row: string, at: number, s: string): string => row.slice(0, at) + s + row.slice(at + s.length);

/** The entrance, stamped on the body's foot: its rows, its transom, and an optional one-cell pillar at its centre. */
interface Door { at: number; w: number; key: string; transom: string; h?: number; pillar?: string }
type Painter = (rows: string[]) => string[];
interface Extra { front?: Painter; back?: Painter }

function face(body: string[], door: Door | null, front: boolean, gate: boolean): string[] {
  const n = body.length;
  const out = [...body];
  const h = door?.h ?? 2; // the entrance's height in rows, above the plinth; the transom is the row above it
  if (door && front) {
    const cells = [...door.key.repeat(door.w)];
    if (door.pillar) cells[Math.floor(door.w / 2)] = door.pillar;
    for (let y = n - 1 - h; y <= n - 2; y++) out[y] = put(out[y], door.at, cells.join(''));
    const t = n - 2 - h;
    out[t] = put(out[t], door.at, door.transom.repeat(door.w));
  } else if (!front) {
    const W = body[0].length;
    for (let y = n - 1 - h; y <= n - 2; y++) {
      let r = out[y];
      if (gate && door) r = put(r, door.at, 'i'.repeat(door.w));
      out[y] = put(put(r, 1, 'a'), W - 2, 'a');
    }
  }
  return out;
}

/** Both faces of one tier. `door` is the entrance; the back gets posts, and a gate when `gate` is set. `extra` paints a face's own features. */
function faces(id: string, body: string[], door: Door | null, gate = false, extra: Extra = {}): SpriteSheet {
  return {
    [`${id}.front`]: S(cast(face(extra.front ? extra.front(body) : body, door, true, gate))),
    [`${id}.back`]: S(cast(face(extra.back ? extra.back(body) : body, door, false, gate))),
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

// ───────────────────────────── FIRE STATION (65): two red bays with a pillar, a red-trimmed hose tower ─────────────────────────────

/** The bays: two 3 px red bays and a 1 px pillar, four rows tall, under a lit transom. */
const BAYS: Door = { at: 3, w: 7, key: 'n', transom: 'O', h: 4, pillar: 'Γ' };

/** A hose tower with red trim belts (the same at every tier; the walls change with the tier). */
const fireTower = (m: Mat, glow: string): string[] => [
  tower(m, 8, 'WWW'), tower(m, 8, `W${glow}W`), tower(m, 8, 'RRR'), tower(m, 8, 'WWW'), tower(m, 8, 'RRR'), tower(m, 8, `W${glow}W`),
];

/** Tier 5 brick: a red-trimmed hose tower on the right, tile roof. */
function fire5(): string[] {
  const m = BRICK;
  return [
    '........' + 'ΞΞΞΞΞ', ...fireTower(m, 'N'),
    plain('Ξ', 13), 'Ξ' + '%'.repeat(11) + 'Ξ', plain('Ξ', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Σ', 13),
  ];
}
/** Tier 6 concrete: a flat roof with a parapet, a glass-topped hose tower with red trim, ribbon windows. */
function fire6(): string[] {
  const m = CONCRETE;
  return [
    '........' + 'ΠΠΠΠΠ',
    tower(m, 8, 'GGG'), tower(m, 8, 'GNG'), tower(m, 8, 'RRR'), tower(m, 8, 'WWW'), tower(m, 8, 'RRR'), tower(m, 8, 'WNW'),
    plain('Π', 13),
    'Π' + '{'.repeat(11) + 'Π',
    plain('Π', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGGGGGGGGW'), wall(m, 'WGGGGGGGGGW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Π', 13),
  ];
}
/** Tier 7: a slate hose tower with red trim (not a glass column), a slate roof, glass mullioned walls. */
function fire7(): string[] {
  return [
    '........' + 'ΘΘΘΘΘ', ...fireTower(SLATE, 'N'),
    plain('Θ', 13),
    'Θ' + '_'.repeat(11) + 'Θ',
    plain('Θ', 13),
    ...Array.from({ length: 11 }, () => wall(GLASS, 'WEWWEWWEWWW')),
    plain('Ψ', 13),
  ];
}

// ───────────────────────────── POLICE STATION (66): a slate-capped lamp, a blue canopy, a flag at tier 7 ─────────────────────────────

/** The roof lamp, 5 by 3: a slate cap over a 3 px blue lens, with slate at the sides. */
const LAMP3: string[] = ['....' + 'ΘΘΘΘΘ' + '....', '....' + 'Θzzz' + 'Θ....', '....' + 'ΘΘΘΘΘ' + '....'];
/** A blue canopy over the door, one row above the transom (front only). */
const canopy = (at: number, w: number): Painter => (rows) => {
  const y = rows.length - 5;
  rows[y] = put(rows[y], at - 1, 'y'.repeat(w + 2));
  return rows;
};
const POLICE_DOOR: Door = { at: 5, w: 3, key: 'Θ', transom: 'z' };

/** Tier 5 brick, one storey: a blue band across the upper wall, door in the foot under a blue canopy. */
function police5(): string[] {
  const m = BRICK;
  return [
    ...LAMP3,
    plain('Ξ', 13), 'Ξ' + '%'.repeat(11) + 'Ξ', plain('Ξ', 13),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, 'KKKKKKKKKKK'),
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    plain('Γ', 13),
  ];
}
/** Tier 6 concrete, two storeys with a blue band between, blue windows in the upper storey, the lamp on the roof. */
function police6(): string[] {
  const m = CONCRETE;
  const upper = [wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW')];
  const ground = Array.from({ length: 10 }, () => wall(m, 'WWWWWWWWWWW'));
  return [...LAMP3, plain('Π', 13), 'Π' + '{'.repeat(11) + 'Π', plain('Π', 13), ...upper, wall(m, 'KKKKKKKKKKK'), ...ground, plain('Π', 13)];
}
/** Tier 7: brick masonry with no window columns. A flag on a slate pole stands on the blue lamp; one blue band. */
function police7(): string[] {
  const m = BRICK;
  const FLAG: string[] = [
    '......Θ' + 'yyyy' + '..', // the pole and a waving flag, five rows
    '......Θ' + 'yyyyy' + '.',
    '......Θ' + 'yyyy' + '..',
    '......Θ' + 'yy' + '....',
    '......Θ' + '......',
  ];
  const wallRow = wall(m, 'WWWWWWWWWWW');
  const upper = Array.from({ length: 10 }, (_, i) => (i === 4 ? wall(m, 'KKKKKKKKKKK') : wallRow));
  const ground = Array.from({ length: 10 }, () => wallRow);
  return [...FLAG, ...LAMP3, plain('Γ', 13), ...upper, ...ground, plain('Γ', 13)];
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

// ───────────────────────────── GUILD HALL (68): a wider gable, a 5 px board on a bracket beside the door ─────────────────────────────

/** The hall: a five-row gable (wider than before), an eave, eleven storey rows with the board, and the plinth. */
function guildHall(m: Mat, gableOutline: string, gableFill: string, storey: string[]): string[] {
  return [...gable(gableOutline, gableFill, 13, 5), plain(gableOutline, 13), ...storey, plain(m.o, 13)];
}
/** The board: a bracket (a) at col 5, a five-cell team board across cols 6 to 10, two rows. */
const BOARD = ['WWWWaTTTTTW', 'WWWWWTTTTTW'];
const GUILD_DOOR: Door = { at: 2, w: 3, key: 'b', transom: 'O' };

/** Tier 3 timber: a timber-framed hall. */
function guild3(): string[] {
  const m = TIMBER;
  const storey = [
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'),
    wall(m, BOARD[0]), wall(m, BOARD[1]),
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'),
  ];
  return guildHall(m, 'a', 'c', storey);
}
/** Tier 4 brick: a tile gable above a brick hall, the same board. */
function guild4(): string[] {
  const m = BRICK;
  const storey = [
    wall(m, 'WWWWWWWWWWW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
    wall(m, BOARD[0]), wall(m, BOARD[1]),
    wall(m, 'WGGWWWWWGGW'), wall(m, 'WGGWWWWWGGW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'),
  ];
  return guildHall(m, 'Ξ', '%', storey);
}

// ───────────────────────────── STOCK EXCHANGE (69): a columned front, a lit ticker, a slate palette at tier 7 ─────────────────────────────

/** A columned front: a pediment, an entablature, a lit ticker row, pillars across the storey (at 0, 3, 7 and 10). */
function exchange(m: Mat, col: string, pediment: string = m.l): string[] {
  const storey = Array.from({ length: 10 }, () => wall(m, col));
  return [...gable(m.o, pediment, 13, 4), plain(m.o, 13), wall(m, 'YYYYYYYYYYY'), ...storey, plain(m.o, 13)];
}
const EXCHANGE_DOOR: Door = { at: 5, w: 3, key: 'Γ', transom: 'o' };

// ───────────────────────────── MINT (70): a strongroom, a stack, gold ─────────────────────────────

/** A strongroom: a block with slit windows above the foot and a vault door. Tier 2: a gold cornice and a vault wheel on the front. */
function mint(tier: number): string[] {
  const m = tier >= 5 ? CONCRETE : STONE;
  const rows: string[] = [];
  if (tier >= 3) for (let i = 0; i < 7; i++) rows.push(run(BRICK, i === 0 ? 'EEEE' : 'EWWE', 9));
  rows.push(plain(m.o, 13));
  if (tier === 2) rows.push(wall(m, 'YYYYYYYYYYY')); // the gold cornice
  // from tier 4 a gold coin (a five-cell disc, three rows) hangs in the upper wall
  const coin = ['WWWWYYYWWWW', 'WWWYYYYYWWW', 'WWWWYYYWWWW'];
  for (let i = 0; i < 11; i++) {
    if (tier >= 4 && i >= 3 && i <= 5) rows.push(wall(m, coin[i - 3]));
    else if (tier >= 6 && (i === 2 || i === 3)) rows.push(wall(m, 'WGGGGGGGGGW'));
    else if (i <= 5) rows.push(wall(m, 'WΘWWWWWWΘWW')); // slits only above the foot (the foot holds the entrance)
    else rows.push(wall(m, 'WWWWWWWWWWW'));
  }
  rows.push(plain(m.o, 13));
  return rows;
}
/** Mint 2's front: a 3 by 3 vault wheel (slate, with a gold hub) in the wall above the door. */
const WHEEL_TOP = (n: number): number => n - 9; // rows 5 to 7 of mint 2 (the body has 14 rows): above the transom
const vaultWheel: Painter = (rows) => {
  const y = WHEEL_TOP(rows.length);
  ['ΘΘΘ', 'ΘoΘ', 'ΘΘΘ'].forEach((s, i) => { rows[y + i] = put(rows[y + i], 5, s); });
  return rows;
};
/** Mint 2's back: three bars (slate) across the same wall, the stone between them; no wheel. */
const vaultBars: Painter = (rows) => {
  const y = WHEEL_TOP(rows.length);
  for (let i = 0; i < 3; i++) rows[y + i] = put(rows[y + i], 3, 'ΘsΘsΘsΘ');
  return rows;
};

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
  ...faces('bld32.FIRE_STATION.5', fire5(), BAYS),
  ...faces('bld32.FIRE_STATION.6', fire6(), BAYS),
  ...faces('bld32.FIRE_STATION.7', fire7(), BAYS),
  ...faces('bld32.POLICE_STATION.5', police5(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...faces('bld32.POLICE_STATION.6', police6(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...faces('bld32.POLICE_STATION.7', police7(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...faces('bld32.LIGHTHOUSE.2', lighthouse(22), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.4', lighthouse(26), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.5', lighthouse(28), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...faces('bld32.LIGHTHOUSE.6', lighthouse(30), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...faces('bld32.GUILD_HALL.3', guild3(), GUILD_DOOR, true),
  ...faces('bld32.GUILD_HALL.4', guild4(), GUILD_DOOR, true),
  ...faces('bld32.STOCK_EXCHANGE.4', exchange(STONE, 'VWWVWWWVWWV'), EXCHANGE_DOOR),
  ...faces('bld32.STOCK_EXCHANGE.5', exchange(STONE, 'VGGVWGGWVGV'), EXCHANGE_DOOR),
  ...faces('bld32.STOCK_EXCHANGE.6', exchange(STONE, 'VWWVWWWVWWV'), EXCHANGE_DOOR),
  ...faces('bld32.STOCK_EXCHANGE.7', exchange(STONE, 'VWWVWWWVWWV', 'o'), EXCHANGE_DOOR),
  ...faces('bld32.MINT.2', mint(2), { at: 4, w: 5, key: 'Θ', transom: 'o' }, false, { front: vaultWheel, back: vaultBars }),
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
