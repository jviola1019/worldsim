/** Disasters of the ground and the water: floods, tsunamis, droughts and earthquakes, painted cell by cell on the land they strike. */
import { fbm, hash01, smooth } from './noise';
import { DUST, puffs, stream, swell } from './puffs';
import { BUILT, HIGH, OUTSIDE, WATER, WORKED, clamp, env, ink, inks, norm, type Painter } from './scene';

/** 0..1 in patches: gives a border between two tones a hard, ragged edge. */
const ragged = (x: number, y: number): number => clamp((fbm(x / 8, y / 8, 40) - 0.5) * 2.4 + 0.5);

/** Brown-green water rises over the low ground, houses stand in it, then it drains and leaves mud. */
export const flood: Painter = (s, land) => {
  const { cx, cy, r, t } = s, L = env(s.p, 0.28, 0.7), after = s.p > 0.7;
  const deep = inks(['#3f6f7c', '#55868c', '#77a09a'], 228), thin = inks(['#3f6f7c', '#55868c', '#77a09a'], 150);
  const foam = ink('#e4f2ee', 235), glint = ink('#c4ecfa', 225), mud = ink('#51301e', 120), drift = ink('#794a2b', 240);
  return (x, y) => {
    const b = land.at(x, y);
    if (b & (WATER | HIGH | OUTSIDE)) return 0;
    const hit = land.struck(x, y);
    if (hit < 0.05) return 0;
    const n = fbm(x / 13, y / 13, 5), d = norm(x - cx, y - cy) / r;
    const depth = L * 1.25 - Math.min(1.2, d) * 0.5 - (1 - hit) * 1.5 + (n - 0.5) * 0.55;
    if (depth <= 0) return after && depth > -0.4 ? mud : 0;
    if (depth < 0.05) return foam;
    const rip = Math.sin(y * 1.1 + Math.sin(x * 0.35 + t * 2) * 1.6 + t * 1.5);
    if (rip > 0.94 && hash01(x / 3, y, 3) > 0.45) return glint;
    if (!(b & BUILT) && hash01(x - t * 1.5, y, 9) > 0.996) return drift; // branches and planks
    const v = depth + (ragged(x, y) - 0.5) * 0.25;
    return (b & BUILT ? thin : deep)[v > 0.72 ? 0 : v > 0.36 ? 1 : 2];
  };
};

/** The sea draws back, one foaming front runs in from the shore and up the low land, then the water flows out. */
export const tsunami: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s;
  const back = clamp(1 - Math.abs(p - 0.09) / 0.1), run = clamp((p - 0.12) / 0.4), out = clamp((p - 0.6) / 0.38);
  const front = p < 0.12 ? -99 : -30 + run * (30 + r * 0.85) - out * (r * 0.85 + 14), wave = p > 0.12 && p < 0.62;
  const white = ink('#ffffff'), spray = ink('#c4ecfa'), crest = ink('#5ab8ea', 245), body = ink('#2b6cb0', 240), sheet = inks(['#2b6cb0', '#3f86a8'], 220), thin = inks(['#2b6cb0', '#3f86a8'], 150), sand = ink('#c4aa6a', 225), mud = ink('#51301e', 110);
  return (x, y) => {
    const b = land.at(x, y);
    if (b & OUTSIDE) return 0;
    const d = norm(x - cx, y - cy) / r;
    if (d > 1.25) return 0;
    const cd = land.shore(x, y), n = fbm(x / 9, y / 9, 9);
    if (back > 0 && cd < 0 && cd > -11 * back * (1.25 - d) + (n - 0.5) * 4) return sand; // the bare sea floor before the wave
    const k = front * (1.2 - d * 0.6) + (n - 0.5) * 14 - cd;
    if (cd > 0 && (b & HIGH || land.struck(x, y) < 0.3)) return 0;
    if (k < 0) return p > 0.62 && cd > 0 && k > front * (1.2 - d * 0.6) - r * 0.85 * (1.2 - d * 0.6) && land.struck(x, y) > 0.5 && ragged(x, y) > out * 1.1 ? mud : 0;
    if (cd < 0 && k > 26) return 0;
    if (wave) {
      if (k < 2.2) return white;
      if (k < 5.5) return hash01(x / s.cell, y / s.cell, Math.floor(t * 8)) > 0.45 ? white : spray;
      if (k < 12) return ragged(x, y) > (k - 5.5) / 6.5 ? crest : body;
    }
    if (cd < 0) return wave && ragged(x, y) > (k - 12) / 14 ? body : 0;
    const rip = Math.sin(y * 1.2 + Math.sin(x * 0.3 + t * 3) * 2 - t * 4);
    return rip > 0.92 ? spray : (b & BUILT ? thin : sheet)[ragged(x, y) > 0.5 ? 0 : 1];
  };
};

