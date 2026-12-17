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
import { BUILDINGS } from '../../civilizations/buildings';
import { outlineKeys } from './palette';
import { B, type BuildingKey } from '../../civilizations/buildingTypes';

export interface Mat { o: string; w: string; l: string; g: string }
export const BRICK: Mat = { o: 'Γ', w: '=', l: '>', g: ')' };
export const CONCRETE: Mat = { o: 'Π', w: '[', l: ']', g: ')' };
export const STONE: Mat = { o: 'Σ', w: 's', l: 'u', g: ')' };
export const GLASS: Mat = { o: 'Ψ', w: ',', l: ';', g: '(' };
export const SLATE: Mat = { o: 'Θ', w: '_', l: '~', g: '@' };
export const OCHRE: Mat = { o: 'a', w: 'B', l: 'A', g: ')' };
export const LIGHT: Mat = { o: 'Σ', w: 'u', l: 'u', g: ')' }; // light stone walls
export const PALE: Mat = { o: 'Π', w: '}', l: '{', g: '(' }; // white stucco
export const TIMBER: Mat = { o: 'a', w: 'c', l: 'd', g: ')' };

/** Each building's entrance key (its door or bays), stamped on the front foot. Fire bays use 'n' (bright red), not the trim's 'm'. */
export const CIVIC_ENTRANCE: Record<string, string> = {
  FIRE_STATION: 'n', POLICE_STATION: 'Θ', LIGHTHOUSE: 'Φ', GUILD_HALL: 'b', STOCK_EXCHANGE: 'Γ', MINT: 'Θ',
  // Task 10 (civic and commerce): one key each, none used by its own body's outline or wall cells
  PALACE: 'b', TEMPLE: 'r', SCHOOL: 'd', LIBRARY: 'g', UNIVERSITY: 'p', HOSPITAL: '2', MARKET: 'F', BANK: '1', OFFICE: 'Δ',
  HARBOR: 'v', WAREHOUSE: 'N', PARK: 'j', GRANARY: 'e', ARENA: 'λ', MONUMENT: 'x', LAB: 'z',
};

const codes = (m: Mat): Record<string, string> => ({ W: m.w, V: m.l, G: m.g, E: m.o, N: 'O', K: 'y', Q: 'z', R: 'm', Y: 'o', H: 'i', T: 'T' });

/** A row of pattern cells, optionally indented by transparent cells. */
export function run(m: Mat, pattern: string, indent = 0): string {
  const map = codes(m);
  return '.'.repeat(indent) + [...pattern].map((c) => map[c] ?? c).join('');
}
/** A full-width wall: outline at both ends, the pattern between. */
export const wall = (m: Mat, inner: string): string => run(m, `E${inner}E`);
/** A tower row (inner pattern between outline), indented to its place on the roof. */
const tower = (m: Mat, indent: number, inner: string): string => run(m, `E${inner}E`, indent);
/** A centred gable: `n` rows of widths 1, 3, 5, ... with outline edges and a fill inside. */
export function gable(outline: string, fill: string, W: number, n: number): string[] {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    const width = Math.min(2 * k + 1, W);
    const left = Math.floor((W - width) / 2);
    const s = width === 1 ? outline : outline + fill.repeat(width - 2) + outline;
    out.push('.'.repeat(left) + s + '.'.repeat(W - width - left));
  }
  return out;
}
export const plain = (ch: string, W: number): string => ch.repeat(W);
/** Write `s` into `row` starting at column `at`. */
export const put = (row: string, at: number, s: string): string => row.slice(0, at) + s + row.slice(at + s.length);

/** The entrance, stamped on the body's foot: its rows, its transom, and an optional one-cell pillar at its centre. */
export interface Door { at: number; w: number; key: string; transom: string; h?: number; pillar?: string; brace?: string[] }
export type Painter = (rows: string[]) => string[];
export interface Extra { front?: Painter; back?: Painter }

