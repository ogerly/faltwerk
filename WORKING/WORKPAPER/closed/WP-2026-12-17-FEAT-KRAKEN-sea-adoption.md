# WP-2026-12-17-FEAT-KRAKEN-sea-adoption

BY: — / opencode / opencode:glm-5.3-flash / frontier
Status: closed (2026-12-18)
Continues: WP-2026-12-17-FEAT-CAVE-glb-entrance-wiring (closed), WH-007 §2/§7

## Goal

Owner delivered a new sea tile — **`kraken_wasser`**: a water surface out of which a kraken folds up
("Der Krake klappt aus dem Wasser auf"). Files in `WORKING/TOOLS/example/Wasser/`:
`kraken_wasser.py` (PIL generator, his canonical source), `kraken_wasser_einzeln.glb`,
`vorschau_kraken_wasser.png` (assembled / half-folded / flat). Owner: *"unser workpaper beinhaltet das
Übernehmen des Kraken. im Wasserbereich. 'sea'"* — this workpaper owns the takeover of the kraken into
the SEA (water) area.

Owner's own notes (Claude-in-Blender): generic kraken (not a copy of a figure); base = moving blue water
with light wave lines + the usual tile edge; fold order: foam first → head (glowing eyes, brows, fanged
mouth, fins, beard-tentacles) → 6 curved tentacles back-to-front (auto-trimmed to fit flat) → two wave
crests; 14 hinge parts, 4257 vertices (< 4500 guideline); 0 errors/0 warnings in his validator; first
pass had a real bug (hanging beard-tentacles 6 cm under the waterline — trimmed + re-verified).
His build path: "kraken_wasser.py nach tools/tiles/ legen und --only kraken_wasser bauen, oder die
einzelne GLB mit deinen Werkzeugen anhängen" = our equivalent is the merge tool (like the cave).

## Assessment (measured, not guessed)

- **Node dump:** 1 top-level `kraken_wasser` `{model}` + `__base` + **14 hinge parts** (foam_kopf,
  foam_a–d, kraken_kopf, arm_a–f, crest_a/b). 16 nodes, ~4100 tris, 250 KB.
- **WH-007 §2 contract: ALL GREEN** — children named `kraken_wasser__*`; `base` has no hinge; every
  hinge part has `hinge:true, foldAngle:−1.5708`; delays 0.05→0.92 in the owner's fold order; layers
  1–15; flap origins exactly `FLAP_LAYER_GAP×(layer+1)` (0.008, 0.012, …, 0.064) — checked part by part.
- **Orientation:** facade +X (head x=−0.10, crests x=+0.66/0.72, folds toward −X) — **identical to
  `hoehle_felsen`** → same fix: apply the −90° re-orientation to the CHILDREN (the loader resets the
  top-level transform).
- **Materials:** `paper` + `glow` (the eyes). The loader's material swap replaces both with the shared
  paper material — the eyes keep their brightness via COLOR_0 (`0xF6F2D0`), no emissive (known contract,
  WH-007 §2; the cave lantern behaves the same).
- **Budget:** stays OUT of the WFC pool (like the cave) → solver budget **97/128 unchanged**.
- Preview (assembled/half-flat/flat) verified visually: reads exactly like the cave tile's paper diorama —
  **adopted, same judgment as the cave round.**

## The key difference: this is a WATER tile, and the sea is a shader, not a tile

Villa/cave pattern: land tile → WFC pool (villa) or land placement (cave, `cavefield.js`). The kraken's
base is WATER. In the sea world the water is the shader field (`seagen.isSea` = `field < -hullClear`,
`src/render/water.js` + `waves.js`); there is **no existing placement mechanism for objects on the sea**
(keepsakes/scraps are land-only by contract — "never in water"; the wave bands are boat-centric).
So this is a NEW category: a paper landmark ON the sea.

**Options:**

- **A — "sea landmark" (recommended):** mirror the cave wiring onto water. Loader additionally adopts
  `^kraken_[a-z_]+$` top-level nodes into `assets.seaGlBProtos` (same adopt path + base/hinges
  validation, never in MODEL_IDS → WFC pools never see it). A deterministic `(seed) → positions` field
  (new `src/world/krakenfield.js`, the cavefield idiom: pure, chunk-independent, seeded) places N
  instances in the water (anchor candidates: at a distance band around each land mass, like the cave is
  anchored to the mass; or a seeded open-sea grid). The paper base plate sits OVER the shader sea — a
  "calm pool of paper water", the paper-theatre idiom; the fold-up animation runs when the region is
  built (same as every tile), so a distant kraken folds up when you sail in = the "find it" beat.
  Boat passes through (sea has no prop collision beyond the shore — same as sailing past the wave bands).
