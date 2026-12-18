cd /c/Users/jviol/Downloads/worldsim
D=docs/data/round11/art/style/shade-industry
for i in 1 2 3; do
  for side in base head; do
    if [ $side = base ]; then P=4197; else P=4198; fi
    { echo "command: BENCH_QUALITY=high URL=http://localhost:$P/ node benchmarks/tier-bench.mjs desktop --gpu  ($side, run $i)"; BENCH_QUALITY=high URL=http://localhost:$P/ timeout 900 node benchmarks/tier-bench.mjs desktop --gpu 2>&1; echo "exit $?"; } > $D/tier-bench-$side-run$i-1b3.txt
  done
done
echo ALLDONE > $D/tier-bench-done-1b3.marker
