# WP-2026-12-12-FEAT-DUN-dungeon-landscape

status: closed (2026-12-13, AAMS session end; owner sign-off for this section 2026-12-13 — more feedback expected, see "Next steps")
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: FEAT / SUBTOPIC: DUN
date: 2026-12-12
continued_from: — (new feature; builds on D20 walker + the future vision of WP-2026-12-11-GOV-NAME)

## Request

Owner (Tianyi), after the hosting session (site live on Cloudflare Workers):

> *"bitte ein workpaper anlegen und eine weitere landschaft / Dungon planen und
> umsetzen. hier sind example dateien. WORKING\TOOLS\dungeon"*
> — and: *"vorher alles zwischenspeichern sauber und comitten. dann das neue workpaper."*

Done before this workpaper: working tree clean, all open AAMS artifacts committed,
dungeon example files vendored + pushed (commit `6477cbf`).

**The ask:** plan AND implement a new landscape — a **dungeon** — using the
owner-provided example material in `WORKING/TOOLS/dungeon/`:

| file | what it is |
|---|---|
| `gen-dungeon-sheet.py` | 948-line "art in code" generator (PIL/numpy, I3-compliant): cut-paper look — cream cut rim, drop shadow, paper fibre noise |
| `dungeon.png` | generated sprite sheet 2048×576 (7 floors, 10 walls, torches/lamps/glow, 6 animals × poses) |
| `dungeon.json` | generated atlas in the **same format as `animals.json`** (floors/walls/props/lights/animals; `footY`, `ax`, `unit`, animals face RIGHT) |
| `dungeon_demo.json` | sample map 24×16: 4 rooms + corridors, floor/wall palette indices, `walkable` string, props (torch/lamp lit/off), spawns |
| `1e6837d6-…png` | 3072×2128 reference render — the **target look**: top-down dungeon, warm torch pools in ambient darkness, skeletons/rats/mice, arches, doors, banner, pits, moss |

## RFL Consistency Check

- **Future vision (WP-2026-12-11 rename, LTM 17):** "dungeons/caves (walkable, below
  or inside the islands)" was recorded as vision-only — this session is its first
  concrete step. No conflict.
- **D20 (walker + click-to-walk):** the dungeon is a walking space; the existing
  walker (`player/traveller.js`) + `controls.setClickToWalk` can be reused. The
  dungeon does NOT touch the sailing mode (invariant 1: `?walk=1` stays the
  unchanged upstream game; the sea game stays intact).
- **I3 (no asset pipeline / art in code):** the owner's generator is PIL code that
  writes PNG+JSON — exactly the project policy. We run it, we do not hand-paint.
- **animals.json convention:** the dungeon animals follow the same rect/footY/ax/unit
  contract and face RIGHT — the `life/animals.js` system is a strong reuse candidate.
- **D24 (no GitHub Pages):** untouched; deploy stays build + wrangler to the Worker.
- **Governor / loading / boot invariants (D17/D18/D19):** the new mode must boot
  behind the loading page like the others (precompile, calibrate).
- **Keep-list:** upstream credits, closed workpapers, LTM — untouched.

## Plan (revised phases, each ends with a green gate)

### P0 — art into the repo
- Move the generator to its documented home `scripts/gen-dungeon-sheet.py`
  (its `ROOT` is `dirname(__file__)/..`; the header says run it as
  `python3 scripts/gen-dungeon-sheet.py`). `WORKING/TOOLS/dungeon/` keeps the
  reference render + vendored outputs as documentation.
- Run it (PIL+numpy): writes `public/textures/art/{dungeon.png,dungeon.json}`,
  `public/maps/dungeon_demo.json`, preview `docs/shots/2026-12-12-dungeon-preview.png`.
- Verify determinism vs the vendored files (same seed ⇒ same bytes).
- **Gate:** outputs present + identical to the owner's vendored sheet; preview
  matches the reference render.

### P1 — the infinite dungeon generator (`src/world/dungeng.js`)
- Pure JS, no three.js. Same public contract as `wfc.js`/`seagen.js`:
  `get/peek/ensureRegion/size/stats/chunkSize(8)`; cell =
  `{x, z, floor, wall, prop, spawn, exit}`.
