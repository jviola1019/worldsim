/** Blasts: impacts, airbursts, eruptions, nuclear explosions and a gamma-ray burst, built from the shared puffs (puffs.ts) at their real radius. */
import { fbm, hash01, smooth } from './noise';
import { ASH, EMBER, FLAME, SOOT, WHITE_HOT, cooling, dustRing, puffs, stream, type Puff } from './puffs';
import { BUILT, OUTSIDE, WATER, clamp, ditherOf, env, fadeInk, ink, inks, norm, type Land, type Painter, type Scene } from './scene';

/** Burnt earth: a dark patch with a hard, ragged edge that grows and shrinks (`show` 0..1). */
function burnt(s: Scene, land: Land, R: number, show: number) {
  const outer = ink('#51301e', 205), inner = ink('#2f1c13', 220), grain = Math.max(5, R * 0.2);
  return (x: number, y: number): number => {
    const g = norm(x - s.cx, (y - s.cy) * 1.6) / R;
    if (g > 1.3 || show <= 0 || land.at(x, y) & (WATER | OUTSIDE)) return 0;
    const k = 1 - g + (fbm(x / grain, y / grain, 62) - 0.5) * 0.9 - (1 - show) * 1.5;
    return k > 0.45 ? inner : k > 0.1 ? outer : 0;
  };
}

/** The hole a rock leaves: a dark rim, and embers inside until it cools. */
function crater(s: Scene, R: number, q: number) {
  const rim = ink('#120d17'), lip = ink('#794a2b'), hot = ink('#e8762b'), warm = ink('#9b2730'), cold = ink('#2f1c13');
  return (x: number, y: number): number => {
    const g = norm(x - s.cx, (y - s.cy) * 1.7) / R;
    return g > 1 ? 0 : g > 0.82 ? (y < s.cy ? rim : lip) : g > 0.6 ? rim : q < 0.35 ? hot : q < 0.7 ? warm : cold;
  };
}

/** Clods thrown up in arcs from (x, y): small dark puffs, `k` 0..1 from the blast until they land. */
const clods = (x: number, y: number, r: number, k: number, count: number, kind = SOOT): Puff[] =>
  k <= 0 || k >= 1 ? [] : Array.from({ length: count }, (_, i) => {
    const side = (hash01(i, 21) - 0.5) * 2.1, high = 0.7 + hash01(i, 22) * 0.8;
    return { x: x + side * r * k, y: y - r * high * (k * 2.6 - k * k * 2.6) + hash01(i, 23) * r * 0.2 * k, r: Math.max(1.3, r * 0.035) * (1.2 - k * 0.5), tones: kind };
  });

/** A ball of fire that swells, rises and cools to smoke. `q` 0..1 from the burst to the last wisp. */
function fireball(x: number, y: number, R: number, q: number, rise: number): Puff[] {
  const grow = Math.min(1, 0.3 + q * 4), out: Puff[] = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.4, d = k ? 0.62 : 0, late = hash01(k, 31) * 0.25;
    const size = R * (k ? 0.44 : 0.62) * grow * clamp((1 - q - late * 0.6) / 0.28);
    out.push({ x: x + Math.cos(a) * R * d * grow * (1 + q * 0.35), y: y - rise * q + Math.sin(a) * R * d * 0.8 * grow, r: size, tones: cooling(q * 1.35 + (k ? 0.05 + late * 0.5 : -0.06) - (Math.sin(a) > 0.2 ? 0.08 : 0)) });
  }
  return out.sort((a, b) => a.y - b.y); // the lower ones in front
}

/** A rock on its way in: the stone, and fire that turns to smoke along its trail. */
function meteor(x: number, y: number, dx: number, dy: number, size: number, tail: number, t: number): Puff[] {
  const out: Puff[] = [];
  for (let k = 9; k >= 1; k--) out.push({ x: x + dx * tail * (k / 9), y: y + dy * tail * (k / 9), r: size * (1.25 - k * 0.1) * (0.85 + 0.3 * hash01(k, Math.floor(t * 8))), tones: cooling(k / 9.5) });
  out.push({ x, y, r: size * 1.25, tones: FLAME }, { x, y, r: size * 0.85, tones: SOOT });
  return out;
}

