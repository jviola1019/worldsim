/**
 * People drawn from parts (simple start, 2026-12-25). One small skeleton wears any outfit and carries any tool, so a
 * farmer can be a woman and a scholar can be old, and everybody moves the same way. A drawing is spelled by its id,
 * `p.<body>.<outfit>.<tool>` (p.fa213h.3.basket), and made by the atlas on first use. Own work, CC0.
 *
 * Frames: a stride of four, standing, blinking, resting, two of work, falling and landing. Facing right; the caller
 * flips. The nation's colour is on every outfit (keys T, U, V). The feet stand on the anchor row.
 */
import type { SpriteDef } from './types';

export type Sex = 'f' | 'm';
export type Age = 'child' | 'young' | 'adult' | 'elder';
export type Kin = 'human' | 'sylvan' | 'delver' | 'grakk';
/** `skin` 0 to 3 from light to dark, 4 is steel (a robot); `hair` picks a colour, `style` a cut. */
export interface Body { sex: Sex; age: Age; skin: number; hair: number; style: number; kin: Kin }

export const FRAME = { walk: [0, 1, 2, 3], stand: 4, blink: 5, rest: 6, work: [7, 8], fall: 9, land: 10 } as const;
export const STEEL = 4;
const W = 13, H = 16, FOOT = 14;

const OUT = '#1d1420';
type Tone = readonly [string, string];
const SKINS: readonly Tone[] = [['#f6cfa9', '#d79c6c'], ['#dba071', '#b0744a'], ['#a86d45', '#7f4c2e'], ['#8c5a3a', '#653d26'], ['#c8d2dc', '#7d93a8']];
const KIN_SKINS: Record<Exclude<Kin, 'human'>, readonly Tone[]> = {
  sylvan: [['#e6ecc4', '#b2c08a'], ['#cfdca4', '#98ab70'], ['#b9cc98', '#84995f'], ['#a9bd8c', '#748a55'], SKINS[STEEL]],
  delver: [['#f0bd9a', '#cb8763'], ['#d99a74', '#ad6b48'], ['#bd8260', '#8c5639'], ['#a87050', '#784730'], SKINS[STEEL]],
  grakk: [['#a3bf6a', '#718a42'], ['#8fae5a', '#5f7a38'], ['#7b9a4e', '#4f682f'], ['#6b8746', '#42572a'], SKINS[STEEL]],
};
const HAIRS: readonly Tone[] = [['#33262e', '#544049'], ['#5a3520', '#84502e'], ['#a9672c', '#d08b41'], ['#d9b35a', '#f1d88a'], ['#8f3b22', '#bd5a33']];
const GREY: Tone = ['#b9b4bd', '#e9e6ea'];

