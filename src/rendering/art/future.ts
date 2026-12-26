/**
 * The five late eras, each a style of its own (owner 2026-12-25: "New colours and buildings"):
 *   e Digital: pale slabs with ribbon windows and solar roofs      f Near Future: white terraces grown over with plants
 *   g Advanced Future: white domes with lines of light             h Spacefaring: silver capsules on struts, amber lamps
 *   i Speculative: clusters of violet crystal
 *
 * Every building is a shape (`Body`): the light comes from the top left, and each cell on the silhouette becomes its material's
 * outline. One painter per style takes a size, so the close drawings (`lot.*`, 1/32 tile a pixel, with their cast) and the map
 * drawings (`bld.*.late*`, 8 px a tile) are the same houses. Which homes take the new style: eraTheme.ts `renewed`.
 */
import { S, type SpriteSheet } from './types';
import { castSoft } from './cast';
import type { LateBand } from './eraTheme';

/** Outline, then shade, middle, lit and (where the ramp has one) bright. */
interface Mat { e: string; s: readonly [string, string, string, string] }
const PALE: Mat = { e: 'Π', s: [']', '{', '}', '}'] };
const WHITE: Mat = { e: 'Б', s: ['б', 'В', 'в', 'в'] };
const SILVER: Mat = { e: 'Г', s: ['г', 'Д', 'д', 'Л'] };
const CRYSTAL: Mat = { e: 'И', s: ['и', 'Й', 'й', 'Ю'] };
const PLANTS: Mat = { e: 'h', s: ['Ɣ', 'Ł', 'ł', 'ł'] };
const GLASS: Mat = { e: 'Ψ', s: ['(', ')', ',', ';'] };

type Inside = (x: number, y: number) => boolean;
type Tone = (x: number, y: number) => number;

class Body {
  private c: string[][];
  private m: (Mat | null)[][];
  constructor(readonly w: number, readonly h: number) {
    this.c = Array.from({ length: h }, () => Array<string>(w).fill('.'));
    this.m = Array.from({ length: h }, () => Array<Mat | null>(w).fill(null));
  }
  shape(mat: Mat, inside: Inside, tone: Tone): this {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (inside(x, y)) { this.c[y][x] = mat.s[tone(x, y)]; this.m[y][x] = mat; }
    return this;
  }
  /** A flat wall: lit on its left and under its top edge, in shade on its right and at its foot. */
  box(mat: Mat, x: number, y: number, w: number, h: number): this {
    return this.shape(mat, (a, b) => a >= x && a < x + w && b >= y && b < y + h, (a, b) => (b >= y + h - 2 || a >= x + w - 2 ? 0 : a <= x + 1 || b <= y + 1 ? 2 : 1));
  }
  /** A round body: lit by the direction its surface faces. */
  round(mat: Mat, inside: Inside, cx: number, cy: number, rx: number, ry: number): this {
    return this.shape(mat, inside, (x, y) => { const l = -0.62 * ((x + 0.5 - cx) / rx) - 0.55 * Math.min(1, (y + 0.5 - cy) / ry); return l > 0.52 ? 3 : l > 0.2 ? 2 : l > -0.3 ? 1 : 0; });
  }
  /** Detail cells, only where the building stands. */
  put(x: number, y: number, keys: string): this {
    [...keys].forEach((k, i) => { if (k !== '.' && this.m[y]?.[x + i]) this.c[y][x + i] = k; });
    return this;
  }
  /** A thin thing that sticks out: a mast, a strut, a leaf. */
  stick(mat: Mat, x: number, y: number, w: number, h: number): this { return this.shape(mat, (a, b) => a >= x && a < x + w && b >= y && b < y + h, () => 0); }
  rows(): string[] {
    const open = (x: number, y: number) => !this.m[y]?.[x];
    return this.c.map((r, y) => r.map((k, x) => (this.m[y][x] && (open(x - 1, y) || open(x + 1, y) || open(x, y - 1) || open(x, y + 1)) ? this.m[y][x]!.e : k)).join(''));
  }
}

/** What to draw: `floors` storeys, look `v` (0 or 1), and the side the street is on. `shop`: a wide lit front with a sign in the nation's colour. */
interface Plan { w: number; h: number; floors: number; v: number; back: boolean; shop?: boolean }
type Style = (p: Plan) => string[];