function face(body: string[], door: Door | null, front: boolean, gate: boolean): string[] {
  const n = body.length;
  const out = [...body];
  const h = door?.h ?? 2; // the entrance's height in rows, above the plinth; the transom is the row above it
  if (door && front) {
    const cells = [...door.key.repeat(door.w)];
    if (door.pillar) cells[Math.floor(door.w / 2)] = door.pillar;
    // brace: one string per door row (w cells each, '#' = the door key), e.g. an X-braced barn door
    const rowsOf = (y: number) => (door.brace ? door.brace[y - (n - 1 - h)].replace(/#/g, door.key) : cells.join(''));
    for (let y = n - 1 - h; y <= n - 2; y++) out[y] = put(out[y], door.at, rowsOf(y));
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
/** Opaque cells with a transparent 4-neighbour that are not outline keys (the lint's edge rule, before the cast). */
function edgeFaults(rows: string[]): number {
  const out = outlineKeys();
  const at = (y: number, x: number) => (y < 0 || y >= rows.length || x < 0 || x >= rows[y].length ? '.' : rows[y][x]);
  let n = 0;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c !== '.' && !out.has(c) && [at(y - 1, x), at(y + 1, x), at(y, x - 1), at(y, x + 1)].includes('.')) n++;
  }));
  return n;
}

/**
 * Narrows a body to `maxW` cells by deleting one interior column at a time (the cheapest one), never a door column or the cells beside it. Leaves the body unchanged when no such column exists (the lint then reports it).
 */
export function narrow(body: string[], door: Door | null, maxW: number): { body: string[]; door: Door | null } {
  let rows = body, d = door;
  while (rows[0].length > maxW) {
    const W = rows[0].length;
    // the column whose removal leaves no edge cell that is not an outline key, then the fewest rows that change
    let x = -1, best = Infinity;
    for (let c = 1; c < W - 1; c++) {
      if (d && c >= d.at - 1 && c <= d.at + d.w) continue;
      const cut = rows.map((r) => r.slice(0, c) + r.slice(c + 1));
      const cost = edgeFaults(cut) * 1000 + rows.filter((r) => r[c] !== r[c - 1]).length;
      if (cost < best) { best = cost; x = c; }
    }
    if (x < 0) return { body, door };
    rows = rows.map((r) => r.slice(0, x) + r.slice(x + 1));
    if (d && d.at > x) d = { ...d, at: d.at - 1 };
  }
  return { body: rows, door: d };
}

/**
 * A footprint-1 non-residential sprite is drawn as a district main lot (cityBlocks composeBlock and layoutFor: 15 cells at
 * tiers 0 to 4, 14 at tiers 5 to 7; closeArt.test.ts measures it), so its body is narrowed to 12 cells plus the 2-cell cast.
 */
function fitLot(id: string, body: string[], door: Door | null): { body: string[]; door: Door | null } {
  const m = /^bld32\.([A-Z_]+)\.(\d)$/.exec(id);
  if (!m) return { body, door };
  const def = BUILDINGS[B[m[1] as BuildingKey]];
  if (!def || def.footprint !== 1 || def.category === 'residential') return { body, door };
  // the outdoor types fill their full-width main lot (24 px, cityBlocks OUTDOOR_FULL): a 22 px body plus the 2 px cast
  if (OUTDOOR_WIDE.has(m[1])) return narrow(body, door, 22);
  return narrow(body, door, 12); // 12 fits the tier 5 to 7 lot (14) less the cast; a sprite can serve those tiers
}
const OUTDOOR_WIDE = new Set(['FARM', 'PASTURE', 'PLANTATION', 'FISHERY', 'NAVAL_BASE']);

export function faces(id: string, body0: string[], door0: Door | null, gate = false, extra: Extra = {}): SpriteSheet {
  const { body, door } = fitLot(id, body0, door0);
  return {
    [`${id}.front`]: S(cast(face(extra.front ? extra.front(body) : body, door, true, gate))),
    [`${id}.back`]: S(cast(face(extra.back ? extra.back(body) : body, door, false, gate))),
  };
}

