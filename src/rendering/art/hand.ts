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

/** Closed fist, holding: knuckle bumps along the top, curled finger seams, the thumb across the front, the carried bundle below. */
function carry(): Parts {
  return art([
    ...SLEEVE_ROWS,
    grid([6, 'xxxxx']),
    grid([4, 'xxxxxxxxx']),
    grid([3, 'xcxxxcxxxcx']),
    grid([3, 'xxxxxxxxxxx']),
    grid([3, 'xcxxxxxxxcx']),
    grid([3, 'xxxxxxxxxxx']),
    grid([3, 'xxxcxxxcxxx']),
    grid([3, 'ggggggggggg']),
    grid([2, 'xxxxxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([4, 'xxxxxxxxxx']),
    grid([4, '|||||||||']),
    grid([4, '|||||||||']),
    grid([4, '|||||||||']),
  ]);
}

/** Half open: fingers begin to part from the fist (the drop's opening frame). */
function halfOpen(): Parts {
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([4, 4, 14, 9]), box([3, 10, 4, 14]), box([5, 10, 6, 15]), box([8, 10, 9, 16]), box([11, 10, 12, 15]), box([14, 10, 14, 13])),
    gaps: join(box([7, 10, 7, 15]), box([10, 10, 10, 15])),
    tips: join(box([5, 15, 6, 15]), box([8, 16, 9, 16]), box([11, 15, 12, 15])),
  };
}

/**
 * Pointing: a compact fist with the curled fingers as knuckle bumps, the thumb on the right, and the index down from the
 * fist's lower left, with a nail at the tip. The index stands on rows 10 to 15 of the rest frame. `pressed` moves the
 * index 1 px down (the press): its cells shift one row, and the row it leaves is refilled from the fist.
 */
function point(pressed: boolean): Parts {
  const p = art([
    ...SLEEVE_ROWS,
    grid([6, 'xxxxx']),
    grid([4, 'xxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([3, 'xxxxcxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']),
    grid([3, 'xxxcxxxxxxxx']),
    grid([3, 'xxxxxxxxxxxx']), // row 10: the fist's bottom
    grid([4, 'xxxxcxxxxx']), // row 11: the index (4 to 7) and the curled fingers (8 to 13)
    grid([4, 'xxxxxxxxxx']),
    grid([4, 'xxxx']),
    grid([4, 'xxxx']), // row 14: the nail row
    grid([4, 'tttt']), // row 15: the tip; row 16 is clear, so the press has a row to move into
    grid(),
  ]);
  if (!pressed) return p;
  // the index is columns 4 to 7, rows 11 to 15: move it one row down; the row it leaves (11) is refilled from the fist
  const band = (c: string) => { const [x, y] = c.split(',').map(Number); return x >= 4 && x <= 7 && y >= 11 && y <= 15; };
  for (const set of [p.skin, p.tips!, p.creases!]) {
    const moved = [...set].filter(band).map((c) => { const [x, y] = c.split(',').map(Number); return key(x, y + 1); });
    for (const c of [...set]) if (band(c)) set.delete(c);
    for (const c of moved) set.add(c);
  }
  for (let x = 4; x <= 7; x++) p.skin.add(key(x, 11));
  return p;
}

/**
 * Flat palm, palm down, fingers spread: a wide palm seen from above, four fingers with 1 px gaps that fan out from the
 * palm (the index and little finger angle away from the middle), and the thumb splayed out to the left at about 45
 * degrees. `flex` shortens the little finger by one row.
 */
function flatPalm(flex: boolean): Parts {
  return art([
    ...SLEEVE_ROWS,
    grid([6, 'xxxxx']),
    grid([3, 'xxxxxxxxxxx']), // the palm: wider than the open hand
    grid([2, 'xxxxxxxxxxxxxx']),
    grid([0, 'xx'], [2, 'g'], [3, 'xxxxxxxxxxxxx']), // the thumb, splayed out to the left, one outline cell from the palm
    grid([0, 'xx'], [2, 'g'], [3, 'xxxxxxxxxxxxx']),
    grid([0, 'xx'], [2, 'g'], [3, 'xxxxxxxxxxxxx']),
    grid([2, 'xxx.xxx.xxx.xx']), // fingers: index, middle, ring, little, one outline cell apart
    grid([2, 'xxx.xxx.xxx.xx']),
    grid([1, 'xxx..xxx.xxx.xx']), // the index and little finger fan out, so their gaps widen
    grid([1, 'xxx..xxx.xxx.xx']),
    grid([0, flex ? 'xxx...xxx.xxx..tt' : 'xxx...xxx.xxx..xx']), // the little finger is one row shorter when flexed
    grid([0, flex ? 'ttt...xxx.ttt....' : 'ttt...xxx.ttt..tt']),
    grid([6, 'ttt']), // the middle finger is the longest
    grid(),
  ]);
}

/** A limb: a `w`-cell-wide stroke from (x0, y0) down to (x1, y1), one row at a time. */
function limb(x0: number, y0: number, x1: number, y1: number, w = 2): Cells {
  const out = new Set<string>();
  const n = Math.max(1, Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const y = y0 + Math.sign(y1 - y0) * i;
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    for (let c = x; c < x + w; c++) out.add(key(c, y));
  }
  return out;
}

/**
 * Pinch, side view: a wrist and a rounded knuckle block, with the index (from the block's left underside) and the thumb
 * (from its right underside) as two 3-cell arms that start inside the silhouette. `xi` and `xt` are the arms' left
 * columns in the tip row: open (apart) at the first frame, closing in three steps, and closed when they touch, so the
 * block and the two arms form an O ring with a hole between them.
 */
function pinch(xi: number, xt: number): Parts {
  const ROW_TIP = 15;
  const index = limb(4, 9, xi, ROW_TIP, 3);
  const thumb = limb(12, 9, xt, ROW_TIP, 3);
  const tipCells = new Set([...index, ...thumb].filter((c) => c.endsWith(`,${ROW_TIP}`)));
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([5, 4, 13, 4], [4, 5, 14, 8]), index, thumb),
    creases: box([7, 5, 7, 5], [11, 5, 11, 5]),
    tips: tipCells,
  };
}

/** The drop's opening: closed to open, three frames. */
const HAND_OPENING: Parts[] = [carry(), halfOpen(), openHand(false)];

export const HAND_SPRITES: Record<string, SpriteDef> = {
  'fx.hand.open': handSprite([openHand(false), openHand(true)], { fps: 4 }),
  'fx.hand.carry': handSprite([carry()]),
  'fx.hand.opening': handSprite(HAND_OPENING),
  'fx.hand.point': handSprite([point(false), point(true)]),
  'fx.hand.palm': handSprite([flatPalm(false), flatPalm(true)]),
  'fx.hand.pinch': handSprite([pinch(0, 13), pinch(2, 11), pinch(4, 10), pinch(6, 9)]),
};
