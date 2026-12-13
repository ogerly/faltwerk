# Faltwerk — design

A fork of [xikhar/papertrails](https://github.com/xikhar/papertrails) (MIT): a Three.js "pop-up book" where a paper traveller walks across an endless page and the scenery folds up around him. Faltwerk swaps two parts and keeps the rest.

```
                      upstream, kept as is                          faltwerk, new or changed
 ┌───────────────────────────────────────────────┐   ┌──────────────────────────────────────────────┐
 │ render/  renderer, materials (paper look),     │   │ player/boat.js     the paper sailboat         │
 │          post (AO, tilt-shift, grain), lights, │   │ player/sailing.js  sailing maths (pure)       │
 │          day/night                             │   │ player/helm.js     A/D rudder, W/S sail steps │
 │ world/   world.js (tiles rise/fold, collision),│   │ world/seagen.js    island field + cells       │
 │          book.js (the printed page), fold.js   │   │ core/config/sea.js every sea tunable          │
 │ life/    birds, weather, ducks, animals        │   │ render/water.js    + 'sea' water kind (7)     │
 │ game/    lanterns, scraps, Tab map, progress   │   │ world/book.js      + island-field texture     │
 │ audio/   synthesised paper sounds + music      │   │ world/world.js     + sea cells, isSea         │
 │ camera/  follow camera, views                  │   │ main.js            picks boat + sea (?walk=1  │
 └───────────────────────────────────────────────┘   │                    brings the walker back)     │
                                                      └──────────────────────────────────────────────┘
```

## 1. The boat (`src/player/boat.js`)
- **Same interface as the traveller**, so nothing else had to change: `group` (named `traveller-root` so the water mirror finds it), `position`, `velocity`, `moveDir`, `speed`, `update(dt, input)`, `teleport`, `canStand / canPass / groundAt`, and `'step'` events (one bow splash every 0.8 units, surface `water`, which plays upstream's water footstep sound).
- **Built in code from paper** with `materials.paper()`, so it gets the same fibre, lighting and post look as the painted cards: a folded hull with raised bow and stern tips, a red printed band, a crease down the floor, a mast, a boom, a triangular sail (a 6×9 grid whose vertices move every frame: it bellies with the wind and flutters when luffing), and a red pennant at the masthead.
- **The traveller sits at the stern**: the upstream `traveller.glb` with his legs folded forward and one arm on the tiller. His lantern still lights up at night.
- **Layers**: `group` (position, heading) → `rig` (bob, pitch, roll, heel) → meshes. The swell moves only the rig, so the camera and the gameplay read a steady position.
- **Collision**: 8 probe points around the hull must all be on water (`world.isSea`). A step that would put fewer points on water is refused, then it tries sliding along x or z; a turn that would swing the bow onto land is refused. Rule: never make a bad spot worse, so the boat can always get out.

## 2. Sailing (`src/player/sailing.js`, pure functions, tested by `scripts/test-sailing.mjs`)
- **Wind** = a function of time and seed: the direction swings ±110° over 5 minutes plus ±35° over 83 s, and the strength gusts ±18 %.
- **Point of sail** `f(rel)`, where `rel` is the angle between the bow and where the wind blows to: a smooth curve through run 0.75, beam reach 1.0 and dead upwind 0.35 (D6: upwind is slow, never stopped; `noGo: true` makes it realistic).
- **Speed** eases toward `maxSpeed × sail step × wind strength × f(rel)`: quick to build (1.4 s), slow to coast (2.6 s).
- **Rudder**: the A/D keys move it, and it centres itself on release. Turn rate = rudder × 1.35 rad/s × min(1, speed / 0.9), with a small floor so a stopped boat can still turn away from a shore.
- **Sail steps** (W/S): furled 0 / half 0.55 / full 1.

## 3. The sea world (`src/world/seagen.js`)
- **Island field** `field(x, z)`: three octaves of seeded value noise (size 15 units) minus a threshold, divided by its gradient, so the value is roughly the **distance to the water line in world units** (negative = sea). It is shaped at the start: open water within 5 units and one island 8 units up-screen.
- **Cells** (same record as the WFC: `{x, z, tileId, model, rot, sockets, tags, biome}`):
  - field > 0.42 everywhere in the cell → an **island tile** from upstream's set, folding up as usual. All-grass tiles, plus one-lane tiles turned so the lane faces the beach. Weighted by upstream WFC weights × biome. No twin side by side.
  - otherwise → the **`sea` tile**: the meadow's printed base with no props.
- **API** = the WFC's (`seed, get, peek, ensureRegion, size, stats, chunkSize, chunkInfo`) + `field`, `isSea`, `isLandCell`. `main.js` passes it to the world in place of `createWFC`.

## 4. Drawing the sea (`src/world/book.js`, `src/render/water.js`)
- `book.js` keeps a **32×32-cell torus** of per-cell data. Faltwerk adds a second torus texture with **16×16 half-float samples per cell** of the island field, filled as each cell comes onto the page.
- `water.js` has a new **water kind 7 (sea)**. Its mask comes from that field instead of the baked tile print, mapped so 0.5 = water line, 1 = 0.2 units offshore, 0 = top of the beach. Everything upstream draws for ponds then works on the sea: stepped depth bands (deeper = further from land), cream ripple dashes, spreading rings, the light net, the darker waterline, the cream cut rim and sand band. New for the sea: no lily pads, deep water pulled toward blue, and twinkling surf foam that breathes along the beach.
- `world.js classify()`: a sea cell is water where field < 0, else grass. `isSea` = field < −0.04.

## 5. The paper-theatre sea (`src/render/waves.js`, decision D3)
Three instanced sets of paper built in code, about 3 draw calls in all:
- **Wave strips**: scalloped cards with three crests, darker at the foot, lighter at the crest, with a cream rim behind. They stand on a **world lattice** (rows 1.05 apart, staggered, 55 % of points used), so they don't slide along with the boat. Within 7.5 units of the boat they **fold up** about a hinge at their foot, like the tiles. Alternate rows **slide sideways** in opposite directions (a stage wave machine) with the wind's strength. A strip stays down if either end is near a shore, or if it is within 0.75 of the boat. They always face the camera's yaw.
- **Wake**: every 0.22 units sailed, two cream lens marks drop behind the stern. They drift apart (a V), grow longer and thinner, and are gone after 2.2 s.
- **Wind streaks**: 4 long thin cream curls drift downwind above the water (they cast no shadow, which read as a scratch).

## 6. Game pieces at sea
- **Lighthouses** (`src/game/lighthouses.js`, D13): at most one per 7 × 7-cell region, on a beach of a coast cell with open water within 1.3. A paper tower built in code (5 red/cream bands, gallery, lamp room, red cap, door, rock). It folds up within 9 units, and sailing within 1.9 lights it for good (`progress.light`, the lantern chime, a flash). At night a slow additive beam sweeps round.
- **Keepsakes** (`src/game/scraps.js`, D12): upstream's pieces, placed on open water at sea; pick radius 0.6.
- **Lamps** (`src/game/lanterns.js`): catch radius 1.6 at sea (I17).
- **Chart** (`src/game/atlasmap.js`, D14/D15): sea cells are painted from the island field; at sea the 3 × 3 cells around the boat count as explored.

## 7. Smooth frames: the quality governor (`src/render/governor.js`, D17)
- **Ladder** (`sea.perf.ladder`): high@2× → high@1.5× → med@1.25× → med@1× → low@1× → low@0.75×. Pixel density changes first (no recompile); then upstream's presets (`renderer / lights / post / materials.setQuality`).
- **Measuring**: every rendered frame feeds the governor. A verdict comes from the **median of a 1.2 s window**; windows restart after a change (0.6 s settle), after a stall over 250 ms, and while the tab is hidden.
- **Stepping**: median > 19 ms → one rung down; > 33 ms → two. Never up within a session.
- **Memory**: the rung is saved in localStorage (`faltwerk:rung:v1`). The next visit boots one rung better (including the boot-time quality: bake size, anisotropy) and settles again.
- **Shaders**: after every step, `renderer.compile(scene, camera)` compiles everything in the scene at once, out of sight.
- **Sea shader trim**: in `pageColor()` the island field is sampled **before** the ground print; pixels of a sea cell with field < −0.6 (`gDeepSea`) skip the ground print. Sea water also skips the lily-pad maths and the twin-layer fetch.

## 8. The loading page (`index.html`, D18 / D19)
- **Inline** in `index.html`, so it shows before the 1 MB game script arrives: a torn cream paper card on the dark table.
- **Motion**: a little man in a straw hat rows a paper boat along a dotted route toward a lighthouse, over two layers of paper waves. Oars stroke (catch, pull, lift, return), the boat bobs, wake marks fade behind.
- **Every moving part is an HTML layer with a CSS transform animation**, so the compositor keeps it moving while JavaScript is busy. Measured: 68 different frames during a 3 s freeze.
- **Progress** (`window.__boot`, an inline script):
  - 0–80 %: downloads. A `PerformanceObserver` sums `decodedBodySize` of finished `/models/` and `/textures/` files, against a total that the Vite plugin in `vite.config.js` writes into the page (the sizes of `public/models` + `public/textures`, 19.7 MB). Between files the boat creeps on slowly.
  - 88 %: `stage('world')` after the assets ("folding the islands").
  - 96 %: `stage('calibrate')` after the first frame ("launching the boat").
  - `done()` once the governor has had one good window (at most 4.5 s on a first visit, 1.6 s later). The lighthouse lights and the card fades.
- **Never a silent freeze**:
  - after 15 s with no new file: "slow seas, still rowing";
  - `boot()` error: "the boat ran aground" + a **try again** button;
  - no WebGL2: says so;
  - no `done()` after 90 s: the same button.
- **Honest calibration**: 97 % opaque (D19).

## 9. Still upstream behaviour
Sound (I16), ambient life per biome (leaves drift and float, birds read as gulls), the camera (north-up, D7), touch input (I14).

## 10. Board & disembark — the L key (D20, 2026-12-10)
- **One key, two directions:** L toggles boat ⇄ walker when the other side is in reach (`sea.embark.radius`, 3 units). Disembark needs walkable ground within reach (the nearest point the walker's body fits at — ring search); board needs the boat within reach. Out of reach: a brief hint, state unchanged.
- **The boat moors where it is.** The sitter (a **clone** of the walker's GLB — the walker keeps the original upstream model, so each side owns its own pose) is hidden while the figure is ashore, so the boat reads as empty.
- **Player facade** (`src/main.js`): one stable `traveller` object for every system (follow camera, lights, game, animals, state, controls). It delegates to the active player and mirrors `position`/`velocity`/`moveDir` into its own Vectors each frame — references captured at creation keep reading fresh values after a switch.
- **Water mirror** (`render/water.js` looks the hero up by name): only the active player's group is named `traveller-root`; the other is renamed on toggle, so the mirror always reflects the active hero.
- **Input:** on foot — upstream click-to-walk A* + WASD (the `clickToWalk` gate is switched at runtime via `controls.setClickToWalk`); afloat — the helm. The walker's `canPass` (clearance ≥ body radius) is the shore boundary; water stays a wall for the walker (I4).
- `?walk=1` stays the legacy upstream game: no boat, no L.
- Side effect: lamps inside islands (I17) are now reachable on foot.

## 11. The dungeon — a second endless realm (D25, 2026-12-12)
- **Entry (D26, 2026-12-13 — the cave field):** cave entrances are a **property of each land mass** — the cave field (`src/world/cavefield.js`) rolls one cave per land mass (rare: ≈10 % small island → <5 % large landmass, `CONFIG.caves` size bands), each with its **own variant** (stone common / mine rare, `caves.mineChance` 15 %), its **own size step** (`caves.scaleSteps` → tile `cave_<variant>_<step>`, 2×3 = 6 tiles) and **its own dungeon seed** (`dunSeed`). Each entrance is drawn as an upright front card + a flat floor mat (anchors in `cave_entrance.json`); a natural ring of rocks/hills/forest around it, the southern approach kept open. The trigger finds the **nearest cave** to the walker → fade → teleport. **Every cave in the world is a door.**
- **The realm** (`src/world/dungeonworld.js`): streams a ~10-cell window around the walker (despawn ~16), rendered as instanced paper cards from `public/textures/art/dungeon.png` — floors (flat quads), walls (upright, anchored at the cell's SOUTH edge, 192 px = 3 u), props + additive glow billboards; 4 InstancedMeshes, ONE shared Lambert material (the `animals.js` `aRect` idiom). Walkability = clearance to the nearest non-floor cell; the walker contract `isWalkable/heightAt/clearance/surfaceAt` — `traveller.js` + `controls.js` unchanged.
- **The generator** (`src/world/dungeng.js`): the SAME public contract as wfc/seagen (`get/peek/ensureRegion/size/stats/chunkSize:8`), deterministic per (seed, cell), chunk-independent. Room lattice (block 10) + every room block owns exactly one corridor to its east or south neighbour (+ hashed extras) → **one connected network by construction** (the surface road-network principle). Walls derived from floor edges (the `make_map` rule), torch/lamp props, sparse spawns of 6 species, and a guaranteed **EXIT room** at the dungeon origin (banner wall + 2 lit torches + trigger cell) — the only way out, always reachable.
- **Light:** purple ambient + 3 PointLights bound each frame to the nearest LIT torches (flicker at the atlas `flickerHz`) + glow billboards; the traveller's **hand-lantern stays ON** (`dungeon.lanternIntensity/Distance`). No shadow maps (the cards carry baked paper shadows).
- **Creatures** (`src/life/dungeonanimals.js`): the 6 atlas species (skeleton, rat, mouse, bat, snake, spider) roam the rooms — 1 InstancedMesh + depth material, poses from the atlas, bats hover; **no combat** (owner decision).
- **Realm switch** (`src/main.js`): the walker receives a stable **facade world** that delegates to the surface or dungeon (systems that captured the reference keep reading the right world); on transition: fade overlay, teleport, toggle realm groups, swap light rig + background + animal pools, pause day/night, gate the game modal; the boat stays moored where left. **Each cave binds its own dungeon** (`enterDungeon(cave)` → `createDungeonGen({seed: cave.dunSeed})` + `setGen(g)` on the realm and the animals — the shared atlas/instanced meshes keep working); exit = walk the exit-room trigger → back to **that cave's** cell.
- **Config first:** the *below* realm in `src/core/config/dungeon.js` (look, lantern, fog, torches, creature scale/speed/spawn, exit room) + the **cave field** in `src/core/config/caves.js` (D26: where caves are — size bands — + the surface entrance: variant/mine, size steps, dress ring) + the trigger radii in `CONFIG.dungeon`. Tune there, not in module code.
- **Art in code (I3):** `scripts/gen-dungeon-sheet.py` + `scripts/gen-cave-entrance.py` (the owner's PIL generators, deterministic; outputs verified byte/pixel-identical to the owner's vendored copies).
- `?walk=1` unchanged (no cave); D17/D18/D19 boot behaviour untouched (dungeon assets load lazily, compiled behind the fade); deploy per D24 (build + wrangler).
