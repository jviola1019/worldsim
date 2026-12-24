/**
 * The god hand's pixel sprites (owner request 2026-12-18): one set per pose, drawn in our own style.
 *
 * Each pose is a 17 x 17 cell body painted by `paint`: a pale linen sleeve at the top, outline on every silhouette edge
 * (and between the fingers: a gap is an outline cell), a lit step on the top-left of each face, a dark step on the
 * bottom-right, pale nails on the tips. Ruling (d): a face is one material's mid step, the lit and dark steps are the
 * next keys up and down that material's ramp, and no neutral key (0 to 7) is a face. The soft cast comes from `castSoft`
 * (style bible §2), so every frame is 20 x 20 px with the same cast length. Rendering only.
 */
import { S, type SpriteDef } from './types';
import { castSoft } from './cast';

const W = 17;
const H = 17;
type Cells = Set<string>;
interface Parts {
  cloth: Cells;
  skin: Cells;
  /** outline cells placed inside the silhouette (the gaps between fingers: outline, not the crease step) */
  gaps?: Cells;
  /** skin cells drawn in the crease step (the seams between curled fingers) */
  creases?: Cells;
  /** fingertip rows: the skin cell above each one is a pale nail */
  tips?: Cells;
}

/** The materials of the hand, darkest step first. `mid` is ramp[1], lit ramp[2], dark ramp[0]; `extra` keys are the crease and nail. */
export const HAND_MATERIALS = {
  skin: { ramp: ['D', 'S', 'Ŝ'], extra: ['E', 'ŝ'] },
  linen: { ramp: ['ɭ', 'ɮ', 'ɯ'], extra: [] as string[] },
} as const;

const OUT = 'a'; // timber 0, the darkest ramp step: lint treats it as an outline key (a warm dark brown suits skin)
const SKIN = 'S';
const LIT = 'Ŝ';
const DARK = 'D';
const CREASE = 'E';
const NAIL = 'ŝ';
const CLOTH_LIT = 'ɯ';
const CLOTH = 'ɮ';
const CLOTH_DARK = 'ɭ';

const key = (x: number, y: number): string => `${x},${y}`;

/** The union of inclusive rectangles [x0, y0, x1, y1]. */
function box(...rects: [number, number, number, number][]): Cells {
  const out = new Set<string>();
  for (const [x0, y0, x1, y1] of rects) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.add(key(x, y));
  return out;
}

function join(...parts: Cells[]): Cells {
  return new Set(parts.flatMap((p) => [...p]));
}

const NEIGHBOURS: [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1]];

/**
 * Paint one body. A cell is opaque when it is cloth, skin or a gap. An opaque cell with a transparent neighbour is outline
 * (the silhouette edge). Other skin is lit where its left or top neighbour is not inner body, dark where its right or
 * bottom neighbour is not, so the light comes from the top left. Every inner face cell has four face neighbours.
 */
export function paint(p: Parts): string[] {
  const gaps = p.gaps ?? new Set<string>();
  const creases = p.creases ?? new Set<string>();
  const tips = p.tips ?? new Set<string>();
  const opaque = (x: number, y: number) => {
    const c = key(x, y);
    return p.cloth.has(c) || p.skin.has(c) || gaps.has(c);
  };
  const edge = (x: number, y: number) => NEIGHBOURS.some(([dx, dy]) => !opaque(x + dx, y + dy));
  const inner = (x: number, y: number) => opaque(x, y) && !gaps.has(key(x, y)) && !edge(x, y);
  const rows: string[] = [];
  for (let y = 0; y < H; y++) {
    let row = '';
    for (let x = 0; x < W; x++) {
      const c = key(x, y);
      if (gaps.has(c) || (opaque(x, y) && edge(x, y))) row += OUT;
      else if (p.cloth.has(c)) {
        if (!inner(x - 1, y) || !inner(x, y - 1)) row += CLOTH_LIT;
        else if (!inner(x + 1, y) || !inner(x, y + 1)) row += CLOTH_DARK;
        else row += CLOTH;
      } else if (p.skin.has(c)) {
        if (tips.has(key(x, y + 1))) row += NAIL;
        else if (creases.has(c)) row += CREASE;
        else if (!inner(x - 1, y) || !inner(x, y - 1)) row += LIT;
        else if (!inner(x + 1, y) || !inner(x, y + 1)) row += DARK;
        else row += SKIN;
      } else row += '.';
    }
    rows.push(row);
  }
  return rows;
}