- Structure: room lattice (coarse blocks, hashed room centers + radii) and a
  corridor network — **every room block owns exactly one corridor to its east or
  south room neighbour** (+ hashed extras) ⇒ one connected network over all
  blocks (the surface road-network principle). Corridors = deterministic L-shape
  (midpoint turn), width 1–2.
- Walls: for each non-floor cell, the exact `make_map` rule (south neighbour
  walkable → front a–d / banner; east/west → side a/b; north/diagonal → corner;
  arch/door at corridor mouths by hash).
- Props (torch/lamp, lit/off + frame parity), spawns (6 species, sparse),
  floor palette (room-dominant + corridor bias, per-cell jitter).
- **Exit room** at the dungeon origin (guaranteed floor + banner wall + 2 lit
  torches + trigger cell) — the only way out, always reachable (network
  connected).
- Tunables in `src/core/config/dungeon.js`.
- **Gate:** `scripts/test-dungeon.mjs` green: determinism, chunk-independence,
  connectivity (BFS from exit reaches a sample of distant rooms), exit room,
  wall rule, sparsity, invariants (floor XOR wall per cell).

### P2 — the dungeon realm + cave entrance
- `src/world/dungeonworld.js`: stream a window around the walker (reveal ~10
  cells / despawn ~16); instanced paper cards from `dungeon.png` — floors (flat
  quads, y=0), walls (upright quads anchored at the cell's SOUTH edge,
  192 px = 3 u tall, painter's order by row), props (mounted cards + additive
  glow billboards, `glow_warm`), all sharing ONE Lambert material
  (animals.js aRect idiom, 1 draw call per class).
- Walker contract: `isWalkable/heightAt(=0)/clearance/surfaceAt` +
  `update(dt,p,dir)`; clearance = distance to nearest non-floor cell
  (walker body radius).
- **Cave mouth** in the sailing world (registerSeaModel pattern): the sea gen
  places a `cave_entrance` cell at a deterministic land spot near
  `firstIsland`; drawn as the wall_arch card + a dark mouth quad (a paper
  cliff with a black opening). `?walk=1` world: NO cave (invariant 1).
- **Realm switch** in `main.js` (+ small `src/game/realm.js`): walker receives
  a stable **facade world** that delegates to surface or dungeon (traveller.js
  + controls.js unchanged — raycast-to-y=0 + canPass keep working); on
  transition: fade overlay, teleport walker, toggle realm groups, swap light
  rig + background, swap animal pools, pause day/night, gate the game modal;
  the boat stays moored where left. Exit: walk the exit-room trigger → back to
  the cave.
- **Gate:** build green; `test-sailing.mjs` still green; headless boot of
  sailing + `?walk=1` unchanged; cave present at the island; realm switch
  logic covered by pure checks; full feel verified in the owner's browser.

### P3 — torch light + dungeon creatures
- Light rig: purple ambient (0.40, 0.38, 0.52, the reference preview) +
  3 PointLights bound each frame to the nearest LIT torches/lamps within reach
  (flicker = atlas `flickerHz` ± hash phase) + the additive glow billboards
  (radius per atlas `lights.radius`); no shadow maps (the cards carry baked
  paper shadows).
- **The traveller's hand-lantern stays ON in the dungeon** (owner, iteration 1):
  the surface lantern PointLight is kept visible below and re-boosted per frame
  (`CONFIG.dungeon.lanternIntensity/Distance`) — the walker's own pool of light
  around him. All look values live in `CONFIG.dungeon` for owner tuning.
- `src/life/dungeonanimals.js`: the 6 species (skeleton, rat, mouse, bat,
  snake, spider) with the atlas poses (walk/idle/fly/coil), 1 InstancedMesh +
  depth material (animals.js idiom, 2 draw calls); spawns = pure function of
  (seed, cell) from the generator; roving inside rooms, face-flip, bats hover;
  NO combat (owner decision).
- **Gate:** the owner's browser check vs the reference render: warm pools, dark
  corners, flicker, creatures alive; perf OK (governor unaffected).

### P4 — polish, tests, docs, deploy, close
- full check suite (sailing + new dungeon checks), build, deploy to the Worker
  (build + `npx wrangler deploy`), live verification (the cave at the island,
  dungeon playable at `https://faltwerk.onlinedemo44.workers.dev/`).
