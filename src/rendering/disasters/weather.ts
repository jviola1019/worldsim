/** Disasters of the air: storms, rain, blizzards, hurricanes and tornadoes, painted cell by cell. */
import { fbm, hash01, smooth } from './noise';
import { WATER, OUTSIDE, clamp, ditherOf, env, fadeInk, ink, inks, norm, type Painter } from './scene';

const DARK_CLOUD = ['#2b2534', '#3d3646', '#4b4455', '#716a7a', '#9d96a3'];
const RAIN_CLOUD = ['#4b4455', '#716a7a', '#9d96a3', '#c8c2c9', '#edeaec'];
const WHITE_CLOUD = ['#9d96a3', '#c8c2c9', '#edeaec', '#ffffff', '#ffffff'];

/** Clouds of a squall: centre and half size as shares of the radius. The rain falls below them. */
const CLOUDS = [[-0.5, -0.42, 0.4, 0.2], [0.18, -0.6, 0.46, 0.23], [0.6, -0.2, 0.36, 0.18], [-0.12, -0.08, 0.44, 0.2], [-0.62, 0.12, 0.3, 0.15]] as const;

interface Sky { tones: readonly string[]; count: number; bolts: boolean; snow: boolean; gloom: number }

const cloudy = ({ tones, count, bolts, snow, gloom }: Sky): Painter => (s, land) => {
  const { cx, cy, r, t } = s, dith = ditherOf(s), show = env(s.p, 0.14, 0.86), px = s.cell;
  const c = inks(tones, 240), drift = (t - 2.5) * r * 0.05, grain = Math.max(5, r * 0.16);
  const puffs = CLOUDS.slice(0, count).map(([dx, dy, w, h], k) => ({ x: cx + dx * r + drift * (1 + k * 0.13), y: cy + dy * r, w: w * r * (0.35 + 0.65 * show), h: h * r * (0.35 + 0.65 * show) }));
  const slot = Math.floor(t / 0.8), lit = bolts && t / 0.8 - slot < 0.3 && show > 0.6;
  const from = puffs[Math.floor(hash01(slot, 3) * puffs.length)], bx = from.x + (hash01(slot, 1) - 0.5) * from.w, by = from.y + from.h * 0.7, bend = r * 0.55;
  const white = ink('#ffffff'), glow = ink('#c4ecfa', 200), wet = ink('#5ab8ea', 210), tip = ink('#c4ecfa', 230), shade = ink('#120d17', gloom);
  const flakes = ink('#ffffff', 240), lying = ink('#edeaec', 215), fall = t * (snow ? 16 : 60);
  const cloud = (x: number, y: number): number => {
    let best = -1;
    for (const q of puffs) { const a = (x - q.x) / q.w, b = (y - q.y) / (y > q.y ? q.h * 0.6 : q.h), v = 1 - a * a - b * b; if (v > best) best = v; }
    return best;
  };
  return (x, y) => {
    if (lit && y >= by && y < by + bend) {
      const k = Math.floor((y - by) / 5), q = Math.abs(x - bx - (hash01(slot, k, 5) - 0.5) * 9 - ((y - by) / 5 - k) * (hash01(slot, k + 1, 5) - hash01(slot, k, 5)) * 9);
      if (q < 0.7) return white;
      if (q < 1.7) return glow;
    }
    const base = cloud(x, y);
    if (base > -0.6) {
      const n = fbm(x / grain - t * 0.12, y / grain, 3), v = base + (n - 0.5) * 1.5;
      if (v > 0) {
        const light = (n - fbm(x / grain - t * 0.12 - 2 / grain, y / grain - 3 / grain, 3)) * 3 + (base < 0.35 ? 0 : 0.12);
        return v < 0.09 ? c[0] : c[Math.min(4, Math.max(1, Math.floor((0.42 + light + (dith(x, y) - 0.5) * 0.2) * 4.99)))];
      }
    }
    // below the clouds: rain or snow, on ground in shade
    const d = norm((x - cx - drift) / 1.05, (y - cy - r * 0.18) * 1.35) / r;
    if (d > 1) return 0;
    const deep = (1 - d) * 2.2 * show;
    const col = Math.floor((x + y * (snow ? 0.9 : 0.32)) / px), per = snow ? 9 : 12;
    if (hash01(col, 0, 7) < (snow ? 0.42 : 0.3) * Math.min(1, deep)) {
      const k = (((y - fall + hash01(col, 1, 7) * 97) % per) + per) % per;
      if (snow ? k < 1.2 : k < 4) return snow ? flakes : k < 1 ? tip : wet;
    }
    if (snow) return !(land.at(x, y) & (WATER | OUTSIDE)) && smooth(x / 7, y / 5, 31) * 0.7 + fbm(x / 11, y / 8, 32) * 0.5 + dith(x, y) * 0.12 < clamp(s.p * 2.4) * Math.min(1, deep) * 0.82 ? lying : 0; // it settles in patches that grow together
    return deep > dith(x, y) * 0.8 ? shade : 0;
  };
};

