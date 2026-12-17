import { writeFileSync } from 'fs';
import { hexToRgb, rgbToHex, RAMPS } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/palette.ts';
import { CIV, CL, de00, lab, hsl } from './dE.mts';
const D = 'C:/Users/jviol/Downloads/worldsim/docs/data/round11/art/style/palette/';
const rgbDist = (a: string, b: string) => { const x = hexToRgb(a), y = hexToRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const minDe = (h: string) => { const L = lab(h); let m = 999, w = ''; CL.forEach((c, i) => { const d = de00(c, L); if (d < m) { m = d; w = CIV[i]; } }); return { m, w }; };
const LAKE = RAMPS.lake[2], DEEP = RAMPS.waterDeep[2];
const [, OS, OL] = hsl('#1d4f8c');
const bins = (xs: number[]) => { const h = new Array(18).fill(0); xs.forEach((x) => h[Math.min(17, Math.floor(x / 5) - 0)]++); return h; };
const hist = (xs: number[], lo: number) => { const h = new Map<number, number>(); xs.forEach((x) => { const b = Math.floor(x / 5) * 5; h.set(b, (h.get(b) ?? 0) + 1); }); return [...h.keys()].sort((a, b) => a - b).map((b) => `  hue ${b}-${b + 4}: ${h.get(b)}`).join('\n'); };
type C = { hex: string; hu: number; s: number; l: number; m: number; w: string; pass: boolean };
const blueLms: C[] = [], teal: C[] = [], tealAll: C[] = [];
let boxTealLms = 0, boxTealCount = 0;
for (let r = 0; r < 256; r++) for (let g = 0; g < 256; g++) for (let b = 0; b < 256; b++) {
  const hex = rgbToHex(r, g, b); const [hu, s, l] = hsl(hex);
  const inBox = l >= 0.3 && l <= 0.6 && s >= 0.5 && s <= 0.8;
  if (!inBox || hu < 170 || hu > 230) continue;
  const lms = l > OL && s > OS;
  if (hu >= 216 && lms) {
    const { m, w } = minDe(hex); const sL = rgbDist(hex, LAKE), sD = rgbDist(hex, DEEP);
    if (m >= 15 && sL >= 24 && sD >= 24) blueLms.push({ hex, hu, s, l, m, w, pass: true });
  }
  if (hu <= 215) {
    boxTealCount++; if (lms) boxTealLms++;
    const { m, w } = minDe(hex); const sL = rgbDist(hex, LAKE), sD = rgbDist(hex, DEEP);
    if (m >= 15 && sL >= 24 && sD >= 24) teal.push({ hex, hu, s, l, m, w, pass: true });
  }
}
const cnt = (f: (c: C) => boolean) => teal.filter(f).length;
const out: string[] = [];
const say = (x = '') => out.push(x);
say('ocean hue breakdown (fix 5), full RGB grid (step 1), window L 0.30-0.60, S 0.50-0.80; passing = min dE >= 15 and RGB >= 24 from lake and waterDeep mids');
say(`exact thresholds from #1d4f8c: L > ${OL.toFixed(5)} and S > ${OS.toFixed(5)} (strict) for "lighter and more saturated"`);
say('');
say(`BLUE: hue 216-230, lighter and more saturated, passing: ${blueLms.length}`);
say(`  hue range of the blue set: ${Math.min(...blueLms.map((c) => c.hu)).toFixed(3)} to ${Math.max(...blueLms.map((c) => c.hu)).toFixed(3)}`);
say(hist(blueLms.map((c) => c.hu), 216));
say('');
say(`TEAL/CYAN: hue 170-215 (window), passing (any lightness or saturation): ${teal.length}`);
say(`  hue range of the teal set: ${Math.min(...teal.map((c) => c.hu)).toFixed(3)} to ${Math.max(...teal.map((c) => c.hu)).toFixed(3)}`);
say(`  lightness range: ${Math.min(...teal.map((c) => c.l)).toFixed(4)} to ${Math.max(...teal.map((c) => c.l)).toFixed(4)}; saturation range: ${Math.min(...teal.map((c) => c.s)).toFixed(4)} to ${Math.max(...teal.map((c) => c.s)).toFixed(4)}`);
say(hist(teal.map((c) => c.hu), 170));
say('');
const tl = teal.filter((c) => c.l > OL && c.s > OS).length;
const tlOnly = teal.filter((c) => c.l > OL && c.s <= OS).length;
const tsOnly = teal.filter((c) => c.l <= OL && c.s > OS).length;
const tneither = teal.filter((c) => c.l <= OL && c.s <= OS).length;
say('TEAL passing, split by the two flags against #1d4f8c:');
say(`  lighter AND more saturated (L > ${OL.toFixed(5)}, S > ${OS.toFixed(5)}): ${tl}`);
say(`  lighter, NOT more saturated (L > ${OL.toFixed(5)}, S <= ${OS.toFixed(5)}): ${tlOnly}`);
say(`  more saturated, NOT lighter (L <= ${OL.toFixed(5)}, S > ${OS.toFixed(5)}): ${tsOnly}`);
say(`  neither lighter nor more saturated (L <= ${OL.toFixed(5)}, S <= ${OS.toFixed(5)}): ${tneither}`);
say(`  check: sum ${tl + tlOnly + tsOnly + tneither} equals ${teal.length}`);
say(`  window teal candidates (all, passing or not): ${boxTealCount}; of these lighter AND more saturated: ${boxTealLms}`);
say('');
const topBlue = [...blueLms].sort((a, b) => b.m - a.m).slice(0, 5);
say('top 5 blue (by min dE):');
topBlue.forEach((c) => say(`  ${c.hex} minDE ${c.m.toFixed(2)} nearest ${c.w} h ${c.hu.toFixed(0)} s ${c.s.toFixed(3)} l ${c.l.toFixed(3)}`));
say('near-duplicates in the blue set (from ocean-ceilings-fix4.txt C): #1d358d 15.35, #1d378d 15.34, #1d348d 15.32 (checked below)');
for (const h of ['#1d358d', '#1d378d', '#1d348d']) { const c = minDe(h); say(`  check ${h} minDE ${c.m.toFixed(2)} nearest ${c.w}`); }
writeFileSync(D + 'ocean-hue-breakdown-fix5.txt', out.join('\n') + '\n');
console.log(out.join('\n'));