/** Sprite from painted frames: each frame gets its soft cast, so all frames share one size. */
function handSprite(frames: Parts[], opts: Partial<SpriteDef> = {}): SpriteDef {
  return S(frames.map((f) => castSoft(paint(f))), opts);
}

const SLEEVE = box([5, 0, 11, 2]);
const WRIST = box([6, 3, 10, 3]);

/** Open palm, fingers down and apart. `flex` shortens the index and ring fingers by one row (fingers flexed). */
function openHand(flex: boolean): Parts {
  const yf = flex ? 13 : 14; // the index and ring fingers' tip row
  return {
    cloth: SLEEVE,
    skin: join(
      WRIST,
      box([4, 4, 16, 8]), // palm
      box([2, 6, 3, 6], [1, 7, 3, 7], [0, 8, 3, 10], [1, 11, 3, 11]), // thumb, out to the left
      box([5, 9, 6, yf]), // index
      box([8, 9, 9, 16]), // middle, the longest
      box([11, 9, 12, yf]), // ring
      box([14, 9, 15, 12]), // little finger
    ),
    gaps: join(box([4, 9, 4, 14]), box([7, 9, 7, 15]), box([10, 9, 10, 15]), box([13, 9, 13, 14])),
    tips: join(box([5, yf, 6, yf]), box([8, 16, 9, 16]), box([11, yf, 12, yf]), box([14, 12, 15, 12])),
  };
}

/** One row of a pose: the given text placed from column `c` on, the rest transparent. */
const grid = (...segs: [number, string][]): string => {
  const a = Array<string>(W).fill('.');
  for (const [c, t] of segs) for (let i = 0; i < t.length; i++) a[c + i] = t[i];
  return a.join('');
};

/** Art from 17 rows: x skin, c skin crease, t fingertip (skin), | cloth, g gap (outline), . transparent. */
function art(rows: string[]): Parts {
  if (rows.length !== H || rows.some((r) => r.length !== W)) throw new Error('hand art must be 17 rows of 17 cells');
  const p: Parts = { cloth: new Set(), skin: new Set(), gaps: new Set(), creases: new Set(), tips: new Set() };
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const c = key(x, y);
    if (ch === '|') p.cloth.add(c);
    else if (ch === 'g') p.gaps!.add(c);
    else if (ch === 'x' || ch === 'c' || ch === 't') {
      p.skin.add(c);
      if (ch === 'c') p.creases!.add(c);
      if (ch === 't') p.tips!.add(c);
    }
  }));
  return p;
}

const SLEEVE_ROWS = [grid([5, '|||||||']), grid([5, '|||||||']), grid([5, '|||||||'])];

/**
 * Closed fist (redrawn 2026-12-23: the owner agreed the first one read as a jar): the back of the hand, four fingers curled
 * side by side, and the thumb folded across the first two. A row more sleeve, so the fist closes near the open hand's fingertips.
 */
