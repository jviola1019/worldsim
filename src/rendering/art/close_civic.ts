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
 * Shading (layer 1b, civic materials only): a run of two or more W cells becomes L (lit, the first cell) then W then D (shade,
 * the last cell); `softFaces` then steps the row above each plinth down to the darkest two steps (the contact band), and a
 * sill keeps the entrance one row above it. Industry's materials have no shade key, so `run` leaves their W cells alone.
 * Materials: brick Γ = > (fire, police, guild, mint), concrete Π [ ] (fire, police, mint, exchange 6), stone Σ s u
 * (lighthouse base, exchange 6 and 7 columns, mint, plaza), glass Ψ , ; (fire 7 walls, exchange 4 and 5), slate Θ _ ~ @
 * (fire 7 tower, the police lamp), timber a c d (guild, tier 3). Fire bays use the key 'n' (CIVIC_ENTRANCE), not the trim 'm'.
 * Storeys are 10-12 rows; exceptions: the lighthouse lamp room and dome, and the plaza (a flat paved square).
 */
import { S, type SpriteDef, type SpriteSheet } from './types';
import { bodyHeight, castSoft } from './cast';
import { castShadowLen, luminanceOf, outlineKeys, PALETTE, RAMPS, SHADOW_SOFT_KEY } from './palette';
import { BUILDINGS } from '../../civilizations/buildings';
import { B, type BuildingKey } from '../../civilizations/buildingTypes';
import { OUTDOOR_FULL } from '../cityBlocks';

/** A material: outline `o`, wall `w`, lit `l`, glass `g`, and an optional shade `d`. */
export interface Mat { o: string; w: string; l: string; d?: string; g: string }

/**
 * The shaded civic materials (layer 1b): w is the wall, l one step above it (lit), d one step below it (shade), o the darkest.
 * Slate's step 1 is its own shade (not a key any sprite draws), so the slate wall is step 3 and its shade step 2.
 */
const SH_BRICK: Mat = { o: 'Γ', w: '<', l: '>', d: '=', g: ')' };
const SH_CONCRETE: Mat = { o: 'Π', w: ']', l: '{', d: '[', g: ')' };
const SH_STONE: Mat = { o: 'Σ', w: 't', l: 'u', d: 's', g: ')' };
const SH_GLASS: Mat = { o: 'Ψ', w: ',', l: ';', d: ')', g: '(' };
const SH_SLATE: Mat = { o: 'Θ', w: '~', l: '@', d: '_', g: 'ɑ' }; // its glass glyph is its own key (fix round 2), not the lit step
const SH_OCHRE: Mat = { o: 'Ξ', w: '%', l: '^', d: '#', g: ')' }; // terracotta ochre (there is no ochre ramp)
const SH_LIGHT: Mat = { o: 'Σ', w: 't', l: 'u', d: 's', g: ')' }; // light stone walls
const SH_PALE: Mat = { o: 'Π', w: 'ƒ', l: '}', d: 'ǀ', g: '(' }; // white stucco (its own keys ƒ and ǀ; concrete keeps { and ])
const SH_TIMBER: Mat = { o: 'a', w: 'c', l: 'd', d: 'b', g: ')' };
/** The shade specs of every civic material, read by the sprite tests (ruling d: the face colour is the declared w). */
export const CIVIC_SPECS = { mats: { BRICK: SH_BRICK, CONCRETE: SH_CONCRETE, STONE: SH_STONE, GLASS: SH_GLASS, SLATE: SH_SLATE, OCHRE: SH_OCHRE, LIGHT: SH_LIGHT, PALE: SH_PALE, TIMBER: SH_TIMBER } };
/** Iron (industry, layer 1b): the grey rock ramp. Its glazing is 'ɠ' (dark grey, not civic's '2'), its shade 'ɡ' (not its glazing). */
const SH_IRON: Mat = { o: '1', w: '3', l: '4', d: 'ɡ', g: 'ɠ' }; // the iron ramp (palette RAMPS.iron): outline 1, wall 3, lit 4, shade ɡ
/** Olive (industry's barracks, layer 1b): the dry-grass ramp, outline 'ʂ' (step 0), wall 'Y' (2), lit 'ʄ' (3), shade 'X' (1). */
const SH_OLIVE: Mat = { o: 'ʂ', w: 'Y', l: 'ʄ', d: 'X', g: 'ɠ' };
/** Industry's flat faces, shaded in fix round 1: the farm barn (its own keys, the corrupt ramp's red), the greenhouse and naval
 * snow (the snow ramp) and the plantation thatch (the thatch ramp). Each spec's steps are read by the sprite tests. */
const SH_BARN: Mat = { o: 'Ā', w: 'Ć', l: 'ā', d: 'ć', g: 'ɠ' };
const SH_SNOW: Mat = { o: 'Ă', w: 'Ŵ', l: '7', d: '5', g: 'ɠ' };
const SH_THATCH: Mat = { o: 'Φ', w: 'Ɵ', l: '+', d: '&', g: 'ɠ' };
/** Every shaded material the shared pass knows: civic's, industry's iron and olive, and fix round 1's barn, snow and thatch. */
export const SHADED_MATS: Record<string, Mat> = { ...CIVIC_SPECS.mats, IRON: SH_IRON, OLIVE: SH_OLIVE, BARN: SH_BARN, SNOW: SH_SNOW, THATCH: SH_THATCH };
/** The industry glass recess (fix round 1, reveal rule): one ramp step darker than the pane glazing 'ɠ'. */
const GLASS_RECESS = 'ă';

