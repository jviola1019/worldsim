import { readFileSync, existsSync } from 'node:fs';
// per mode: promise lines "  <id> <n>/<m> <text>" under "## <mode> (...)" headings
const parse = (file) => {
  const out = {}; let mode = null;
  if (!existsSync(file)) return out;
  for (const l of readFileSync(file, 'utf8').split('\n')) {
    const h = l.match(/^## (\S+)/); if (h) { mode = h[1]; out[mode] ??= {}; continue; }
    const p = l.match(/^\s{2}(\S+)\s+(\d+)\/(\d+)\s+(.*)$/);
    if (p && mode) out[mode][p[1]] = { n: +p[2], m: +p[3], text: p[4].trim() };
  }
  return out;
};
const r10 = parse('docs/data/round10/mode-audit-3.txt');
const r11 = {};
for (const f of ['realistic', 'observer', 'primitive', 'kingdoms', 'industrial', 'modern', 'collapse', 'alien', 'random', 'cradles', 'islands', 'islands4', 'standoff', 'space_race', 'fantasy'])
  Object.assign(r11, parse(`docs/data/round11/audits/mode-audit-${f}.txt`));
let pass10 = 0, pass11 = 0, tot = 0, changed = [], missing = [];
for (const mode of Object.keys(r11)) {
  for (const [id, v] of Object.entries(r11[mode])) {
    const old = r10[mode]?.[id];
    tot++; pass11 += v.n === v.m ? 1 : 0;
    if (!old) { missing.push(`${mode}/${id}`); continue; }
    pass10 += old.n === old.m ? 1 : 0;
    if (old.n !== v.n) changed.push(`${mode}/${id}: r10 ${old.n}/${old.m} -> r11 ${v.n}/${v.m}  (${v.text})`);
  }
}
console.log(`modes in round 11: ${Object.keys(r11).length}; promise lines: ${tot}; all-pass in r11: ${pass11}; all-pass in r10 (matching lines): ${pass10}`);
console.log('changed counts:'); for (const c of changed) console.log('  ' + c);
console.log('no round-10 line: ' + (missing.join(', ') || 'none'));