function carry(): Parts {
  return art([
    ...SLEEVE_ROWS,
    SLEEVE_ROWS[0],
    grid([5, 'xxxxxxx']),
    grid([4, 'xxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([2, 'xxxxxxxxxxxxxx']),
    grid([2, 'xxxgxxgxxgxxxx']), // the curled fingers, an outline cell between them
    grid([2, 'xxxgxxgxxgxxxx']),
    grid([2, 'xxxgxxgxxgxxxx']),
    grid([1, 'xggggggxxxgxxxx']), // the thumb's top edge
    grid([1, 'xxxxxxxgxxgxxxx']),
    grid([1, 'xxxxxxxgxxgxxxx']),
    grid([2, 'xxxxxxgxxgxxx']),
    grid([3, 'xxxxx'], [9, 'xx'], [12, 'xx']),
    grid(),
  ]);
}

/** Half open: the thumb is off the fingers, which are still curled, in the open hand's columns (the drop's opening frame). */
function halfOpen(): Parts {
  return art([
    ...SLEEVE_ROWS,
    SLEEVE_ROWS[0],
    grid([5, 'xxxxxxx']),
    grid([4, 'xxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxxx']),
    grid([2, 'xxxxxxxxxxxxxxx']),
    grid([1, 'xxxxxxxxxxxxxxxx']),
    grid([1, 'xxxgxxxxxxxxxxxx']),
    grid([1, 'xxxgxxgxxgxxgxxx']),
    grid([1, 'xxxgxxgxxgxxgxxx']),
    grid([1, 'xxxgxxgxxgxxgxxx']),
    grid([2, 'xxgxxgxxgxxgxxx']),
    grid([4, 'gxxgxxgxxgxxx']),
    grid([5, 'xx'], [8, 'xx'], [11, 'xx'], [14, 'xx']),
    grid(),
  ]);
}

/**
 * Pointing (owner amendment): a compact fist, the curled fingers as knuckle bumps on its front, the thumb tucked along its
 * right side (it does not stick out below), and one long straight index finger, 3 px wide, from the fist's lower left
 * to a nail at the tip. `pressed` is the press: the index is one row lower (its cells move down, and the row it leaves
 * is refilled from the fist).
 */
function point(pressed: boolean): Parts {
  const p = art([
    ...SLEEVE_ROWS,
    grid([6, 'xxxxx']),
    grid([4, 'xxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([3, 'xxxxxxxxxcxx']), // the thumb: columns 13 and 14, its base crease at 12
    grid([3, 'xxcxxxxxxcxx']),
    grid([3, 'xxxxxxxxxcxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([3, 'xxxxcxxcxx']), // row 10: the fist's bottom; the index (4 to 6) comes out of it
    grid([4, 'xxx'], [8, 'xxxxx']), // row 11: the index (3 px: outline, face, outline) and the curled fingers (8 to 12)
    grid([4, 'xxx'], [8, 'xxxxx']),
    grid([4, 'xxx']),
    grid([4, 'xxx']),
    grid([4, 'ttt']), // row 15: the tip, nail on row 14; row 16 is clear, so the press has a row to move into
    grid(),
  ]);
  if (!pressed) return p;
  // the index is columns 4 to 6, rows 10 to 15: move it one row down; the row it leaves (10) is refilled from the fist
  const band = (c: string) => { const [x, y] = c.split(',').map(Number); return x >= 4 && x <= 6 && y >= 10 && y <= 15; };
  for (const set of [p.skin, p.tips!, p.creases!]) {
    const moved = [...set].filter(band).map((c) => { const [x, y] = c.split(',').map(Number); return key(x, y + 1); });
    for (const c of [...set]) if (band(c)) set.delete(c);
    for (const c of moved) set.add(c);
  }
  for (let x = 4; x <= 6; x++) p.skin.add(key(x, 10));
  return p;
}

/**
 * Flat palm (owner amendment, fix round 3): a hand seen from above, pressed flat, short and wide. A palm about 11 px wide
 * with the wrist and cuff on top; a 3 px thumb splayed out to the left from the palm's side, one outline cell away; four
 * 3 px fingers side by side, sharing their outlines (the gaps are outline cells, so no see-through gap), fanned so the
 * outer two tilt outward by a step every two rows, with nails on the tips. `flex` shortens the little finger by one row.
 */
function flatPalm(flex: boolean): Parts {
  return art([
    ...SLEEVE_ROWS,
    grid([6, 'xxxxx']),
    grid([5, 'xxxxxxxx']), // the palm's top edge
    grid([2, 'xxx'], [5, 'g'], [6, 'xxxxxxxx']), // the thumb: 3 px, splayed left, one outline cell from the palm
    grid([1, 'xxx'], [4, 'g'], [5, 'xxxxxxxxx']),
    grid([0, 'xxx'], [3, 'g'], [4, 'xxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxx']), // the palm's bottom edge
    grid([1, 'xxxgxxxgxxxgxxx']), // fingers: 3 px each, outline between them
    grid([1, 'xxxgxxxgxxxgxxx']),
    grid([0, 'xxxgxxxgxxxggxxx']), // the outer fingers fan out
    grid([0, 'xxxgxxxgxxxggxxx']),
    grid([0, flex ? 'xxxgxxxgxxxgggttt' : 'xxxgxxxgxxxgggxxx']),
    grid([0, flex ? 'tttgxxxgxxxggg...' : 'tttgxxxgxxxgggttt']),
    grid([4, 'ttt'], [8, 'ttt']), // the middle fingers are the longest
    grid(),
  ]);
}

/** The drop's opening: closed to open, three frames. */
const HAND_OPENING: Parts[] = [carry(), halfOpen(), openHand(false)];

export const HAND_SPRITES: Record<string, SpriteDef> = {
  'fx.hand.open': handSprite([openHand(false), openHand(true)], { fps: 4 }),
  'fx.hand.carry': handSprite([carry()]),
  'fx.hand.opening': handSprite(HAND_OPENING),
  'fx.hand.point': handSprite([point(false), point(true)]),
  'fx.hand.palm': handSprite([flatPalm(false), flatPalm(true)]),
};
