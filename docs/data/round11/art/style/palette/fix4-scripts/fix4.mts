import { writeFileSync } from 'fs';
import { hexToRgb, rgbToHex, RAMPS } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/palette.ts';
import { CIV, CL, de00, lab, hsl } from './dE.mts';
const D = 'C:/Users/jviol/Downloads/worldsim/docs/data/round11/art/style/palette/';
const rgbDist = (a: string, b: string) => { const x = hexToRgb(a), y = hexToRgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const minDe = (h: string) => { const L = lab(h); let m = 999, w = ''; CL.forEach((c, i) => { const d = de00(c, L); if (d < m) { m = d; w = CIV[i]; } }); return { m, w }; };
const LAKE = RAMPS.lake[2], DEEP = RAMPS.waterDeep[2], OCEAN = RAMPS.ocean[2];
const [, OS, OL] = hsl('#1d4f8c');
const info = (h: string) => { const { m, w } = minDe(h); const [hu, s, l] = hsl(h); const sL = rgbDist(h, LAKE), sD = rgbDist(h, DEEP);
  const pass = m >= 15 && sL >= 24 && sD >= 24; const lms = l > OL && s > OS;
  return { h, m, w, hu, s, l, sL, sD, pass, lms, line: `${h} minDE ${m.toFixed(2)} nearest ${w} h ${hu.toFixed(0)} s ${s.toFixed(2)} l ${l.toFixed(2)} sepLake ${sL.toFixed(1)} sepDeep ${sD.toFixed(1)} ${pass ? 'PASS' : 'FAIL'}${lms ? ' lighter+more-sat' : ''}` }; };
const out: string[] = [];
const say = (s = '') => out.push(s);
// 1. Script check against saved values
const sharma = de00([50, 2.6772, -79.7751], [50, 0, -82.7485]);
say(`check 1: Sharma 2005 pair, expected 2.0425, got ${sharma.toFixed(4)}`);
const cur = minDe(OCEAN);
say(`check 2: current ocean mid ${OCEAN} min dE, expected 18.97 (ocean-candidates-de.txt, measures-allshades-fix1.txt), got ${cur.m.toFixed(4)} nearest ${cur.w}`);
for (const [h, exp] of [['#1c3490', 15.02], ['#247878', 15.34], ['#287878', 15.31], ['#188c9c', 13.72], ['#208894', 14.35], ['#1c7c80', 14.74], ['#188894', 14.45], ['#1c3090', 14.97]] as [string, number][]) {
  say(`check: ${h} expected ${exp.toFixed(2)} (saved file), got ${minDe(h).m.toFixed(2)}`);
}
say();
// 2. Fix-1 range (hue 170-230, L 0.30-0.60, S 0.50-0.80), step 4: is #188c9c reproduced?
const grid = (hMin: number, hMax: number, step: number) => { const res: ReturnType<typeof info>[] = []; for (let r = 0; r < 256; r += step) for (let g = 0; g < 256; g += step) for (let b = 0; b < 256; b += step) {
  const hex = rgbToHex(r, g, b); const [hu, s, l] = hsl(hex); if (hu < hMin || hu > hMax || s < 0.5 || s > 0.8 || l < 0.3 || l > 0.6) continue; res.push(info(hex)); } return res; };
const r170_230 = grid(170, 230, 4);
say(`fix-1 range recheck: hue 170-230, L 0.30-0.60, S 0.50-0.80, step 4, ${r170_230.length} candidates`);
const b188 = info('#188c9c');
say(`  #188c9c (fix-1 claimed best lighter+more-sat teal): ${b188.line}`);
const lms170_230 = r170_230.filter((x) => x.lms).sort((a, b) => b.m - a.m);
say(`  lighter (L > 0.33137) and more saturated (S > 0.65680) than #1d4f8c, any hue 170-230: ${lms170_230.length} candidates; top 5 by minDE:`);
lms170_230.slice(0, 5).forEach((x) => say(`    ${x.line}`));
say();
// 3. Top-5 rows and #183894 fields (fix-3 file had no nearest/hue/S/L for #183894)
say('fix-3 top-5 rows recheck (ocean-top5-marked-fix3.txt):');
for (const h of ['#1c3490', '#1c3090', '#1c3890', '#183494', '#183894']) say(`  ${info(h).line}`);
say();
writeFileSync(D + 'ocean-recheck-fix4.txt', out.join('\n') + '\n');
console.log(out.join('\n'));

// 5. Gate options
const gate0 = ['#143864', '#1c3490', '#1c368e', '#1d368d', '#247878', '#287878', '#243478', '#1d4f8c', '#04fcfc'].map(info);
const gate = gate0;
const gl: string[] = ['ocean gate options (fix 4); sep = RGB distance from lake mid ' + LAKE + ' and waterDeep mid ' + DEEP + ', need >= 24', ''];
for (const x of gate) gl.push(x.line);
gl.push('');
gl.push(`pairwise dE #247878 vs #287878: ${de00(lab('#247878'), lab('#287878')).toFixed(2)}; RGB distance ${rgbDist('#247878', '#287878').toFixed(1)}`);
gl.push(`pairwise dE #1c3490 vs #243478: ${de00(lab('#1c3490'), lab('#243478')).toFixed(2)}`);
gl.push(`pairwise dE #143864 vs #243478: ${de00(lab('#143864'), lab('#243478')).toFixed(2)}`);
gl.push(`'#04fcfc' is rejected: not water (owner judgement); it passes the numbers: ${info('#04fcfc').pass}`);
writeFileSync(D + 'ocean-gate-fix4.txt', gl.join('\n') + '\n');
console.log('\n' + gl.join('\n'));
