/**
 * Close-zoom art for what is not a finished building: a building site, ruins, a crater and the volcano (owner 2026-12-23,
 * "C. House scale"). One cell is a house pixel (1/32 tile). None has a door, so the front and the back are one drawing.
 * Shapes are uneven on purpose; light falls from the top left, so a wall's left edge is lit and its right edge is shaded.
 */
import { S, type SpriteSheet } from './types';
import { castSoft } from './cast';
import { canvas, fillEllipse, inEllipse, plot, rowsOf, type Canvas } from './pixelDraw';

/** A wall's keys: outline, lit, face, shade. */
interface Wall { o: string; l: string; w: string; d: string }
const STONE: Wall = { o: 'Σ', l: 'u', w: 't', d: 's' };
const BRICK: Wall = { o: 'Γ', l: '>', w: '<', d: '=' };
const CONCRETE: Wall = { o: 'Π', l: '{', w: ']', d: '[' };
const TIMBER: Wall = { o: 'a', l: 'd', w: 'c', d: 'b' };

/** A standing piece of wall from column x: tops[k] is the top row of its column k, the foot is row `foot`. */
function wall(c: Canvas, x: number, foot: number, tops: readonly number[], m: Wall): void {
  const solid = (k: number, y: number) => k >= 0 && k < tops.length && y >= tops[k] && y <= foot;
  tops.forEach((top, k) => {
    for (let y = top; y <= foot; y++) {
      const edge = !solid(k - 1, y) || !solid(k + 1, y) || !solid(k, y - 1) || !solid(k, y + 1);
      plot(c, x + k, y, edge ? m.o : !solid(k - 2, y) || !solid(k, y - 2) ? m.l : !solid(k + 2, y) ? m.d : (y + ((k >> 2) & 1)) % 4 === 0 ? m.d : m.w); // every fourth course is a joint
    }
  });
}
/** A dark opening in a wall. */
const hole = (c: Canvas, x: number, y: number, w: number, h: number, key: string): void => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) plot(c, x + i, y + j, key); };
/** A fallen stone. */
function stone(c: Canvas, x: number, y: number, w: number, h: number, m: Wall): void { wall(c, x, y, Array.from({ length: w }, () => y - h + 1), m); }

/** Ruins of an early house: two broken stone walls, a charred beam between them, stones and weeds. */
function stoneRuin(): Canvas {
  const c = canvas(27, 15);
  wall(c, 1, 12, [3, 1, 0, 0, 1, 3, 5, 5, 7], STONE);
  wall(c, 17, 12, [8, 6, 6, 4, 5, 8], STONE);
  for (let k = 0; k < 9; k++) for (let w = 0; w < 2; w++) plot(c, 9 + k, 6 + Math.floor(k * 0.7) + w, 'a');
  stone(c, 8, 14, 5, 3, STONE); stone(c, 22, 14, 5, 3, STONE); stone(c, 14, 13, 4, 3, STONE);
  plot(c, 4, 12, 'h'); plot(c, 5, 12, 'h'); plot(c, 19, 12, 'h');
  return c;
}
/** Ruins of a later house: a burnt-out brick shell with empty windows, a lower concrete corner and a heap of rubble. */
function brickRuin(): Canvas {
  const c = canvas(28, 24);
  wall(c, 1, 21, [4, 2, 1, 1, 3, 2, 0, 0, 1, 4, 6, 6, 9, 11], BRICK);
  wall(c, 18, 21, [14, 11, 9, 9, 7, 8, 11, 12], CONCRETE);
  hole(c, 4, 6, 3, 4, '1'); hole(c, 9, 8, 2, 3, '1'); hole(c, 4, 14, 3, 4, '1'); hole(c, 9, 15, 4, 6, '1'); hole(c, 20, 14, 3, 4, '1');
  stone(c, 12, 23, 6, 4, BRICK); stone(c, 17, 22, 4, 3, CONCRETE); stone(c, 23, 23, 5, 3, BRICK); stone(c, 6, 23, 4, 2, BRICK);
  return c;
}
/** A building site: the ground floor stands, the next is half up inside a timber scaffold; planks lie beside it. */
function site(): Canvas {
  const c = canvas(28, 25);
  wall(c, 3, 23, [10, 10, 10, 10, 10, 9, 9, 9, 12, 12, 12, 14, 14, 14, 14, 14, 14], STONE);
  hole(c, 6, 18, 3, 5, '1'); hole(c, 13, 18, 3, 3, '1'); hole(c, 6, 12, 2, 2, '1');
  for (const x of [1, 8, 15, 20]) for (let y = x === 20 ? 7 : 1; y <= 23; y++) plot(c, x, y, 'a'); // the poles
  for (const [y, w] of [[7, 20], [15, 20]]) for (let x = 0; x <= w; x++) for (let k = 0; k < 3; k++) plot(c, x, y + k, k === 1 && x > 0 && x < w ? (x % 7 === 0 ? 'b' : 'd') : 'a'); // the decks
  for (let k = 0; k < 6; k++) plot(c, 1 + k, 6 - k, 'a'); // a brace
  for (let y = 0; y < 7; y++) for (let x = 0; x < 6; x++) plot(c, 22 + x, 17 + y, y % 2 === 0 || x === 0 || x === 5 ? 'a' : x < 3 ? 'd' : 'c'); // the planks
  return c;
}
/** A crater: a raised rim of thrown-out earth; the near wall is lit, the far wall lies in its own shadow, the floor is dark. */
function crater(): Canvas {
  const c = canvas(29, 19);
  fillEllipse(c, 14.5, 9.5, 14.5, 9.5, 'c');
  for (let y = 0; y < 19; y++) for (let x = 0; x < 29; x++) {
    if (c[y][x] === '.') continue;
    const inside = (i: number, j: number) => inEllipse(i, j, 14.5, 9.5, 14.5, 9.5);
    if (!inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)) c[y][x] = 'a';
    else if (inEllipse(x, y, 15, 10.4, 6, 3)) c[y][x] = '1';
    else if (inEllipse(x, y, 14.5, 9.5, 10.6, 6.2)) c[y][x] = x + 1.6 * y > 32 ? 'c' : 'b';
    else c[y][x] = x + 1.6 * y < 28 ? 'd' : (x * 3 + y * 5) % 7 === 0 ? 'b' : 'c';
  }
  stone(c, 3, 12, 3, 3, TIMBER); stone(c, 21, 5, 3, 3, TIMBER); // thrown-out lumps on the rim
  return c;
}