type Hat = 'crown' | 'plume' | 'mitre' | 'helmet' | 'straw' | 'cap' | 'top' | 'hood' | 'visor' | 'band' | 'hard';
interface Fit {
  lit: string; mid: string; dark: string;
  /** 'skin' = bare. */
  leg: string; shoe: string;
  sleeve?: boolean; skirt?: boolean;
  pattern?: 'fur' | 'glow' | 'vest' | 'toga' | 'sash' | 'coat';
  trim?: string; hat?: Hat; hatC?: Tone;
}
const fit = (lit: string, mid: string, dark: string, o: Partial<Fit> = {}): Fit => ({ lit, mid, dark, leg: '#51301e', shoe: '#2f1c13', ...o });
/** Other cloth colours people of an age wear (light, middle, dark), so a crowd is not in uniform. */
const DYES: Readonly<Record<string, readonly (readonly [string, string, string])[]>> = {
  '0': [['#dcbb92', '#b48f66', '#7f6040'], ['#9a8f86', '#756a62', '#4b423c']],
  '1': [['#d98c6a', '#b8674a', '#7f4230'], ['#a9c2a8', '#83a086', '#5a755f']],
  '3': [['#7f96c4', '#586f9f', '#384b70'], ['#cfa35c', '#a77f3c', '#705224']],
  '4': [['#c9626c', '#9f3f4b', '#6a2530'], ['#5a9d93', '#3b776e', '#234f49']],
  '5': [['#96765c', '#735540', '#4a3628'], ['#7c8c64', '#5b6a47', '#3b462d']],
  '6': [['#f4d470', '#dcb23e', '#9c7820'], ['#93d29e', '#62b076', '#3f7c50'], ['#f4f1f4', '#d5d1db', '#97919f']],
  '7': [['#e4e4f6', '#bcbce2', '#8282b4'], ['#d6f0ea', '#9fd2c8', '#639a90']],
};
/** One outfit for everybody, or one for women and one for men. */
const WARDROBE = {
  // the clothes of the eight building ages
  '0': { f: fit('#c9925a', '#a16a3b', '#6e4425', { leg: 'skin', shoe: 'skin', pattern: 'fur' }), m: fit('#a87c50', '#7d5636', '#51351f', { leg: 'skin', shoe: 'skin', pattern: 'fur' }) },
  '1': { f: fit('#fbf4e2', '#e8dabb', '#c4aa6a', { leg: 'skin', shoe: '#794a2b' }), m: fit('#e9c98d', '#cfa45c', '#94692f', { leg: 'skin', shoe: '#794a2b', skirt: true }) },
  '2': { f: fit('#ffffff', '#e6e2ea', '#b3adbd', { leg: 'skin', shoe: '#a16a3b', pattern: 'toga', trim: 'T' }), m: fit('#ffffff', '#e6e2ea', '#b3adbd', { leg: 'skin', shoe: '#a16a3b', pattern: 'toga', trim: 'T', skirt: true }) },
  '3': { f: fit('#c9604f', '#a13f38', '#6d2529', { sleeve: true, hat: 'hood', hatC: ['#f6eedb', '#d2c6b0'] }), m: fit('#7f9a4a', '#5c7a36', '#3b5426', { sleeve: true, hat: 'straw' }) },
  '4': { f: fit('#8f6fc4', '#6b4a9f', '#452c70', { sleeve: true, trim: '#f8e889', pattern: 'vest' }), m: fit('#c79a3c', '#9d7226', '#6b4a17', { sleeve: true, hat: 'cap', hatC: ['#7a2f3a', '#51202b'], leg: '#e6e2ea' }) },
  '5': { f: fit('#5d7fa3', '#3f5f82', '#28405c', { sleeve: true, trim: '#f6eedb', pattern: 'vest' }), m: fit('#6d6472', '#4b4455', '#2f2a38', { sleeve: true, hat: 'top', hatC: ['#3a3444', '#241f2c'], pattern: 'vest', trim: '#edeaec', leg: '#3a3444' }) },
  '6': { f: fit('#f5a08c', '#e06f63', '#a94747', { sleeve: true, leg: 'skin', shoe: '#edeaec' }), m: fit('#7cc0e8', '#4a94cf', '#2f6699', { leg: '#3b4a6b', shoe: '#edeaec' }) },
  '7': { f: fit('#ffffff', '#dfeaf2', '#a4bccd', { sleeve: true, trim: '#3fd6e0', pattern: 'glow', leg: '#c5d6e2', shoe: '#3fd6e0', skirt: false }), m: fit('#5b6f8e', '#3c4c69', '#263148', { sleeve: true, trim: '#7ff4ff', pattern: 'glow', leg: '#2f3b54', shoe: '#7ff4ff', hat: 'visor', hatC: ['#b9fbff', '#3fd6e0'] }) },
  // rank and work
  ruler: fit('#c94f5e', '#9b2740', '#5e1630', { sleeve: true, pattern: 'sash', leg: '#5e1630', skirt: true, hat: 'crown' }),
  noble: fit('#c94f5e', '#9b2740', '#5e1630', { sleeve: true, pattern: 'sash', leg: '#5e1630', skirt: true }),
  leader: fit('#5b6478', '#3a4154', '#232838', { sleeve: true, pattern: 'sash', leg: '#2b3142' }),
  priest: fit('#ffffff', '#edeaec', '#b9b4bd', { sleeve: true, pattern: 'vest', trim: '#e8c034', skirt: true, hat: 'mitre' }),
  miner: fit('#a89a86', '#7d6f5d', '#4f4538', { sleeve: true, hat: 'hard', hatC: ['#e8c034', '#b38a1e'] }),
  smith: fit('#c08a58', '#8a5a38', '#5f3b20', { pattern: 'vest', trim: '#e2b07a' }),
  builder: fit('#e2a24a', '#b97a2c', '#7d4e1a', { sleeve: true, hat: 'hard', hatC: ['#f6eedb', '#c4b48c'] }),
  scholar: fit('#7d8fd0', '#5365a8', '#333f73', { sleeve: true, skirt: true }),
  scientist: fit('#ffffff', '#eef2f6', '#b7c3cf', { sleeve: true, pattern: 'coat', trim: '#4a94cf', leg: '#3b4a6b' }),
  warrior: fit('#a87c50', '#7d5636', '#51351f', { leg: 'skin', shoe: 'skin', pattern: 'fur', hat: 'band', hatC: ['V', 'T'] }),
  legion: fit('#dfe6ec', '#a9b8c6', '#6c8094', { leg: 'skin', shoe: '#794a2b', skirt: true, hat: 'plume', hatC: ['#dfe6ec', '#94a6b6'] }),
  musket: fit('V', 'T', 'U', { sleeve: true, pattern: 'coat', trim: '#f6eedb', leg: '#edeaec', hat: 'top', hatC: ['#3a3444', '#241f2c'] }),
  soldier: fit('#8a9a5a', '#66763f', '#434f2a', { sleeve: true, leg: '#434f2a', hat: 'helmet', hatC: ['#7d8c50', '#4d5a30'] }),
  guard: fit('#dcebf4', '#8fa9bd', '#4f677b', { sleeve: true, pattern: 'glow', trim: '#7ff4ff', leg: '#4f677b', shoe: '#7ff4ff', hat: 'helmet', hatC: ['#dcebf4', '#8fa9bd'] }),
  general: fit('V', 'T', 'U', { sleeve: true, pattern: 'coat', trim: '#e8c034', leg: '#2b2534', hat: 'plume', hatC: ['#f8e889', '#c48a22'] }),
} satisfies Record<string, Fit | { f: Fit; m: Fit }>;
export type Outfit = keyof typeof WARDROBE;
export const OUTFITS = Object.keys(WARDROBE) as Outfit[];
export const TOOLS = ['', 'spear', 'hoe', 'basket', 'cane', 'book', 'hammer', 'bag', 'tablet', 'pick', 'staff', 'sword', 'musket', 'rifle'] as const;
export type Tool = (typeof TOOLS)[number];