- docs: decisions (D25), WH-001 (dungeon section), README (one line),
  WALKTHROUGH.zh (new section), LTM entry, diary, close this workpaper.

## Owner's decisions (2026-12-12, after the plan was presented)

1. **Entry = cave entrance IN the world** — not a URL param. The player finds a
   cave mouth on the island, disembarks (L), walks in, and explores on foot.
2. **Creatures = ambient / roving, no combat** (recommended option).
3. **Maps = ENDLESS, like the other maps**: "die dungeons sollen wie die anderen
   karten endlos sein. du kannst extras generieren, aber wichtig es muss die selbe
   spielengine sein. die selbe art und weise." → the dungeon is a procedural,
   infinite world built with the SAME engine patterns (chunk contract, seeded
   hash fields, instanced paper cards) as the surface, not a single static 24×16
   demo map. The provided `dungeon_demo.json` stays the vocabulary/format reference
   (and its generator the art source), not the playable map.

## Architecture (revised per the owner's decisions)

**Precedent:** the sea was added exactly this way — `world/seagen.js` "replaces
wfc.js with the SAME public API … so world.js, book.js, life, lanterns and the
atlas map keep working unchanged" + `registerSeaModel` joins a new tile to the
frozen MODELS table. The dungeon follows the same pattern:

| piece | what it is | pattern source |
|---|---|---|
| `scripts/gen-dungeon-sheet.py` | owner's art-in-code generator (moved to `scripts/`, its documented home; I3 ✓) → `public/textures/art/dungeon.{png,json}` + `public/maps/dungeon_demo.json` + preview shot | the animals-sheet workflow |
| `src/world/dungeng.js` | **infinite dungeon generator**: same public contract as wfc/seagen (`get/peek/ensureRegion/size/stats/chunkSize:8`), deterministic per (seed, cell), chunk-independent. Room lattice + corridor network (every room block owns one corridor to its east or south neighbour + extras → ONE connected network, the surface road-network principle), walls derived from floor edges (exact rule of `make_map`), torch/lamp props, sparse animal spawns, guaranteed EXIT room at the dungeon origin | `world/seagen.js` (API + hash fields) |
| `src/world/dungeonworld.js` | **the dungeon realm**: streams a window around the walker; renders floors / walls / props / creatures as instanced paper cards from `dungeon.png` (4 InstancedMeshes, one shared Lambert material, per-instance UV rect `aRect` — the animals.js idiom); walkability = clearance to nearest non-floor cell (the walker contract `isWalkable/heightAt/clearance/surfaceAt`); TILE_SIZE = 2 = atlas `tileWorld` | `life/animals.js` (instanced quads + aRect), `world/world.js` (query API) |
| cave mouth + realm switch | surface: a `cave_entrance` tile (registerSeaModel pattern) placed at a deterministic land cell near `firstIsland`; drawn as a paper arch (wall_arch card) + dark mouth. Walker gets a **realm-facade world** (stable object delegating to the current realm) so `traveller.js`/`controls.js` (raycast to y=0 + canPass) work UNCHANGED in both realms. Transition: fade → teleport → toggle realm groups, light rig, background, animal pools; boat stays moored; day/night paused; game modal gated. Exit = the exit room (banner wall + 2 lit torches + trigger cell) | main.js board/disembark (D20) |
| dungeon light rig | purple ambient (0.40, 0.38, 0.52 — the reference preview) + 3 PointLights bound to the nearest LIT torches (flicker at the atlas `flickerHz`) + additive glow billboards (glow_warm) | the reference render `1e6837d6-…png` |
| `scripts/test-dungeon.mjs` | pure-maths checks (the `test-sailing.mjs` idiom): determinism, chunk-independence (same cell from two orders), exit room, connectivity (BFS from exit reaches neighbouring rooms), wall-derivation rule, spawn sparsity, no floor/wall overlap | `scripts/test-sailing.mjs` |

**Invariants honoured:** `?walk=1` stays the unchanged upstream game (invariant 1 —
the cave lives in the SAILING world only); sailing untouched; D17/D18/D19 boot
behaviour untouched (dungeon assets load lazily on first entry, compiled behind
the fade); D24 hosting untouched (deploy = build + wrangler).