export const storm = cloudy({ tones: DARK_CLOUD, count: 5, bolts: true, snow: false, gloom: 78 });
export const rain = cloudy({ tones: RAIN_CLOUD, count: 3, bolts: false, snow: false, gloom: 40 });
export const blizzard = cloudy({ tones: WHITE_CLOUD, count: 4, bolts: false, snow: true, gloom: 0 });

/** A tropical cyclone from above: two arms winding into a clear eye. North of the equator it turns against the clock. */
export const hurricane: Painter = (s) => {
  const { cx, cy, t } = s, R = s.r * 1.08, dith = ditherOf(s), hand = s.south ? 1 : -1, spin = t * 0.9 * hand;
  const show = env(s.p, 0.12, 0.88), th = 0.44 + (1 - show) * 0.8, eye = R * 0.1, cos = Math.cos(-spin), sin = Math.sin(-spin), grain = Math.max(6, R * 0.13);
  const c = inks(['#9d96a3', '#c8c2c9', '#edeaec', '#ffffff', '#ffffff'], 240), shade = ink('#120d17', 70), wall = ink('#716a7a', 235);
  const at = (dx: number, dy: number, q: number): number => {
    const arm = Math.cos(2 * (Math.atan2(dy, dx) - spin) * hand + 4.2 * Math.log(q * 9 + 1));
    return 0.5 + arm * (0.1 + 0.34 * q) + (1 - q) * 0.44 - 0.22;
  };
  return (x, y) => {
    const dx = x - cx, dy = y - cy, d = norm(dx, dy);
    if (d > R * 1.2 || d < eye) return 0;
    const q = d / R, u = (dx * cos - dy * sin) / grain, v = (dx * sin + dy * cos) / grain, n = fbm(u, v, 50);
    const h = at(dx, dy, q) + (n - 0.5) * 0.6 - Math.max(0, q - 0.92) * 2.5;
    if (h > th) {
      if (d < eye * 1.3 && dx + dy < 0) return wall; // the far wall of the eye lies in shade
      const lit = (n - fbm(u - 2 / grain, v - 2 / grain, 50)) * 2.6 + (h - th) * 1.1;
      return h < th + 0.03 ? c[0] : c[Math.min(4, Math.max(1, Math.floor((0.36 + lit + (dith(x, y) - 0.5) * 0.18) * 4.99)))];
    }
    return h > th - 0.16 && dith(x, y) < 0.6 * show ? shade : 0; // its shadow between the arms
  };
};

/** The head of a tornado on its path at progress p: it touches down, travels and lifts. */
export function tornadoAt(path: readonly number[], p: number): { x: number; y: number; done: number } {
  const n = path.length / 2 - 1, k = clamp((p - 0.06) / 0.86) * n, i = Math.min(Math.max(0, n - 1), Math.floor(k)), u = k - i;
  const j = Math.min(n, i + 1);
  return { x: path[i * 2] + (path[j * 2] - path[i * 2]) * u, y: path[i * 2 + 1] + (path[j * 2 + 1] - path[i * 2 + 1]) * u, done: k };
}