/** The door, or from behind two dark posts; a shop has its window and sign instead. */
function foot(b: Body, p: Plan, door: string, glow: string, at = (p.w - 2) >> 1): void {
  const y = p.h - 2;
  if (p.back) { b.put(1, y, door).put(p.w - 2, y, door).put(1, y - 1, door).put(p.w - 2, y - 1, door); return; }
  if (p.shop) { b.put(2, y - 3, 'T'.repeat(p.w - 4)).put(2, y - 1, glow.repeat(p.w - 6)).put(2, y, glow.repeat(p.w - 6)).put(p.w - 4, y - 1, door + door).put(p.w - 4, y, door + door); return; }
  b.put(at, y, door + door).put(at, y - 1, door + door).put(at, y - 2, glow + glow);
}

/** Digital: a flat pale slab; the roof carries solar panels, every storey a ribbon of glass. */
const digital: Style = (p) => {
  const { w, h, floors, v } = p, b = new Body(w, h), roof = Math.min(6, Math.max(3, Math.round(h * 0.28))), fh = (h - 1 - roof) / floors;
  const cut = v && floors > 1 ? Math.round(w * 0.3) : 0; // look 1: a lower wing on the right
  b.box(PALE, 0, 0, w - cut, h);
  if (cut) b.box(PALE, w - cut - 1, Math.round(h * 0.3), cut + 1, h - Math.round(h * 0.3));
  for (let x = 1; x < w - cut - 1; x++) for (let y = 1; y < roof; y++) b.put(x, y, '}');
  const panel = (x: number, y: number, n: number, m: number) => { for (let j = 0; j < m; j++) b.put(x, y + j, Array.from({ length: n }, (_, i) => (i === j ? 'ч' : j === m - 1 || i === n - 1 ? 'ц' : 'Ч')).join('')); };
  const inner = w - cut - 2, pw = Math.max(2, (inner - 1) >> 1);
  panel(v && floors === 1 ? 2 : 1, 1, pw, roof - 2 || 1);
  if (!(v && floors === 1)) panel(1 + pw + 1, 1, inner - pw - 1, roof - 2 || 1);
  b.put(1, roof, ']'.repeat(w - 2));
  for (let f = 0; f < floors; f++) {
    const y = Math.round(roof + f * fh) + 1, last = f === floors - 1;
    const next = Math.round(roof + (f + 1) * fh), n = last ? Math.min(3, h - y - 4) : next - y - 1; // rows of glass: up to the next slab, or above the door
    for (let j = 0; j < n; j++) b.put(2, y + j, Array.from({ length: w - 4 }, (_, i) => ((i + 1) % 5 === 0 ? '{' : j === 0 ? '(' : (i * 3 + f * 2 + v) % 7 === 1 ? 'O' : (i + j) % 5 === 0 ? ';' : j === n - 1 && n > 2 ? ')' : ',')).join(''));
    if (!last) b.put(1, next, '['.repeat(w - 2));
  }
  foot(b, p, 'Ψ', ';', v ? 2 : undefined);
  return b.rows();
};

/** Near Future: white terraces that step back towards the top, each with its own garden. */
const garden: Style = (p) => {
  const { w, h, floors, v } = p, b = new Body(w, h), fh = h / floors, step = floors > 1 ? Math.max(2, Math.round((w * 0.6) / floors)) : 0;
  for (let f = floors - 1; f >= 0; f--) { // from the top storey (behind) down to the street
    const left = Math.floor((f + (v ? 1 : 0)) / 2) * step, right = Math.floor((f + (v ? 0 : 1)) / 2) * step; // it steps back on the left and on the right by turns
    const x = left, ww = w - left - right, y = Math.round(h - (f + 1) * fh), hh = Math.round(h - f * fh) - y;
    b.box(WHITE, x, y + 1, ww, hh - 1 + (f ? 1 : 0));
    const deep = Math.min(3, Math.max(2, Math.round(hh * 0.3)));
    b.shape(PLANTS, (a, c) => a >= x && a < x + ww && c >= y && c < y + deep, (a, c) => ((a * 7 + c * 5 + f * 3) % 5 === 0 ? 0 : c === y ? 2 : (a + c + v) % 3 === 0 ? 2 : 1));
    for (let a = x + 1; a < x + ww - 1; a++) if ((a * 5 + f * 3 + v) % 4 === 0) b.put(a, y + deep, 'Ɣ').put(a, y + deep + 1, (a + f) % 2 ? 'Ł' : '.'); // plants hang over the wall
    const wy = y + deep + 1;
    if (f || floors === 1) for (let a = x + 2; a + 1 < x + ww - 1; a += 3) if (!(floors === 1 && a + 1 >= ((w - 2) >> 1) && a <= ((w - 2) >> 1) + 1)) b.put(a, wy, '((').put(a, wy + 1, (a + f) % 4 ? ',;' : 'OO');
  }
  foot(b, p, 'Ψ', 'O');
  return b.rows();
};