/** Each building's entrance key (its door or bays), stamped on the front foot. Fire bays use 'n' (bright red), not the trim's 'm'. */
export const CIVIC_ENTRANCE: Record<string, string> = {
  FIRE_STATION: 'n', POLICE_STATION: 'Θ', LIGHTHOUSE: 'Φ', GUILD_HALL: 'r', STOCK_EXCHANGE: 'Γ', MINT: 'Θ',
  // Task 10 (civic and commerce): one key each, none used by its own body's outline or wall cells
  PALACE: 'M', TEMPLE: 'r', SCHOOL: 'K', LIBRARY: 'g', UNIVERSITY: 'p', HOSPITAL: '2', MARKET: 'F', BANK: '1', OFFICE: 'Δ',
  HARBOR: 'v', WAREHOUSE: 'N', PARK: 'j', GRANARY: 'e', ARENA: 'λ', MONUMENT: 'x', LAB: 'z',
};

const codes = (m: Mat): Record<string, string> => ({ W: m.w, V: m.l, G: m.g, E: m.o, ...(m.d ? { L: m.l, D: m.d } : {}), N: 'O', K: 'y', Q: 'z', R: 'm', Y: 'o', H: 'i', T: 'T' });

/**
 * A row of pattern cells, optionally indented by transparent cells. Every run of two or more wall cells is shaded: its first
 * cell is the lit step (L) and its last the shade step (D), so each wall has a lit column on its left and a deep one on its right.
 */
export function run(m: Mat, pattern: string, indent = 0): string {
  const map = codes(m);
  const shaded = m.d ? pattern.replace(/W{2,}/g, (r) => `L${'W'.repeat(r.length - 2)}D`) : pattern;
  return '.'.repeat(indent) + [...shaded].map((c) => map[c] ?? c).join('');
}

/** The contact step of each material key: a wall to its shade, a lit cell to its wall (the darkest two non-outline steps). */
/** The civic keys of each ramp by step, read from the shaded materials (outline 0, shade 1, wall 2, lit 3). */
const CIVIC_STEP = new Map<string, Map<number, string>>();
for (const mt of Object.values(SHADED_MATS)) for (const k of [mt.o, mt.d!, mt.w, mt.l]) {
  const hit = rampStep(k);
  if (hit && !CIVIC_STEP.get(hit.ramp)?.has(hit.i)) CIVIC_STEP.set(hit.ramp, (CIVIC_STEP.get(hit.ramp) ?? new Map()).set(hit.i, k)); // the first material keeps each step (pale stucco shares concrete's hexes)
}
/** Civic wall key to its lit and shade keys, and the civic outline keys (fix round 1: the shared shading pass). */
const CIVIC_LD = new Map(Object.values(SHADED_MATS).map((mt) => [mt.w, { l: mt.l, d: mt.d! }] as const));
const CIVIC_LIT = new Set(Object.values(SHADED_MATS).map((mt) => mt.l));
const CIVIC_OUT = new Set(Object.values(SHADED_MATS).map((mt) => mt.o));
/** The wall keys that are no other material's lit step. */
const PLAIN_W = new Map([...CIVIC_LD].filter(([k]) => !CIVIC_LIT.has(k)));
/** Every civic lit and shade key (the cells that carry a wall's shading). */
const SHADE_KEYS = new Set([...CIVIC_LIT, ...Object.values(SHADED_MATS).map((mt) => mt.d!)]);
/**
 * Fix round 1: shades what the pattern did not. Every unshaded wall or roof run of two or more cells gets a lit first cell and a
 * shade last cell (the run convention of `run`); the top row of a band two or more rows thick (under an outline) is the eave
 * highlight (lit, so a one-row roof keeps its body colour); the wall row under a lit eave is the under-eave recess (shade). Rows that already came from `run` are left alone.
 */
