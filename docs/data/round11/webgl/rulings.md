# WebGL renderer plan: controller rulings and deferred items

Copied from the SDD ledger at the end of the plan (2026-12-15), so the decisions taken on the owner's behalf outlive the git-ignored workspace. Each ruling gives what was decided, why, and what it costs if wrong.

## Rulings (in order)

- Ruling: snapRect returns [x, y, w, h] in device px — the test values imply it — cheap to change if wrong.
- Ruling: T1 CanvasSink.image always uses the 9-arg drawImage (full source rect for 3/5-arg calls) — pixel-identical — none.
- Ruling: DrawSink gains `spriteScaled(id, x, y, frame, team, flip, k)` with drawScaled semantics (translate+scale, no rounding, any k incl. 1); `sprite` keeps atlas.draw semantics exactly (scale 1 = rounded direct path). Call sites keep their current helper's semantics — exact output, explicit contract — GL sink implements both (small extra method).
- Ruling: `Layer` in layers/types.ts becomes generic `Layer<T = CanvasRenderingContext2D>` (draw(target: T, view)) — layers moved to the sink implement Layer<DrawSink> — compile fix only.
- Ruling: passCuts.test.ts fakes are wrapped in `new CanvasSink(fake, atlas)` — signature-driven test update, report it.
- Task 6: Ruling: Imp2 (aurora 'lighter' over a transparent 2D layer loses ground*alpha in GL mode) — constraints keep the screen layer on 2D, so no code change now; T8's gl-diff harness must include an aurora-on frame and the T8/T10 gate decides; if it exceeds 8/255 on >0.5 %, move aurora to GL or draw it into the GL pass then — cost if wrong: aurora slightly dimmer on bright ground in WebGL mode.
- Task 6: Ruling: Imp1 enters the fix loop as a minimal GL picture check (screenshot non-uniformity at far/mid/close + load-stale guard under WebGL via screenshot); the full per-tier pixel diff stays T8's job.
- Ruling: 69c9480 keeps its "Claude Haiku 5.5" trailer — the implementer reports its own harness names that model, and a trailer naming a model that didn't write the commit is a false attribution; project-rules updated to "use the attribution trailer your own environment gives you". Cost if wrong: mixed trailers in branch history (cosmetic).
- Ruling: round 3 = add in-game Branch repaint check on the same GL context (GL-only picture equal before/after at close zoom, paused, colours >= 16, __glSkip negative) + reword the Leave→Load check name/docs to what it proves (loaded world's GL ground is drawn and differs from the previous world). Cost if wrong: one more e2e check.
- Ruling: T7 draw-call gate → sprite batching gate: sprite layers add ≤ 8 draw calls (new hook data-gl-sprite-draws), total kept as a recorded number, not a ≤40 cap — spec only asks "few draw calls" and leaves chunk texture packing to the builder (spec line 96); chunk packing (array texture / atlas pages) becomes a T10 lever if the frame budget misses — cost if wrong: ~60 draws/frame at close instead of ≤40.
- Ruling: Review Focus 5 → parity, not "0 people": today Canvas draws people standing still under Reduce motion (existing run('reduced') expects data-people > 0); WebGL must match: same expectation under Renderer=WebGL — plan text misstated current behaviour; cost if wrong: none.
- Ruling: tap-on-person → parity check: paused, same world and camera, tap at data-person-at on Canvas and on WebGL, both open the same inspector target (hit testing is sim-side; the risk is GL breaking input layering) — cost if wrong: weaker check of "opens a person" specifically.
- Ruling: Leave→Load GL picture check made camera-deterministic (centre on land, e.g. the capital, before reading) — world-dependent open-ocean views gave 5–13 colours.
- Ruling: aurora in GL mode draws inside the GL pass as the last GL pass (after monsters): gradient baked to a small 2D canvas and drawn source-over as an image quad, then the curtain sprites with additive blending (batcher blend-mode switch with flush); Canvas mode unchanged. Why: with a premultiplied 2D layer over GL, 'lighter' can't be reproduced by any compositing (the missing term is dst×alpha); CSS plus-lighter on the whole 2D canvas would break the other 2D content. Cost if wrong: in GL mode the aurora sits under weather/fx/marks instead of over them (documented draw-order change), plus a blend-mode path in the batcher.
- Ruling: far tier — no threshold change; root-cause first: (1) remove the Canvas-vs-Canvas noise floor (0.292%) by finding what differs between two Canvas captures at far (clock phase, weather/clouds, labels) and fixing the harness determinism; (2) isolate GL vs 2D: compare with the 2D canvas hidden in both captures (GL ground vs Canvas ground-only) to see whether the diff is in the GL ground or in 2D-layer AA on an alpha:true canvas; (3) the SW block colour shift (135,151,159)→(90,166,210) looks spatial — check the overlay canvas image() sub-rect/uv at overlay scale (OVERLAY_GROW) and the far overview canvas size vs MAX_TEXTURE_SIZE.
- T9 dispatched (sonnet), BASE 77b9098. Ruling: renderer exposes backend 'webgl'|'canvas' = what draws the frame now (lost context → 'canvas'); no e2e readout check exists, so T9 adds one.
- Ruling: keep the hook's meaning (= selected backend); document it at the write site and in the e2e check comment; cheap getter lost-context unit test if feasible — why: spec says hooks keep meaning; cost if wrong: none.
- Ruling: T10 Step 5 (push, CI, fast-forward round11/main/claude branch, Pages) is done by the controller after the final whole-branch review, not by the T10 implementer — why: SDD final review precedes integration; cost if wrong: none (later merge).
- Ruling: T10 perf — if desktop WebGL mid p95 > 16.7 ms, profile first; apply only the levers the profile points at (chunk texture packing, per-quad allocations in frameOf/snapRect/tint, per-frame GLSink in drawAuroraGL, sky re-upload on fade) as separate TDD commits, re-measure A/B; if still over, document the miss honestly — why: spec target is a target, docs must be honest; cost if wrong: extra commits in T10.
- Ruling: sprite draw-call check (my T7 ≤ 8 cap) is state-dependent (draws = texture-page switches in draw order: 4, 5, 11 seen) and flakes CI; the spec only asks "few draw calls" → cap becomes ≤ 16 and the number stays recorded — cost if wrong: a batching regression between 9 and 16 draws goes unflagged (draw totals are still recorded).
- Ruling: Imp4 — keep Auto as the approved spec defines it (WebGL2 present and not a software rasteriser), phones included; document the risk (emulated phone shows no gain, far work p95 slower under CPU throttle) in STATUS/VALIDATION, with the readout and Settings → Renderer → Canvas as the owner's check and escape — why: the owner approved this Auto rule in the spec; the emulated phone ran on a desktop GPU under CPU throttle, not a phone GPU; cost if wrong: real phones may run slower by default until the owner's number arrives (one-line pick.ts change to revert).
- Ruling: Imp2 — carry the camera only when the same world resumes (key the carry by the sim/world identity, or clear it in openWorld for a different world), not across Load; adjust the tap-parity check if it relied on the leak — cost if wrong: renderer switch loses the camera on resume.

## Deferred minors and open questions (not blocking; triaged OK-TO-DEFER by the final review unless fixed later)

- Task 5: minor (deferred): flag test covers one `of` call only; tinted-on-later-page and white-survives-overflow untested (correct by inspection)
- Task 5: minor (deferred): rect path premultiply round trip may differ ~1/255 from full upload (inside 8/255 gate)
- Task 5: minor (deferred): getImageData readback per rect upload — measure in T6 perf
- Task 5: minor (deferred): frameOf throws on sheet > 2048 px (manifest sizes; confirm)
- Task 6: minor (deferred): restore handler not guarded (new QuadBatcher throw leaves lost=false) — included in fix round 1 as cheap
- Task 6: minor (deferred): GL context not released on backend switch (no WEBGL_lose_context on unmount) — included in fix round 1 as cheap
- Task 6: minor (deferred): new sim while context lost → create() null + error log, picker still says webgl (fallback correct)
- Task 6: minor (deferred): frameOf throws on sheet > 2048 px (dup of T5 minor)
- Task 6: minor (deferred): e2e hasGL2 probe leaks a throwaway context (test only)
- Task 6: minor (deferred): colourOf non-null ! and premultiply rounding of rect colours
- Task 6: minor (deferred): e2e console filter /Refused to apply a stylesheet/ too broad (could hide a real CSP block) — included in round 2 as cheap
- Task 6: minor (deferred): picture top<0.85 loose (far margin 0.10); unused bg/bgShare dead code — dead code in round 2
- Task 6: minor (deferred): 0.67% branch-to-branch difference cause unverified (check pause state toggled by branchOnce) — in round 4
- Task 6: minor (deferred): renderer.time resets per new Renderer (ground.ts:50 view.t) — untested effect after Branch
- Task 7: minor (deferred): per-quad allocations in frameOf/snapRect/tint — T10 perf.
- Task 7: minor (deferred): glReducedCheck never asserts its errors[] and no browser.close() in finally — carried to T8 (cheap)
- Task 7: minor (deferred): tap parity silently skipped without WebGL2 (no SKIP log), block unindented — carried to T8 (cheap)
- Task 7: minor (deferred): commit title "one batch per layer" overstates — batches split only on texture change (4 draws for 7 layers); note in docs
- Task 7: minor (deferred): data-gl-sprite-draws stale during context loss
- Task 7: minor (deferred): centreOnCapital waits 300 ms (follow lerp ~85% converged) — carried to T8 (cheap)
- Task 7: minor (deferred): reduced WebGL setup differs from Canvas run('reduced') (era 6 + capital) — disclosed, acceptable
- Task 7: minor (deferred): data-person-at offset 10–20 px between backends = renderer clock (view.t resets per Renderer), not camera — by trace
- Task 8: open question (final review): far control drift 0.27–0.29% came from different sim state at equal step counts between sessions under the fake clock; harness now pauses before shots. Not root-caused — possible browser-loop determinism gap.
- Task 8: minor (deferred): far residual 0.313% = 2D label AA on opaque vs transparent 2D canvas (transparent Canvas 2D → 0.051%); left as is to keep Canvas-mode text unchanged.
- Task 8: minor (deferred): snapUV now also applies to sprites (glSink.ts:432); only image() has a fractional-dpr unit test — add sprite case
- Task 8: minor (deferred): sky canvas repainted/re-uploaded each fade frame (paintSky keys on alpha); drawAuroraGL builds a new GLSink per frame — T10 perf
- Task 8: minor (deferred): gl-diff harness doesn't assert data-gl-draw-calls > 0 in the webgl session
- Task 8: minor (deferred): gate compares paused frames only — keep disclosure in VALIDATION
- Task 8: minor (deferred): gl-diff.txt cites tools/output/gl-diff-mid.png (git-ignored); 2D-residual diagnostics were reverted local edits (numbers recorded, not reproducible from a commit)
- Task 9: minor (deferred): WebGL wording of the readout only covered in WebKit (Chromium Auto = Canvas); force Renderer=WebGL in the check for CI coverage
- Task 9: minor (deferred): conditional `Skip` click in frameReadoutCheck (run-e2e.mjs:140) not explained in report
- Task 10: minor (deferred): state 60 Hz refresh and that presented p95 cannot go below vsync; work p95 is the headroom measure
- Task 10: minor (deferred): PERFORMANCE "on a real software-rendered phone Auto would not pick WebGL" — reword (real phones have hardware GPUs; unmeasured)
- Task 10: minor (deferred): full vitest/a11y/e2e outputs only in scratchpad — commit a summary file
- Task 10: minor (deferred): data-gl-sprite-draws missing → Number(null)=0 passes the cap (pre-existing vacuous path) — bundled into round 2 since cheap and same lines
- Final fix wave re-review: all ADDRESSED, no new breakage. Deferred: fallback wiring (Renderer.frame/Game loop guard) has no unit test (helper only); throwing frame runs drawFrame twice (closeAlpha advances twice once); Branch shares parent's carry key (resumes at parent camera — one lineage, acceptable); gl-diff rerun output not saved under docs/data; Game.tsx backend state stays 'webgl' after a fallback (check readers); GL context kept until unmount after fallback.
