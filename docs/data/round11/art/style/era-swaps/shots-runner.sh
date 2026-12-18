#!/bin/bash
cd /c/Users/jviol/Downloads/worldsim
for e in 1 3 6 10; do
  LABEL=before URL=http://localhost:4198/ ERA=$e OUT=era-swaps node tools/style-palette-shots.mjs > docs/data/round11/art/style/era-swaps/shots-before-era$e.log 2>&1; echo "before era$e EXIT=$?" >> docs/data/round11/art/style/era-swaps/shots-done.log
  LABEL=after URL=http://localhost:4197/ ERA=$e OUT=era-swaps node tools/style-palette-shots.mjs > docs/data/round11/art/style/era-swaps/shots-after-era$e.log 2>&1; echo "after era$e EXIT=$?" >> docs/data/round11/art/style/era-swaps/shots-done.log
done
echo SHOTS_DONE >> docs/data/round11/art/style/era-swaps/shots-done.log
