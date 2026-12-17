import { writeFileSync } from 'fs';
import { CIV, CL, de00, lab, hsl } from './dE.mts';
const D = 'C:/Users/jviol/Downloads/worldsim/docs/data/round11/art/style/palette/';
const minOf = (hex: string) => { const L = lab(hex); let m = 999, w = ''; CL.forEach((c, i) => { const d = de00(c, L); if (d < m) { m = d; w = CIV[i]; } }); return { m, w }; };
const out: string[] = ['fix 5 checks (values quoted in the README and the report)'];
for (const h of ['#bccd97', '#b4f05c', '#6aac47', '#1d4f8c', '#143864', '#1c368e', '#1d368d']) {
  const { m, w } = minOf(h); const [hu, s, l] = hsl(h);
  out.push(`${h} minDE ${m.toFixed(4)} nearest ${w} h ${hu.toFixed(2)} s ${s.toFixed(4)} l ${l.toFixed(4)}`);
}
out.push(`count of nation colours: ${CIV.length}`);
writeFileSync(D + 'fix5-checks.txt', out.join('\n') + '\n');
console.log(out.join('\n'));
