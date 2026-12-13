# WH-005 — The dungeon realm: the second endless world below the island

status: stable (closed with WP-2026-12-12-FEAT-DUN, 2026-12-13)
captured: 2026-12-12/13 (WP-2026-12-12-FEAT-DUN-dungeon-landscape, closed/)
source: decisions.md (D25), architecture.md §11, src/world/{dungeng,dungeonworld,cave}.js, src/life/dungeonanimals.js, src/core/config/dungeon.js, scripts/test-dungeon.mjs

## What it is

A **second procedural realm** — an endless paper dungeon — entered on foot through a
**cave entrance on the island** (not a URL param). The owner's words (D25): *"die dungeons
sollen wie die anderen karten endlos sein … wichtig es muss die selbe spielengine sein.
die selbe art und weise."*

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
| `src/world/cave.js` | the **cave entrance** (sea-pattern tile, `registerSeaModel` pattern): `findCaveCell` (deterministic land cell near `firstIsland`, ring scan starting SOUTH), `pickCaveVariant(seed)` (stone common / mine rare — `dungeon.caveMineChance 0.15`), `loadCaveArt()`, `registerCaveModel(assets, art, variant)` (BOTH variants join the frozen MODELS table so the sea gen can exclude them; only the SELECTED variant gets a prototype — `world.js` pre-scans `assets.modelIds`). Prototype = meadow clone (keeps the printed base page) + upright front card (its `groundY` line on y=0, bottom edge sinks into the page) + flat floor mat leading south into the tunnel; scale `dungeon.cavePxUnit` (1/320 → the 1056 px card ≈ 3.3 u ≈ 1.65 tiles) | `registerSeaModel` (D10) |
| `src/life/dungeonanimals.js` | the 6 atlas species (skeleton, rat, mouse, bat, snake, spider) with the atlas poses — 1 InstancedMesh + depth material; spawns are a pure function of (seed, cell) from the generator; roving inside rooms, face-flip, bats hover; **NO combat** (owner decision) | `life/animals.js` (the idiom) |
| `src/main.js` (realm switch) | the walker receives a stable **facade world** that delegates to the surface or dungeon (systems that captured the reference keep reading the right world — `traveller.js` + `controls.js` unchanged). On transition: fade overlay, teleport the walker, toggle realm groups, swap light rig + background + animal pools, pause day/night, gate the game modal; the boat stays moored where left. Entry = the walker steps into the cave mouth (`dungeon.caveTriggerRadius`); exit = the exit-room trigger → back to the cave | the D20 player facade |
| dungeon light rig | purple ambient (CONFIG) + 3 PointLights bound each frame to the nearest LIT torches/lamps within reach (flicker = atlas `flickerHz` ± hash phase) + additive `glow_warm` billboards (radius per atlas `lights.radius`); no shadow maps (the cards carry baked paper shadows). **The traveller's hand-lantern STAYS ON in the dungeon** (owner: *"seine lampe die er in der hand hat an hat und um ihn etwas licht wirft"*) — the surface lantern PointLight is kept visible and re-boosted per frame AFTER `lights.update()` (which re-applies the surface values) to `dungeon.lanternIntensity/Distance` | the reference render + the surface `lights.js` |
| `scripts/test-dungeon.mjs` | pure-maths checks (the `test-sailing.mjs` idiom): determinism, chunk-independence, connectivity (BFS from exit reaches distant rooms), exit room, wall rule, density/spawn sparsity, no NaN/undefined, speed, **cave entrance + variant picker (mine rarity 10–20 % band) + dress ring** — **15 checks** | `scripts/test-sailing.mjs` |

## The look (owner-tuned, all in `src/core/config/dungeon.js`)

Tuned with the owner over three iterations (2026-12-12), every value lives in
`CONFIG.dungeon` so it can be re-tuned without code:

- **less dark:** ambient `HemisphereLight` `#8d85bd / #1a1526 @ 0.85` (was 0.5);
  fog `#181325` 18–40 (was 16–34); torch PointLight base `torchLight 3.0` (× atlas intensity).
- **the hand-lantern is his light source below:** `lanternIntensity 2.2` (surface 1.1),
  `lanternDistance 9` (surface 6.5), warm — a proper pool around him.
- **creatures read clearly and move:** `SCALE 2.2` (world size = px/unit × SCALE),
  `spawnChance 0.14`, faster gaits, shorter idles, wider/faster bat circles.
- **the entrance is a landmark in a natural setting:** `caveVariant 'auto'`
  (stone/mine per seed; 'stone'/'mine' to force), `caveMineChance 0.15` (owner: 10–20 %),
  `cavePxUnit 1/320`, `caveDressRadius 2` + `caveDressBoost 6` (rocks/hills/forest/grove
  ring; the southern approach corridor stays open meadow).
- **triggers:** `caveTriggerRadius 1.1`, `caveHintRadius 3.0`, `exitTriggerRadius 1.2`.

## Invariants honoured

- **`?walk=1` stays the unchanged upstream walking game** (invariant 1): the cave lives in
  the SAILING world only — the walk world never sees the dungeon (sailing-gated in `main.js`).
- **D9** (one island field drives picture + collision) untouched; the cave cell is served by
  `seagen` like any other island tile.
- **D17/D18/D19** boot behaviour untouched: dungeon assets load lazily on first entry,
  compiled behind the fade; the loading page still communicates.
- **D24** hosting untouched: deploy = `npm run build` + `npx wrangler deploy` to Worker
  `faltwerk`; live-verified 2026-12-12 (new bundle + cave assets served 200).
- **I3** art in code: both generators live in `scripts/` (their documented home), outputs in
  `public/`; the owner's vendored copies stay canonical (verified identical).

## Verification

`scripts/test-dungeon.mjs` **15/15** + `scripts/test-sailing.mjs` **10/10** +
`npm run build` green (2026-12-12/13). Live: cave on the island, dungeon playable,
creatures roaming, ascent via the exit room — verified by the owner in the browser
(feedback drove look iterations 1–3; more feedback expected — the workpaper's "Next steps").
