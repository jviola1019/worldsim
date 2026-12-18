# Terrain blend (1b-T) image sets

Final-review fix I5: this folder's file sets, described. Each `*-shots.txt` lists the shot, zoom, canvas hash and output path.

- **`before-era{3,6,10}-{mid,close}.png`** (with `before-era*-shots.txt`): the render before the 1b-T work. The shot files record
  the output path and the canvas hash only, not a commit. The base commit of these images is **not recorded in a committed file**,
  so the "before" provenance is not verified.
- **`crop6x-before-era3-*.png` and `crop6x-after-era3-*.png`**: 6x crops of era 3 (coast corner, deep to shallow, foothill
  scree), before and after.
- **`fix-era{3,6,10}-{mid,close}.png`** (with `fix-era*-shots.txt`): the render of fix round 1b.
- **`after-era{3,6,10}-{mid,close}.png`** (with `after-era*-shots.txt`): the final render. Their canvas hashes equal the
  `fix-*` hashes at all three eras and both zooms, so each `after-*` image is the same image as its `fix-*` counterpart.
- The mid and close shots use tile sizes 8.6 and 25.2 px, as printed in the shot files.

The sibling folders `docs/images/art/style/terrain-blend-1bTf/` and `terrain-blend-1bTg/` hold the 1bTf and 1bTg passes. This
README does not describe their contents beyond their names.