/** A burning rock comes in from the upper right; then the fireball, dust running out over the ground, a crater and burnt earth. */
export const impact: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s;
  if (p < 0.13) {
    const k = p / 0.13, far = 1 - k;
    return puffs(s, meteor(cx + r * 1.15 * far, cy - r * 1.5 * far, 0.61, -0.79, r * 0.1 + 1.5, r * 0.7 + 6, t)).at;
  }
  const q = (p - 0.13) / 0.87, soil = burnt(s, land, r, env(q, 0.12, 0.75)), hole = crater(s, Math.max(3, r * 0.2), q), holed = q < 0.94;
  const smoke = puffs(s, [...dustRing(cx, cy, r, q * 1.7), ...clods(cx, cy, r * 1.25, q * 2, 12), ...fireball(cx, cy - r * 0.22, r * 0.6, q, r * 0.75)]);
  return (x, y) => smoke.at(x, y) || (holed && hole(x, y)) || soil(x, y);
};

/** A stony meteoroid explodes high in the air: a fireball in the sky, dust on the ground, trees thrown flat. No crater. */
export const airburst: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, sx = cx + r * 0.1, sy = cy - r * 1.05;
  if (p < 0.12) {
    const far = 1 - p / 0.12;
    return puffs(s, meteor(sx + r * 1.3 * far, sy - r * 0.55 * far, 0.92, -0.39, r * 0.07 + 1.3, r * 0.8 + 6, t)).at;
  }
  const q = (p - 0.12) / 0.88, ring = Math.min(1.1, q * 2), left = clamp((1 - q) / 0.2), trunk = ink('#794a2b'), bark = ink('#2f1c13');
  const smoke = puffs(s, [...dustRing(cx, cy, r, q * 1.5), ...fireball(sx, sy, r * 0.55, q, r * 0.18)]);
  return (x, y) => {
    const c = smoke.at(x, y);
    if (c) return c;
    const gx = x - cx, gy = (y - cy) * 1.5, g = norm(gx, gy) / r;
    if (g > Math.min(1, ring) * left || g < 0.12 || land.at(x, y) & (WATER | OUTSIDE | BUILT)) return 0;
    // fallen trunks point away from the blast
    const a = (Math.atan2(gy, gx) / 6.2832) * 28, lane = Math.floor(a), across = (a - lane - 0.5) * g;
    return Math.abs(across) < 0.17 && (g * r + hash01(lane, 1) * 11) % 11 < 7 ? (across > 0.05 ? bark : trunk) : 0;
  };
};

/** The mountain's flanks from the lit side to the shaded one. */
const FLANK = ['#6b6378', '#524a5a', '#3d3542', '#2e2836'];

