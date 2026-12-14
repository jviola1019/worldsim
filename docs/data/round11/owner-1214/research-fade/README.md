# Slow research lever fades across eras 7-10 (owner 2026-12-14)

`npx tsx scripts/advance-audit.ts realistic <7|10> 6` at `c494360` (6 worlds, 128 tiles, 300 years at Slow pace).
Years until the leading nation gains its next era. "Before" is `docs/data/round11/advance/co2-realistic-e*.txt`
(the slow CO2 decay was already in; no fade).

| Start era | Before (Slow) | After (Slow, fade) | God mode (Standard pace, for reference) |
|---|---|---|---|
| 7 | 155-194 | 130-179 | 101-123 |
| 10 | 111-172 | 70-99 | 69-108 |

All 12 worlds advance. The fade is a quarter done at era 7 (lever 0.59) and complete from era 10 (lever 1), so Slow
modern eras now take about as long as at Standard pace. History took about 30 years for era 10 to 11 (rough anchor);
the remaining gap is the research model itself, not the Slow lever.
