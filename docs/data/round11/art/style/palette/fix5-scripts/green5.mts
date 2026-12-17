import { writeFileSync } from 'fs';
import { rgbToHex } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/art/palette.ts';
import { CIV, CL, de00, lab, hsl } from './dE.mts';
const D = 'C:/Users/jviol/Downloads/worldsim/docs/data/round11/art/style/palette/';
const minOf = (hex: string) => { const L = lab(hex); let m = 999, w = ''; CL.forEach((c, i) => { const d = de00(c, L); if (d < m) { m = d; w = CIV[i]; } }); return { m, w }; };
// grass-like natural greens: hue 75-120, L 0.40-0.70, S 0.35-0.70 (around the old grass mid #6aac47), every RGB value
const res: { hex: string; m: number; w: string; hu: number; s: number; l: number }[] = [];
for (let r = 0; r < 256; r++) for (let g = 0; g < 256; g++) for (let b = 0; b < 256; b++) {
  const hex = rgbToHex(r, g, b); const [hu, s, l] = hsl(hex);
  if (hu < 75 || hu > 120 || s < 0.35 || s > 0.70 || l < 0.40 || l > 0.70) continue;
  const { m, w } = minOf(hex); res.push({ hex, m, w, hu, s, l });
}
res.sort((a, b) => b.m - a.m);
const out: string[] = [];
out.push('green search (fix 5): grass-like natural greens, hue 75-120, L 0.40-0.70, S 0.35-0.70, every RGB value (step 1).');
out.push('nation colours: the 30 CIV_COLORS (src/civilizations/civ.ts). minDE = min CIEDE2000 to any nation colour.');
out.push(`candidates: ${res.length}; passing 15 (minDE >= 15): ${res.filter((c) => c.m >= 15).length}`);
out.push(`highest minDE: ${res[0].hex} minDE ${res[0].m.toFixed(2)} nearest ${res[0].w} h ${res[0].hu.toFixed(0)} s ${res[0].s.toFixed(3)} l ${res[0].l.toFixed(3)}`);
out.push('top 5 by minDE:');
res.slice(0, 5).forEach((c) => out.push(`  ${c.hex} minDE ${c.m.toFixed(2)} nearest ${c.w} h ${c.hu.toFixed(0)} s ${c.s.toFixed(3)} l ${c.l.toFixed(3)}`));
const old = minOf('#6aac47'), now = minOf('#b4f05c');
out.push(`reference, old grass mid #6aac47: minDE ${old.m.toFixed(2)} nearest ${old.w}`);
out.push(`reference, shipped grass mid #b4f05c: minDE ${now.m.toFixed(2)} nearest ${now.w}`);
writeFileSync(D + 'green-search-fix5.txt', out.join('\n') + '\n');
console.log(out.join('\n'));