## Execution log

- 2026-12-12: workpaper opened (request + RFL + plan). Precondition met: tree clean,
  examples committed `6477cbf`, live site healthy (owner: "geht ok").
- 2026-12-12: owner's three decisions recorded (cave entrance in the world; ambient
  creatures; ENDLESS dungeon with the SAME engine). Plan revised: the dungeon becomes
  a second procedural realm (infinite, chunk-contract generator, instanced paper
  cards, cave mouth on the island) instead of a `?dungeon=1` static-map mode.
  Architecture table + revised phases P0–P4 recorded.
- 2026-12-12 (P0): generator moved to its documented home `scripts/gen-dungeon-sheet.py`
  (its `ROOT = dirname(__file__)/..` + header both assume `scripts/`). Ran it
  (PIL 12.2.0 / numpy 2.5.0): `public/textures/art/dungeon.{png,json}` (sheet
  2048×576, 7 floors, 10 walls, 7 props, 6 animals), `public/maps/dungeon_demo.json`,
  preview `docs/shots/2026-12-12-dungeon-preview.png`. **Gate note:** dungeon.json +
  dungeon_demo.json are BYTE-IDENTICAL to the owner's vendored copies; the
  REGENERATED PNG differs from the owner's in 1927 px, all in the side-wall moss
  drips (cols 1289–1474; 0.16% of the sheet) — their PNG was evidently made by an
  earlier draft of the script (all UV rects identical either way). **Decision:** the
  OWNER'S VENDED PNG is the canonical asset (copied into `public/textures/art/`) so
  the game matches the approved reference look exactly; the script stays in
  `scripts/` as the generator (I3) and can be re-run for new variants.
- 2026-12-12 (P0 done): all atlas rects verified inside the sheet; P0 gate green.
- 2026-12-12 (P1 done, commit `cdee7cd`): `src/world/dungeng.js` — the endless
  dungeon generator with the SAME public contract as wfc/seagen (`get/peek/
  ensureRegion/size/stats/chunkSize:8` + dungeon extras `isFloor/isExitCell/
  exitTrigger/exitSpawn/corrE/corrS/parentOf/roomOf`); deterministic (no
  Math.random), chunk-independent. Room lattice (block 10) + parent-corridor
  chain ⇒ one connected network by construction; exit room at the origin
  (banner [4,0], trigger [4,3], spawn [4,5], two lit torches [3,0]/[5,0]).
  `src/core/config/dungeon.js` (registered in `config.js`) + `scripts/test-
  dungeon.mjs`: **11/11 checks green**, `test-sailing.mjs` still 10/10.