/** Advanced Future: a white dome on a round wall; between the storeys runs a line of light. */
const dome: Style = (p) => {
  const { w, h, floors, v } = p, b = new Body(w, h), rx = w / 2, cap = floors === 1 ? h * (v ? 0.72 : 0.62) : Math.min(h * 0.3, w * 0.55), fh = (h - cap) / floors;
  const half = (y: number): number => {
    if (y < cap) return rx * (floors > 1 ? 0.86 : 1) * Math.sqrt(Math.max(0, 1 - ((cap - y) / cap) ** 2));
    return floors > 1 ? rx * (0.86 + 0.14 * Math.sin((((y - cap) / fh) % 1) * Math.PI)) : rx;
  };
  b.round(WHITE, (x, y) => Math.abs(x + 0.5 - rx) <= half(y + 0.7), rx, floors > 1 ? h * 0.4 : cap, rx, floors > 1 ? h : cap);
  const ring = (y: number) => { for (let x = 1; x < w - 1; x++) b.put(x, y, x < w * 0.45 ? 'я' : 'Я'); };
  for (let f = 0; f < floors; f++) ring(Math.min(h - 5, Math.round(cap + f * fh)));
  for (let f = 1; f < floors; f++) { const y = Math.round(cap + (f - 0.45) * fh); for (let x = 2; x + 1 < w - 2; x += 4) b.put(x + 1, y - 1, '((').put(x + 1, y, (x + f) % 3 ? ';,' : 'яя'); }
  if (v && floors === 1) for (let y = 1; y < cap; y++) b.put(Math.floor(rx - (cap - y) * 0.12), y, 'Я'); // a line of light over the crown
  else b.put(Math.floor(rx) - 2, Math.max(1, Math.round(cap * 0.42)), '((').put(Math.floor(rx) - 2, Math.max(2, Math.round(cap * 0.42) + 1), ';,');
  foot(b, p, 'Б', 'я');
  return b.rows();
};

/** Spacefaring: silver capsules held between struts, with portholes, a mast and amber lamps. */
const capsule: Style = (p) => {
  const { w, h, floors, v, shop } = p, b = new Body(w, h), mast = floors > 1 ? Math.max(3, Math.round(h * 0.12)) : 2, legs = shop ? 0 : 1;
  const top = mast, tall = h - top - legs, fh = tall / floors, upright = floors === 1 && v === 1 && !shop;
  b.stick(SILVER, v ? 2 : w - 3, 0, 1, mast + 3);
  if (floors > 1) { const t = Math.max(3, Math.round(w * 0.4)); b.box(SILVER, (w - t) >> 1, top, t, h - top); if (w > 14) b.stick(SILVER, w >> 1, 0, 1, mast + 2); } // the trunk the pods hang on
  else if (legs) b.stick(SILVER, 1, h - 3, 2, 3).stick(SILVER, w - 3, h - 3, 2, 3);
  for (let f = 0; f < floors; f++) {
    const y0 = top + f * fh, y1 = top + (f + 1) * fh + (floors > 1 ? 0.4 : 0), cy = (y0 + y1) / 2, ry = (y1 - y0) / 2, slide = floors > 1 ? Math.round(w * 0.16) : 0, x0 = (f + v) % 2 ? slide : 0, x1 = w - ((f + v) % 2 ? 0 : slide), r = upright ? (x1 - x0) / 2 : ry;
    const inside: Inside = (x, y) => {
      const a = x + 0.5, c = y + 0.5;
      if (upright) { const top2 = y0 + r; return c >= top2 ? c < y1 && a > x0 && a < x1 : ((a - (x0 + x1) / 2) / r) ** 2 + ((c - top2) / r) ** 2 <= 1; }
      if (c < y0 || c > y1) return false;
      const dx = a < x0 + r * 0.8 ? x0 + r * 0.8 - a : a > x1 - r * 0.8 ? a - (x1 - r * 0.8) : 0;
      return (dx / (r * 0.8)) ** 2 + ((c - cy) / ry) ** 2 <= 1.02;
    };
    b.shape(SILVER, inside, (_, y) => { const k = (y + 0.5 - y0) / (y1 - y0); return upright ? 1 : k < 0.22 ? 2 : k < 0.42 ? 3 : k < 0.68 ? 1 : 0; });
    if (upright) b.shape(SILVER, inside, (x) => { const k = (x + 0.5 - x0) / (x1 - x0); return k < 0.25 ? 2 : k < 0.45 ? 3 : k < 0.72 ? 1 : 0; });
    const py = Math.floor(cy - (floors === 1 && !upright ? 1 : 0.4));
    if (floors > 1 || upright) for (let x = Math.ceil(x0) + 2; x + 1 < x1 - 2; x += 4) b.put(x, py, (x + f) % 3 === 0 ? 'щЩ' : ';(');
    else if (!shop) b.put(2, py, ';(').put(w - 4, py, 'щЩ');
  }
  b.put(v ? 2 : w - 3, 0, 'Щ');
  foot(b, p, 'Г', 'щ');
  return b.rows();
};

