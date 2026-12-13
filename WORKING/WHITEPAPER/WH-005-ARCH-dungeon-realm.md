# WH-005 — The dungeon realm: the second endless world below the island

status: stable (updated 2026-12-13, WP-2026-12-13-ARCH-WORLD: the cave FIELD + per-cave dungeon;
same day WP-2026-12-13-FEAT-UI-dungeon-map: the dungeon's own chart page)
captured: 2026-12-12/13 (WP-2026-12-12-FEAT-DUN-dungeon-landscape, closed/; WP-2026-12-13-ARCH-WORLD-unified-worldgen-review)
source: decisions.md (D25), architecture.md §11, src/world/{dungeng,dungeonworld,cave,cavefield}.js, src/life/dungeonanimals.js, src/core/config/{dungeon,caves}.js, scripts/test-dungeon.mjs

## What it is

A **second procedural realm** — an endless paper dungeon — entered on foot through
**cave entrances on the islands** (not a URL param). The owner's words (D25): *"die dungeons
sollen wie die anderen karten endlos sein … wichtig es muss die selbe spielengine sein.
die selbe art und weise."*

**WP-2026-12-13 (owner):** in an endless world a single cave "doesn't make sense" — caves now
appear **randomly, per land mass** (chance RISES with the mass — 2nd-round owner tuning:
≈10 % small island → 25 % medium → 45 % large landmass),
each with its **own size** and **its own dungeon** below. So the dungeon realm is now *many
dungeons*, one per cave, all from the same generator.

**Precedent = the sea (D2/D8):** `seagen.js` replaced `wfc.js` "with the SAME public API …
so world.js, book.js, life, lanterns keep working unchanged." The dungeon follows the same
pattern, so the walker, the camera, the lights and the boot sequence all work in both
realms without modification.

## The pieces

| piece | what it is | pattern source |
|---|---|---|
| `scripts/gen-dungeon-sheet.py` | the owner's art-in-code generator (I3) → `public/textures/art/dungeon.{png,json}` (2048×576 sheet: 7 floors, 10 walls, torches/lamps/glow, 6 animals × poses) + `public/maps/dungeon_demo.json` (vocabulary reference). **The owner's vendored PNG is the canonical asset** (byte-identical verified) | the animals-sheet workflow |
| `scripts/gen-cave-entrance.py` | the owner's cave generator (I3) → `public/textures/art/cave/` (two variants × front card 1056×800 + floor mat 588×428, `cave_entrance.json` anchors). **Pixel-identical** to the owner's vendored copies | the same |
| `src/world/dungeng.js` | the **endless dungeon generator**: SAME public contract as wfc/seagen (`get/peek/ensureRegion/size/stats/chunkSize:8`) + dungeon extras (`isFloor/isExitCell/exitTrigger/exitSpawn`). Deterministic per (seed, cell), chunk-independent, no `Math.random`. Room lattice (block 10) + every room block owns exactly one corridor to its east or south neighbour (+ hashed extras) → **one connected network by construction** (the surface road-network principle). Walls derived from floor edges (the `make_map` rule); torch/lamp props (lit/off + flickerHz); sparse spawns of 6 species; a guaranteed **EXIT room** at the dungeon origin (banner wall + 2 lit torches + trigger cell) — the only way out, always reachable | `world/seagen.js` (API + hash fields) |
| `src/world/dungeonworld.js` | **the dungeon realm**: streams a ~10-cell window around the walker (despawn ~16); renders floors (flat quads, y=0), walls (upright, anchored at the cell's SOUTH edge, 192 px = 3 u), props + additive glow billboards as instanced paper cards from `dungeon.png` — 4 InstancedMeshes, ONE shared Lambert material, per-instance UV rect (the `animals.js` `aRect` idiom). Walkability = clearance to the nearest non-floor cell; implements the walker contract `isWalkable/heightAt(=0)/clearance/surfaceAt` | `life/animals.js` (instanced quads), `world/world.js` (query API) |
| `src/world/cavefield.js` | **the cave field** — where caves are + how many: a cave is a property of each **land mass** (a connected component of `isLandCell`, bounded flood fill + per-mass cache, order-independent). Each mass rolls ONE cave (probability a size band, RISING with the mass — owner 2nd round 2026-12-13: small 10 % → medium 25 % → large 45 %; the 1st round's falling 10/7/4 is superseded); each cave rolls its own entrance cell (an interior cell near the mass centre), a **variant** (stone common / mine rare, `caves.mineChance 0.15`), a **size step** (`caves.scaleSteps`), and **its own dungeon seed** — so every cave opens into its own dungeon. Deterministic from (seed, mass); no `Math.random` | `seagen.js` (`isLandCell` + hash fields), `CONFIG.caves` |
| `src/world/cave.js` | **the cave entrance tiles** (sea-pattern tiles, `registerSeaModel` pattern): every `(variant, step)` combo is a tile — model id `cave_<variant>_<step>` (2 variants × 3 size steps). `loadCaveArt()`, `registerCaveModel(assets, art)` (all combos join the frozen MODELS table so the sea gen can exclude them; each combo gets a prototype — `world.js` pre-scans `assets.modelIds`). Prototype = meadow clone (keeps the printed base page) + upright front card (its `groundY` line on y=0, bottom edge sinks into the page) + flat floor mat leading south into the tunnel; scale `caves.pxUnit` × the step multiplier (1/320 → the 1056 px card ≈ 3.3 u) | `registerSeaModel` (D10) |
| `src/life/dungeonanimals.js` | the 6 atlas species (skeleton, rat, mouse, bat, snake, spider) with the atlas poses — 1 InstancedMesh + depth material; spawns are a pure function of (seed, cell) from the generator; roving inside rooms, face-flip, bats hover; **NO combat** (owner decision) | `life/animals.js` (the idiom) |
| `src/main.js` (realm switch) | the walker receives a stable **facade world** that delegates to the surface or dungeon (systems that captured the reference keep reading the right world — `traveller.js` + `controls.js` unchanged). On transition: fade overlay, teleport the walker, toggle realm groups, swap light rig + background + animal pools, pause day/night, gate the game modal; the boat stays moored where left. Entry = the walker steps into a cave mouth (the **nearest cave from the field**, `dungeon.caveTriggerRadius`); **each cave binds its own dungeon generator** (`dungeon.setGen` + `dunAnimals.setGen`, C2 — a distinct dungeon below) and joins the **visited-caves list** (`progress.visitCave`); exit = the exit-room trigger → back to that cave | the D20 player facade |
| `src/game/dungeonmap.js` | **the dungeon's chart page** (Tab BELOW — "Karten immer über Tab", WP-2026-12-13-FEAT-UI): the same paper-page idiom as `atlasmap.js` (one screen quad after the post chain + two canvas textures, redrawn only on open / view-leave / progress change), read by lantern light always. It charts the CURRENT cave's explored cells (`progress.dungeons[caveId]` — PER CAVE, each cave has its own dungeon coordinate space) + the live generator for floor / wall / doorway / torch / lamp / **the EXIT room flagged ("THE WAY UP")**, the traveller's pin; zoom / pan / fit; Esc / click closes. Realm-gated input: each page owns the Tab in its own realm (the D25 global gate is gone); the generator reference is LIVE (`getGen: () => gen` — `gen` rebinds per cave on entry). `game.modal()` covers both pages. Tunables in `CONFIG.game.dungeonmap` | `src/game/atlasmap.js` (the idiom) |
| dungeon light rig | purple ambient (CONFIG) + 3 PointLights bound each frame to the nearest LIT torches/lamps within reach (flicker = atlas `flickerHz` ± hash phase) + additive `glow_warm` billboards (radius per atlas `lights.radius`); no shadow maps (the cards carry baked paper shadows). **The traveller's hand-lantern STAYS ON in the dungeon** (owner: *"seine lampe die er in der hand hat an hat und um ihn etwas licht wirft"*) — the surface lantern PointLight is kept visible and re-boosted per frame AFTER `lights.update()` (which re-applies the surface values) to `dungeon.lanternIntensity/Distance` | the reference render + the surface `lights.js` |
| `scripts/test-dungeon.mjs` | pure-maths checks (the `test-sailing.mjs` idiom): determinism, chunk-independence, connectivity (BFS from exit reaches distant rooms), exit room, wall rule, density/spawn sparsity, no NaN/undefined, speed, **the cave field (determinism/order-independence, on-land, rarity + mine band, distinct dungeon seeds, model registration, tile serving, dress ring)**, **the progress store (surface/dungeon separation, per-cave dungeon stores, idempotent cave visit + single event, per-cave event scoping, reset)** — **23 checks** | `scripts/test-sailing.mjs` |

## The look (owner-tuned, all in `src/core/config/dungeon.js`)

Tuned with the owner over three iterations (2026-12-12), every value lives in
`CONFIG.dungeon` so it can be re-tuned without code:

- **less dark:** ambient `HemisphereLight` `#8d85bd / #1a1526 @ 0.85` (was 0.5);
  fog `#181325` 18–40 (was 16–34); torch PointLight base `torchLight 3.0` (× atlas intensity).
- **the hand-lantern is his light source below:** `lanternIntensity 2.2` (surface 1.1),
  `lanternDistance 9` (surface 6.5), warm — a proper pool around him.
- **creatures read clearly and move:** `SCALE 2.2` (world size = px/unit × SCALE),
  `spawnChance 0.14`, faster gaits, shorter idles, wider/faster bat circles.
- **the entrance is a landmark in a natural setting** (now in `CONFIG.caves`, the cave's own
  config section — WP-2026-12-13): `variant 'auto'` (stone common / mine rare, `mineChance 0.15`,
  owner: 10–20 %), `pxUnit 1/320` × `scaleSteps [0.85, 1.0, 1.2]` (a random size per cave),
  `dressRadius 2` + `dressBoost 6` (rocks/hills/forest/grove ring; the southern approach corridor
  stays open meadow).
- **triggers (below-realm + surface, still in `CONFIG.dungeon`):** `caveTriggerRadius 1.1`,
  `caveHintRadius 3.0`, `exitTriggerRadius 1.2`.

## Invariants honoured

- **`?walk=1` stays the unchanged upstream walking game** (invariant 1): the cave lives in
  the SAILING world only — the walk world never sees the dungeon (sailing-gated in `main.js`).
- **D9** (one island field drives picture + collision) untouched; the cave cells are served by
  `seagen` like any other island tile.
- **determinism (streaming guarantee):** the cave field derives everything from `(seed, mass)`
  only — order-independent (the test checks two fresh instances + a signature), and each cave's
  dungeon comes from its own `dunSeed` — so "which caves exist" and "what is below them" never
  depends on visit order.
- **D17/D18/D19** boot behaviour untouched: dungeon assets load lazily on first entry,
  compiled behind the fade; the loading page still communicates.
- **D24** hosting untouched: deploy = `npm run build` + `npx wrangler deploy` to Worker
  `faltwerk`; live-verified 2026-12-12 (new bundle + cave assets served 200).
- **I3** art in code: both generators live in `scripts/` (their documented home), outputs in
  `public/`; the owner's vendored copies stay canonical (verified identical).

## Verification

`scripts/test-dungeon.mjs` **23/23** + `scripts/test-sailing.mjs` **10/10** +
`npm run build` green (2026-12-12/13). Live: caves on the islands, each with its own size
and its own dungeon below, creatures roaming, ascent via the exit room — the dungeon look
was verified by the owner in the browser (feedback drove iterations 1–3 on 2026-12-12);
the cave field + per-cave dungeons were deployed 2026-12-13 for the owner's live review
(the new bundle is served; the owner judges the rarity/size/land-mass balance live and
re-tunes `CONFIG.caves` / `CONFIG.sea.world` without code). Same day: the dungeon's own
chart page + the legend rows + the key lists shipped (bundle `index-CszZ6Nyd.js` served,
`?walk=1` unaffected) — the owner reviews E-above / E-below in the browser.
