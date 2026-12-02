/**
 * Task 8 Part C pre-review fix: herd counts and save size of the wild-audit worlds (Realistic, natural wildlife, no
 * people, 128²) at years 0, 50 and 200, on the code at `root` (default: this checkout), so the same script measures the
 * code before and after the herd-cap change. Save size is the game's own save encoding (encodeWorld), in bytes.
 *
 *   npx tsx docs/data/round10/t8c-probes/savesize.ts [root=../../../..] [worlds=6] [years=200] [size=128]
 */
const root = process.argv[2] ?? '../../../..', worlds = Number(process.argv[3] ?? 6), years = Number(process.argv[4] ?? 200), size = Number(process.argv[5] ?? 128);
const base = new URL(`${root}/src/`, import.meta.url).href;
const { defaultConfig, PRESETS } = await import(`${base}config/laws.ts`);
const { createSimulation } = await import(`${base}sim/bootstrap.ts`);
const { encodeWorld } = await import(`${base}persistence/serialize.ts`);
const { SPECIES_BY_KEY } = await import(`${base}ecology/species.ts`);
let maxHerds = 0, maxBytes = 0;
for (let k = 0; k < worlds; k++) {
  const c = defaultConfig(); PRESETS.find((p: { key: string }) => p.key === 'realistic')!.apply(c);
  c.name = 'Wild audit'; c.gen.seed = `wild-${k}`; c.gen.width = size; c.gen.height = size;
  const sim = createSimulation(c);
  const row: string[] = [];
  let y = 0;
  for (const cp of [0, 50, years]) {
    sim.runYears(cp - y); y = cp;
    sim.syncRng();
    const bytes = encodeWorld(sim.w).length;
    const hs = [...sim.w.herds.values()];
    const sea = hs.filter((h: any) => SPECIES_BY_KEY[h.species]?.aquatic).length;
    maxHerds = Math.max(maxHerds, hs.length); maxBytes = Math.max(maxBytes, bytes);
    row.push(`y${cp}: herds ${hs.length} (land ${hs.length - sea}, sea ${sea}) save ${(bytes / 1024).toFixed(1)} KiB`);
  }
  console.log(`wild-${k} (cap ${Math.floor(sim.w.map.n / 30)} before the realm split): ${row.join(' · ')}`);
}
console.log(`largest: ${maxHerds} herds, ${(maxBytes / 1024).toFixed(1)} KiB`);