/** Pale, finely cracked earth on open land; fields only pale. `p` is how dry it is (0..1). It does not move. */
export const drought: Painter = (s, land) => {
  const S = 6.5, dust = inks(['#c4aa6a', '#cdb37f'], 150), field = ink('#cdb37f', 110), crack = ink('#794a2b', 150), lip = ink('#f6eedb', 130);
  return (x, y) => {
    const b = land.at(x, y);
    if (b & (WATER | HIGH | OUTSIDE | BUILT)) return 0;
    const dry = land.struck(x, y) * 1.25 - 0.45 + s.p * 0.5 + (fbm(x / 17, y / 17, 21) - 0.5) * 1.1;
    if (dry < 0.15 + ragged(x, y) * 0.5) return 0;
    if (b & WORKED) return field;
    if (dry > 0.85) { // mud cracks: the borders between scattered points
      let a = 999, c = 999;
      const gx = Math.floor(x / S), gy = Math.floor(y / S);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const u = (gx + i + hash01(gx + i, gy + j, 1)) * S - x, v = (gy + j + hash01(gx + i, gy + j, 2)) * S - y, q = u * u + v * v; if (q < a) { c = a; a = q; } else if (q < c) c = q; }
      a = Math.sqrt(a); c = Math.sqrt(c);
      const w = Math.min(1, (dry - 0.85) * 3);
      if (c - a < 0.75 * w) return crack;
      if (c - a < 1.5 * w) return lip;
    }
    return dust[smooth(x / 5, y / 5, 8) > 0.5 ? 1 : 0];
  };
};

const wander = (u: number, k: number): number => (smooth(u / 7, 0.5, k) - 0.5) * 16 + (smooth(u / 2.6, 0.5, k + 1) - 0.5) * 6;

/** One crack tears open across the area with branches off it, dust along its edges, and closes to a scar. */
export const quake: Painter = (s, land) => {
  const { cx, cy, r, p, t } = s, open = clamp(p / 0.28), R = r * open * 0.98 * Math.min(1, (1 - p) * 8 + 0.3), gape = 1 + 3.2 * clamp(p / 0.35) * clamp((1 - p) / 0.25);
  const dark = ink('#120d17'), earth = ink('#51301e'), lit = ink('#d2c6b0'), low = ink('#2f1c13', 170);
  // dust bursts out of the crack as it runs, all along it
  const dust = puffs(s, stream(t, 0.1, t / Math.max(p, 0.01) * 0.62, 0.07, 1.1, (age, n) => { const u = (hash01(n, 51) * 2 - 1) * R * 0.92; return { x: cx + u, y: cy + wander(u, 3) + u * 0.25 - 2 - r * 0.3 * age, r: r * (0.045 + 0.065 * hash01(n, 52)) * swell(age, 0.25, 0.6), tones: DUST }; }));
  const across = (dist: number, half: number): number => {
    if (half <= 0.3) return 0;
    if (dist >= -half && dist <= half) return dist < -half + 1.1 ? earth : dark;
    if (dist < 0 && dist > -half - 1.1) return lit;
    return dist > 0 && dist < half + 1.5 ? low : 0;
  };
  const branches = ([[-0.42, 1, 0.55], [0.18, -1, 0.7], [0.5, 1, 0.42], [-0.12, -1, 0.35]] as const)
    .filter(([k]) => Math.abs(k) * r < R)
    .map(([k, side, len], n) => ({ x: k * r, y: wander(k * r, 3) + k * r * 0.25, side, len: len * r * clamp((p - 0.12) / 0.3), n }))
    .filter((b) => b.len > 0);
  return (x, y) => {
    const c = dust.at(x, y);
    if (c) return c;
    if (land.at(x, y) & (WATER | OUTSIDE)) return 0;
    const u = x - cx, v = y - cy, mid = wander(u, 3) + u * 0.25, off = Math.abs(u) / R;
    if (off < 1) { const m = across(v - mid, (1 - off) * gape); if (m) return m; }
    for (const b of branches) {
      const q = (v - b.y) * b.side;
      if (q < 0 || q > b.len) continue;
      const c = across(u - b.x - (smooth(q / 5, 0.5, b.n + 4) - 0.5) * 9 - q * 0.45, (1 - q / b.len) * 0.6 * gape);
      if (c) return c;
    }
    return 0;
  };
};

/** "Warm the world": hot air shivers over the ground. */
export const warm: Painter = (s) => {
  const { cx, cy, r, t } = s, show = env(s.p, 0.2, 0.75), a = ink('#f6a945', 170), b = ink('#f8e889', 190);
  return (x, y) => {
    const d = norm(x - cx, (y - cy) * 1.2) / r;
    if (d > 1) return 0;
    const w = Math.sin(x * 0.55 + Math.sin(y * 0.22 - t * 3.2) * 2.6 + smooth(x / 9, 0.5, 2) * 6), k = smooth(x / 7, y / 11 + t * 0.7, 4) * (1 - d) * show;
    return w > 0.62 && k > 0.2 && smooth(x / 4, y / 5 + t * 1.6, 6) > 0.4 ? (w > 0.88 ? b : a) : 0; // short, broken shimmers
  };
};

/** "Cool the world": snow drifts down and frost settles. */
export const cool: Painter = (s, land) => {
  const { cx, cy, r, t } = s, show = env(s.p, 0.2, 0.75), flake = ink('#ffffff', 245), frost = ink('#c4ecfa', 190);
  return (x, y) => {
    const d = norm(x - cx, (y - cy) * 1.2) / r;
    if (d > 1) return 0;
    const col = Math.floor((x + Math.sin(y * 0.3 + t) * 1.5) / Math.max(1, s.cell));
    if (hash01(col, 0, 13) < 0.3 * show && (((y - t * 12 + hash01(col, 1, 13) * 61) % 9) + 9) % 9 < 1.2) return flake;
    return !(land.at(x, y) & (WATER | OUTSIDE)) && smooth(x / 7, y / 5, 33) * 0.7 + fbm(x / 11, y / 8, 34) * 0.5 + ragged(x, y) * 0.12 < (1.1 - d) * show * 0.8 ? frost : 0;
  };
};
