# Industry art: tier-bench close A/B (Task 11)

Question: does drawing the 136 industry, energy, military, transport and special bld32 sprites at close zoom cost frame time?

## Arms

- **on**: this build (`r11-webgl-art`, the source as committed by Task 11). Served from `dist/` on port 4197.
- **off**: the same source with `closeIndustry: CLOSE_INDUSTRY_SPRITES` replaced by `closeIndustry: {}` in `src/rendering/art/index.ts`
  (patch: `ab-off-arm.patch` in this folder). The 36 industry types fall back to the stamped sprite path, as before the industry art.
  Built with `npx vite build --outDir <scratch>/dist-off-ind`, served on port 4198 (static server). The working tree was restored afterwards.

## Commands

```
BENCH_QUALITY=high URL=http://localhost:4198/ node benchmarks/tier-bench.mjs desktop --gpu   # off, rounds 1 to 3
BENCH_QUALITY=high URL=http://localhost:4197/ node benchmarks/tier-bench.mjs desktop --gpu   # on, rounds 1 to 3
```

Interleaved off, on, off, on, off, on (script: scratch `ab-industry.sh`). Desktop GPU, quality high, close tier.

## Raw results (close tier, ms)

| round | off work p95 | on work p95 | off bake p95 | on bake p95 | off presented p95 | on presented p95 |
|---|---|---|---|---|---|---|
| 1 | 25.6 | 11.6 | 5.00 | 4.00 | 33.3 | 16.7 |
| 2 | 13.7 | 15.9 | 4.50 | 4.10 | 16.8 | 16.8 |
| 3 | 11.0 | 13.7 | 4.00 | 4.30 | 16.7 | 16.7 |

Medians of close work p95: off 13.7, on 13.7. Ranges: off 11.0 to 25.6 (round 1 is the outlier), on 11.6 to 15.9.
Presented p95 sits at the vsync cap (16.7 to 16.8) in every run except off round 1 (33.3), which is the same outlier.

## Conclusion

No difference detected at about ±5 ms (n=3 interleaved rounds per arm). The run-to-run spread on this machine
(11 to 26 ms for the same arm) is wider than any effect this design could resolve; a cost smaller than that cannot be excluded.
The bake p95 (4.0 to 5.0 ms) does not separate the arms either.

Files: `tier-bench-industry-{off,on}-r{1,2,3}.txt`, `ab-off-arm.patch`, `gl-diff.txt`.

## Fix round 1 (final build, n = 3 interleaved rounds per arm)

- **on arm**: commit `8572dc4` (`art(industry): fix round 1 (2)`), built to `dist/` and served on port 4197 (vite preview).
- **off arm**: the same commit with `closeIndustry: CLOSE_INDUSTRY_SPRITES` replaced by `closeIndustry: {}` (the same one-line change as `ab-off-arm.patch`), built to a scratch folder and served on port 4198. `src/rendering/art/index.ts` was restored after the build (git clean).
- **script**: `scratch/fix1/ab-fix1.sh`, order off, on, off, on, off, on. Desktop GPU, quality high, close tier.
- **files**: `tier-bench-industry-fix1-{off,on}-r{1,2,3}.txt`. The e13d3ba files stay unchanged.

| round | off work p95 | on work p95 | off bake p95 | on bake p95 | off presented p95 | on presented p95 |
|---|---|---|---|---|---|---|
| 1 | 8.9 | 12.3 | 2.80 | 3.80 | 16.7 | 16.7 |
| 2 | 12.3 | 12.0 | 3.70 | 4.20 | 16.8 | 16.7 |
| 3 | 11.0 | 10.5 | 4.10 | 3.90 | 16.8 | 16.7 |

Close-tier work p95 medians: off 11.0, on 12.0 (a +1.0 ms median, inside the off arm's own 8.9 to 12.3 spread and the on arm's 10.5 to 12.3 spread). Presented p95 is at the vsync cap (16.7 to 16.8) in all six runs.

Conclusion: no difference is detectable at n = 3 per arm. The +1.0 ms median is within run-to-run noise, so a cost below about 2 ms cannot be excluded.

## Fix round 2 (commit `a2d2c6c`, n = 3 interleaved rounds per arm)

- **on arm**: commit `a2d2c6c` (`art(industry): fix round 2`), built to `dist/` and served on port 4197 (vite preview).
- **off arm**: the same commit with `closeIndustry: CLOSE_INDUSTRY_SPRITES` replaced by `closeIndustry: {}` in `src/rendering/art/index.ts`. Built to `scratch/fix3/dist-off-fix3` and served on port 4198 (vite preview, `--bypass-lock`). `index.ts` was restored after the build (`git status` clean for it).
- **script**: `ab-fix3.sh` (this folder), order off, on, off, on, off, on. Desktop GPU, quality high, close tier.
- **files**: `tier-bench-industry-fix3-{off,on}-r{1,2,3}.txt`. Earlier files are unchanged.

| round | off work p95 | on work p95 | off bake p95 | on bake p95 | off presented p95 | on presented p95 |
|---|---|---|---|---|---|---|
| 1 | 11.5 | 10.8 | 3.50 | 3.70 | 16.8 | 16.8 |
| 2 | 12.1 | 13.7 | 4.20 | 4.70 | 16.7 | 16.7 |
| 3 | 12.6 | 12.3 | 4.70 | 4.20 | 16.8 | 16.7 |

Close-tier work p95 medians: off 12.1, on 12.3 (+0.2 ms). Ranges: off 11.5 to 12.6 (1.1 ms spread), on 10.8 to 13.7 (2.9 ms spread). Presented p95 is at the vsync cap (16.7 to 16.8) in all six runs. Mean fps (close tier) was off 58.7, 58.0, 58.3 and on 59.4, 59.4, 58.9; this is within the vsync-capped presentation and is not treated as a finding at n = 3.

Conclusion: no difference detected at about ±2 ms (n = 3 per arm). The median gap is +0.2 ms, smaller than the on arm's own 2.9 ms spread, so a cost of about 2 ms or less cannot be excluded. The fix-1 numbers above were on `8572dc4`; this round's drawings changed sprite size and fill for seven types, so these numbers replace them as the current measurement.