/** A funnel under a dark cloud with flying debris; it leaves torn ground behind it. */
export const tornado: Painter = (s, land) => {
  const path = s.path ?? [s.cx, s.cy], { t } = s, dith = ditherOf(s), show = env(s.p, 0.08, 0.92);
  const head = tornadoAt(path, s.p), H = 34 * show, sway = Math.sin(t * 2.3) * 3;
  const c = inks(DARK_CLOUD, 245), dust = inks(['#51301e', '#794a2b', '#c4aa6a'], 235), torn = ink('#51301e', 205), clod = ink('#2f1c13');
  const bits = Array.from({ length: 12 }, (_, k) => { const a = t * (5 + (k % 3)) + k * 2.1, w = 3 + (k % 5) * 1.6, up = ((t * 9 + k * 5) % 16) * show; return [head.x + Math.cos(a) * w, head.y - up + Math.sin(a) * w * 0.3] as const; });
  const n = path.length / 2;
  const xs = path.filter((_, i) => i % 2 === 0), ys = path.filter((_, i) => i % 2 === 1), wide = 17 * show + 0.01, thick = 6 * show + 0.01;
  const left = Math.min(...xs) - 4, right = Math.max(...xs) + 4, high = Math.min(...ys) - 4, low = Math.max(...ys) + 4;
  return (x, y) => {
    if (Math.abs(x - head.x) < 11 && y > head.y - 19 && y < head.y + 4) for (const [a, b] of bits) if (Math.abs(x - a) < 0.6 && Math.abs(y - b) < 0.6) return clod;
    const up = head.y - y, k = up / 34;
    // the parent cloud over the funnel
    const ca = (x - head.x - sway) / wide, cb = (up - H) / thick, cq = ca * ca + cb * cb, cn = cq < 1.55 ? fbm(x / 6 - t * 0.7, y / 6, 21) : 0, cv = 1 - cq + (cn - 0.5) * 1.1;
    if (cv > 0) return cv < 0.12 ? c[0] : c[Math.min(3, Math.max(1, Math.floor((0.35 + (cn - fbm(x / 6 - t * 0.7 - 0.35, y / 6 - 0.5, 21)) * 3) * 4.99)))];
    if (up >= 0 && up < H) {
      const w = 1.3 + k * k * 9 + k * 1.6, mid = head.x + sway * k + Math.sin(t * 5 + k * 5) * 1.1, q = (x - mid) / w;
      if (q > -1 && q < 1) { const band = Math.sin(q * 2.4 + up * 0.75 - t * 15); return Math.abs(q) > 0.82 ? c[0] : c[Math.min(4, Math.max(1, Math.floor(2.2 - q * 1.3 + band * 0.9 + dith(x, y) * 0.6)))]; }
    }
    const da = (x - head.x) / (8 * show + 0.01), db = (y - head.y) / (3.4 * show + 0.01), dq = da * da + db * db, dv = dq < 1.65 ? 1 - dq + (fbm(x / 4 - t * 3, y / 4, 23) - 0.5) * 1.3 : 0;
    if (dv > 0) return dust[dv > 0.75 ? 2 : dv > 0.35 ? 1 : 0];
    // the torn track behind it
    if (x < left || x > right || y < high || y > low || land.at(x, y) & (WATER | OUTSIDE)) return 0;
    for (let i = 0; i < n - 1 && i < head.done; i++) {
      const ax = path[i * 2], ay = path[i * 2 + 1], end = Math.min(1, head.done - i), vx = path[i * 2 + 2] - ax, vy = path[i * 2 + 3] - ay, len = vx * vx + vy * vy;
      const u = clamp(((x - ax) * vx + (y - ay) * vy) / len, 0, end), dd = norm(x - ax - vx * u, y - ay - vy * u);
      if (dd < 3.4 && dd + smooth(x / 3, y / 3, 9) * 3 < 3.6 && dith(x, y) < 0.72) return fadeInk(torn, Math.min(1, (1 - s.p) * 6));
    }
    return 0;
  };
};