const AGE_KEY: Record<Age, string> = { child: 'c', young: 'y', adult: 'a', elder: 'e' };
const KIN_KEY: Record<Kin, string> = { human: 'h', sylvan: 's', delver: 'd', grakk: 'g' };
const byKey = <T extends string>(m: Record<T, string>, k: string) => (Object.keys(m) as T[]).find((x) => m[x] === k)!;

/** The id that spells a look. */
export function personId(b: Body, outfit: Outfit, tool: Tool = ''): string {
  return `p.${b.sex}${AGE_KEY[b.age]}${b.skin}${b.hair}${b.style}${KIN_KEY[b.kin]}.${outfit}.${tool}`;
}

export const isPersonId = (id: string): boolean => id.startsWith('p.');

/** The drawing an id spells, or undefined when it spells none. */
export function personDef(id: string): SpriteDef | undefined {
  const m = /^p\.([fm])([cyae])([0-4])([0-4])([0-3])([hsdg])\.(\w+)\.(\w*)$/.exec(id);
  if (!m || !OUTFITS.includes(m[7] as Outfit) || !TOOLS.includes(m[8] as Tool)) return undefined;
  const body: Body = { sex: m[1] as Sex, age: byKey(AGE_KEY, m[2]), skin: +m[3], hair: +m[4], style: +m[5], kin: byKey(KIN_KEY, m[6]) };
  const worn: Fit | { f: Fit; m: Fit } = WARDROBE[m[7] as Outfit];
  const base = 'f' in worn ? worn[body.sex] : worn;
  const dyes = DYES[m[7]] ?? [], dye = dyes[(body.skin + body.hair * 2 + body.style) % (dyes.length + 1) - 1];
  const f = dye ? { ...base, lit: dye[0], mid: dye[1], dark: dye[2] } : base;
  // colours become one-letter keys of this drawing's own palette; the nation colours keep T, U and V
  const palette: Record<string, string> = {}, keys = new Map<string, string>();
  const key = (c: string) => {
    if (c.length === 1) return c;
    let k = keys.get(c);
    if (!k) { k = String.fromCharCode(0xe000 + keys.size); keys.set(c, k); palette[k] = c; }
    return k;
  };
  const frames = POSES.map((pose) => paint(body, f, m[8] as Tool, pose).map((row) => row.map((c) => (c ? key(c) : '.')).join('')));
  return { w: W, h: H, ax: 6, ay: FOOT + 1, frames, palette };
}

