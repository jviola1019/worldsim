# ACID Saves Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make every IndexedDB save atomic, consistent, isolated between tabs and durable, with each guarantee pinned by a test.

**Architecture:** Fix the gaps in place in `SaveStore` (`src/persistence/saves.ts`). `packWorld` is split into a synchronous encode and an async frame, so the slot summary is taken at the same instant as the bytes. The schema (DB `epoch-saves`, `VERSION` 1) and the `EPZ1` file format do not change.

**Tech Stack:** TypeScript, IndexedDB, Vitest with `fake-indexeddb` (already a dev dependency), Preact (one Save-menu line).

**Spec:** `docs/superpowers/specs/2026-12-04-acid-saves-design.md` (owner-approved 2026-12-04, as written).

## Global Constraints
- No schema version bump (`VERSION` stays 1) and no file-format change (`EPZ1`, CRC32).
- `navigator.storage.persist()` is called only on a manual save, never on autosave, and not again once granted.
- No silent fallback to a different slot than the one the player chose.
- Byte-identical encode for the same world (`createdAt` zeroed). The existing `tests/persistence/roundtrip.test.ts`, `device.test.ts` and `security.test.ts` stay green.
- Vitest runs from PowerShell with an uppercase `C:\` cwd.
- WCAG 2.2 AA: the Save-menu storage line is plain text, readable by screen readers, with no colour-only meaning. `npm run a11y` passes.
- Docs carry measured facts only.

## Review Focus
1. **The player saves while the sim is running at top speed.** The slot shows the year and population that the loaded world has. Test: Task 1, `summary matches the bytes when the world ticks during save`.
2. **A tab is closed mid-autosave.** The other autosave slot is still loadable. Covered by IndexedDB atomicity; Task 1's A1 abort test asserts that no partial record exists.
3. **Old saves (from before this round) without any new field** still list and load. Test: Task 1, `a slot saved by the old code path loads`, which writes meta and data by hand in the old shape.
4. **Storage is unavailable** (private mode, `indexedDB` undefined). Saving stays disabled, and the persistence line does not throw. Test: Task 2, `storage line with no navigator.storage`.
5. **`persist()` rejects or is missing.** The save still succeeds and the line says saves may be cleared. Test: Task 2, `persist rejection does not fail the save`.

---

### Task 1: Store guarantees (A1, C1, C2, I1, D1)

**Files:**
- Modify: `src/persistence/serialize.ts` (split `packWorld`, about lines 306–325)
- Modify: `src/persistence/saves.ts` (`save`, `load`, `autosave`)
- Test: `tests/persistence/acid.test.ts` (new; `import 'fake-indexeddb/auto'`)

**Interfaces:**
- Produces:
  - `frameWorld(raw: Uint8Array): Promise<Uint8Array>` in serialize.ts. It does the gzip, CRC and `EPZ1` framing. `packWorld(w)` becomes `frameWorld(encodeWorld(w))`.
  - `SaveStore.save(slot, w, extra)` and `SaveStore.autosave(w, thumbnail)` keep their signatures and return `SlotMeta`.
  - `SaveStore.load(slot)` keeps its signature. It throws `SaveError` with the messages below.

- [ ] **Step 1: Write the failing tests** in `tests/persistence/acid.test.ts`. Each test uses a fresh database: delete `epoch-saves` in `beforeEach`. World fixtures come from `makeSim` (`tests/helpers`).
  - `a failed save leaves the world's device history unchanged`:
    - Make the `data` put throw (stub `IDBObjectStore.prototype.put` once to throw a `QuotaExceededError` DOMException).
    - Expect `save()` to reject.
    - Expect `w.meta.devices` and `w.meta.origin` to deep-equal their values before the call.
    - Expect `list()` to have no entry for the slot.
  - `summary matches the bytes when the world ticks during save`:
    - Start `save()`, and while it awaits, advance the sim (`sim.runYears(1)`), using a microtask hook or a spy on `frameWorld` that ticks before it resolves.
    - Then `load()` the slot. Expect `meta.year === loaded.meta.startYear + Math.floor(loaded.tick / 120)`, and `meta.population` to equal the loaded world's alive-civ population, rounded.
  - `a size mismatch fails to load`:
    - After a save, overwrite `data` for the slot with bytes of a different length, in a raw transaction.
    - Expect `load()` to reject with message `This save is damaged (size mismatch)`.
  - `a damaged autosave names the other autosave`:
    - Autosave twice, so both `auto-a` and `auto-b` exist, then damage `auto-a` as above.
    - Expect the rejection message to contain `auto-b` and that slot's year.
  - `two tabs autosaving at once use both slots`:
    - Use two `SaveStore` instances, both `open()`.
    - Run `Promise.all([s1.autosave(w1), s2.autosave(w2)])` on two different worlds (different seeds).
    - Expect the metas of `auto-a` and `auto-b` to have two different `seed` values.
  - `saves open a strict-durability transaction`:
    - Spy on `IDBDatabase.prototype.transaction`.
    - Expect a call with `(['meta','data'], 'readwrite', { durability: 'strict' })`.
  - `a slot saved by the old code path loads`:
    - Write meta (without any new field) and `await packWorld(w)` bytes by hand in one transaction.
    - Expect `load()` to resolve.
  - Existing encode identity: expect `encodeWorld` to give identical bytes for the same world before and after a save (with `createdAt` zeroed).