const faces = (key: string, tier: number, c: Canvas): SpriteSheet => {
  const one = S(castSoft(rowsOf(c)));
  return { [`bld32.${key}.${tier}.front`]: one, [`bld32.${key}.${tier}.back`]: one };
};

// ───────────────────────────── the volcano ─────────────────────────────

/** Rows of the frame kept for the smoke above the cone. */
const SMOKE_ROWS = 15;
const CONE = { w: 47, h: 36, top: 21, rim: 6 };
const WANDER = [0, 1, 1, 0, -1, 0, 1, 1, 0, -1, -1, 0, 1, 0, 0, -1];
const wander = (k: number): number => WANDER[((k % 16) + 16) % 16];
/** The cone of row y: its first and last column. The flanks run out flatter towards the foot, and the foot is rounded. */
function flank(y: number): [number, number] {
  const t = y / (CONE.h - 1), foot = [0, 1, 3, 7, 12][Math.max(0, y - CONE.h + 5)];
  return [foot + Math.round(CONE.top - CONE.rim - 15 * t ** 1.45) + (y > 3 ? Math.max(0, wander(y)) : 0), Math.round(CONE.top + CONE.rim + 19 * t ** 1.45) - (y > 3 ? Math.max(0, wander(y + 7)) : 0) - foot];
}
/** One frame of the cone in ash colours: a lit left slope, a shaded right one, gullies, a glowing mouth and two lava streams. */
function cone(frame: number): string[] {
  const c = canvas(CONE.w, CONE.h);
  const inside = (x: number, y: number) => y >= 0 && y < CONE.h && x >= flank(y)[0] && x <= flank(y)[1];
  const glow = ['f', 'F', 'O'];
  for (let y = 0; y < CONE.h; y++) for (let x = 0; x < CONE.w; x++) {
    if (!inside(x, y)) continue;
    const ridge = CONE.top + 1 + Math.round(y * 0.1) + wander(y >> 1), lit = x <= ridge;
    const gully = (x + (lit ? y : -y) + 70) % 8 === 0 && wander(x + (y >> 2)) >= 0 && y > 5;
    c[y][x] = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1) ? '2' : gully ? (lit ? '3' : '2') : lit ? ((x + y * 2) % 11 === 0 ? '5' : '4') : '3';
  }
  // the mouth: a dark lip and a pool that flickers
  for (let y = 0; y < 5; y++) for (let x = 0; x < CONE.w; x++) if (inside(x, y) && inEllipse(x, y, CONE.top + 0.5, 2.2, 5.6, 2.2) && c[y][x] !== '2') c[y][x] = inEllipse(x, y, CONE.top + 0.5, 2.6, 4, 1.4) ? glow[(x + y + frame) % 3] : 'r';
  // the streams: hot at the lip, dull towards their end
  for (const [x0, len, lean] of [[CONE.top - 2, 22, -0.32], [CONE.top + 4, 14, 0.45]])
    for (let k = 0; k < len; k++) {
      const x = Math.round(x0 + k * lean) + wander(k >> 2), y = 4 + k, hot = (k + frame * 2) % 6 < 2;
      plot(c, x, y, k > len - 4 ? 'r' : hot ? 'F' : 'f');
      plot(c, x + 1, y, k > len - 4 ? 'r' : hot ? 'f' : 'n');
    }
  return castSoft(rowsOf(c));
}
/** The smoke of a frame: puffs that rise, drift to the right and thin out. */
function smoke(frame: number, width: number): string[] {
  const c = canvas(width, SMOKE_ROWS);
  for (let k = 0; k < 3; k++) {
    const age = k * 3 + frame, y = SMOKE_ROWS - 1 - age * 1.5, r = 2.2 + age * 0.28, x = CONE.top + 0.5 + age * 0.9;
    fillEllipse(c, x, y, r, r * 0.8, '3');
    fillEllipse(c, x - 0.4, y - 0.4, r - 0.9, r * 0.8 - 0.8, '4');
    fillEllipse(c, x - 0.9, y - 0.8, r * 0.4, r * 0.35, '5');
  }
  return rowsOf(c);
}
const erupting = (frame: number): string[] => { const body = cone(frame); return [...smoke(frame, body[0].length), ...body]; };

export const CLOSE_GROUND_SPRITES: SpriteSheet = {
  ...faces('RUINS', 0, stoneRuin()),
  ...faces('RUINS', 5, brickRuin()),
  ...faces('CONSTRUCTION', 0, site()),
  ...faces('CRATER', 0, crater()),
  'close.volcano': { ...S([0, 1, 2].map(erupting), { fps: 3 }), ax: CONE.top },
};