/** Speculative: a cluster of crystals, the tallest in the middle; the way in glows. */
const crystal: Style = (p) => {
  const { w, h, floors, v } = p, b = new Body(w, h);
  const shard = (cx: number, hw: number, top: number, lean = 0) => b.shape(CRYSTAL, (x, y) => {
    if (y < top) return false;
    const mid = cx + lean * (h - y), taper = Math.min(1, (y - top + 0.6) / (hw * 2.1));
    return Math.abs(x + 0.5 - mid) <= hw * taper;
  }, (x, y) => { const d = (x + 0.5 - cx - lean * (h - y)) / hw; return d < -0.42 ? 2 : d < -0.12 ? 3 : d < 0.42 ? 1 : 0; });
  const flip = v ? -1 : 1, mid = w / 2, wide = floors > 1 ? 0.3 : 0.32;
  shard(mid + flip * w * 0.3, w * 0.2, h * (floors > 1 ? 0.42 : 0.34), flip * 0.02);
  shard(mid - flip * w * 0.3, w * 0.2, h * (floors > 1 ? 0.6 : 0.52), -flip * 0.02);
  shard(mid - flip * w * 0.03, w * wide, 0);
  if (w > 14) shard(mid + flip * w * 0.12, w * 0.17, h * 0.55);
  for (let f = 1; f < floors; f++) { const y = Math.round((f * h) / floors); b.put(Math.floor(mid) - 1, y, 'Юя').put(Math.floor(mid) - 1, y + 1, 'йЮ'); }
  for (let x = 1; x < w - 1; x++) b.put(x, h - 1, 'и');
  foot(b, p, p.back ? 'И' : 'Ю', 'я');
  return b.rows();
};

const STYLES: Readonly<Record<LateBand, Style>> = { e: digital, f: garden, g: dome, h: capsule, i: crystal };
/** Each kind's size up close and on the map, and its storeys. Map size: 8 px is one tile. */
const KINDS = {
  house: { close: [10, 12], floors: 1, map: ['HOUSE', 'SUBURB'], size: [8, 9] },
  rowhouse: { close: [8, 14], floors: 1, map: ['TOWNHOUSE', 'TENEMENT'], size: [8, 12] },
  apartment: { close: [10, 23], floors: 3, map: ['APARTMENT'], size: [8, 17] },
  tower: { close: [20, 38], floors: 4, map: ['TOWER'], size: [8, 27] },
  shop: { close: [10, 11], floors: 1, map: ['MARKET'], size: [8, 9] },
  office: { close: [10, 17], floors: 2, map: ['OFFICE', 'BANK'], size: [8, 14] },
} as const;
export const LATE_LOTS: ReadonlySet<string> = new Set(Object.keys(KINDS));
/** Looks per kind: two, so neighbours differ. */
export const LATE_LOOKS = 2;
/** The buildings with a late drawing on the map. */
export const LATE_MAP_KEYS: ReadonlySet<string> = new Set(Object.values(KINDS).flatMap((k) => k.map as readonly string[]));

export const FUTURE_LOT_SPRITES: SpriteSheet = {};
export const FUTURE_MAP_SPRITES: SpriteSheet = {};
for (const [band, style] of Object.entries(STYLES)) for (const [kind, k] of Object.entries(KINDS)) for (let v = 0; v < LATE_LOOKS; v++) {
  const shop = kind === 'shop';
  for (const back of [false, true]) FUTURE_LOT_SPRITES[`lot.${kind}.${band}.${v}.${back ? 'back' : 'front'}`] = S(castSoft(style({ w: k.close[0], h: k.close[1], floors: k.floors, v, back, shop })));
  const map = S(style({ w: k.size[0], h: k.size[1], floors: Math.min(k.floors, 3), v, back: false, shop }));
  for (const key of k.map) FUTURE_MAP_SPRITES[`bld.${key}.late${band}${v}`] = map;
}
