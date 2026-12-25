/** Blasts: impacts, airbursts, eruptions, nuclear explosions and a gamma-ray burst, painted cell by cell at their real radius. */
import { fbm, hash01, smooth } from './noise';
import { BUILT, OUTSIDE, WATER, clamp, ditherOf, env, fadeInk, ink, inks, norm, type Land, type Painter, type Scene } from './scene';

/** White heat to cold smoke. */
const HEAT = ['#ffffff', '#f8e889', '#f6a945', '#e8762b', '#d34a3b', '#9b2730', '#5e1620'];
const SMOKE = ['#2b2534', '#3d3646', '#4b4455', '#716a7a', '#9d96a3'];

/** The shock wave running out over the ground (a flattened ring), the dust it lifts and the scorched earth behind it. */
function shock(s: Scene, land: Land, q: number, crater: number, scorch: number) {
  const { cx, cy, r } = s, dith = ditherOf(s), ring = 0.15 + q * 2.2, power = clamp(1.3 - q * 1.7), left = clamp((1 - q) / 0.25), thick = Math.max(0.03, 1.4 / r);
  const white = ink('#ffffff'), dust = inks(['#d2c6b0', '#ab9d88'], 235), burnt = inks(['#120d17', '#2f1c13'], 205), hot = ink('#e8762b'), warm = ink('#9b2730'), rim = ink('#120d17');
  return (x: number, y: number): number => {
    const dx = x - cx, dy = y - cy, g = norm(dx, dy * 1.6) / r;
    if (g > 1.25) return 0;
    if (power > 0 && Math.abs(g - ring) < thick * (0.5 + smooth(x / 5, y / 5, 63) * 0.9) && dith(x, y) < power * 1.6) return fadeInk(white, power * 1.4);
    if (power > 0 && g < ring && g > ring - 0.22 && fbm(x / 6, y / 6, 61) > 0.42 + (ring - g) * 1.2) return fadeInk(dust[dith(x, y) > 0.5 ? 0 : 1], power * 1.6);
    if (g > Math.min(ring, 1) || land.at(x, y) & (WATER | OUTSIDE)) return 0;
    if (g < crater) return g < crater * 0.62 ? (q < 0.75 ? hot : warm) : rim;
    const k = (1 - g) * 1.3 * scorch + (fbm(x / 9, y / 9, 62) - 0.5) * 0.9;
    return k > dith(x, y) ? fadeInk(burnt[k > 1.1 ? 0 : 1], left) : 0;
  };
}

/** A billowing ball or cloud: `heat` 0 is white fire, 1 and more is smoke lit from the top left. */
function billow(s: Scene, grain: number, seed: number, rise: number) {
  const dith = ditherOf(s), hot = inks(HEAT), cold = inks(SMOKE, 245), step = Math.max(1, grain * 0.22);
  const n = (x: number, y: number) => fbm(x / grain, (y + rise) / grain, seed);
  return {
    n,
    colour(x: number, y: number, here: number, heat: number, tilt = 0): number {
      const lit = here - n(x - step, y - step * 1.3), h = heat - lit * 1.1 + (dith(x, y) - 0.5) * 0.1;
      if (h < 1) return hot[Math.max(0, Math.floor(h * 6.99))];
      return cold[Math.min(4, Math.max(0, Math.floor((0.46 + lit * 2.6 + tilt + (dith(x, y) - 0.5) * 0.16) * 4.99)))];
    },
  };
}

