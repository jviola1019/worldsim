/** Disasters of the air: storms, rain, blizzards, hurricanes and tornadoes, painted cell by cell. */
import { fbm, hash01, smooth } from './noise';
import { BITS, DUST, HURRICANE, RAIN, SNOW, STORM, puffs, type Puff, type Tones } from './puffs';
import { WATER, OUTSIDE, clamp, env, ink, inks, norm, type Painter } from './scene';

/** The clouds of a squall, back to front: middle and half width as shares of the radius. The rain falls below them. */
const CLOUDS = [[0.22, -0.72, 0.42], [-0.52, -0.5, 0.36], [0.62, -0.36, 0.34], [-0.1, -0.24, 0.44], [-0.66, 0, 0.26]] as const;
/** One cloud: a heap of puffs on a flat base. */
function heap(x: number, y: number, w: number, k: number, kind: Tones, t: number): Puff[] {
  const floor = y + w * 0.16;
  return ([[-0.62, 0.06, 0.3], [0.64, 0.05, 0.32], [-0.26, -0.18, 0.42], [0.3, -0.2, 0.4], [0.02, 0, 0.38]] as const)
    .map(([a, b, r], i) => ({ x: x + a * w * k, y: floor + (b - 0.16) * w * k, r: r * w * k * (1 + 0.035 * Math.sin(t * 2.2 + i * 2 + x)), tones: kind, floor }));
}

interface Sky { tones: Tones; count: number; bolts: boolean; snow: boolean; gloom: number }

const cloudy = ({ tones, count, bolts, snow, gloom }: Sky): Painter => (s, land) => {
  const { cx, cy, r, t } = s, show = env(s.p, 0.14, 0.86), px = s.cell, drift = (t - 2.5) * r * 0.05;
  const middles = CLOUDS.slice(0, count).map(([dx, dy, w], k) => ({ x: cx + dx * r + drift * (1 + k * 0.13), y: cy + dy * r, w: w * r }));
  const sky = puffs(s, middles.flatMap((q) => heap(q.x, q.y, q.w, show, tones, t)));
  const slot = Math.floor(t / 0.8), lit = bolts && t / 0.8 - slot < 0.3 && show > 0.6;
  const from = middles[Math.floor(hash01(slot, 3) * middles.length)], bx = from.x + (hash01(slot, 1) - 0.5) * from.w, by = from.y + from.w * 0.16, bend = r * 0.6;
  const white = ink('#ffffff'), glow = ink('#f8e889'), wet = ink('#5ab8ea', 225), tip = ink('#c4ecfa', 240), shade = ink('#120d17', gloom), flakes = ink('#ffffff', 245), lying = ink('#edeaec', 235), edge = ink('#c8c2c9', 225);
  const fall = t * (snow ? 16 : 60);
  return (x, y) => {
    if (lit && y >= by && y < by + bend) {
      const k = Math.floor((y - by) / 5), q = Math.abs(x - bx - (hash01(slot, k, 5) - 0.5) * 9 - ((y - by) / 5 - k) * (hash01(slot, k + 1, 5) - hash01(slot, k, 5)) * 9);
      if (q < 0.8) return white;
      if (q < 1.8) return glow;
    }
    const c = sky.at(x, y);
    if (c) return c;
    // below the clouds: rain or snow, on ground in shade
    const d = norm((x - cx - drift) / 1.05, (y - cy - r * 0.18) * 1.35) / r + (smooth(x / 9, y / 9, 34) - 0.5) * 0.14;
    if (d > 1) return 0;
    const deep = (1 - d) * 2.2 * show, col = Math.floor((x + y * (snow ? 0.9 : 0.32)) / px), per = snow ? 9 : 12;
    if (hash01(col, 0, 7) < (snow ? 0.42 : 0.3) * Math.min(1, deep)) {
      const k = (((y - fall + hash01(col, 1, 7) * 97) % per) + per) % per;
      if (snow ? k < 1.2 : k < 4) return snow ? flakes : k < 1 ? tip : wet;
    }
    if (!snow) return deep > 0.25 ? shade : 0;
    if (land.at(x, y) & (WATER | OUTSIDE)) return 0;
    const lies = clamp(s.p * 2.4) * Math.min(1, deep) * 0.82 - smooth(x / 7, y / 5, 31) * 0.7 - fbm(x / 11, y / 8, 32) * 0.5; // it settles in patches that grow together
    return lies > 0.05 ? lying : lies > 0 ? edge : 0;
  };
};

export const storm = cloudy({ tones: STORM, count: 5, bolts: true, snow: false, gloom: 72 });
export const rain = cloudy({ tones: RAIN, count: 3, bolts: false, snow: false, gloom: 40 });
export const blizzard = cloudy({ tones: SNOW, count: 4, bolts: false, snow: true, gloom: 0 });

