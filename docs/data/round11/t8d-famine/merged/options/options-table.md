# Famine options: current vs A vs B (12 worlds, probes, no code committed)

- current = 63949e3 (r11-famine-merged HEAD code).
- A = the full wave WIP (stash "famine wave WIP"): [2] refit after the cap, [3] fit and layout before construction (plus a layout top-up after construction), [8] staffed farms.
- B = [2] and [8] only: build-then-fit order kept, staffable-farm output, refit after the cap (fit, cap, fit in seedLife).
- Year 0 = start, 12 worlds: observer and realistic e10 use seeds famine-1..4 (both presets give identical year-0 towns), observer and realistic e7 seeds famine-1..2.
- Housing and jobs per nation (40 nations e10, 16 e7). "worst" = the lowest value (min). Jobs/labour = building jobs over free labour (workforce at working hours, less garrison).

| Measure | current | A | B |
|---|---|---|---|
| Start pop, observer e10 (4 worlds) | 18,149,510 | 22,585,149 (+24.5%) | 17,969,497 (-1.0%) |
| Start pop, observer e7 (2 worlds) | 1,609,202 | 1,507,809 (-6.3%) | 1,620,843 (+0.7%) |
| Start pop, realistic e10 / e7 | same as observer | same as observer | same as observer |
| Famine 50y, observer e10 sum (target <= 1.52M) | 2,676,464 | 5,142,412 | 2,497,275 |
| Famine 50y, realistic e10 sum (target <= 0.72M) | 1,511,737 | 3,728,366 | 1,340,197 |
| Worst nation y20, min over 12 worlds (target >= 0.50) | 0.352 (observer-e7-famine-1 civ7) | 0.698 (realistic-e10-famine-2 civ5) | 0.987 (realistic-e10-famine-4 civ5) |
| Housing/pop e10 sum / median / worst | 2.303 / 2.195 / 1.147 | 1.173 / 1.467 / 0.227 | 2.326 / 2.195 / 1.147 |
| Housing/pop e7 sum / median / worst | 1.006 / 1.026 / 0.594 | 1.044 / 1.084 / 0.791 | 1.002 / 0.918 / 0.594 |
| Jobs/labour e10 sum / median / worst | 0.828 / 0.873 / 0.212 | 0.313 / 0.372 / 0.000 | 0.836 / 0.873 / 0.212 |
| Jobs/labour e7 sum / median / worst | 0.014 / 0.013 / 0.000 | 0.118 / 0.046 / 0.004 | 0.014 / 0.013 / 0.000 |
| Advance, 6 combos (6 worlds each) | 6/6 in all six | 6/6 in all six | 6/6 in all six |
| Natural era-1 50y world pop (3 seeds) | 349 / 261 / 305 | 349 / 261 / 305 | 349 / 261 / 305 |
| Hash file (god-natural t0, y2) | reference | identical | identical |

Famine sums: targets not met in any column. Worst nation: target met in A and B, not in current. The worst-nation values are minima over 12 worlds, so they are not the same nation across columns.

Raw probe output: `<label>/out/`, `<label>/advance/`, `<label>/housing-y0.txt`. Scripts: `housing2.mts`, `table-options.py`.