/** A volcano rises out of the ground, throws fire and ash, and lava runs down its flanks; in the end it sinks away again. */
export const eruption: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, dur = p > 0 ? t / p : 8, up = Math.sin(clamp(p / 0.09) * 1.5708) * Math.sin(clamp((1 - p) / 0.08) * 1.5708);
  const foot = cy + r * 0.3, high = r * 0.85 * up, top = foot - high, base = r * 0.74, lip = r * 0.17, line = s.cell;
  const edge = ink('#1c1820'), flank = inks(FLANK), hot = inks(['#ffffff', '#f8e889', '#f6a945', '#e8762b', '#9b2730']), dead = inks(['#9b2730', '#5e1620', '#5e1620', '#2c1018', '#1c1820']);
  const half = (k: number, y: number): number => lip + (base - lip) * (1 - k) ** 1.45 + (smooth(y / 4, 0.5, 8) - 0.5) * 2.2;
  // streams of lava: where on the flank they run (-1 left foot .. 1 right foot), how far (1 is the foot), and when they start
  const streams = ([[-0.52, 1.12, 0.16], [0.06, 1.42, 0.1], [0.58, 1.2, 0.24]] as const).map(([u, far, from], n) => ({ u, n, reach: far * clamp((p - from) / 0.28) }));
  const lavaAt = (dx: number, y: number, k: number, side: number): number => {
    const down = 1 - k; // 0 at the crater, 1 at the foot, more on the ground
    for (const { u, n, reach } of streams) {
      if (down >= reach) continue;
      const mid = u * side * Math.min(1, 0.35 + down) + (smooth(y / 7, 0.5, n + 3) - 0.5) * r * 0.12, w = r * (0.035 + 0.05 * down) * Math.min(1, (reach - down) * 7) + 0.7, off = Math.abs(dx - mid) / w;
      if (off < 1) { const c = p > 0.74 + n * 0.03 ? dead : hot; return off > 0.66 ? c[4] : smooth(y / 4 - t * 2.4, 0.5, n) > 0.55 ? (off < 0.4 ? c[1] : c[2]) : c[3]; }
    }
    return 0;
  };
  const plume = stream(t, 0.35, dur * 0.72, 0.17, 2.2, (age, n) => {
    const wide = r * (0.07 + 0.31 * age ** 0.7);
    return { x: cx + r * 0.5 * age * age + (hash01(n, 11) - 0.5) * r * (0.12 + 0.5 * age), y: top - r * 0.04 - r * 1.12 * (1 - (1 - age) ** 1.7), r: wide * Math.min(1, clamp((1 - age) / 0.3)), tones: age < 0.035 ? WHITE_HOT : age < 0.1 ? FLAME : age < 0.18 ? EMBER : age < 0.66 ? SOOT : ASH };
  });
  const bombs = stream(t, 0.4, dur * 0.76, 0.14, 1.1, (age, n) => {
    const side = (hash01(n, 12) - 0.5) * r * 1.5;
    return { x: cx + side * age, y: top - r * (0.5 + hash01(n, 13) * 0.5) * 3 * age * (1 - age) + (foot - top) * age * age, r: Math.max(1.4, r * 0.04), tones: age < 0.5 ? FLAME : EMBER };
  });
  const quaking = p < 0.16 ? p / 0.16 : p > 0.86 ? (p - 0.86) / 0.14 : 0; // dust where the mountain breaks through and where it sinks
  const air = puffs(s, [...plume, ...bombs]), skirt = puffs(s, dustRing(cx, foot - r * 0.05, r * 0.72, quaking, 14)), soil = burnt(s, land, r * 1.05, env(p, 0.4, 0.72));
  return (x, y) => {
    const c = skirt.at(x, y) || air.at(x, y);
    if (c) return c;
    const dx = x - cx, k = high > 1 ? (foot - y) / high : -9;
    if (k <= 1.08 && k > -0.5) {
      // the crater: a glowing mouth with a dark rim
      const mouth = norm(dx / lip, (y - top) / (lip * 0.42));
      if (mouth < 1) return mouth > 0.72 ? edge : p > 0.8 ? dead[1] : hot[smooth(x / 4, t * 2, 5) > 0.5 ? 1 : 3];
      const w = k >= 0 ? half(Math.min(1, k), y) : base * Math.sqrt(Math.max(0, 1 - ((y - foot) / (r * 0.16)) ** 2)), on = k <= 1 && Math.abs(dx) < w && y < foot + r * 0.16;
      const lava = k <= 1 ? lavaAt(dx, y, k, Math.max(w, base * 0.9 * Number(k < 0))) : 0;
      if (lava && (on || k < 0) && !(land.at(x, y) & (WATER | OUTSIDE))) return lava;
      if (on) {
        if (Math.abs(dx) > w - line * 1.2 || (k < 0 && y > foot + r * 0.16 * Math.sqrt(Math.max(0, 1 - (dx / base) ** 2)) - line * 1.2)) return edge;
        const v = dx / w + (smooth((dx / w) * 7 + 9, y / 9, 6) - 0.5) * 0.9; // ridges running down from the crater
        return flank[v < -0.42 ? 0 : v < 0.05 ? 1 : v < 0.52 ? 2 : 3];
      }
    }
    return soil(x, y);
  };
};

