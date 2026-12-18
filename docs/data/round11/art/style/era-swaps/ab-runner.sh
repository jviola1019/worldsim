#!/bin/bash
cd /c/Users/jviol/Downloads/worldsim
D=docs/data/round11/art/style/era-swaps
for i in 1 2 3 4 5 6 7 8; do
  for side in base head; do
    if [ $side = base ]; then URL=http://localhost:4198/; else URL=http://localhost:4197/; fi
    echo "command: BENCH_RENDERER=webgl BENCH_QUALITY=high URL=$URL node benchmarks/tier-bench.mjs desktop --gpu (era-swaps ab run $i, $side; base = d302091 build on 4198, head = layer 3a on 4197)" > $D/ab-run$i-$side.txt
    BENCH_RENDERER=webgl BENCH_QUALITY=high URL=$URL node benchmarks/tier-bench.mjs desktop --gpu >> $D/ab-run$i-$side.txt 2>&1
    echo "EXIT=$?" >> $D/ab-run$i-$side.txt
  done
done
echo AB_DONE > $D/ab-done.txt