/** One frame of movement. Legs are [forward px, lift px]; `arms` lowers (+) or raises (-) a hand; `drop` sinks the body. */
interface Pose { drop: number; back: [number, number]; front: [number, number]; backArm: number; frontArm: number; tool: 'carry' | 'raise' | 'strike'; nod?: 1; shut?: true; spread?: true }
const still: Pose = { drop: 0, back: [0, 0], front: [0, 0], backArm: 0, frontArm: 0, tool: 'carry' };
/** In FRAME order. */
const POSES: readonly Pose[] = [
  { ...still, back: [0, 1] },
  { ...still, drop: 1, back: [-1, 0], front: [1, 0], backArm: 0, frontArm: -1 },
  { ...still, front: [0, 1] },
  { ...still, drop: 1, back: [2, 0], front: [-2, 0], backArm: -1, frontArm: 0 }, // the other leg leads
  still,
  { ...still, shut: true },
  { ...still, nod: 1, frontArm: 1 },
  { ...still, backArm: -1, frontArm: -2, tool: 'raise' },
  { ...still, drop: 1, back: [-1, 0], front: [1, 0], frontArm: 1, tool: 'strike' },
  { ...still, back: [-1, 1], front: [1, 1], spread: true },
  { ...still, drop: 2, back: [-1, 0], front: [1, 0], spread: true },
];