/** A white flash, then the mushroom cloud: a stem of fire and smoke under a cap that rolls outwards, and dust racing over the ground. */
export const nuke: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s;
  if (p < 0.06) {
    const R = r * (0.35 + p * 10), rings = inks(['#ffffff', '#f8e889', '#f6a945', '#e8762b']);
    return (x, y) => { const d = norm(x - cx, (y - cy) * 1.15) / R; return d < 0.8 ? rings[0] : d < 0.9 ? rings[1] : d < 0.97 ? rings[2] : d < 1 ? rings[3] : 0; };
  }
  const q = (p - 0.06) / 0.94, grow = Math.sqrt(Math.min(1, 0.06 + q * 2.6)), H = r * 1.25 * grow, W = r * 0.72 * (0.35 + 0.65 * grow), capY = cy - H;
  const gone = (late: number): number => clamp((1 - q - late * 0.16) / 0.2), list: Puff[] = [];
  // the far side of the cap, the stem (its puffs climb), the near side, and the crown
  const rim = (k: number): Puff => {
    const a = (k / 12) * 2 * Math.PI + 0.26, roll = 1 + 0.07 * Math.sin(t * 3 + k * 1.9), front = Math.sin(a);
    return { x: cx + Math.cos(a) * W * 0.72, y: capY + r * 0.12 * grow + front * W * 0.2, r: W * 0.31 * roll * gone(0.6 + 0.4 * hash01(k, 41)), tones: cooling(q * 1.5 + (front > 0 ? -0.12 : 0.06) + (hash01(k, 42) - 0.5) * 0.12) };
  };
  for (let k = 0; k < 12; k++) if (Math.sin((k / 12) * 2 * Math.PI + 0.26) <= 0) list.push(rim(k));
  const steps = 9, climb = (t * 1.1) % 1;
  for (let k = steps; k >= 0; k--) {
    const u = clamp((k + climb) / steps), wide = r * (0.15 + 0.17 * (1 - u) ** 5 + 0.05 * u ** 4) * (0.6 + 0.4 * grow);
    list.push({ x: cx + Math.sin(k * 2.2 - Math.floor(t * 1.1) * 2.2) * wide * 0.22, y: cy - H * u, r: wide * gone(1 - u), tones: cooling(q * 1.45 + 0.1 * u - 0.06) });
  }
  for (let k = 0; k < 12; k++) if (Math.sin((k / 12) * 2 * Math.PI + 0.26) > 0) list.push(rim(k));
  for (const [a, b, c] of [[-0.42, -0.2, 0.36], [0.44, -0.2, 0.36], [0, -0.36, 0.44], [-0.2, -0.05, 0.36], [0.24, -0.04, 0.36]] as const) list.push({ x: cx + a * W, y: capY + b * W, r: c * W * (1 + 0.03 * Math.sin(t * 2.6 + a * 9)) * gone(0.8), tones: cooling(q * 1.5 + 0.02) });
  const smoke = puffs(s, [...dustRing(cx, cy, r * 1.05, q * 1.35, 30), ...list]), soil = burnt(s, land, r, env(q, 0.1, 0.78));
  return (x, y) => smoke.at(x, y) || soil(x, y);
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

/** A bomb or a beam from orbit: a small fireball with clods and dust. The big blasts in little, so a raid and an impact look alike. */
export const blast: Painter = (s, land) => {
  const { cx, cy, r, p } = s, soil = burnt(s, land, r * 0.8, env(p, 0.12, 0.72));
  const smoke = puffs(s, [...dustRing(cx, cy, r * 0.9, p * 1.6, 14), ...clods(cx, cy, r * 1.2, p * 1.8, 8), ...fireball(cx, cy - r * 0.2, r * 0.6, p, r * 0.6)]);
  return (x, y) => smoke.at(x, y) || soil(x, y);
};

/** An electric pulse: a crackling ring runs out over the land, and the houses it has passed go dark until it is over. */
export const pulse: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, front = r * Math.min(1, 0.08 + p * 1.9), beat = Math.floor(t * 8), left = clamp((1 - p) / 0.4), line = Math.max(s.cell, r * 0.013), N = 36;
  const white = ink('#ffffff'), cyan = ink('#3fd6e0'), dark = ink('#120d17', 130);
  const bend = (k: number, salt: number): number => (hash01(k, beat * 3 + salt) - 0.5) * 2;
  return (x, y) => {
    const dx = x - cx, dy = (y - cy) * 1.25, d = norm(dx, dy);
    if (d > r * 1.15) return 0;
    const u = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * N, k = Math.floor(u) % N, f = u - Math.floor(u);
    // the ring: sparks from corner to corner, with gaps that jump about; it thins out as it runs down
    const off = Math.abs(d - front * (1 + 0.07 * (bend(k, 1) * (1 - f) + bend((k + 1) % N, 1) * f))), lit = hash01(k >> 1, beat + 70) < 0.8 * left + 0.1;
    if (left > 0 && lit && off < line * 2.2) return off < line ? white : cyan;
    // a few forks flash inside the ring
    const v = (u / N) * 9, spoke = Math.floor(v), step = d / (r * 0.14), n = Math.floor(step), kink = (bend(spoke * 9 + n, 5) * (1 - step + n) + bend(spoke * 9 + n + 1, 5) * (step - n)) * r * 0.05;
    const side = Math.abs((v - spoke - 0.5) * d * 0.7 + kink);
    if (d < front * 0.95 && d > front * 0.35 && hash01(spoke, beat + 40) < 0.4 * left && side < line * 2) return side < line ? white : cyan;
    return d < front && p < 0.94 && land.at(x, y) & BUILT ? dark : 0;
  };
};