- 2026-12-12 (P2 + P3, in this session): the dungeon realm + cave mouth +
  ambient creatures. New files:
  - `src/world/cave.js` — the `cave_entrance` tile. **Sea pattern** (registerSeaModel):
    joins MODELS + the assets' prototype map as a **meadow clone** (keeps the
    printed `base` plane — the page the tile stands on) + a paper arch (the
    sheet's `wall_arch` card) + side cards + a dark mouth pool (the trigger
    zone). `findCaveCell`: deterministic ring search on the sea gen's land
    field near `firstIsland` (world→cell conversion, 4-neighbour land check,
    start cell kept clear). One art source for cave + dungeon.
  - `src/world/dungeonworld.js` — the dungeon realm. Streams a 10-cell window
    around the walker from `dungeng.js`; 4 InstancedMeshes (floor/wall/prop/
    glow) + one shared Lambert material, per-instance UV rect `aRect`
    (animals.js idiom) = 4 draw calls. Floors flat at y=0; walls anchored at
    the cell's south edge (make_map), 192 px = 3 u tall; props hang from their
    TOP edge (the sheet convention — verified against a crop composite), 3 u
    tall wall top; glow = additive `glow_warm` billboards (radius × 2, the
    reference render's warm pools). Light rig: dim purple hemisphere ambient
    (the reference's unlit dark) + 3 PointLights bound to the nearest LIT
    props (intensity/decay scaled like the surface lantern, CONFIG.render.
    lantern; flicker at atlas `flickerHz` + hash phase). Walker contract:
    `isWalkable/heightAt(=0)/clearance/surfaceAt('path')` — clearance =
    distance to the nearest non-floor cell boundary (verified against
    traveller.js's circle-vs-clearance physics). No shadow maps (baked paper
    shadows); precompile behind the fade fills the window FIRST so the first
    visible frame has no program compile.
  - `src/life/dungeonanimals.js` — the 6 species (skeleton, rat, mouse, bat,
    snake, spider), ONE InstancedMesh + depth material (2 draw calls), pose
    records from the atlas (`px/unit` world sizes, `ax` anchor, `footY` feet
    margin — the animals.js idiom, SCALE 1.5). Spawns = the generator's pure
    (seed, cell) records; a 24-slot pool serves the 6-cell window (pop-in
    spring = the surface animals' scale spring; release at the window edge).
    Ambient only (owner: no combat): idle → short walks inside the room
    (floor-checked, step-back on walls), face-flip paper squash, bats hover in
    a slow circle. No Math.random (hash2f everywhere).
  - `src/world/seagen.js` — the cave cell: `findCaveCell` at a deterministic
    land spot near `firstIsland`; `make()` serves it as the `cave_entrance`
    tile (excluded from the sea's tile pool + random picks).
  - `src/main.js` — the realm system: `realmWorld` facade (stable object,
    delegates to the active realm → traveller.js/controls.js UNTOUCHED);
    `enterDungeon/leaveDungeon` (fade → facade switch → teleport → precompile
    → snap → fade); `applyLook` swaps background/fog/light rig + realm groups;
    `setSurfaceVisible` hides the surface (world, **book + table** — found:
    the page is NOT a child of world.group), boat, waves, life, animals;
    the surface FREEZES while below (world/life/animals/game/daynight not
    updated); Tab/E chart gated (capture listener, registered BEFORE atlasmap
    so stopImmediatePropagation wins); **board blocked in the dungeon**
    (found: distance check across realms would let the player board the moored
    boat from below — now: "the boat stays above"); trigger: cave pool
    (radius 1.1, hint at 3.0) → descend; banner trigger cell (radius 1.2) →
    back to the cave. `?walk=1`: `sailing=false` ⇒ none of this exists
    (invariant 1 verified: createSeaGen is never called).
  - `scripts/test-dungeon.mjs` — +2 checks: cave cell deterministic/on land/served
    as the cave tile (4 seeds); cave MODELS registration idempotent. **13/13
    green; test-sailing.mjs 10/10 green; build green (70 modules).**
- 2026-12-12 (P2+P3 gates): build + both check suites green; `?walk=1`
  invariant structurally intact (sailing-gated); cave + realm + creatures
  code-complete. **Remaining gate (owner): the feel check in the browser** —
  cave on the island, descent, dungeon look vs the reference render, creatures
  alive, ascent via the banner. P4 (docs D25/WH-001/README/WALKTHROUGH.zh/LTM/
  diary + deploy) follows after the owner's sign-off.
- 2026-12-12 (owner, first preview check @ local preview):
  > *"für den anfang ganz ok. aber es läuft noch nicht wirklich was rum. und so
  > ist es auch sehr dunkel. sinn macht es das er seine lampe die er in der hand
  > hat an hat und um ihn etwas licht wirft. bitte was workpaper dahingegengend
  > erweitern. ansonsten erstmal ok. es gibt weiteres."*
  → three concrete asks + "more feedback to come" (workpaper stays open):
  1. **More life in the rooms** — creatures should actually be seen moving.
  2. **Less dark** — the dungeon is too dark overall.
  3. **The traveller's hand-lantern stays ON in the dungeon** and throws a
     pool of light around him (his own light source below).
- 2026-12-12 (iteration 1, addressing the three asks — all in `CONFIG.dungeon`
  so the owner can re-tune without code):
  - **Hand-lantern (ask 3):** `applyLook(dungeon=true)` now keeps
    `lights.lantern.visible = true` (previously hidden) — `lights.update()`
    already keeps it glued to the walker's lantern prop every frame. Per-frame
    boost AFTER `lights.update` (which re-applies the surface values):
    `lanternIntensity: 2.2` (surface 1.1), `lanternDistance: 9` (surface 6.5),
    warm `#ffc45a` — a proper pool around him. The surface lantern rig is
    UNTOUCHED (same light object, values re-boosted only while realm=dungeon).
  - **Less dark (ask 2):** ambient `HemisphereLight` now from CONFIG
    (`ambientSky '#8d85bd' / ambientGround '#1a1526' / ambientIntensity 0.85`,
    was `#6f68a0/#14101e/0.5`); fog from CONFIG (`'#181325', 18..40`, was
    `0x14101c, 16..34`); torch/lamp PointLight base `torchLight: 3.0`
    (× atlas intensity, was 2.4) → the warm pools read stronger.
  - **More life (ask 1):** `spawnChance 0.10 → 0.14` (more creatures in the
    window); `SCALE 1.5 → 2.2` (world size = px/unit*SCALE — the little lives
    now read clearly against 2u tiles, closer to the reference render);
    livelier gait — faster walks (rat 1.5, mouse 1.05, snake 0.7, spider 0.9,
    skeleton 0.8), quicker re-departures (idle 0.5–1.7 s, was 0.8–3.0 s),
    longer strides (up to 4 u, was 3 u), bats circle faster and wider
    (r 1.6, 0.55 rad/s) at a higher lift.
  - Gates after iteration: build green, test-dungeon 13/13, test-sailing 10/10,
    preview serves the new bundle. **Owner re-check pending (more feedback
    coming per the owner).**
- 2026-12-12 (owner, iteration 2):
  > *"die höhle müssen wir stylisch umbauen. ich versuche neue bilder dafür es
  > ist sehr eckig … schau mal hier das sind bessere eingänge, zwei varianten"*
  → the first cave arch (cut from the dungeon sheet) is too blocky. The owner
  supplied a NEW art-in-code generator + two stylised entrance variants in
  `WORKING/TOOLS/dungeon/`:
  - `gen-cave-entrance.py` — the generator (imports the dungeon-sheet helpers,
    I3-compliant). Documented home `scripts/`, writes `public/textures/art/cave/`.
  - **`stone`** — a mossy rock mound with a carved arch, sun emblem, two torches,
    vines, a layered dark tunnel.
  - **`mine`** — a timber shaft in red rock: hanging lantern, rails, ore cart,
    skull sign, pickaxe, crystals.
  - Each variant = an upright **front card** (1056×800, cut-out silhouette,
    `groundY` anchor) + a flat **floor mat** (588×428) whose dark top end meets
    the card's foot. `cave_entrance.json` carries the anchors.
  - Preview `2026-12-12-cave-entrance-preview.png` shows both on game sand.
- 2026-12-12 (iteration 2 implemented — the cave rebuilt on the new art):
  - Generator moved to its documented home `scripts/gen-cave-entrance.py` and
    RUN (I3): wrote `public/textures/art/cave/{4 PNGs + cave_entrance.json}` +
    preview `docs/shots/2026-12-12-cave-entrance-preview.png`. **Outputs verified
    PIXEL-IDENTICAL to the owner's vendored copies** (0 px diff, JSON equal) —
    the generator is deterministic, the owner's art is canonical.
  - `src/world/cave.js` REWRITTEN around the new art (replaces the dungeon-sheet
    arch): `CAVE_VARIANTS = ['stone','mine']`, `caveModel(v) = 'cave_' + v`;
    `findCaveCell` now starts its ring scan SOUTH (the cave faces the approach /
    camera side); `pickCaveVariant(seed)` is deterministic per seed
    (`CONFIG.dungeon.caveVariant` forces 'stone'/'mine', default 'auto');
    `loadCaveArt()` loads the JSON + 4 PNGs behind the loading page (D18).
    `registerCaveModel(assets, art, variant)` (the sea pattern) joins BOTH
    variants into the frozen MODELS table (so the sea generator can exclude them)
    but gives a prototype to only the SELECTED variant (world.js pre-scans
    `assets.modelIds` — one unused variant would just cost batch capacity).
    The prototype = a meadow clone (keeps the printed base page) + the upright
    front card (its `groundY` line on y=0, bottom edge sinks into the page) +
    the flat floor mat leading south into the tunnel. Scale = `cavePxUnit: 1/320`
    (the 1056 px card ≈ 3.3 u wide ≈ 1.65 tiles — a proper landmark, the 0.6 u
    traveller reads small against it).
  - `src/world/seagen.js`: the cave cell now serves the world's variant
    (`tileId/model = caveModel(caveVariant)`), both variants excluded from the
    sea tile pool, `caveVariant` exposed on the gen API.
  - `src/main.js`: loads the cave art + registers the selected variant (sea
    pattern, before `registerSeaModel` + `createSeaGen`), so the walker / realm
    switch / triggers are UNCHANGED (the cave mouth is still one land cell near
    the first island; the descent trigger + hint radii stay as tuned in iteration 1).
  - `src/core/config/dungeon.js`: + `caveVariant` ('auto'|'stone'|'mine') +
    `cavePxUnit` (1/320) — both owner-tunable without code.
  - `scripts/test-dungeon.mjs`: cave checks updated for the two variants + a new
    "variant picker" check (deterministic per seed, both variants occur across
    seeds, forced variant wins). **14/14 green; test-sailing 10/10 green; build
    green; all 5 cave assets served 200; preview on the new bundle.**
  - **Owner re-check pending:** which variant the world rolled (stone vs mine),
    the scale / stance of the entrance, and that it reads as a proper door into
    the dungeon (not a blocky arch).
- 2026-12-12 (owner, iteration 3):
  > *"das eine mine auftaucht sollte selten sein. nicht imemr und auf jeder insel.
  > 10 - 20% es sollten auch vermert felsen, steine oder wald und den eingang
  > in einen dungon geben"*
  → two asks:
  1. **The mine shaft is the RARE entrance** (10–20 % of worlds, not the 50/50
     roll; stone stays the common door).
  2. **Natural setting around the entrance** — scattered rocks / stones /
     forest so the entrance reads as grown into the landscape, not a card on
     plain meadow.
- 2026-12-12 (iteration 3 implemented):
  - `pickCaveVariant` now rolls the mine with `caveMineChance` (default
    **0.15**, inside the owner's 10–20 % band) — deterministic per seed
    (`hash2(seed,101,202)/2^32`); `caveVariant: 'stone'|'mine'` still forces one.
  - **Dressing ring:** `seagen.js` boosts the weights of `rocks/hills/forest/grove`
    in the cells within `caveDressRadius` (2, Chebyshev) of the cave cell
    (`caveDressBoost` 6×) — the entrance sits in a varied natural cluster.
    The **southern approach corridor** (the two cells directly in front of the
    entrance) is excluded from the boost, so the way INTO the dark stays open
    meadow/page. All three values live in `CONFIG.dungeon` (owner-tunable).
  - `scripts/test-dungeon.mjs`: the picker check now asserts the RARITY
    (mine share over 2000 seeds sits in [5 %, 25 %], both variants occur,
    forced variant wins) + a new "cave setting" check (dress share in the
    ring ≥ 25 %, approach corridor stays open). **15/15 green; test-sailing
    10/10 green; build green.**
  - Verified on the real maps: default seed 7 → **stone** on a small islet
    (forest + rocks flanking the entrance, open page approach); a mine world
    (e.g. seed 9) → mine shaft framed by hills / forest / grove.
- 2026-12-12 (session section closed by the owner):
  > *"dann sind wir mit dem session abschnitt erstmal fertig. bitte alles
  > ziwschenspeichern und comitten und pushen. zu github und zu cloudflare"*
  → the owner signs off this section, approves the **live deploy** (done —
    live-verified 2026-12-12: new bundle + cave assets 200), and asks for
    everything to be saved / committed / pushed (GitHub + Cloudflare — done).
- 2026-12-13 (owner): *"bitte alles zwischenspeichern und dokumentieren AAMS,
  comitten und pushen, danke"* → AAMS session-end protocol executed:
  - **P4 docs (the workpaper's own plan):** `decisions.md` **D25**,
    `architecture.md` **§11**, `README.md` (one line), `docs/WALKTHROUGH.zh.md`
    (第 6 个 session + table row + decisions + next steps), `progress.md`
    (Session 6), `PROJEKT-READ.md` (config-first now includes `CONFIG.dungeon.*`).
  - **Whitepapers (WP → WH → LTM, never skipped):** **WH-005 (new, stable)**
    "The dungeon realm"; WH-001 (identity item 3, layout, run, invariant 4
    corrected to D24); WH-003 (cave-entrance row); WHITEPAPER/INDEX.md (+WH-005).
  - **Memory:** LTM entry **22** (the full dungeon truth). **Diary:** 2026-12-12
    (implementation + deploy) + 2026-12-13 (AAMS close + push) appended.
  - **Close:** workpaper completed (file protocol below) and moved to
    `WORKING/WORKPAPER/closed/`.

## File protocol

**New:** `src/world/{dungeng,dungeonworld,cave}.js`, `src/life/dungeonanimals.js`,
`src/core/config/dungeon.js`, `scripts/{test-dungeon.mjs,gen-dungeon-sheet.py,
gen-cave-entrance.py}`, `public/textures/art/dungeon.{png,json}`,
`public/textures/art/cave/{4 PNGs + cave_entrance.json}`,
`docs/shots/2026-12-12-{dungeon-preview,cave-entrance-preview}.png`,
`WORKING/WHITEPAPER/WH-005-ARCH-dungeon-realm.md`.

**Edited:** `src/main.js` (cave art load + register, realm switch, applyLook,
per-frame lantern boost), `src/world/seagen.js` (cave cell + variant + dress
ring), `src/core/config.js` (registers `CONFIG.dungeon`), `decisions.md` (D25),
`architecture.md` (§11), `README.md`, `progress.md`, `PROJEKT-READ.md`,
`docs/WALKTHROUGH.zh.md`, `WORKING/WHITEPAPER/{WH-001,WH-003,INDEX}.md`,
`WORKING/MEMORY/ltm-index.md` (22), `WORKING/DIARY/2026-12.md`, `.gitignore`
(`__pycache__/`).

**Commits (main, pushed to `ogerly/faltwerk`):** `342fe68` (P0 art) · `cdee7cd`
(P1 generator) · `5d1f124` (P2+P3 realm/cave/creatures) · `5bf0c86` (atlas-fail
guard) · `a01485d` (iteration 1 look) · `a90855e` (iteration 2 cave art) ·
`937fd5c` (iteration 3 rarity + dress ring) · + the AAMS-close commit (2026-12-13).

**Deploy:** Worker `faltwerk` (D24) — `https://faltwerk.onlinedemo44.workers.dev/`
live-verified (bundle `index-nNO_PZBV.js` = the iteration-3 build; cave assets 200).

**Untouched (owner-held):** `package-lock.json` diff, `docs/boot-candidates/`
(33 MB), `edit-test*.json`, the owner's originals in `WORKING/TOOLS/dungeon/`
(byte-identical to the committed canonical copies — provenance kept, no
duplicates committed).

## Decisions (summary → D25)

- D25 (owner + three owner decisions): the dungeon as a **second endless realm**
  behind a **cave entrance in the world**; creatures **ambient, no combat**;
  **ENDLESS, same engine, same way** (precedent = the sea / `seagen.js`).
- Look (owner, iterations 1–3): hand-lantern ON below; less dark; creatures
  lively + larger + denser; the **mine variant is rare (15 %)**; the entrance
  sits in a **natural setting** with an open approach. **All values in
  `src/core/config/dungeon.js`.**
- Art (I3): the owner's generators live in `scripts/` (their documented home);
  **the owner's vendored PNGs are the canonical assets** (verified identical).
- Invariants: `?walk=1` unchanged (no cave); D17/D18/D19 boot untouched; D24
  hosting (build + wrangler) untouched.

## Next steps

1. **Owner feedback continues** (*"es gibt weiteres"*): dungeon look/feel
   iterations — every knob is in `CONFIG.dungeon`, most asks need no code.
2. Re-check the owner-held items when the owner is ready: `docs/boot-candidates/`
   (keep/delete), `public/social-card.jpg` (old name), `package-lock.json` diff.
3. Open candidates (unchanged): I16 sea sound, I22 first-visit shader hitch,
   I14 touch, I15 island colour.
4. The unused Cloudflare **Pages** project `faltwerk` may be deleted in the
   dashboard (D24: Pages is out; Workers deliver the game).