const shade = (hex: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

function paint(b: Body, f: Fit, tool: Tool, p: Pose): (string | null)[][] {
  const px: (string | null)[][] = Array.from({ length: H }, () => new Array<string | null>(W).fill(null));
  const put = (x: number, y: number, c: string | null) => { if (c && x >= 0 && y >= 0 && x < W && y <= FOOT) px[y][x] = c; };
  const row = (x: number, y: number, cs: (string | null)[]) => cs.forEach((c, i) => put(x + i, y, c));
  const woman = b.sex === 'f', child = b.age === 'child', old = b.age === 'elder', robot = b.skin === STEEL;
  const [sk, skD] = (b.kin === 'human' ? SKINS : KIN_SKINS[b.kin])[b.skin];
  const [ha, haL] = robot ? SKINS[STEEL] : old ? GREY : HAIRS[b.kin === 'grakk' ? 0 : b.hair];
  const leg = f.leg === 'skin' ? sk : f.leg, legD = f.leg === 'skin' ? skD : shade(f.leg, 0.7), shoe = f.shoe === 'skin' ? skD : f.shoe;
  const torso = child ? 2 : b.kin === 'delver' ? 3 : 4, legs = child ? 2 : 3;
  const B = 4, X = B + (old ? 1 : 0); // body and head columns: an elder leans forward
  const ty = FOOT + 1 - legs - torso + p.drop, y0 = ty - 4 + (p.nod ?? 0);
  const long = (f.skirt ?? woman) && !child;

  // legs, the far one darker; the shoe is the last row
  for (const [[dx, lift], x, c] of [[p.back, B + 1, legD], [p.front, B + 3, leg]] as const) {
    const bottom = FOOT - lift;
    for (let y = ty + torso; y <= bottom; y++) put(x + (y >= bottom - 1 || p.drop > 1 ? dx : Math.sign(dx)), y, y === bottom ? shoe : c);
  }
  // the far arm hangs behind the body
  const cloth = f.sleeve ? f.dark : skD, hand = robot ? skD : sk, armY = ty + (child ? 0 : 1), arm = child ? 1 : 2;
  const armAt = (x: number, dy: number, c: string) => { for (let r = 0; r < arm; r++) put(x, armY + r + Math.min(dy, 1), r === arm - 1 ? hand : c); };
  if (p.spread) { put(B - 1, ty, cloth); put(B - 2, ty - (p.drop ? 0 : 1), hand); }
  else armAt(B - 1, p.backArm, cloth);
  // torso, shaded from the lit left to the dark right; a skirt flares over the knees
  for (let r = 0; r < torso + (long ? 1 : 0); r++) {
    const flare = long && r >= torso - 1 ? 1 : 0, n = 5 + flare * 2, x = B - flare, y = ty + r;
    for (let i = 0; i < n; i++) {
      let c = i === 0 ? f.lit : i === n - 1 ? f.dark : f.mid;
      if (f.pattern === 'fur' && (i + r * 2) % 4 === 3) c = f.dark;
      if (f.pattern === 'vest' && i === 2 && r < 2) c = f.trim!;
      if (f.pattern === 'coat' && r < 3 && i === 2) c = f.trim!;
      if (f.pattern === 'toga' && i === r + 1) c = f.trim!;
      if (f.pattern === 'glow' && (i === 2 || r === torso)) c = f.trim!;
      if (f.pattern === 'sash' && (i === 3 - r || i === 4 - r)) c = r ? 'T' : 'V';
      if (r === (child ? 1 : 2) && f.pattern !== 'sash') c = i === n - 1 ? 'U' : i === 0 ? 'V' : 'T'; // the belt: the nation's colour
      if (flare && (i === 2 || i === 4) && c === f.mid) c = f.dark; // folds
      put(x + i, y, c);
    }
  }
  if (f.pattern === 'fur' || f.pattern === 'toga') { put(B + 4, ty, sk); if (woman) put(B + 3, ty, sk); } // a bare shoulder
  // head: 5 wide, 4 high, looking right
  row(X, y0, [ha, haL, haL, ha, ha]);
  row(X, y0 + 1, [ha, ha, ha, ha, sk]);
  row(X, y0 + 2, [ha, sk, p.shut ? skD : OUT, sk, p.shut ? skD : OUT]);
  row(X, y0 + 3, [skD, sk, sk, sk, sk]);
  if (robot) {
    row(X, y0, [null, ha, haL, ha, null]);
    row(X, y0 + 1, [ha, ha, ha, ha, ha]);
    row(X + 1, y0 + 2, p.shut ? [skD, skD, skD, skD] : ['#3fd6e0', '#b9fbff', '#3fd6e0', '#b9fbff']);
  } else hair(b, X, y0, put, row, ha, haL, sk, skD);
  if (f.hat && !child && !robot) hat(f.hat, f.hatC ?? ['#ecdfc0', '#c4aa6a'], X, y0, put, row);
  // the near arm, then what the hand holds
  const near = f.sleeve ? f.mid : sk;
  if (p.spread) { put(B + 5, ty, near); put(B + 6, ty - (p.drop ? 0 : 1), hand); }
  else armAt(B + 5, p.frontArm, near);
  const kit: Tool = child ? '' : tool || (old ? 'cane' : '');
  if (kit && !p.spread) hold(kit, p, B + 6, Math.min(FOOT - 1, armY + 1 + p.frontArm), ty, put, row);
  // one dark line around everything, the ground row included
  const ink = px.map((r) => r.slice());
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!px[y][x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => px[y + dy]?.[x + dx])) ink[y][x] = OUT;
  }
  return ink;
}

type Put = (x: number, y: number, c: string | null) => void;
type Row = (x: number, y: number, cs: (string | null)[]) => void;