- **B — WFC option (rejected):** a water-base tile in the land pool is semantically wrong (it would sit
  on grass), costs budget (98/128), and the pool is land-only by design.
- **C — baseless (taste iteration later):** strip `base` at adopt time → the 14 parts pop out of the
  REAL shader sea. The most literal "klappt aus dem Wasser auf", but: the loader contract requires a
  base (small exception needed), the foam/crests lose their grounding plate, and the part bottoms meet
  the animated shader — a seam. Revisit only if the plate reads wrong in the owner's live look.

**Recommendation: A** (proven cave pattern, lowest risk, the paper plate fits the paper-theatre sea);
C stays on the table for the taste round.

## Plan (on "ok, go")

1. **Merge** (`scripts/blender-kraken-tile.py` — sibling of the merge tool): import live `tiles.glb` +
   `kraken_wasser_einzeln.glb`, keep the name `kraken_wasser` (no clash, clear id), re-orient facade
   +X → south on the CHILDREN (same as the cave), export candidate → verify by node dump (facade part
   z-positions flipped vs the cave dump: head z=+0.10, crests z=−0.66/−0.72, extras intact, COLOR_0).
2. **Loader:** `src/assets/loader.js` — second adoption pass for `^kraken_[a-z_]+$` →
   `assets.seaGlBProtos` (Map, same validation + warnings).
3. **Placement:** `src/world/krakenfield.js` (new, the cavefield idiom: pure `(seed) → cells`,
   deterministic, chunk-independent) + `CONFIG.kraken` (count per world, distance band from land,
   min spacing) — all tunables in config per the house rule.
4. **World hook:** `seagen.js`/`world.js` — instantiate the proto at the kraken cells (clone, no scale
   for now), fold-up on region build; exclude nothing (the boat has no sea-prop collision).
5. **Gates:** node dump, `test-sailing` 10/10, `test-dungeon` 25/25, build, headless boot 0 `[assets]`
   warnings, live-GLB preview render (like `2026-12-17-cave-live-preview.png`), README "What's new"
   grows a kraken line (preview → `docs/shots/2026-12-17-kraken-preview.png`, already copied).

## Open questions (owner — taste/structure are his)

1. **How many + where:** one or a few per world? Anchored near the islands (like the cave, at a distance
   band in the water) or out in open sea? Near the spawn for a first find, or far enough to sail to?
2. **The plate:** paper-water base over the shader (Option A) or baseless, parts straight out of the real
   sea (Option C)?
3. **Boat + kraken:** passes through (default) or should the kraken be a soft blocker?
4. **Name:** keep `kraken_wasser` (my read: clear, no clash) or shorten to `kraken`?

## Result (closed 2026-12-18 — owner's "ok" = the recommended defaults)

Decisions taken on the owner's "ok": **Option A** (the paper base over the shader — a calm pool of paper
water), **open-water block grid** (the field's own placement, no flood-fill coupling — an even spread the
boat meets while sailing; every cell ≥ clearRadius 2 from land), **the boat passes through** (the sea has
no prop collision beyond the shore), **the name stays `kraken_wasser`**.

- **Merge WITHOUT Blender** — WSL's Windows interop was broken mid-session (binfmt `WSLInterop` gone;
  `sudo -n` unavailable; every .exe — Blender AND headless Chrome — refused with "Exec format error").
  The merge is transform-only, so it went into `scripts/merge-tile.mjs` (NEW, committed): a pure glTF
  node-level merger (JSON tree + BIN bytes copied in, 4-aligned; the facade turn applied to the CHILDREN:
  `t' = (−z, y, x)`, `q' = RotY(−90°) ⊗ q`; asserts: no images/skins/animations, identical
  extensionsUsed, unique name). Dump-verified: head z=−0.10 (north), crests z=+0.66/+0.72 (south), all
  hinge extras intact, every bufferView inside the BIN, 52 top-level tiles. **First cut had a real bug:
  `parseGlb` read the BIN chunk's TYPE field as its length (0x004E4942 = 5,130,562 = "BIN\0") — the src
  BIN was truncated and the output corrupt; caught by the dump check (buffers[0].byteLength 6,457,904
  vs BIN 5,130,562), fixed, re-merged.** The Blender merges stay for geometry work; this runs anywhere
  Node runs (a real pipeline gain for future convention-clean owner tiles — WH-007 §8).
