import { readFileSync } from 'fs';
import { hexToRgb } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/palette.ts';
const CIV = readFileSync('C:/Users/jviol/Downloads/worldsim/src/civilizations/civ.ts', 'utf8').match(/CIV_COLORS = \[([\s\S]*?)\]/)![1].match(/#[0-9a-f]{6}/gi)!;
const lin = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const lab = (h: string) => { const [R, G, B] = hexToRgb(h).map(lin); const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047, Y = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116); const fx = f(X), fy = f(Y), fz = f(Z); return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]; };
const de00 = (l1: number[], l2: number[]) => { const [L1, a1, b1] = l1, [L2, a2, b2] = l2;
  const rad = Math.PI / 180, C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cb = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cb ** 7 / (Cb ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2, C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const h1p = (Math.atan2(b1, a1p) / rad + 360) % 360, h2p = (Math.atan2(b2, a2p) / rad + 360) % 360;
  const dL = L2 - L1, dC = C2p - C1p; let dh = 0; if (C1p * C2p !== 0) { dh = h2p - h1p; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360; }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad * dh / 2);
  const Lb = (L1 + L2) / 2, Cbp = (C1p + C2p) / 2; let hb = h1p + h2p; if (C1p * C2p !== 0) { if (Math.abs(h1p - h2p) > 180) hb = h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2; else hb = (h1p + h2p) / 2; }
  const T = 1 - 0.17 * Math.cos(rad * (hb - 30)) + 0.24 * Math.cos(rad * 2 * hb) + 0.32 * Math.cos(rad * (3 * hb + 6)) - 0.2 * Math.cos(rad * (4 * hb - 63));
  const dTh = 30 * Math.exp(-(((hb - 275) / 25) ** 2)); const RC = 2 * Math.sqrt(Cbp ** 7 / (Cbp ** 7 + 25 ** 7));
  const SL = 1 + 0.015 * (Lb - 50) ** 2 / Math.sqrt(20 + (Lb - 50) ** 2), SC = 1 + 0.045 * Cbp, SH = 1 + 0.015 * Cbp * T;
  const RT = -Math.sin(rad * 2 * dTh) * RC;
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH)); };
const CL = CIV.map(lab);
const hsl = (h: string) => { const [r, g, b] = hexToRgb(h).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); const l = (mx + mn) / 2; const d = mx - mn; const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let hu = 0; if (d) hu = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hu * 60 + 360) % 360, s, l]; };
export { CIV, CL, de00, lab, hsl };
for (const h of (process.env.HEXES ?? '').split(',').filter(Boolean)) {
  const L = lab(h); let min = 999, who = ''; CL.forEach((c, i) => { const d = de00(L, c); if (d < min) { min = d; who = CIV[i]; } });
  console.log(h, min.toFixed(2), 'nearest', who, 'h/s/l', hsl(h).map((v) => v.toFixed(2)).join(' '));
}