/** A tropical cyclone from above: arms of cloud winding into a clear eye. North of the equator it turns against the clock. */
export const hurricane: Painter = (s) => {
  const { cx, cy, t } = s, R = s.r * 1.12, hand = s.south ? 1 : -1, spin = t * 0.9 * hand, show = env(s.p, 0.14, 0.86), list: Puff[] = [], per = 26;
  // from the tips of the arms inwards, so the ring round the eye lies on top
  for (let k = per; k >= 0; k--) for (let arm = 0; arm < 3; arm++) {
    // every puff has its own place across the arm and its own size, so an arm is a ragged bank of cloud
    const u = k / per, n = k * 3 + arm, a = spin + (arm / 3) * 2 * Math.PI - hand * (u * 3.1 + (hash01(n, 61) - 0.5) * 0.3), d = R * (0.27 + 0.7 * u + (hash01(n, 62) - 0.5) * 0.17 * Math.min(1, u * 4));
    list.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.86, r: R * (0.155 - 0.075 * u) * (0.65 + 0.7 * hash01(n, 63)) * clamp(show * 1.6 - u * 0.6) * (1 + 0.05 * Math.sin(t * 2.2 + n)), tones: HURRICANE });
  }
  const heaped = list.map((q, i) => ({ q, at: Math.floor(i / 27) + hash01(i, 64) * 0.9 })).sort((x, y) => x.at - y.at).map(({ q }) => q); // heaped at random, the ring round the eye on top
  const clouds = puffs(s, heaped), shade = ink('#120d17', 78), off = Math.max(2, R * 0.05);
  return (x, y) => clouds.at(x, y) || (clouds.inside(x - off, y - off * 1.4) ? shade : 0);
};

/** The head of a tornado on its path at progress p: it touches down, travels and lifts. */
export function tornadoAt(path: readonly number[], p: number): { x: number; y: number; done: number } {
  const n = path.length / 2 - 1, k = clamp((p - 0.06) / 0.86) * n, i = Math.min(Math.max(0, n - 1), Math.floor(k)), u = k - i;
  const j = Math.min(n, i + 1);
  return { x: path[i * 2] + (path[j * 2] - path[i * 2]) * u, y: path[i * 2 + 1] + (path[j * 2 + 1] - path[i * 2 + 1]) * u, done: k };
}

/** A funnel under a dark cloud with flying debris; it leaves torn ground behind it. */
export const tornado: Painter = (s, land) => {
  const path = s.path ?? [s.cx, s.cy], { t } = s, show = env(s.p, 0.08, 0.92), head = tornadoAt(path, s.p), H = 34 * show, sway = Math.sin(t * 2.3) * 3;
  const c = inks(['#120d17', '#34445a', '#4f637a', '#6f8298', '#93a4b6']), torn = ink('#51301e', 215), raw = ink('#2f1c13', 215);
  const whirl: Puff[] = Array.from({ length: 9 }, (_, k) => { const a = -t * 6 + k * 0.7; return { x: head.x + Math.cos(a) * 7.5 * show, y: head.y + Math.sin(a) * 2.6 * show, r: (2.1 + (k % 3) * 0.7) * show, tones: DUST }; }).sort((a, b) => a.y - b.y);
  const bits: Puff[] = Array.from({ length: 10 }, (_, k) => { const a = -t * (4 + (k % 3)) + k * 2.1, w = 5 + (k % 5) * 1.7, up = ((t * 9 + k * 5) % 18) * show; return { x: head.x + Math.cos(a) * w, y: head.y - up + Math.sin(a) * w * 0.3, r: 1.2 * show, tones: BITS }; });
  const over = puffs(s, [...heap(head.x + sway, head.y - H - 4, 21, show, STORM, t), ...bits]), dust = puffs(s, whirl);
  const n = path.length / 2, xs = path.filter((_, i) => i % 2 === 0), ys = path.filter((_, i) => i % 2 === 1);
  const left = Math.min(...xs) - 5, right = Math.max(...xs) + 5, high = Math.min(...ys) - 5, low = Math.max(...ys) + 5;
  return (x, y) => {
    const near = dust.at(x, y) || over.at(x, y);
    if (near) return near;
    const up = head.y - y, k = up / 34;
    if (up >= 0 && up < H) {
      const w = 1.5 + k * k * 9 + k * 1.8, q = (x - head.x - sway * k - Math.sin(t * 5 + k * 5) * 1.1) / w, line = s.cell / w;
      if (Math.abs(q) < 1) return Math.abs(q) > 1 - line * 1.1 ? c[0] : c[Math.min(4, Math.max(1, Math.round(2.6 - q * 1.2 + Math.sin(q * 2.4 + up * 0.75 - t * 15) * 0.8)))]; // bands winding up the funnel
    }
    // the torn track behind it
    if (x < left || x > right || y < high || y > low || land.at(x, y) & (WATER | OUTSIDE)) return 0;
    for (let i = 0; i < n - 1 && i < head.done; i++) {
      const ax = path[i * 2], ay = path[i * 2 + 1], end = Math.min(1, head.done - i), vx = path[i * 2 + 2] - ax, vy = path[i * 2 + 3] - ay, len = vx * vx + vy * vy;
      const u = clamp(((x - ax) * vx + (y - ay) * vy) / len, 0, end), dd = norm(x - ax - vx * u, y - ay - vy * u) + smooth(x / 3, y / 3, 9) * 3, wide = 3.8 * Math.min(1, (1 - s.p) * 8);
      if (dd < wide) return dd < wide * 0.58 ? raw : torn;
    }
    return 0;
  };
};
