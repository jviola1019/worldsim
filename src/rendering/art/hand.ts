/**
 * The god hand's pixel sprites (owner request 2026-12-18): one set per pose, drawn in our own style.
 *
 * Each pose is a 17 x 17 cell body painted by `paint`: a pale sleeve at the top, outline on every silhouette edge,
 * a lit step on the top-left of each face, a dark step on the bottom-right, pale nails on the tips. The soft cast comes
 * from `castSoft` (style bible §2), so every frame is 20 x 20 px with the same cast length. Rendering only.
 */
import { S, type SpriteDef } from './types';
import { castSoft } from './cast';

const W = 17;
const H = 17;
type Cells = Set<string>;
interface Parts {
  cloth: Cells;
  skin: Cells;
  /** outline cells placed inside the silhouette (the gaps between fingers) */
  gaps?: Cells;
  /** skin cells drawn in the crease shade (the seams between curled fingers) */
  creases?: Cells;
  /** fingertip rows: the skin cell above each one is a pale nail */
  tips?: Cells;
}

const OUT = 'a'; // timber 0, the darkest ramp step: lint treats it as an outline key (a warm dark brown suits skin)
const SKIN = 'S';
const LIT = 'Ŝ';
const DARK = 'D';
const CREASE = 'E';
const NAIL = 'ŝ';
const CLOTH_LIT = '6';
const CLOTH = '5';
const CLOTH_DARK = '4';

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
 * (the silhouette edge). Other skin is lit where its left or top neighbour is not skin, dark where its right or bottom
 * neighbour is not skin, so the light comes from the top left.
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
  const yi = flex ? 13 : 14;
  const yr = flex ? 13 : 14;
  return {
    cloth: SLEEVE,
    skin: join(
      WRIST,
      box([4, 4, 16, 8]), // palm
      box([2, 6, 3, 6], [1, 7, 3, 7], [0, 8, 3, 10], [1, 11, 3, 11]), // thumb, out to the left
      box([5, 9, 6, yi]), // index
      box([8, 9, 9, 16]), // middle, the longest
      box([11, 9, 12, yr]), // ring
      box([14, 9, 15, 12]), // little finger
    ),
    gaps: join(box([4, 9, 4, 14]), box([7, 9, 7, 15]), box([10, 9, 10, 15]), box([13, 9, 13, 14])),
    tips: join(box([5, yi, 6, yi]), box([8, 16, 9, 16]), box([11, yr, 12, yr]), box([14, 12, 15, 12])),
  };
}

/** Closed fist, holding: rounded knuckles, three finger seams and the thumb across the front. */
function fist(): Parts {
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([4, 4, 13, 4], [3, 5, 14, 15], [5, 16, 12, 16])),
    gaps: box([5, 12, 11, 12]),
    creases: box([4, 7, 13, 7], [4, 9, 13, 9]),
  };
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

/** Pointing finger: the other fingers curled into the palm, the index down. `pressed` moves the index 1 px down. */
function point(pressed: boolean): Parts {
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([4, 4, 13, 9]), box([2, 8, 4, 12]), box([8, pressed ? 10 : 9, 11, 16])),
    creases: box([5, 7, 12, 7]),
    tips: box([8, 16, 9, 16]),
  };
}

/** Flat palm, fingers together pointing down with their tips apart, thumb out to the right. `flex` spreads the thumb. */
function flatPalm(flex: boolean): Parts {
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([3, 4, 14, 9]), box([4, 10, 14, 16]), box([13, 5, flex ? 16 : 15, 9])),
    gaps: join(box([7, 13, 7, 15]), box([10, 13, 10, 15]), box([13, 13, 13, 15])),
    tips: box([4, 16, 14, 16]),
  };
}

/** A limb: a 4-cell-wide stroke from (x0, y0) down to (x1, y1), one row at a time (the lit and dark steps need 4 cells). */
function limb(x0: number, y0: number, x1: number, y1: number): Cells {
  const out = new Set<string>();
  const n = Math.max(1, Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const y = y0 + Math.sign(y1 - y0) * i;
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    for (let c = x; c < x + 4; c++) out.add(key(c, y));
  }
  return out;
}

/**
 * Pinch: a rounded fist with the thumb and index curving in to meet at their tips below it, the other fingers curled
 * in the palm. `xt` and `xi` are the tip columns; the closed frame shows a seam between the two tips.
 */
function pinch(xt: number, xi: number): Parts {
  const seam = xi - 1 < xt + 4 ? xi - 1 : -1;
  const tip = join(limb(4, 9, xt, 16), limb(xi + 1, 9, xi, 16));
  if (seam >= 0) for (let y = 12; y <= 16; y++) tip.delete(key(seam, y));
  return {
    cloth: SLEEVE,
    skin: join(WRIST, box([5, 4, 12, 9], [4, 5, 13, 8]), tip),
    creases: box([6, 7, 11, 7]),
    gaps: seam >= 0 ? box([seam, 12, seam, 16]) : undefined,
    tips: join(box([xt, 16, xt + 3, 16]), box([xi, 16, xi + 3, 16])),
  };
}

/** The drop's opening: closed to open, three frames. */
export const HAND_OPENING: Parts[] = [fist(), halfOpen(), openHand(false)];

export const HAND_SPRITES: Record<string, SpriteDef> = {
  'fx.hand.open': handSprite([openHand(false), openHand(true)], { fps: 4 }),
  'fx.hand.carry': handSprite([fist()]),
  'fx.hand.opening': handSprite(HAND_OPENING),
  'fx.hand.point': handSprite([point(false), point(true)]),
  'fx.hand.palm': handSprite([flatPalm(false), flatPalm(true)]),
  'fx.hand.pinch': handSprite([pinch(1, 12), pinch(3, 10), pinch(4, 8), pinch(5, 9)]),
};