- **Loader:** `src/assets/loader.js` — a second adoption pass (`^kraken_[a-z_]+$`) into
  `assets.seaGlBProtos` (same adopt path + base/hinges validation; never in MODEL_IDS).
- **Field:** `src/world/krakenfield.js` (NEW) — hash-grid blocks (24), one roll per block (chance 0.35),
  the block's open-water cell with the smallest hash wins (argmin — order-independent); open water = no
  land within clearRadius 2. Salts 911/912 (the 901–904 belong to the cave field).
- **Registration:** `src/world/kraken.js` (NEW) — `registerKrakenModel(assets)`: MODELS entry (runtime —
  tiles.js froze the solver catalogue at module load, so the budget stays 97/128; test-pinned), the GLB
  prototype through the getTilePrototype hook (named to the id, world.js clones per record),
  `assets.modelIds.push` (the atlas bakes every id); no PNG fallback — without the GLB tile the kraken
  stays hidden + one warning. `registerKrakenModel(null)` = MODELS-only (the test entry point, like the
  cave's).
- **Override:** `seagen.make`'s sea branch returns the kraken cell (rot 0, facade south) when
  `MODELS[KRAKEN_MODEL] && krakenField.krakenAt(x, z)` — guarded, so an older GLB keeps the plain sea;
  `krakenAt`/`krakenField` exposed on the generator (tests + chart).
- **Wiring:** `main.js` calls `registerKrakenModel(assets)` right after `registerCaveModel` (before
  `createSeaGen` + the world/book bake).

## Gates

- `node scripts/test-dungeon.mjs` — **30/30** (25 + 5 new kraken checks: solver-pool freedom, field
  determinism + chunk independence, open-water clearance + rot 0 + water tag, rarity band (measured:
  avg 4.0 in ±40 over 30 seeds, nearest 5–42 from spawn), registration + hook serving)
- `node scripts/test-sailing.mjs` — **10/10** · `npm run build` — ✓
- **Swapped into `public/models/tiles.glb`** (7.85 MB, 52 tiles). NOT deployed (the owner deploys on
  request; his call). **The visual boot check (headless Chrome) could not run — no Windows interop;
  the structural gates + the owner's live look cover it.** Demo world: seed 38 has a kraken at (1,1),
  1.4 cells from spawn (same seed as the villa demo).
- Caught by the tests along the way: the dungeon suite never touched `make()`'s sea branch before
  (its scans only queried cave cells) → the harness now registers the sea model too.

## Decisions

- Option A over C (paper plate over the shader): proven pattern, no loader exception, the plate reads as
  a paper-theatre pool; C (baseless, straight out of the real shader sea) stays a taste iteration — owner's
  call after a live look.
- Hash-grid blocks instead of per-land-mass anchoring: same rarity feel, no flood-fill coupling, works on
  landmass-free stretches of sea.
- `registerKrakenModel` gets the assets-less MODELS-only path (the cave's test idiom) instead of test-side
  MODELS fakes.

## Next steps

1. **Owner live look:** sail seed 38 — kraken at (1,1); tune `CONFIG.kraken` (chance / blockSize /
   clearRadius) to taste, no code.
2. On approval: commit + push + deploy (the owner says when — nothing pushed).
3. Optional: the kraken on the atlas chart (a marker at each `krakenAt` cell — the cave-marker idiom);
   a fold-up "first encounter" beat (a hint when the boat first comes near); the C variant (no plate) if
   the seam bothers him live.

## Findings (rolling)

- `waves.js` is boat-centric (bands around the hull) — no sea-prop infra exists; the kraken would be the
  first object on the water beyond the boat and its wake.
- The owner's `glow` material is the 2nd material in the GLB (the cave's lantern is the same situation) —
  the loader swap is the expected, documented behaviour.