function hair(b: Body, X: number, y0: number, put: Put, row: Row, ha: string, haL: string, sk: string, skD: string): void {
  const child = b.age === 'child', old = b.age === 'elder', st = b.style;
  if (b.sex === 'f') {
    if (old || st === 1) { put(X - 1, y0, ha); put(X - 1, y0 - 1, haL); put(X, y0 - 1, ha); } // a bun
    else if (st === 2) { put(X - 1, y0 + 2, ha); put(X - 1, y0 + 3, ha); put(X - 2, y0 + 4, ha); put(X - 2, y0 + 5, haL); put(X, y0 + 3, ha); } // a braid
    else { for (let r = 1; r < (child ? 4 : 6); r++) put(X - 1, y0 + r, r === 1 ? haL : ha); put(X, y0 + 3, ha); if (!child) put(X, y0 + 4, ha); } // long
    if (st === 3) put(X + 4, y0 + 1, ha); // a fringe
  } else {
    if (old) { row(X, y0 + 3, [ha, ha, haL, ha, ha]); row(X + 1, y0 + 4, [haL, ha, ha]); row(X, y0, [ha, sk, sk, sk, skD]); } // bald, a long beard
    else if (b.age === 'adult' && (st === 2 || b.kin === 'delver')) { row(X, y0 + 3, [ha, ha, haL, ha, ha]); if (b.kin === 'delver') row(X + 1, y0 + 4, [ha, haL, ha]); } // a beard
    if (st === 1 && !old) { put(X - 1, y0 + 1, ha); put(X + 1, y0 - 1, haL); put(X + 2, y0 - 1, ha); put(X + 5, y0, ha); } // tousled
  }
  if (b.kin === 'sylvan') { put(X, y0 + 2, sk); put(X - 1, y0 + 1, sk); put(X - 1, y0 + 2, skD); put(X - 2, y0, sk); } // a long pointed ear
  if (b.kin === 'grakk' && !child) { put(X + 3, y0 + 3, '#fbf4e2'); put(X + 5, y0 + 3, skD); } // a tusk and a heavy jaw
}

function hat(kind: Hat, [a, d]: Tone, X: number, y0: number, put: Put, row: Row): void {
  switch (kind) {
    case 'straw': row(X, y0 - 1, [null, a, a, a, null]); row(X - 1, y0, [a, a, a, a, a, d, d]); break;
    case 'crown': row(X, y0 - 1, ['#f8e889', null, '#f8e889', null, '#e8c034']); row(X, y0, ['#e8c034', '#f8e889', '#d34a3b', '#e8c034', '#c48a22']); break;
    case 'plume': row(X - 1, y0 - 2, ['U', 'T', 'V', 'T']); put(X - 1, y0 - 1, 'T'); put(X - 1, y0, 'U');
      row(X, y0 - 1, [null, a, a, d, null]); row(X, y0, [a, a, a, a, d]); row(X, y0 + 1, [a, a, d, null, null]); put(X, y0 + 2, d); break;
    case 'helmet': row(X, y0 - 1, [null, a, a, d, null]); row(X, y0, [a, a, a, d, d, d]); put(X, y0 + 1, d); break;
    case 'mitre': put(X + 2, y0 - 2, '#edeaec'); row(X, y0 - 1, [null, '#ffffff', '#e8c034', '#c8c2c9', null]); row(X, y0, ['#ffffff', '#ffffff', '#e8c034', '#edeaec', '#c8c2c9']); break;
    case 'cap': row(X, y0 - 1, [null, a, a, d, null]); row(X, y0, [a, a, a, d, d, d]); break;
    case 'top': row(X, y0 - 2, [null, a, a, d, null]); row(X, y0 - 1, [null, a, a, d, null]); row(X - 1, y0, [d, a, a, a, a, d, d]); break;
    case 'hood': row(X, y0 - 1, [null, a, a, a, null]); row(X, y0, [a, a, a, a, d]); for (let r = 1; r < 5; r++) put(X - 1, y0 + r, r > 2 ? d : a); put(X, y0 + 1, a); put(X, y0 + 2, a); put(X, y0 + 3, d); break;
    case 'visor': row(X + 1, y0 + 2, [a, a, a, d]); break;
    case 'hard': row(X, y0 - 1, [null, a, a, d, null]); row(X, y0, [a, a, a, a, d, d]); break;
    case 'band': row(X, y0 + 1, [a, a, a, a, d]); break;
  }
}

