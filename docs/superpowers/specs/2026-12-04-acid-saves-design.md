# ACID saves: design (round 11)

**Owner request (2026-12-03, verbatim):** "complete ACID guidelines for saves".
**Scope:** `src/persistence/saves.ts` and its three callers (`MenuPanel`, `Game` autosave, `LoadScreen`). File export and import (`exportBlob`, `importBytes`) are covered where they share code.
**Why:** a save is the only thing a player cannot regenerate. A save must be all-or-nothing, it must describe exactly the bytes it holds, two tabs must not corrupt each other, and the browser must not quietly throw it away.

## What exists today (audit, 2026-12-04, `src/persistence/saves.ts`)

| Property | Today | Gap |
|---|---|---|
| **Atomic** | One `readwrite` transaction writes `meta` and `data`, and aborts on a throw. Delete uses one transaction too. CRC32 frames the bytes (`serialize.ts`). | `stampDevice(w)` changes the live world *before* the write. If the save fails, the world still says this device saved it. |
| **Consistent** | Bytes come from `encodeWorld`, which is synchronous and runs before the first `await` in `packWorld`, so they are a clean snapshot. Loading checks the CRC, the version, migrations and validation. | The slot summary (year, population, civs) is computed *after* `await packWorld`. The sim keeps ticking during the gzip, so the summary can describe a later tick than the bytes. `load()` never checks that the bytes match their summary. |
| **Isolated** | Each slot write is atomic. `onversionchange` closes the connection so a newer tab can upgrade. | `autosave()` reads `list()` and calls `save()` in separate transactions. Two tabs can pick the same rotation slot and overwrite each other's only good copy. |
| **Durable** | Quota errors surface through the transaction's abort, which the UI shows as a toast. | Transactions use the browser's default durability, which is relaxed in Chromium. No `navigator.storage.persist()` request is made, so best-effort storage can be evicted under storage pressure. |

## Approaches considered
1. **Fix in place (chosen):** keep the two-store schema (`VERSION` 1) and fix each gap inside `SaveStore`. The changes are small and testable with `fake-indexeddb` (already a dev dependency). No schema migration is needed.
2. **Write-ahead journal store:** write to a `pending` record, then swap it in. IndexedDB transactions already give all-or-nothing writes across stores, so a journal adds code and a schema upgrade for no extra guarantee.
3. **Web Locks (`navigator.locks`) around every save:** this serializes tabs, but it is not in every browser the game supports, and choosing the slot inside one transaction already closes the only real race. Not needed.

## Design (approach 1)
- **A1. Stamp without leaking.** `save()` remembers `w.meta.origin` and `w.meta.devices`, stamps them, encodes, and restores both if the write fails, whether it throws or aborts. `exportBlob` keeps stamping, since a file that was written really was saved here.
- **C1. Summary from the same instant as the bytes.** Build the slot summary (year, population, civs, name, device fields) *before* the first `await`, in the same synchronous step as `encodeWorld`. `packWorld` is split into `encodeWorld` (synchronous, done first) and an async `frameWorld(raw)` (gzip and CRC). `packWorld` stays as the wrapper for other callers.
- **C2. Load checks bytes against summary.** `load()` reads `meta` and `data` in one `readonly` transaction. If `meta.bytes` is not the stored length, it throws `SaveError('This save is damaged (size mismatch)')`. An autosave slot's error message names the other autosave slot and its year when that slot exists, so the player knows a good copy remains. No silent fallback: the player chooses what to load.
- **I1. Autosave picks its slot inside the write transaction.** Pack first, which cannot happen inside a transaction because `await` on a non-IDB promise auto-commits it. Then open one `readwrite` transaction, read the `auto-a` and `auto-b` summaries with request callbacks, choose the older or missing slot, and put both records, all in that transaction. A second tab's autosave serializes behind it and picks the other slot.
- **D1. Strict durability for every save.** `transaction(stores, 'readwrite', { durability: 'strict' })`. Browsers that ignore the option behave as before.
- **D2. Ask for persistent storage once, on a manual save** (a user gesture). `navigator.storage.persist()` is called when it exists and `persisted()` is false. The result is remembered in the store (`persisted: boolean | null`), and the Save menu shows one line: "Saves are kept until you delete them." or "The browser may clear saves when space is low. Export important worlds." or, when the browser does not say, "This browser does not say whether saves are kept. Export important worlds." Firefox may show its own one-time prompt; Chromium and Safari decide silently. Autosave never asks. *My call: asking on the first manual save, not at start-up, avoids a permission prompt before the player has anything to keep.*

## Tests (TDD, `fake-indexeddb`, new `tests/persistence/acid.test.ts`)
- **A1:** a save that aborts (a forced abort from a stubbed quota error) leaves `w.meta.devices` and `w.meta.origin` exactly as before, and leaves no `meta` or `data` record for the slot.
- **C1:** the world ticks between the start and the end of `save()` (a tick injected while `frameWorld` awaits). The stored `meta.year` and `meta.population` equal the values the decoded bytes give.
- **C2:** a slot whose `data` length differs from `meta.bytes` fails to load with the size-mismatch message. A damaged `auto-a` names `auto-b` and its year.
- **I1:** two `SaveStore` instances on one database autosave concurrently. Afterwards `auto-a` and `auto-b` both exist and hold the two different worlds.
- **D1:** the save transaction is opened with `durability: 'strict'` (spy on `IDBDatabase.transaction`).
- **D2:** with a stubbed `navigator.storage`, `persist()` is called once on the first manual save, never on autosave, and not again once granted.
- **Regression:** the existing `roundtrip`, `device` and `security` persistence tests stay green, and the encode is byte-identical with `createdAt` zeroed.

## Non-goals
- No cloud or sync storage, and no schema version bump.
- No change to the file format (`EPZ1` framing, CRC32).
- No automatic restore of a different slot than the one the player chose.

## Docs
- `docs/ARCHITECTURE.md`: the persistence section gets an "ACID guarantees" subsection: each property, what enforces it, and the test that proves it.
- `docs/SECURITY.md`: a line on persistent storage.
- `docs/STATUS.md`: an entry.