/** A burning rock comes in from the upper right, then the blast, the shock ring, a rising smoke ball and scorched ground. */
export const impact: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, dith = ditherOf(s);
  if (p < 0.13) {
    const k = p / 0.13, hx = cx + r * 1.15 * (1 - k), hy = cy - r * 1.5 * (1 - k), size = r * 0.09 + 1.5, tail = r * 0.95 + 6;
    const rock = ink('#2b2534'), stone = ink('#716a7a'), fire = inks(HEAT);
    return (x, y) => {
      const a = x - hx, b = y - hy, d = norm(a, b);
      if (d < size * 0.8) return a + b < -size * 0.35 ? stone : rock;
      if (d < size * 1.25) return fire[d < size ? 1 : 2];
      const along = a * 0.61 - b * 0.79, side = Math.abs(a * 0.79 + b * 0.61);
      if (along <= 0 || along > tail) return 0;
      const w = size * 1.3 * (1 - along / tail) * (0.7 + 0.6 * smooth(along / 3, t * 9, 3));
      return side < w ? fire[Math.min(5, Math.floor((along / tail) * 4.5 + (side / w) * 1.6))] : 0;
    };
  }
  const q = (p - 0.13) / 0.87, ground = shock(s, land, q, 0.13, 1), ball = billow(s, Math.max(8, r * 0.18), 60, q * r * 0.9);
  const R = r * 0.62 * Math.min(1, 0.35 + q * 2.6), by = cy - r * 0.62 * q - R * 0.25, fade = clamp((1 - q) / 0.3) * 1.3, stem = r * 0.16;
  return (x, y) => {
    const dx = x - cx, dy = y - by;
    if (Math.abs(dx) < R * 1.4 && Math.abs(dy) < R * 1.4) {
      const n = ball.n(x, y), d = norm(dx, dy * 1.12) / R + (n - 0.5) * 0.85;
      if (d < 1 && dith(x, y) < fade) return ball.colour(x, y, n, d * 0.55 + q * 2.1 - 0.05, -(dy / R) * 0.18);
    }
    if (q > 0.08 && q < 0.8 && y > by && y < cy + 2 && Math.abs(dx) < stem * (0.75 + 0.5 * smooth(y / 5, t * 2, 4)) && dith(x, y) < fade) return ball.colour(x, y, ball.n(x, y), q * 1.7 + 0.15 + (Math.abs(dx) / stem) * 0.3);
    return ground(x, y);
  };
};

/** A stony meteoroid explodes high in the air: a fireball in the sky, its shock ring on the ground, trees thrown flat. No crater. */
export const airburst: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, dith = ditherOf(s), sx = cx + r * 0.1, sy = cy - r * 1.15;
  if (p < 0.12) {
    const k = p / 0.12, hx = sx + r * 1.3 * (1 - k), hy = sy - r * 0.55 * (1 - k), fire = inks(HEAT), white = ink('#ffffff');
    return (x, y) => {
      const a = x - hx, b = y - hy, along = a * 0.92 - b * 0.39, side = Math.abs(a * 0.39 + b * 0.92);
      if (norm(a, b) < 2) return white;
      const w = 2.2 * (1 - along / (r * 1.2)) * (0.7 + 0.6 * smooth(along / 3, t * 9, 3));
      return along > 0 && along < r * 1.2 && side < w ? fire[Math.min(5, Math.floor((along / r) * 4 + side))] : 0;
    };
  }
  const q = (p - 0.12) / 0.88, ball = billow(s, Math.max(8, r * 0.2), 64, q * 6), R = r * (0.32 + 0.2 * Math.min(1, q * 2)), fade = clamp((1 - q) / 0.3) * 1.3;
  const ring = Math.min(1.1, q * 2), power = clamp(1.2 - q * 1.7), left = clamp((1 - q) / 0.2), white = ink('#ffffff'), trunk = ink('#794a2b', 225), shadow = ink('#120d17', 90), glow = ink('#f8e889', 150);
  return (x, y) => {
    const dx = x - sx, dy = y - sy;
    if (Math.abs(dx) < R * 1.4 && Math.abs(dy) < R * 1.4) {
      const n = ball.n(x, y), d = norm(dx, dy) / R + (n - 0.5) * 0.7;
      if (d < 1 && dith(x, y) < fade) return ball.colour(x, y, n, d * 0.6 + q * 1.9 - 0.15, -(dy / R) * 0.15);
      if (q < 0.25 && d < 1.35 && dith(x, y) < 0.5) return glow;
    }
    const gx = x - cx, gy = (y - cy) * 1.5, g = norm(gx, gy) / r;
    if (g > 1.12) return 0;
    if (power > 0 && Math.abs(g - ring) < Math.max(0.035, 1.2 / r) * (0.5 + smooth(x / 5, y / 5, 63) * 0.9) && dith(x, y) < power * 1.6) return fadeInk(white, power * 1.4);
    if (g > ring || land.at(x, y) & (WATER | OUTSIDE | BUILT)) return 0;
    // fallen trunks point away from the blast
    const a = Math.atan2(gy, gx) / 6.2832 * 46, lane = Math.floor(a), across = Math.abs(a - lane - 0.5) * g;
    if (g > 0.12 && across < 0.13 && (g * r + hash01(lane, 1) * 9) % 9 < 5.5) return fadeInk(trunk, left);
    return g < 0.35 && dith(x, y) < 0.35 ? shadow : 0;
  };
};