function shadeRuns(body: string[]): string[] {
  const runs = body.map((row) => {
    const out = [...row];
    for (const m of row.matchAll(/(.)\1*/g)) {
      const x = m.index!, ld = CIVIC_LD.get(m[1]);
      if (ld && m[0].length >= 2) { out[x] = ld.l; out[x + m[0].length - 1] = ld.d; }
    }
    return out;
  });
  const plain = (y: number, x: number) => PLAIN_W.has(body[y]?.[x] ?? '.') && runs[y][x] === body[y][x];
  const eaveAt = (y: number, x: number) => plain(y, x) && CIVIC_OUT.has(body[y - 1]?.[x] ?? '.') && PLAIN_W.has(body[y + 1]?.[x] ?? '.');
  const eave = runs.map((row, y) => row.map((c, x) => (eaveAt(y, x) ? PLAIN_W.get(body[y][x])!.l : c)));
  return eave.map((row, y) => closeSegments(row.map((c, x) => (plain(y, x) && eaveAt(y - 1, x) ? PLAIN_W.get(body[y][x])!.d : c)).join('')));
}
/** The material of each wall key (its wall, lit and shade keys as one string). */
const TRIPLE_OF = new Map<string, string>();
{
  const seen = new Map<string, string>();
  const wallKeys = new Set(Object.values(SHADED_MATS).flatMap((mt) => [mt.w, mt.l, mt.d!]));
  for (const mt of Object.values(SHADED_MATS)) if (!wallKeys.has(mt.g)) seen.set(mt.g, ''); // a window glyph that is no wall key is not a wall
  for (const mt of Object.values(SHADED_MATS)) for (const k of [mt.w, mt.l, mt.d!]) seen.set(k, seen.has(k) && seen.get(k) !== `${mt.w}${mt.l}${mt.d}` ? '' : `${mt.w}${mt.l}${mt.d}`);
  for (const [k, t] of seen) if (t) TRIPLE_OF.set(k, t);
}
/** closeSegments on a finished face, except its contact row (the plinth's band is dark by design). */
function closeFace(row: string, y: number, all: string[]): string {
  return y === all.length - 2 ? row : closeSegments(row);
}
/** Window keys: every glass glyph and every glass wall key, minus the keys of the other materials (slate's glass glyph is `ɑ`, its own key). */
const NON_GLASS_KEYS = new Set(Object.entries(SHADED_MATS).filter(([n]) => n !== 'GLASS').flatMap(([, mt]) => [mt.w, mt.l, mt.d!]));
const WINDOW_GLYPH = new Set([...Object.values(SHADED_MATS).map((mt) => mt.g), CIVIC_SPECS.mats.GLASS.w, CIVIC_SPECS.mats.GLASS.l, CIVIC_SPECS.mats.GLASS.d!].filter((k) => !NON_GLASS_KEYS.has(k)));
/** A finished face: the segment pass, the window reveal, then the segment pass again (the reveal can leave a segment without its lit cell). */
export const PRE_REVEAL: Record<string, string[]> = {}; // each face's rows before the window reveal (the reveal test finds its openings here)
function finish(id: string, rows: string[], industry = false): string[] {
  const closed = rows.map(closeFace);
  PRE_REVEAL[id] = closed;
  return reveal(closed, industry).map(closeFace);
}
/**
 * Fix round 1b (window reveals): in every window opening of 2x2 or more (a 4-connected group of window glyphs, by bounding box),
 * the top row and the left column take the host wall's shade key, since light from the top left leaves the inner top and left
 * edges in shadow. The host is the wall material the opening touches (never the glass); a window of one cell is left alone.
 */
function reveal(rows: string[], industry = false): string[] {
  const out = rows.map((r) => [...r]);
  const seen = new Set<string>();
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    if (!WINDOW_GLYPH.has(rows[y][x]) || seen.has(`${x},${y}`)) continue;
    const comp: [number, number][] = [], stack: [number, number][] = [[x, y]];
    seen.add(`${x},${y}`);
    while (stack.length) {
      const [cx, cy] = stack.pop()!;
      comp.push([cx, cy]);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (ny < 0 || ny >= rows.length || nx < 0 || nx >= rows[ny].length || seen.has(`${nx},${ny}`) || !WINDOW_GLYPH.has(rows[ny][nx])) continue;
        seen.add(`${nx},${ny}`);
        stack.push([nx, ny]);
      }
    }
    const minX = Math.min(...comp.map((c) => c[0])), minY = Math.min(...comp.map((c) => c[1]));
    const w = Math.max(...comp.map((c) => c[0])) - minX + 1, h = Math.max(...comp.map((c) => c[1])) - minY + 1;
    if (w < 2 || h < 2) continue;
    // the host: the most-touched wall material around the opening (the glass walls are not hosts)
    const hosts = new Map<string, number>();
    for (const [cx, cy] of comp) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const t = TRIPLE_OF.get(rows[cy + dy]?.[cx + dx] ?? '.');
      if (t && t !== TRIPLE_OF.get(')')) hosts.set(t, (hosts.get(t) ?? 0) + 1);
    }
    const host = [...hosts].sort((a, b) => b[1] - a[1])[0];
    // a hostless pane (glass beside glass only) takes the glass spec's own recess key (fix round 2)
    let recess = host ? host[0][2] : CIVIC_SPECS.mats.GLASS.d!;
    if (industry) {
      // fix round 1 (industry): a recess is darker than its pane, or it is the industry glass recess (a host's shade that is not darker is not used)
      const panes = comp.map(([cx, cy]) => rows[cy][cx]), pane = panes.sort((a, b) => panes.filter((k) => k === b).length - panes.filter((k) => k === a).length)[0];
      if (!host || luminanceOf(recess) >= luminanceOf(pane)) recess = GLASS_RECESS;
    }
    for (const [cx, cy] of comp) if (cy === minY || cx === minX) out[cy][cx] = recess;
  }
  return out.map((r) => r.join(''));
}
/**
 * Fix round 1: a wall segment left without its lit or shade cell (a narrowed run, a post, a door, or a dark rib) gets the step it
 * lacks: the first cell becomes lit, the last shade. A segment that already has both is left alone (the `run` convention).
 */
