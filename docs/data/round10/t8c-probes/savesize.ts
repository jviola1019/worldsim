/**
 * Task 8 Part C pre-review fix: herd counts and save size of the wild-audit worlds (Realistic, natural wildlife, no
 * people, 128²) at years 0, 50 and 200, on the code at `root` (default: this checkout), so the same script measures the
 * code before and after the herd-cap change. "raw" is the game's encodeWorld payload in bytes; "packed" is packWorld,
 * the gzip-framed save file (serialize.ts) that the game writes.
 *
 *   npx tsx docs/data/round10/t8c-probes/savesize.ts [root=../../../..] [worlds=6] [years=200] [size=128] [label]
 */
const root = process.argv[2] ?? '../../../..', worlds = Number(process.argv[3] ?? 6), years = Number(process.argv[4] ?? 200), size = Number(process.argv[5] ?? 128);
const label = process.argv[6] ?? 'this checkout';
const base = new URL(`${root}/src/`, import.meta.url).href;
const { defaultConfig, PRESETS } = await import(`${base}config/laws.ts`);
const { createSimulation } = await import(`${base}sim/bootstrap.ts`);
const { encodeWorld, packWorld } = await import(`${base}persistence/serialize.ts`);
const { SPECIES_BY_KEY } = await import(`${base}ecology/species.ts`);
const kib = (n: number): string => (n / 1024).toFixed(1);
let maxHerds = 0, maxRaw = 0, maxPacked = 0;
for (let k = 0; k < worlds; k++) {
  const c = defaultConfig(); PRESETS.find((p: { key: string }) => p.key === 'realistic')!.apply(c);
  c.name = 'Wild audit'; c.gen.seed = `wild-${k}`; c.gen.width = size; c.gen.height = size;
  const sim = createSimulation(c);
  const row: string[] = [];
  let y = 0;
  for (const cp of [0, 50, years]) {
    sim.runYears(cp - y); y = cp;
    sim.syncRng();
    const raw = encodeWorld(sim.w).length, packed = (await packWorld(sim.w)).length;
    const hs = [...sim.w.herds.values()];
    const sea = hs.filter((h: any) => SPECIES_BY_KEY[h.species]?.aquatic).length;
    maxHerds = Math.max(maxHerds, hs.length); maxRaw = Math.max(maxRaw, raw); maxPacked = Math.max(maxPacked, packed);
    row.push(`y${cp}: herds ${hs.length} (land ${hs.length - sea}, sea ${sea}) raw ${kib(raw)} KiB, packed ${kib(packed)} KiB`);
  }
  console.log(`wild-${k} (${label}, world ${size}x${size}): ${row.join(' · ')}`);
}
console.log(`largest: ${maxHerds} herds, raw ${kib(maxRaw)} KiB, packed ${kib(maxPacked)} KiB`);