/** An ash column with a spreading top, lava fountains and flows, and ash settling downwind. */
export const eruption: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, dith = ditherOf(s), end = clamp((1 - p) / 0.2) * 1.2;
  const H = r * 1.5 * Math.min(1, p / 0.32), drift = clamp((p - 0.3) / 0.7) * r * 0.45, U = r * 0.95 * clamp((p - 0.16) / 0.35);
  const ash = billow(s, Math.max(7, r * 0.17), 70, t * r * 0.3), fire = inks(HEAT), rock = ink('#2b2534', 235), fall = ink('#716a7a', 205), vent = ink('#5e1620');
  const bombs = Array.from({ length: 14 }, (_, k) => { const life = (t * 0.9 + hash01(k, 1)) % 1, vx = (hash01(k, 2) - 0.5) * r * 1.1, vy = r * (0.75 + hash01(k, 3) * 0.6); return [cx + vx * life, cy - vy * life + r * 1.5 * life * life, life] as const; });
  const bombTop = Math.min(...bombs.map((b) => b[1])) - 1, bombSide = r * 0.56 + 1;
  const flows = ([[0.5, 0.7], [1.5, 0.95], [2.5, 0.62], [3.6, 0.4], [5.7, 0.45]] as const).map(([a, len], k) => ({ c: Math.cos(a), s: Math.sin(a), len: r * len * clamp((p - 0.1) / 0.5), k }));
  const cool = clamp((p - 0.75) / 0.25);
  return (x, y) => {
    const dx = x - cx, dy = y - cy;
    if (p > 0.05 && p < 0.85 && y > bombTop && dx < bombSide && -dx < bombSide) for (const [bx, by, life] of bombs) if (by < cy + 1 && Math.abs(x - bx) < 0.9 && Math.abs(y - by) < 0.9) return fire[Math.min(5, 1 + Math.floor(life * 4))];
    const k = clamp(-dy / Math.max(1, H)), lean = drift * k * k, half = r * (0.1 + 0.12 * k);
    const inCol = dy < 0 && dy > -H * 1.02 && Math.abs(dx - lean) < half * 1.7, inTop = U > 2 && Math.abs(dx - lean) < U * 1.5 && Math.abs(dy + H) < U * 0.8;
    if (inCol || inTop) {
      const n = ash.n(x - drift, y);
      const col = inCol ? 1 - Math.abs(dx - lean) / (half * (0.75 + 0.7 * n)) : -1;
      const a = (dx - lean) / U, b = (dy + H) / (U * (dy + H > 0 ? 0.3 : 0.46)), top = inTop ? 1 - Math.sqrt(a * a + b * b) + (n - 0.5) * 1.1 : -1;
      if (Math.max(col, top) > 0 && dith(x, y) < end) {
        const jet = top <= 0 && k < 0.42 ? k * 2.4 + Math.abs(dx - lean) / half * 0.55 + (smooth(x / 3, y / 5 + t * 6, 74) - 0.5) * 0.8 + cool : 2;
        return ash.colour(x - drift, y, n, Math.max(0.12, jet), top > 0 ? -((dy + H) / U) * 0.45 - 0.05 : -((dx - lean) / half) * 0.16);
      }
    }
    for (const f of flows) {
      const al = dx * f.c + dy * f.s;
      if (al <= 0 || al >= f.len) continue;
      const off = -dx * f.s + dy * f.c;
      if (off > 9 || off < -9) continue;
      const ac = Math.abs(off + (smooth(al / 6, 0.5, f.k) - 0.5) * 11), w = 2.4 * (1.15 - al / f.len) + 0.5;
      if (ac < w) return cool > dith(x, y) ? rock : fire[ac < w * 0.4 ? (smooth(al / 3 - t * 2, 0.5, f.k) > 0.5 ? 1 : 2) : ac < w * 0.75 ? 3 : 5];
    }
    if (norm(dx, dy * 1.3) < Math.max(2.5, r * 0.08)) return vent;
    if (land.at(x, y) & (WATER | OUTSIDE)) return 0;
    const g = norm(dx - drift, dy * 1.2) / r;
    return g < 1.1 && dith(x, y) + (fbm(x / 8, y / 8, 71) - 0.5) * 0.5 < clamp((p - 0.25) / 0.5) * (1.05 - g) * 0.95 * end ? fall : 0;
  };
};