/** The plaza's faces: front has steps across its foot, back has planters at each end. */
function plazaFaces(id: string, body0: string[]): SpriteSheet {
  const body = fitLot(id, body0, null).body;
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

// ───────────────────────────── CIVIC AND COMMERCE (Task 10): sixteen types, 48 tiers, both facings ─────────────────────────────

export interface Built { body: string[]; door: Door; extra?: Extra }
const MAT: Record<number, Mat> = { 0: TIMBER, 1: TIMBER, 2: STONE, 3: STONE, 4: BRICK, 5: BRICK, 6: CONCRETE, 7: GLASS };

/** A row `n` cells wide: `s` cut or padded with `fill`. */
export const fitTo = (s: string, n: number, fill = 'W'): string => (s + fill.repeat(n)).slice(0, n);
/** A wall row `W` cells wide, its inner pattern fitted between the outline cells. */
export const wallW = (m: Mat, inner: string, W: number): string => wall(m, fitTo(inner, W - 2));
/** `n` identical wall rows. */
export const storeys = (m: Mat, inner: string, W: number, n: number): string[] => Array.from({ length: n }, () => wallW(m, inner, W));
/** Rows of any width, centred in a `W`-wide row (towers, spires and crowns sit on the body's centre line). */
export function centre(rows: string[], W: number): string[] {
  return rows.map((r) => {
    const left = Math.floor((W - r.length) / 2);
    return '.'.repeat(left) + r + '.'.repeat(W - r.length - left);
  });
}
/** A light pillar every third cell (the civic colonnade). */
const colonnade = (W: number): string => fitTo('VWW'.repeat(W), W - 2);
/** A window band: dark glazing (literal shade 2) in a wall. Blue glass is reserved for the office and the tier-7 lab. */
const windows = (W: number, glass = '2'): string => fitTo(`W${glass}${glass}W`.repeat(W), W - 2);
/** A library's shelves: book spines in purple, brown and blue between light pillars. */
const books = (W: number): string => fitTo('Vpcy'.repeat(W), W - 2);
/** A pale wall row with literal shades (white stucco), outline at both ends. */
const pale = (inner: string, W: number, o = 'Π'): string => o + fitTo(inner, W - 2) + o;
/** The entrance of a `w`-wide door, centred on a `W`-wide front. */
export const doorOf = (W: number, w: number, key: string, h = 2, transom = 'O'): Door => ({ at: Math.floor((W - w) / 2), w, key, transom, h });
/** Set one cell of a row (a banner, a clock face). */
export const setCell = (row: string, at: number, ch: string): string => row.slice(0, at) + ch + row.slice(at + 1);
/** A large red cross (3-cell arms, 5 by 5) on a pale front: every arm cell has wall cells around it. */
const crossBig = (x0: number, y0: number): Painter => (rows) => {
  for (let dy = 0; dy < 5; dy++) rows[y0 + dy] = put(rows[y0 + dy], x0 + 1, 'nnn');
  for (let dy = 1; dy <= 3; dy++) rows[y0 + dy] = put(rows[y0 + dy], x0, 'nnnnn');
  return rows;
};
/** An awning band across a shopfront: team-coloured and pale stripes between the outline cells. */
const awning = (m: Mat, W: number): string => run(m, `E${fitTo('TO'.repeat(W), W - 2)}E`);
/** A ziggurat: an altar with its fire, then five stepped terraces (outline cap, stone body) over a plinth. */
function ziggurat(m: Mat, W: number): string[] {
  const rows = [centre([run(m, 'EEE')], W)[0], centre([run(m, 'EoE')], W)[0]];
  for (const w of [5, 7, 9, 11, W]) {
    rows.push(centre([run(m, 'E'.repeat(w))], W)[0]);
    rows.push(centre([run(m, `E${'W'.repeat(w - 2)}E`)], W)[0]);
  }
  rows.push(plain(m.o, W));
  return rows;
}

/** Palace tiers 0-1: timber on a stone base, with flanking towers, a flagged central tower, gold trim and a gate. */
function palaceLow(t: number): Built {
  const W = 14, m = TIMBER; // the widest civic body (16 px with the cast)
  const hall = gable('a', 'd', 8, 4);
  // flag on a pole, then a central tower (cap and two storeys) over the hall's apex
  const rows: string[] = centre([run(m, 'EEE'), run(m, 'ETE'), run(m, 'EEE'), run(m, 'EWE'), run(m, 'EWE')], W);
  for (let j = 0; j < 11; j++) {
    const side = run(m, j === 0 ? 'EEE' : j === 1 ? 'EoE' : j === 6 ? 'ETE' : 'EWE'); // gold cap, banner on the flanks
    const mid = j < 4 ? hall[j] : run(m, `E${(j === 4 ? 'o' : 'W').repeat(6)}E`); // hall roof, then the gold trim and the walls
    rows.push(side + mid + side);
  }
  rows.push(plain(STONE.o, W), `${STONE.o}${'u'.repeat(W - 2)}${STONE.o}`, plain(STONE.o, W)); // stone base course
  return { body: rows, door: doorOf(W, 3, 'b', 3, 'O') };
}

/** Palace: the widest civic front. Low tiers: a fortified hall with corner towers and a banner. Later tiers: a central
 * tower with a dome, a gold cornice, and wings of colonnade. */
function palace(t: number): Built {
  if (t <= 1) return palaceLow(t);
  const W = 14; // the widest civic body (16 px with the cast)
  const m = [TIMBER, TIMBER, STONE, STONE, BRICK, BRICK, STONE, CONCRETE][t];
  const rows: string[] = [];
  if (t <= 3) {
    const [o, f] = t <= 1 ? ['a', 'd'] : ['Σ', 'u'];
    const hall = gable(o, f, 8, 4);
    const tower = (y: number): string => run(m, y === 0 ? 'EEE' : y === 1 ? 'ETE' : 'EWE');
    // low tiers: a central tower on the hall's apex, with a flag (team colour) on a pole
    if (t <= 1) rows.push(...centre([run(m, 'EEE'), run(m, 'ETE'), run(m, 'EEE'), run(m, 'EWE')], W));
    for (let y = 0; y < 4; y++) rows.push(tower(y) + hall[y] + tower(y));
    rows.push(run(m, 'EWE') + plain(o, 8) + run(m, 'EWE'));
  } else {
    const [o, f] = t <= 5 ? ['Θ', 'o'] : ['Θ', '~'];
    rows.push(...centre(gable(o, f, 4, 3), W));
    rows.push(...centre([run(m, 'EWTE'), run(m, 'EWWE')], W));
    rows.push(plain(m.o, W));
    rows.push(wallW(m, 'Y'.repeat(W - 2), W));
  }
  const banner = wallW(m, setCell(colonnade(W), 6, 'T'), W);
  const trim = wallW(m, 'o'.repeat(W - 2), W); // gold cornice band on the low tiers
  const count = t <= 3 ? 8 : 7;
  for (let i = 0; i < count; i++) {
    rows.push(i === 1 && t <= 3 ? banner : i === 0 && t <= 1 ? trim : wallW(m, colonnade(W), W));
  }
  rows.push(plain(m.o, W));
  return { body: rows, door: doorOf(W, 3, 'b', 3) };
}

/** Temple: low tiers a stepped ziggurat with its altar fire; later tiers a spire (gold, slate or terracotta), pale walls at 6. */
function temple(t: number): Built {
  const W = 12; // the main lot's 12-cell body (tiers 5 to 7 lot 14 less the cast)
  const m = MAT[t];
  if (t <= 2) return { body: ziggurat(m, W), door: doorOf(W, 3, 'r', 2) };
  if (t === 7) {
    // a round stone dome on a gold finial, over plain stone walls (no columns)
    const dome = [run(STONE, 'E'), run(STONE, 'EoE'), ...[2, 4, 6, 8, 10].map((k) => run(STONE, `E${'u'.repeat(k)}E`))];
    const walls = Array.from({ length: 8 }, () => wallW(STONE, 'WWWWWWWWWWW', W));
    return { body: [...centre(dome, W), ...walls, plain(STONE.o, W)], door: doorOf(W, 3, 'r', 3) };
  }
  const [o, f] = ({ 3: ['Θ', 'o'], 4: ['Ξ', '%'], 6: ['Θ', 'o'] } as Record<number, string[]>)[t];
  const palewalls = t === 6;
  const rows = palewalls
    ? Array.from({ length: 9 }, () => pale(fitTo('}}{'.repeat(6), 11), W))
    : storeys(m, colonnade(W), W, 9);
  if (t === 4) rows.splice(0, 1, wallW(m, 'Y'.repeat(W - 2), W));
  const steps = run(STONE, `E${'u'.repeat(W - 2)}E`);
  return { body: [...gable(o, f, W, 6), plain(o, W), ...rows, steps, plain(STONE.o, W)], door: doorOf(W, 3, 'r', 3) };
}

/** School: a bell cupola on the roof over classroom windows, and a small fenced yard (timber posts and a rail) at the foot. */
function school(t: number): Built {
  const W = 13;
  const m = t === 6 ? OCHRE : BRICK; // red brick at tier 4, ochre brick at tier 6 (never pale or grey)
  // a square bell tower: a flat parapet, a belfry with a gold bell, and a course over the roof
  const top = [...centre([run(m, 'EEEEE'), run(m, 'EWWWE'), run(m, 'EWoWE'), run(m, 'EWWWE'), run(m, 'EEEEE')], W), plain(m.o, W)];
  const yard = ['a.a.a.a.a.a.a', 'a'.repeat(W)];
  return { body: [...top, ...storeys(m, windows(W), W, 9), plain(m.o, W), ...yard], door: doorOf(W, 3, 'd') };
}

/** Library: a darker stone front, a pediment with a lamp on the apex, and shelves of book spines in the storeys (no gold ticker). */
function library(t: number): Built {
  const W = 13;
  const m = t === 2 ? STONE : LIGHT;
  // tier 4: a verdigris (green copper) dome on light stone walls
  const DOME: Mat = { o: 'g', w: 'K', l: 'K', g: ')' };
  const roof = t === 2
    ? [...centre([run(STONE, 'EEE'), run(STONE, 'EoE')], W), ...gable('Σ', 's', W, 4), plain('Σ', W)]
    : [...centre([run(DOME, 'EEE'), run(DOME, 'EWWWE'), run(DOME, 'EWWWWWE'), run(DOME, 'EWWWWWWWE')], W), plain('Ξ', W)];
  return { body: [...roof, ...storeys(m, books(W), W, 9), plain(m.o, W)], door: doorOf(W, 3, 'g') };
}

/** University: a clock tower (stone) or a glass-topped tower (concrete) over a long front, on a lawn strip. */
function university(t: number): Built {
  const W = 13;
  // pale stucco front; the clock tower has a 3x3 light face in a gold ring; a green roof (tier 3) or slate (tier 6)
  const [ro, rf] = t === 3 ? ['h', 'i'] : ['Θ', '_'];
  const tower = [
    ...centre(gable(ro, rf, 5, 3), W),
    ...centre([run(PALE, 'EoooE'), run(PALE, 'EoOoE'), run(PALE, 'EoooE'), run(PALE, 'EWWWE')], W),
    plain(PALE.o, W),
  ];
  const front = Array.from({ length: 8 }, () => pale('}2}}2}}2}}2}', W));
  return { body: [...tower, ...front, plain(PALE.o, W), plain('h', W)], door: doorOf(W, 3, 'p') };
}

/** Hospital: white stucco walls, rows of steel-framed windows, and a large red cross on the front. */
function hospital(t: number): Built {
  const W = 13;
  const body = [plain('Π', W)];
  for (let i = 0; i < (t === 6 ? 12 : 10); i++) body.push(pale(i % 2 === 0 ? '}}M}}}M}}M' : '}}}}}}}}}}}', W));
  body.push(plain('Π', W));
  return { body, door: doorOf(W, 3, '2'), extra: { front: crossBig(4, 2) } };
}

/** Market: striped awnings over the shopfronts, one at each storey and one above the door. */
function market(t: number): Built {
  const W = 13;
  const m = t === 1 ? TIMBER : t === 3 ? BRICK : CONCRETE;
  const rows = [plain(m.o, W), wallW(m, windows(W), W), awning(m, W), wallW(m, windows(W), W), wallW(m, windows(W), W),
    awning(m, W), wallW(m, windows(W), W), wallW(m, windows(W), W), wallW(m, windows(W), W), plain(m.o, W)];
  return { body: rows, door: doorOf(W, 3, 'F') };
}

/** Bank: dark stone with barred windows, a balustrade on a flat roof, and a gold coin medallion above the door. */
function bank(t: number): Built {
  const W = 13;
  // a stone pediment over the front (bank silhouette, not the mint's box with a chimney)
  const body = [...centre(gable('Σ', 's', 7, 3), W), plain('Σ', W), `Σ${fitTo('sΣsΣsΣsΣsΣs', W - 2)}Σ`, ...storeys(STONE, fitTo('sΘssΘssΘssΘ', W - 2), W, t === 6 ? 11 : 9), plain('Σ', W)];
  const coin: Painter = (rows) => {
    const n = rows.length;
    ['ooo', 'oOo', 'ooo'].forEach((s, i) => { rows[n - 8 + i] = put(rows[n - 8 + i], 5, s); });
    return rows;
  };
  return { body, door: doorOf(W, 3, '1'), extra: { front: coin } };
}

/** Office tower: floors of glass bands between concrete, a plant box on top (concrete); a glass curtain wall (glass). */
function office(t: number): Built {
  const W = 13;
  const m = t === 6 ? CONCRETE : GLASS;
  const rows = Array.from({ length: 10 }, (_, i) => (i % 2 === 0 ? wallW(m, 'GGGGGGGGGGG', W) : wallW(m, 'WWWWWWWWWWW', W)));
  const crown = t === 6 ? centre([run(m, 'EEEEEEE'), run(m, 'EWWWWWE')], W) : centre(gable('Θ', '_', 7, 3), W);
  return { body: [...crown, plain(m.o, W), ...rows, plain(m.o, W)], door: doorOf(W, 3, 'Δ') };
}

/** Harbour: a warehouse on a stone quay, with a slate crane standing over the water side. */
function harbor(t: number): Built {
  const W = 13, B = 9;
  const m = MAT[t];
  const shed = [...gable(m.o, t === 1 ? 'd' : m.l, B, 4), ...storeys(m, 'WWWWWWW', B, 7), plain(m.o, B)];
  // the quay: an outline course, the paving, an outline course (every paved cell has outline above and below)
  const quay = [plain(STONE.o, W), run(STONE, `E${fitTo('u'.repeat(W), W - 2)}E`), plain(STONE.o, W)];
  const body = shed.map((r) => r + '.'.repeat(W - B));
  for (let y = 0; y < 8; y++) body[y] = put(body[y], 11, 'Θ'); // the crane's post
  for (let x = 9; x <= 11; x++) body[0] = put(body[0], x, 'Θ'); // its jib
  return { body: [...body, ...quay], door: doorOf(B, 3, 'v') };
}

/** Warehouse: a two-storey timber storehouse with a tall gable roof, a loft door under a hoist beam and pulley, and a wide ground door. */
function warehouse(): Built {
  const W = 14, m = TIMBER; // the palace's 14-cell body is the widest civic front that passes the lint
  const roof = centre(gable(m.o, 'd', 9, 5), W); // five rows: a tall gable
  const rows = [
    ...roof,
    plain(m.o, W), // eave
    ...storeys(m, 'WWWWWWWWWWWW', W, 4), // upper storey (loft)
    plain(m.o, W), // floor beam
    ...storeys(m, 'WWWWWWWWWWWW', W, 4), // ground storey
    plain(m.o, W), // plinth
  ];
  const loft: Painter = (r) => {
    const out = [...r];
    out[5] = put(out[5], 7, 'o'); // pulley on the eave
    out[6] = put(out[6], 4, 'aaaaaa'); // hoist beam over the loft door
    out[7] = put(out[7], 5, 'aaaa'); // loft door: dark opening
    out[8] = put(out[8], 5, 'aaaa');
    return out;
  };
  return { body: rows, door: doorOf(W, 8, 'N', 4, 'a'), extra: { front: loft } }; // outline transom: the floor beam row
}

/** Park: a light lawn with a path-side bench, two trees (outline canopies on a hedge base), and a hedge edge with a gate. */
function park(): Built {
  const W = 12;
  // one large tree: a six-row crown (light fill on dark outline, so it shows on grass), a bush, a trunk
  const crown = centre(gable('h', 'j', 10, 6), W);
  const lawn = 'h' + 'k'.repeat(W - 2) + 'h';
  // a stone walkway (kerbs above and below) leads to the gate; a timber fence with posts and a rail stands at the foot
  const walk = [plain('Σ', W), 'Σ' + 'u'.repeat(W - 2) + 'Σ', plain('Σ', W)];
  const fence = ['a.a.a.a.a.a.', plain('a', W)];
  return {
    body: [...crown, centre([plain('h', 10)], W)[0], ...centre([plain('a', 3), plain('a', 3)], W), plain('h', W), lawn, lawn, lawn, ...walk, ...fence],
    door: doorOf(W, 3, 'j', 2, 'h'),
  };
}

/** Granary: two round-topped silos on a shed, with a gold-banded roof (timber at tier 1, concrete at tier 5). */
function granary(t: number): Built {
  const W = 13, m = t === 1 ? TIMBER : CONCRETE;
  const roof = t === 1 ? 'Φ' : 'Θ', fill = t === 1 ? '*' : '~';
  const top = gable(roof, fill, 4, 3); // each silo's dome: three rows, 4 wide
  const siloWall = run(m, 'EWWE');
  const rows: string[] = [];
  for (let y = 0; y < 11; y++) {
    if (y < 3) rows.push(top[y] + '.'.repeat(5) + top[y]);
    else rows.push(siloWall + (y === 3 ? plain(m.o, 5) : run(m, 'EWWWE')) + siloWall); // the shed's roof, then its walls
  }
  rows.push(plain(m.o, W));
  return { body: rows, door: doorOf(W, 3, 'e') };
}

/** Arena (a 2-tile landmark): an oval roof over a long windowed front, the arch door in the centre. */
function arena(t: number): Built {
  const W = 21;
  const m = t === 2 ? STONE : CONCRETE;
  const [o, f] = t === 2 ? ['Ξ', '%'] : ['Θ', '~']; // tier 6: slate roof, no glass
  // each course adds one cell a side, so a fill cell always has a cell above it
  const roof = [9, 11, 13, 15, 17, 19, 21].map((w, i) => centre([i === 0 ? o.repeat(w) : o + f.repeat(w - 2) + o], W)[0]);
  const body = [...roof, plain(o, W), ...storeys(m, windows(W), W, 10), plain(m.o, W)];
  return { body, door: doorOf(W, 5, 'λ', 4) };
}

/** Monument: an obelisk on a stepped plinth, a gold tip from tier 4. */
function monument(t: number): Built {
  const W = 9;
  const m = t <= 2 ? STONE : t === 4 ? BRICK : t === 6 ? CONCRETE : SLATE;
  const [o, f] = t <= 2 ? ['Σ', 'u'] : t === 4 ? ['Θ', 'o'] : t === 6 ? ['Π', '{'] : ['Θ', '~'];
  const shaft = [
    ...Array.from({ length: 8 }, () => centre([run(m, 'EWWWE')], W)[0]),
    ...Array.from({ length: 3 }, () => centre([run(m, 'EWWWWWE')], W)[0]),
    run(m, 'EWWWWWWWE'),
  ];
  return { body: [...centre(gable(o, f, 5, 3), W), ...shaft, plain(m.o, W)], door: doorOf(W, 3, 'x', 2) };
}

/** Research laboratory: pale walls under a slate observatory dome with an antenna (a glass dome and glass walls at tier 7). */
function lab(t: number): Built {
  const W = 13;
  const top = t === 7
    ? [...centre(['Θ', 'Θ'], W), ...centre(gable('Θ', ';', 7, 4), W)]
    : [...centre(['Θ', 'Θ'], W), ...centre(gable('Θ', '~', 7, 4), W)];
  const body = t === 7
    ? [...top, plain('Ψ', W), ...storeys(GLASS, windows(W, 'G'), W, 9), plain('Ψ', W)]
    : [...top, plain('Π', W), ...Array.from({ length: 9 }, (_, i) => pale(i % 2 === 0 ? '}M}}M}}M}}' : '}}}}}}}}}}}', W)), plain('Π', W)];
  return { body, door: doorOf(W, 3, 'z') };
}

/** One type's faces across its tiers (faces() stamps the entrance on the front and the posts on the back). */
const civicFaces = (key: string, tiers: number[], make: (t: number) => Built): SpriteSheet =>
  Object.assign({}, ...tiers.map((t) => {
    const { body, door, extra } = make(t);
    return faces(`bld32.${key}.${t}`, body, door, false, extra);
  }));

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
  ...civicFaces('PALACE', [0, 1, 2, 3, 4, 5, 6, 7], palace),
  ...civicFaces('TEMPLE', [0, 1, 2, 3, 4, 6, 7], temple),
  ...civicFaces('SCHOOL', [4, 6], school),
  ...civicFaces('LIBRARY', [2, 4], library),
  ...civicFaces('UNIVERSITY', [3, 6], university),
  ...civicFaces('HOSPITAL', [2, 5, 6], hospital),
  ...civicFaces('MARKET', [1, 3, 6], market),
  ...civicFaces('BANK', [4, 6], bank),
  ...civicFaces('OFFICE', [6, 7], office),
  ...civicFaces('HARBOR', [1, 4, 6], harbor),
  ...civicFaces('WAREHOUSE', [5], warehouse),
  ...civicFaces('PARK', [5], park),
  ...civicFaces('GRANARY', [1, 5], granary),
  ...civicFaces('ARENA', [2, 6], arena),
  ...civicFaces('MONUMENT', [0, 1, 2, 4, 6, 7], monument),
  ...civicFaces('LAB', [6, 7], lab),
};

export type { SpriteDef };
