/**
 * Round 11 owner follow-up (2026-12-14): how often the world news strip is on screen.
 * Records world-postable events (isPostable(e, 0)) by tick, then replays them in real time at 1x and 4x
 * (ticks per second from SPEEDS) with the old rule (every postable event, 7 s) and the new one (newsStrip.ts: reading time, 7 to 14 s).
 *   npx tsx scripts/feed-rate.ts [years] [startEra]
 */
import { createSimulation } from '../src/sim/bootstrap';
import { defaultConfig } from '../src/config/laws';
import { isPostable, postFor } from '../src/history/feed';
import { STRIP_SHOW_MS, stripAccepts, stripMs } from '../src/history/newsStrip';
import { SPEEDS } from '../src/sim/simulation';
import type { HistoryEvent } from '../src/sim/types';

const years = Number(process.argv[2] ?? 200);
const startEra = Number(process.argv[3] ?? 4);

/** Share of real time the strip is visible, and stories shown per real minute. */
function replay(evs: HistoryEvent[], tps: number, rule: 'old' | 'new', spanTicks: number, read: Map<number, number>) {
  let lastShown = -Infinity, hideAt = -Infinity, visible = 0, shown = 0;
  for (const e of evs) {
    const t = (e.tick / tps) * 1000;
    const ok = rule === 'old' ? true : stripAccepts(e, t, lastShown);
    if (!ok) continue;
    if (shown) visible += Math.max(0, Math.min(t, hideAt) - lastShown); // the previous story's visible time
    lastShown = t; hideAt = t + (rule === 'old' ? STRIP_SHOW_MS : read.get(e.id)!); shown++;
  }
  const end = (spanTicks / tps) * 1000;
  if (shown) visible += Math.max(0, Math.min(end, hideAt) - lastShown);
  return { share: visible / end, perMin: shown / (end / 60000) };
}

for (const seed of ['feed-a', 'feed-b', 'feed-c']) {
  const cfg = defaultConfig();
  cfg.name = 'Feed';
  cfg.gen.seed = seed;
  cfg.settings.startEra = startEra;
  const sim = createSimulation(cfg);
  const evs: HistoryEvent[] = [], read = new Map<number, number>();
  const t0 = sim.w.tick;
  sim.onEvent((e) => { if (!isPostable(e, 0)) return; const p = postFor(sim, e); evs.push({ ...e, tick: e.tick - t0 }); read.set(e.id, stripMs(`${p.headline ?? ''} ${p.text}`)); });
  sim.runYears(years);
  const span = sim.w.tick - t0;
  const cells = [1, 4].flatMap((sp) => (['old', 'new'] as const).map((r) => {
    const o = replay(evs, SPEEDS[sp], r, span, read);
    return `${sp}x ${r}: on ${(o.share * 100).toFixed(0)} % · ${o.perMin.toFixed(1)}/min`;
  }));
  console.log(`${seed} era${startEra} ${years}y postable=${evs.length} | ${cells.join(' | ')}`);
}