const WOOD = '#8a5a30', WOOD_D = '#5f3b20', IRON = '#c8d2dc', IRON_D = '#7d93a8';
/** What the hand at (x, y) holds. A long tool stands upright, rises overhead and strikes the ground in front. */
function hold(t: Tool, p: Pose, x: number, y: number, ty: number, put: Put, row: Row): void {
  const strike = p.tool === 'strike';
  /** A shaft of n px from the hand: up, or slanting down in front when it strikes. Returns its far end. */
  const shaft = (n: number, c: string, down = 0): [number, number] => {
    if (strike) { row(x - 1, y - 1, [c]); put(x, y, c); put(x + 1, y + 1, c); put(x + 1, y + 2, c); return [x + 2, Math.min(FOOT, y + 3)]; }
    for (let k = -down; k <= n; k++) put(x, y - k, c);
    return [x, y - n - 1];
  };
  const toGround = FOOT - y;
  switch (t) {
    case 'spear': {
      if (strike) { row(x - 3, y - 1, [WOOD_D, WOOD, WOOD, WOOD, IRON_D, IRON]); break; } // a thrust
      const [ex, ey] = shaft(5, WOOD, toGround); put(ex, ey, IRON_D); put(ex, ey - 1, IRON); break;
    }
    case 'staff': { const [ex, ey] = shaft(3, '#c98f3a', toGround); row(ex - 1, ey, ['#e8c034', '#f8e889', '#e8c034']); put(ex, ey - 1, '#e8c034'); break; }
    case 'hoe': { const [ex, ey] = shaft(4, WOOD, p.tool === 'carry' ? toGround : 0); if (strike) row(ex - 1, ey, [IRON_D, IRON]); else { put(ex, ey, IRON_D); put(ex + 1, ey, IRON); put(ex + 1, ey + 1, IRON_D); } break; }
    case 'pick': { const [ex, ey] = shaft(3, WOOD, p.tool === 'carry' ? 2 : 0); if (strike) { put(ex, ey - 2, IRON_D); put(ex, ey - 1, IRON); put(ex - 1, ey, IRON); } else { row(ex - 1, ey, [IRON_D, IRON, IRON_D]); put(ex + 1, ey + 1, IRON_D); } break; }
    case 'hammer': { const [ex, ey] = strike ? [x + 1, y + 1] : [x, y - 3]; if (strike) put(x, y, WOOD); else for (let k = 0; k < 3; k++) put(x, y - k, WOOD); row(ex - 1, ey, [IRON, IRON_D, IRON_D]); if (strike) row(ex - 1, ey + 1, [IRON_D, IRON_D, IRON_D]); break; }
    case 'sword': {
      if (strike) row(x, y - 1, ['#e8c034', IRON, IRON]); else { for (let k = 1; k <= 5; k++) put(x, y - k, k === 1 ? '#e8c034' : IRON); put(x, y, WOOD); }
      for (let r = 0; r < 4; r++) row(2, ty + r, r === 0 || r === 3 ? [null, 'T', 'U'] : ['T', r === 1 ? 'V' : 'T', 'U']); // the shield
      break;
    }
    case 'musket': if (strike) row(x - 4, y - 2, [WOOD_D, WOOD, WOOD, IRON_D, IRON_D, IRON_D]); else for (let k = -2; k <= 6; k++) put(x, y - k, k > 1 ? IRON_D : WOOD); break;
    case 'rifle': row(x - 4, ty + (strike ? 0 : 1), ['#2b2534', '#4b4455', '#2b2534', '#2b2534', '#716a7a', '#716a7a']); put(x - 3, ty + (strike ? 1 : 2), '#2b2534'); break;
    case 'cane': for (let q = y; q <= FOOT; q++) put(x, q, q % 3 ? '#a16a3b' : '#794a2b'); put(x, y - 1, '#c99159'); break;
    case 'basket': { const by = p.tool === 'carry' ? y + 1 : FOOT - 1; row(x - 1, by, [WOOD_D, WOOD, WOOD_D]); row(x - 1, by + 1, [WOOD, WOOD_D, WOOD]); row(x - 1, by - 1, strike ? ['#4a9a2c', '#d34a3b', '#4a9a2c'] : ['#d34a3b', '#4a9a2c']); break; }
    case 'book': row(x - 1, y, p.tool === 'raise' ? ['#ecdfc0', '#f6eedb', '#ecdfc0'] : ['#f6eedb', '#ecdfc0']); row(x - 1, y + 1, ['#9b2730', '#9b2730']); break;
    case 'bag': row(x - 1, y + 1, ['#794a2b', '#51301e']); row(x - 1, y + 2, ['#a16a3b', '#794a2b']); break;
    case 'tablet': { const [g, h] = p.tool === 'raise' ? ['#ffffff', '#b9fbff'] : ['#b9fbff', '#3fd6e0']; row(x - 1, y - 1, [g, h]); row(x - 1, y, [h, '#2b8fb0']); break; }
  }
}
