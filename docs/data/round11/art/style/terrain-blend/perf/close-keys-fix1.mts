// Scratch (fix round 1, I4a): distinct close painter keys (PainterCache key) on a grown map, vs the cap 1024.
import { createSimulation } from 'file:///C:/Users/jviol/Downloads/worldsim/src/sim/bootstrap.ts';
import { defaultConfig } from 'file:///C:/Users/jviol/Downloads/worldsim/src/config/laws.ts';
import { planChunk } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/closeLayer.ts';
import { DCHUNK } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/cityLayer.ts';
import { edgeCode } from 'file:///C:/Users/jviol/Downloads/worldsim/src/rendering/painters/edges.ts';
const era = Number(process.argv[2] ?? 3), years = Number(process.argv[3] ?? 120);
const cfg = defaultConfig();
cfg.name = 'Keys';
cfg.gen.seed = process.argv[4] ?? 'city-blocks';
cfg.gen.width = 96; cfg.gen.height = 80;
cfg.settings.startEra = era; cfg.settings.startCivs = 4;
const sim = createSimulation(cfg);
sim.runYears(years);
const m = sim.w.map;
const cx = Math.ceil(m.w / DCHUNK), cy = Math.ceil(m.h / DCHUNK);
const keys = new Set<string>();
let tiles = 0;
for (let k = 0; k < cx * cy; k++)
  for (const e of planChunk(sim, k)) { tiles++; keys.add(`${e.terrain}|${edgeCode(e.edge)}|${e.variant}|${e.river}`); }
console.log(`era=${era} years=${sim.year} tiles=${tiles} distinctPainterKeys=${keys.size} cap=1024 overCap=${keys.size > 1024}`);