/** A white flash, then a mushroom cloud over its shock ring. */
export const nuke: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, dith = ditherOf(s), white = ink('#ffffff'), glare = ink('#f8e889', 200);
  if (p < 0.07) {
    const R = r * (0.5 + p * 9);
    return (x, y) => { const d = norm(x - cx, (y - cy) * 1.2) / R; return d < 0.72 ? white : d < 1 && dith(x, y) > (d - 0.72) * 3.5 ? glare : 0; };
  }
  const q = (p - 0.07) / 0.93, grow = Math.min(1, q * 2.4), ground = shock(s, land, q, 0.1, 1.2), cloud = billow(s, Math.max(8, r * 0.18), 90, t * r * 0.22);
  const H = r * 1.35 * Math.sqrt(grow), W = r * 0.82 * (0.45 + 0.55 * grow), fade = clamp((1 - q) / 0.25) * 1.25, top = cy - H;
  return (x, y) => {
    const dx = x - cx, dy = y - top;
    if (Math.abs(dx) < W * 1.4 && Math.abs(dy) < W) {
      const n = cloud.n(x, y), under = dy > 0 ? 0.4 : 0.7, d = Math.sqrt((dx / W) ** 2 + (dy / (W * under)) ** 2) + (n - 0.5) * 0.7;
      if (d < 1 && dith(x, y) < fade) return cloud.colour(x, y, n, q * 1.9 + d * 0.25 + (dy > 0 ? -0.35 : 0.1), -(dy / W) * 0.4);
    }
    if (y > top && y < cy + 2) { // the stem, flaring where it meets the ground, and the skirt of dust round it
      const k = (cy - y) / Math.max(1, H), n = cloud.n(x, y), w = r * (0.1 + 0.05 * k + 0.2 * (1 - k) ** 6) * (0.75 + 0.6 * n);
      if (Math.abs(dx) < w && dith(x, y) < fade) return cloud.colour(x, y, n, q * 1.7 + 0.2 + (1 - k) * 0.35, -(dx / w) * 0.2);
    }
    return ground(x, y);
  };
};

/** Half the world is lit by a dying star: a hard point of light and a violet wash of rays that fades. */
export const gamma: Painter = (s) => {
  const { cx, cy, r, p, t } = s, dith = ditherOf(s), sy = cy - r * 0.72, show = env(p, 0.06, 0.25), core = Math.max(2, r * 0.03) * (0.6 + 0.4 * show);
  const white = ink('#ffffff'), pale = ink('#b9fbff', 220), wash = inks(['#ffffff', '#c4ecfa', '#c9aee6', '#a77fcf'], 150);
  return (x, y) => {
    const dx = x - cx, dy = y - sy, d = norm(dx, dy);
    if (d < core) return white;
    const spike = Math.min(Math.abs(dx), Math.abs(dy)), len = r * 0.4 * show;
    if (d < len && spike < core * 0.35 * (1 - d / len)) return white;
    if (d < len * 0.6 && Math.abs(Math.abs(dx) - Math.abs(dy)) < core * 0.35 * (1 - d / (len * 0.6))) return pale;
    if (Math.abs(dx) > r) return 0;
    const ray = smooth((Math.atan2(dy, dx) + 4) * 9, t * 0.4, 5), k = show * (1.15 - (d / r) * 0.45) * (0.45 + 0.75 * ray) * clamp((r - Math.abs(dx)) / (r * 0.12));
    return fadeInk(wash[Math.min(3, Math.floor((d / r) * 2.6 + (dith(x, y) - 0.5) * 0.5))], Math.floor(k * 5 + dith(x, y) * 0.9) / 5);
  };
};
