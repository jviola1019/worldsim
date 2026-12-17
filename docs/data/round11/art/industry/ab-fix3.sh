#!/usr/bin/env bash
# T11 fix round 2: interleaved close-tier A/B on commit a2d2c6c. on = dist (port 4197), off = closeIndustry {} (port 4198).
cd "C:/Users/jviol/Downloads/worldsim"
OUT=docs/data/round11/art/industry
for r in 1 2 3; do
  BENCH_QUALITY=high URL=http://localhost:4198/ node benchmarks/tier-bench.mjs desktop --gpu > "$OUT/tier-bench-industry-fix3-off-r$r.txt" 2>&1; echo "off r$r exit $?"
  BENCH_QUALITY=high URL=http://localhost:4197/ node benchmarks/tier-bench.mjs desktop --gpu > "$OUT/tier-bench-industry-fix3-on-r$r.txt" 2>&1; echo "on r$r exit $?"
done
echo AB_DONE