function closeSegments(row: string): string {
  const out = [...row];
  for (let x = 0; x < row.length; ) {
    const t = TRIPLE_OF.get(row[x]);
    if (!t) { x++; continue; }
    let e = x;
    while (e + 1 < row.length && TRIPLE_OF.get(row[e + 1]) === t) e++;
    const [w, l, d] = t;
    const seg = row.slice(x, e + 1);
    if (e > x && !seg.includes(d)) out[e] = d; // the segment's far edge is its shade
    if (e > x && !seg.includes(l)) out[x] = l; // and its near edge is its lit step
    x = e + 1;
  }
  return out.join('');
}
/** The row above the plinth steps down one shade, so the contact band reads as the darkest two steps (the foot is in shade). */
function contactBand(body0: string[]): string[] {
  const body = shadeRuns(body0);
  const out = [...body], y = body.length - 2;
  out[y] = [...body[y]].map((c) => {
    const hit = rampStep(c);
    if (!hit || hit.i < 2) return c; // the outline and the shade stay; a wall or lit cell steps down
    const steps = CIVIC_STEP.get(hit.ramp);
    return steps?.get(1) ?? steps?.get(2) ?? c;
  }).join('');
  return out;
}
/** The ramp and step of a palette key (the first ramp that holds its colour), or null. */
function rampStep(key: string): { ramp: string; i: number } | null {
  const hex = PALETTE[key]?.toLowerCase();
  if (!hex || key === SHADOW_SOFT_KEY) return null;
  for (const [ramp, colours] of Object.entries(RAMPS)) {
    const i = colours.indexOf(hex);
    if (i >= 0) return { ramp, i };
  }
  return null;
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
export interface Extra { front?: Painter; back?: Painter; industry?: boolean }

function face(body: string[], door: Door | null, front: boolean, gate: boolean, sill = false): string[] {
  const n = body.length;
  const out = [...body];
  const h = door?.h ?? 2; // the entrance's height in rows, above the plinth; the transom is the row above it
  const last = sill ? n - 3 : n - 2; // a civic entrance stops above the foot's contact row: the sill is the shaded band
  const top = last - h + 1; // the entrance's top row: h rows from top to last, so the sill moves the door up, not shorter
  if (door && front) {
    const cells = [...door.key.repeat(door.w)];
    if (door.pillar) cells[Math.floor(door.w / 2)] = door.pillar;
    // brace: one string per door row (w cells each, '#' = the door key), e.g. an X-braced barn door
    const rowsOf = (y: number) => (door.brace ? door.brace[y - top].replace(/#/g, door.key) : cells.join(''));
    for (let y = top; y <= last; y++) out[y] = put(out[y], door.at, rowsOf(y));
    const t = top - 1;
    out[t] = put(out[t], door.at, door.transom.repeat(door.w));
  } else if (!front) {
    const W = body[0].length;
    for (let y = top; y <= last; y++) {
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
      // a lit or shade cell is the wall's shading: deleting its column breaks the run (fix round 1), so it costs most
      const cost = edgeFaults(cut) * 1000 + rows.filter((r) => SHADE_KEYS.has(r[c])).length * 100 + rows.filter((r) => r[c] !== r[c - 1]).length;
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
function fitLot(id: string, body: string[], door: Door | null, soft: boolean): { body: string[]; door: Door | null } {
  const m = /^bld32\.([A-Z_]+)\.(\d)$/.exec(id);
  if (!m) return { body, door };
  const def = BUILDINGS[B[m[1] as BuildingKey]];
  if (!def || def.footprint !== 1 || def.category === 'residential') return { body, door };
  // the soft cast grows by castShadowLen(bodyHeight) px, so the body narrows by the cast's extra length over the old 2 px
  const extra = soft ? castShadowLen(bodyHeight(body)) - 2 : 0;
  // the outdoor types fill their full-width main lot (cityBlocks OUTDOOR_FULL, 22 px at its narrowest)
  if (OUTDOOR_FULL.has(B[m[1] as BuildingKey])) return narrow(body, door, 22 - extra);
  return narrow(body, door, 12 - extra); // 12 + the 2 px cast fits the tier 5 to 7 lot (14); a sprite can serve those tiers
}


/** A civic or commerce building's faces: shaded walls, a contact band on the foot, and the see-through cast (layer 1b). */
export function softFaces(id: string, body0: string[], door0: Door | null, gate = false, extra: Extra = {}): SpriteSheet {
  const fit = fitLot(id, body0, door0, true);
  const body = contactBand(fit.body), door = fit.door;
  return {
    // the posts and the door cut into walls, so each finished face gets its missing lit or shade cells last (fix round 1)
    [`${id}.front`]: S(castSoft(finish(`${id}.front`, face(extra.front ? extra.front(body) : body, door, true, gate, true), !!extra.industry))),
    [`${id}.back`]: S(castSoft(finish(`${id}.back`, face(extra.back ? extra.back(body) : body, door, false, gate, true), !!extra.industry))),
  };
}

/** The plaza's faces: front has steps across its foot, back has planters at each end. */
function plazaFaces(id: string, body0: string[]): SpriteSheet {
  const body = contactBand(fitLot(id, body0, null, true).body);
  const n = body.length, W = body[0].length;
  const front = [...body], back = [...body];
  for (const y of [n - 3, n - 2]) {
    front[y] = front[y].slice(0, 1) + front[n - 2][1].repeat(W - 2) + front[y].slice(W - 1); // the contact step, as the foot
    back[y] = back[y].slice(0, 1) + 'ii' + back[y].slice(3, W - 3) + 'ii' + back[y].slice(W - 1);
  }
  return { [`${id}.front`]: S(castSoft(finish(`${id}.front`, front))), [`${id}.back`]: S(castSoft(finish(`${id}.back`, back))) };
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
  const m = SH_BRICK;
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
  const m = SH_CONCRETE;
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
    '........' + 'ΘΘΘΘΘ', ...fireTower(SH_SLATE, 'N'),
    plain('Θ', 13),
    'Θ' + '_'.repeat(11) + 'Θ',
    plain('Θ', 13),
    ...Array.from({ length: 11 }, () => wall(SH_GLASS, 'WEWWEWWEWWW')),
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
  const m = SH_BRICK;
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
  const m = SH_CONCRETE;
  const upper = [wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WKKWWWWWKKW'), wall(m, 'WWWWWWWWWWW'), wall(m, 'WWWWWWWWWWW')];
  const ground = Array.from({ length: 10 }, () => wall(m, 'WWWWWWWWWWW'));
  return [...LAMP3, plain('Π', 13), 'Π' + '{'.repeat(11) + 'Π', plain('Π', 13), ...upper, wall(m, 'KKKKKKKKKKK'), ...ground, plain('Π', 13)];
}
/** Tier 7: brick masonry with no window columns. A flag on a slate pole stands on the blue lamp; one blue band. */
function police7(): string[] {
  const m = SH_BRICK;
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
  const top: string[] = [...gable('Θ', '_', W, 3), run(SH_GLASS, 'EEGNNNGEE'), plain('Θ', W)];
  const base: string[] = [run(SH_STONE, 'EWWWWWWWE'), run(SH_STONE, 'EWWWWWWWE'), run(SH_STONE, 'EWWWWWWWE'), plain('Σ', W)];
  const shaft = h - top.length - base.length;
  const bands: string[] = [];
  for (let i = 0; i < shaft; i++) bands.push(run(SH_BRICK, `E${(Math.floor(i / 3) % 2 === 0 ? 'n' : '6').repeat(7)}E`));
  return [...top, ...bands, ...base];
}

// ───────────────────────────── GUILD HALL (68): a wider gable, a 5 px board on a bracket beside the door ─────────────────────────────

/** The hall: a five-row gable (wider than before), an eave, eleven storey rows with the board, and the plinth. */
function guildHall(m: Mat, gableOutline: string, gableFill: string, storey: string[]): string[] {
  return [...gable(gableOutline, gableFill, 13, 5), plain(gableOutline, 13), ...storey, plain(m.o, 13)];
}
/** The board: a bracket (a) at col 5, a five-cell team board across cols 6 to 10, two rows. */
const BOARD = ['WWWWaTTTTTW', 'WWWWWTTTTTW'];
const GUILD_DOOR: Door = { at: 2, w: 3, key: 'r', transom: 'O' };

/** Tier 3 timber: a timber-framed hall. */
function guild3(): string[] {
  const m = SH_TIMBER;
  const storey = [
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'),
    wall(m, BOARD[0]), wall(m, BOARD[1]),
    wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWEWWWEWWWW'), wall(m, 'WWWWWWWWWWW'),
  ];
  return guildHall(m, 'a', 'c', storey);
}
/** Tier 4 brick: a tile gable above a brick hall, the same board. */
function guild4(): string[] {
  const m = SH_BRICK;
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
  const storey = Array.from({ length: 10 }, (_, i) => wall(m, i === 9 ? 'WWWWWWWWWWW' : col)); // the foot storey is plain wall
  return [...gable(m.o, pediment, 13, 4), plain(m.o, 13), wall(m, 'YYYYYYYYYYY'), ...storey, plain(m.o, 13)];
}
const EXCHANGE_DOOR: Door = { at: 5, w: 3, key: 'Γ', transom: 'o' };

// ───────────────────────────── MINT (70): a strongroom, a stack, gold ─────────────────────────────

/**
 * Layer 3b rounder roofs: cut a flat roof row's two end cells and the row under it by one, so the roof reads as a cap, not a
 * box. The width, the door and the anchor do not change; the new edge cells are the outline key.
 */
function roundCap(rows: string[], top: number, outline: string): string[] {
  const out = [...rows];
  const w = out[top].length;
  out[top] = `..${out[top].slice(2, w - 2)}..`;
  out[top + 1] = `.${outline}${out[top + 1].slice(2, w - 2)}${outline}.`;
  return out;
}

/** A strongroom: a block with slit windows above the foot and a vault door. Tier 2: a gold cornice and a vault wheel on the front. */
function mint(tier: number): string[] {
  const m = tier >= 5 ? SH_CONCRETE : SH_STONE;
  const rows: string[] = [];
  if (tier >= 3) for (let i = 0; i < 7; i++) rows.push(run(SH_BRICK, i === 0 ? 'EEEEEEE' : 'EWWWWWE', 6));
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
  return tier >= 3 ? roundCap(rows, 7, m.o) : rows; // the cornice under the stack (row 7) is the roof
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
  const paver = tier >= 5 ? SH_BRICK : SH_STONE;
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
const MAT: Record<number, Mat> = { 0: SH_TIMBER, 1: SH_TIMBER, 2: SH_STONE, 3: SH_STONE, 4: SH_BRICK, 5: SH_BRICK, 6: SH_CONCRETE, 7: SH_GLASS };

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
const colonnade = (W: number): string => fitTo('VWWW'.repeat(W), W - 2);
/** A window band: dark glazing (literal shade 2) in a wall. Blue glass is reserved for the office and the tier-7 lab. */
const windows = (W: number, glass = '2'): string => fitTo(`W${glass}${glass}W`.repeat(W), W - 2);
/** A library's shelves: book spines in purple, brown and blue between light pillars. */
const books = (W: number): string => fitTo('WWpcy'.repeat(W), W - 2);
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
  const W = 14, m = SH_TIMBER; // the widest civic body (16 px with the cast)
  const hall = ['..aa..', '.adda.', 'adddda', 'adddda']; // a gable of four rows, 6 cells wide
  // flag on a pole, then a central tower (cap and two storeys) over the hall's apex
  const rows: string[] = centre([run(m, 'EEEE'), run(m, 'ETTE'), run(m, 'EEEE'), run(m, 'EWWE'), run(m, 'EWWE')], W);
  for (let j = 0; j < 11; j++) {
    const side = run(m, j === 0 ? 'EEEE' : j === 1 ? 'EooE' : j === 6 ? 'ETTE' : 'EWWE'); // gold cap, banner on the flanks
    const mid = j < 4 ? hall[j] : run(m, `E${(j === 4 ? 'o' : 'W').repeat(4)}E`); // hall roof, then the gold trim and the walls
    rows.push(side + mid + side);
  }
  rows.push(plain(SH_STONE.o, W), `${SH_STONE.o}${'u'.repeat(W - 2)}${SH_STONE.o}`, plain(SH_STONE.o, W)); // stone base course
  return { body: rows, door: doorOf(W, 3, 'M', 3, 'O') };
}

/** Palace: the widest civic front. Low tiers: a fortified hall with corner towers and a banner. Later tiers: a central
 * tower with a dome, a gold cornice, and wings of colonnade. */
function palace(t: number): Built {
  if (t <= 1) return palaceLow(t);
  const W = 14; // the widest civic body (16 px with the cast)
  const m = [SH_TIMBER, SH_TIMBER, SH_STONE, SH_STONE, SH_BRICK, SH_BRICK, SH_STONE, SH_CONCRETE][t];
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
  return { body: rows, door: doorOf(W, 3, 'M', 3) };
}

/** Temple: low tiers a stepped ziggurat with its altar fire; later tiers a spire (gold, slate or terracotta), pale walls at 6. */
function temple(t: number): Built {
  // 11 cells at the 18-row tiers (the cast is 3 px, so 11 + 3 fits the 14-cell lot); 12 at the low ziggurat tiers
  const W = t <= 2 ? 12 : 11;
  const m = MAT[t];
  if (t <= 2) return { body: ziggurat(m, W), door: doorOf(W, 3, 'r', 2) };
  if (t === 7) {
    // a round stone dome on a gold finial, over plain stone walls (no columns)
    const dome = [run(SH_STONE, 'E'), run(SH_STONE, 'EoE'), ...[1, 3, 5, 7, 9].map((k) => run(SH_STONE, `E${'u'.repeat(k)}E`))];
    const walls = Array.from({ length: 8 }, () => wallW(SH_STONE, 'WWWWWWWWWWW', W));
    return { body: [...centre(dome, W), ...walls, plain(SH_STONE.o, W)], door: doorOf(W, 3, 'r', 3) };
  }
  const [o, f] = ({ 3: ['Θ', 'o'], 4: ['Ξ', '%'], 6: ['Θ', 'o'] } as Record<number, string[]>)[t];
  const palewalls = t === 6;
  const rows = palewalls
    ? Array.from({ length: 9 }, () => wallW(SH_PALE, 'WWWWWWWWWWW', W))
    : storeys(m, colonnade(W), W, 9);
  if (t === 4) rows.splice(0, 1, wallW(m, 'Y'.repeat(W - 2), W));
  const steps = run(SH_STONE, `E${'u'.repeat(W - 2)}E`);
  return { body: [...gable(o, f, W, 6), plain(o, W), ...rows, steps, plain(SH_STONE.o, W)], door: doorOf(W, 3, 'r', 3) };
}

/** School: a bell cupola on the roof over classroom windows, a plain foot storey under the entrance (no yard: the entrance is on the wall). */
function school(t: number): Built {
  const W = 13;
  const m = t === 6 ? SH_OCHRE : SH_BRICK; // red brick at tier 4, ochre brick at tier 6 (never pale or grey)
  // a square bell tower: a flat parapet, a belfry with a gold bell, and a course over the roof
  const top = [...centre([run(m, 'EEEEE'), run(m, 'EWWWE'), run(m, 'EWoWE'), run(m, 'EWWWE'), run(m, 'EEEEE')], W), plain(m.o, W)];
  return { body: [...top, ...storeys(m, windows(W), W, 8), wallW(m, 'WWWWWWWWWWW', W), plain(m.o, W)], door: doorOf(W, 3, 'K') };
}

/** Library: a darker stone front, a pediment with a lamp on the apex, and shelves of book spines in the storeys (no gold ticker). */
function library(t: number): Built {
  const W = 13;
  const m = t === 2 ? SH_STONE : SH_LIGHT;
  // tier 4: a verdigris (green copper) dome on light stone walls
  const DOME: Mat = { o: 'g', w: 'K', l: 'K', g: ')' };
  const roof = t === 2
    ? [...centre([run(SH_STONE, 'EEE'), run(SH_STONE, 'EoE')], W), ...gable('Σ', 's', W, 4), plain('Σ', W)]
    : [...centre([run(DOME, 'EEE'), run(DOME, 'EWWWE'), run(DOME, 'EWWWWWE'), run(DOME, 'EWWWWWWWE')], W), plain('Ξ', W)];
  return { body: [...roof, ...storeys(m, books(W), W, 8), wallW(m, 'WWWWWWWWWWW', W), plain(m.o, W)], door: doorOf(W, 3, 'g') };
}

/** University: a clock tower (stone) or a glass-topped tower (concrete) over a long front, on a lawn strip. */
function university(t: number): Built {
  const W = 13;
  // pale stucco front; the clock tower has a 3x3 light face in a gold ring; a green roof (tier 3) or slate (tier 6)
  const [ro, rf] = t === 3 ? ['h', 'i'] : ['Θ', '_'];
  const tower = [
    ...centre(gable(ro, rf, 5, 3), W),
    ...centre([run(SH_PALE, 'EoooE'), run(SH_PALE, 'EoOoE'), run(SH_PALE, 'EoooE'), run(SH_PALE, 'EWWWE')], W),
    plain(SH_PALE.o, W),
  ];
  const front = Array.from({ length: 8 }, () => wallW(SH_PALE, 'WW22WWW22WW', W));
  return { body: [...tower, ...front, wallW(SH_PALE, 'WWWWWWWWWWW', W), plain('h', W)], door: doorOf(W, 3, 'p') };
}

/** Hospital: white stucco walls, rows of steel-framed windows, and a large red cross on the front. */
function hospital(t: number): Built {
  const W = 13;
  const body = [plain('Π', W)];
  for (let i = 0; i < (t === 6 ? 12 : 10); i++) body.push(wallW(SH_PALE, i % 2 === 0 ? 'WWMWWWMWWM' : 'WWWWWWWWWWW', W));
  body.push(plain('Π', W));
  return { body, door: doorOf(W, 3, '2'), extra: { front: crossBig(4, 2) } };
}

/** Market: striped awnings over the shopfronts, one at each storey and one above the door. */
function market(t: number): Built {
  const W = 13;
  const m = t === 1 ? SH_TIMBER : t === 3 ? SH_BRICK : SH_CONCRETE;
  const rows = [plain(m.o, W), wallW(m, windows(W), W), awning(m, W), wallW(m, windows(W), W), wallW(m, windows(W), W),
    awning(m, W), wallW(m, windows(W), W), wallW(m, windows(W), W), wallW(m, 'WWWWWWWWWWW', W), plain(m.o, W)];
  return { body: t === 1 || t === 3 || t === 6 ? roundCap(rows, 0, m.o) : rows, door: doorOf(W, 3, 'F') }; // layer 3b: the flat roof row
}

/** Bank: dark stone with barred windows, a balustrade on a flat roof, and a gold coin medallion above the door. */
function bank(t: number): Built {
  const W = 13;
  // a stone pediment over the front (bank silhouette, not the mint's box with a chimney)
  const body = [...centre(gable('Σ', 's', 7, 3), W), plain('Σ', W), `Σ${fitTo('sΣsΣsΣsΣsΣs', W - 2)}Σ`, ...storeys(SH_STONE, 'WWΘWWWΘWWWΘ', W, t === 6 ? 10 : 8), wallW(SH_STONE, 'WWWWWWWWWWW', W), plain('Σ', W)];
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
  const m = t === 6 ? SH_CONCRETE : SH_GLASS;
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
  const quay = [plain(SH_STONE.o, W), run(SH_STONE, `E${fitTo('u'.repeat(W), W - 2)}E`), plain(SH_STONE.o, W)];
  const body = shed.map((r) => r + '.'.repeat(W - B));
  for (let y = 0; y < 8; y++) body[y] = put(body[y], 11, 'Θ'); // the crane's post
  for (let x = 9; x <= 11; x++) body[0] = put(body[0], x, 'Θ'); // its jib
  return { body: [...body, ...quay], door: doorOf(B, 3, 'v') };
}

/** Warehouse: a two-storey timber storehouse with a tall gable roof, a loft door under a hoist beam and pulley, and a wide ground door. */
function warehouse(): Built {
  const W = 14, m = SH_TIMBER; // the palace's 14-cell body is the widest civic front that passes the lint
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
  const rail = run(SH_TIMBER, `E${'W'.repeat(W - 2)}E`); // a shaded timber rail; its foot row is the contact band
  const fence = [plain('a', W), rail, rail, rail, plain('a', W)];
  return {
    body: [...crown, centre([plain('h', 10)], W)[0], ...centre([plain('a', 3), plain('a', 3)], W), plain('h', W), lawn, lawn, lawn, ...walk, ...fence],
    door: doorOf(W, 3, 'j', 2, 'h'),
  };
}

/** Granary: two round-topped silos on a shed, with a gold-banded roof (timber at tier 1, concrete at tier 5). */
function granary(t: number): Built {
  const W = 13, m = t === 1 ? SH_TIMBER : SH_CONCRETE;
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
  const m = t === 2 ? SH_STONE : SH_CONCRETE;
  const [o, f] = t === 2 ? ['Ξ', '%'] : ['Θ', '~']; // tier 6: slate roof, no glass
  // each course adds one cell a side, so a fill cell always has a cell above it
  const roof = [9, 11, 13, 15, 17, 19, 21].map((w, i) => centre([i === 0 ? o.repeat(w) : o + f.repeat(w - 2) + o], W)[0]);
  const body = [...roof, plain(o, W), ...storeys(m, windows(W), W, 9), wallW(m, 'WWWWWWWWWWWWWWWWWWW', W), plain(m.o, W)]; // the foot course is wall, not glazing
  return { body, door: doorOf(W, 5, 'λ', 4) };
}

/** Monument: an obelisk on a stepped plinth, a gold tip from tier 4. */
function monument(t: number): Built {
  const W = 9;
  const m = t <= 2 ? SH_STONE : t === 4 ? SH_BRICK : t === 6 ? SH_CONCRETE : SH_SLATE;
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
    ? [...top, plain('Ψ', W), ...storeys(SH_GLASS, fitTo('WWGGWWWGGWW', W - 2), W, 8), wallW(SH_GLASS, 'WWWWWWWWWWW', W), plain('Ψ', W)]
    : [...top, plain('Π', W), ...Array.from({ length: 9 }, (_, i) => wallW(SH_PALE, i % 2 === 0 && i < 8 ? 'WMWWMWWMWW' : 'WWWWWWWWWWW', W)), plain('Π', W)];
  return { body, door: doorOf(W, 3, 'z') };
}

/** One type's faces across its tiers (faces() stamps the entrance on the front and the posts on the back). */
const civicFaces = (key: string, tiers: number[], make: (t: number) => Built): SpriteSheet =>
  Object.assign({}, ...tiers.map((t) => {
    const { body, door, extra } = make(t);
    return softFaces(`bld32.${key}.${t}`, body, door, false, extra);
  }));

/** Every new building, keyed by the building key and tier. */
export const CLOSE_CIVIC_SPRITES: SpriteSheet = {
  ...softFaces('bld32.FIRE_STATION.5', fire5(), BAYS),
  ...softFaces('bld32.FIRE_STATION.6', fire6(), BAYS),
  ...softFaces('bld32.FIRE_STATION.7', fire7(), BAYS),
  ...softFaces('bld32.POLICE_STATION.5', police5(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...softFaces('bld32.POLICE_STATION.6', police6(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...softFaces('bld32.POLICE_STATION.7', police7(), POLICE_DOOR, false, { front: canopy(POLICE_DOOR.at, POLICE_DOOR.w) }),
  ...softFaces('bld32.LIGHTHOUSE.2', lighthouse(22), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...softFaces('bld32.LIGHTHOUSE.4', lighthouse(26), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...softFaces('bld32.LIGHTHOUSE.5', lighthouse(28), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...softFaces('bld32.LIGHTHOUSE.6', lighthouse(30), { at: 3, w: 3, key: 'Φ', transom: 'O' }),
  ...softFaces('bld32.GUILD_HALL.3', guild3(), GUILD_DOOR, true),
  ...softFaces('bld32.GUILD_HALL.4', guild4(), GUILD_DOOR, true),
  ...softFaces('bld32.STOCK_EXCHANGE.4', exchange(SH_STONE, 'VWWVWWWVWWV'), EXCHANGE_DOOR),
  ...softFaces('bld32.STOCK_EXCHANGE.5', exchange(SH_STONE, 'VGGVWGGWVGV'), EXCHANGE_DOOR),
  ...softFaces('bld32.STOCK_EXCHANGE.6', exchange(SH_STONE, 'VWWVWWWVWWV'), EXCHANGE_DOOR),
  ...softFaces('bld32.STOCK_EXCHANGE.7', exchange(SH_STONE, 'VWWVWWWVWWV', 'o'), EXCHANGE_DOOR),
  ...softFaces('bld32.MINT.2', mint(2), { at: 4, w: 5, key: 'Θ', transom: 'o' }, false, { front: vaultWheel, back: vaultBars }),
  ...softFaces('bld32.MINT.3', mint(3), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...softFaces('bld32.MINT.4', mint(4), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...softFaces('bld32.MINT.5', mint(5), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
  ...softFaces('bld32.MINT.6', mint(6), { at: 4, w: 5, key: 'Θ', transom: 'o' }),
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