- [ ] **Step 2: Run** `npx vitest run tests/persistence/acid.test.ts`. Expected: the A1, C1, C2, I1 and D1 tests FAIL; the old-path test may pass.
- [ ] **Step 3: Implement.**
  - **serialize.ts:** `frameWorld`, and `packWorld` rewritten as the wrapper.
  - **saves.ts `save`:**
    1. Remember the old `origin` and `devices`, then stamp.
    2. `raw = encodeWorld(w)`, and build the `SlotMeta` synchronously (with `bytes` filled in after framing).
    3. `await frameWorld(raw)`.
    4. Write in `transaction(['meta','data'], 'readwrite', { durability: 'strict' })`.
    5. On any rejection or abort, restore `origin` and `devices`, then rethrow `SaveError`.
  - **`load`:**
    - One `readonly` transaction over `meta` and `data`.
    - If `meta && meta.bytes !== bytes.length`, throw the size-mismatch message.
    - For `auto-a` or `auto-b`, append ` The other autosave (${other}, year ${year}) is intact.` when the other slot's meta exists.
  - **`autosave`:**
    1. Encode and frame first (C1 order).
    2. Then one strict `readwrite` transaction: get both auto metas with request callbacks, choose the slot (missing first, else older `savedAt`), and put meta and data inside the same transaction.
    3. Resolve on `oncomplete`.
  - Refactor the shared write and restore into one private helper used by `save` and `autosave`.
- [ ] **Step 4: Run** `npx vitest run tests/persistence`. Expected: all pass, including roundtrip, device and security.
- [ ] **Step 5: Commit** `feat(saves): atomic device stamp, summary from the same instant as the bytes, size check on load, autosave slot chosen inside its transaction, strict durability`.

### Task 2: Durable storage request, Save-menu line, docs (D2)

**Files:**
- Modify: `src/persistence/saves.ts` (add `persisted` and `requestPersistence`)
- Modify: `src/ui/panels/MenuPanel.tsx` (call it on manual save; show the line under the Save buttons, about line 67)
- Modify: `docs/ARCHITECTURE.md` (§Persistence, about line 227: an "ACID guarantees" subsection), `docs/SECURITY.md`, `docs/STATUS.md`, `public/guide/facts.json` (regenerate with `node tools/guide-facts.mjs`)
- Test: `tests/persistence/acid.test.ts` (extend); `tests/e2e/run-a11y.mjs` already audits the menu, so it must stay green

**Interfaces:**
- Consumes: `SaveStore.save` from Task 1.
- Produces:
  - `SaveStore.persisted: boolean | null` (null means unknown or not supported);
  - `SaveStore.requestPersistence(): Promise<boolean | null>`;
  - `storageLine(persisted: boolean | null): string`, exported from saves.ts.

- [ ] **Step 1: Write the failing tests:**
  - `persist is asked once on the first manual save`:
    - Stub `navigator.storage = { persisted: async () => false, persist: vi.fn(async () => true) }`.
    - Call `await store.requestPersistence()` twice.
    - Expect `persist` called once and `store.persisted === true`.
  - `autosave never asks`: after `autosave()`, `persist` was not called.
  - `persist rejection does not fail the save`: `persist` rejects, so `requestPersistence()` resolves `false` and does not throw.
  - `storage line with no navigator.storage`: with no `navigator.storage`, `requestPersistence()` resolves `null`.
  - `storageLine` copy, exactly:
    - `storageLine(true) === 'Saves are kept until you delete them.'`
    - `storageLine(false) === 'The browser may clear saves when space is low. Export important worlds.'`
    - `storageLine(null) === 'This browser does not say whether saves are kept. Export important worlds.'`
- [ ] **Step 2: Run** `npx vitest run tests/persistence/acid.test.ts`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement.**
  - **`requestPersistence`:**
    1. If `navigator.storage?.persist` is missing, set and return `null`.
    2. If `persisted()` resolves true, set true and return.
    3. Otherwise call `persist()` once per store instance, remembering that it asked. Any rejection becomes `false`.
  - **MenuPanel:**
    - `save` awaits `store.requestPersistence()` after a successful `store.save`.
    - On mount, read `navigator.storage?.persisted?.()` into state.
    - Render `<p class="hint">{storageLine(state)}</p>` under the Save buttons.
- [ ] **Step 4: Run** `npx vitest run tests/persistence`, `npx tsc --noEmit`, `npm run build`, then `npm run e2e` and `npm run a11y` on your own `npx vite preview --port 4194 --strictPort` with `URL=http://localhost:4194/`. Expected: all green.
- [ ] **Step 5: Docs.**
  - ARCHITECTURE §Persistence gets "ACID guarantees": for each of A, C, I and D, what enforces it and which test proves it.
  - SECURITY gets one line on persistent storage: asked on a manual save only; nothing leaves the device.
  - STATUS gets one entry.
  - Regenerate the guide facts.
- [ ] **Step 6: Commit** `feat(saves): ask for persistent storage on a manual save and say whether saves are kept; ACID guarantees documented`.
