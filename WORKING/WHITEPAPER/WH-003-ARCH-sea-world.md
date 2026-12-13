# WH-003 — The sea world: island field, printed sea, paper-theatre waves

status: stable (accepted by owner 2026-12-09)
captured: 2026-12-09 (AAMS bootstrap)
source: architecture.md §3–§6, decisions.md (D2, D3, D8–D15), issues.md (I1, I2, I10, I12, I13, I17), src/world/seagen.js, src/world/book.js, src/render/water.js, src/render/waves.js, src/game/*

## The island field — one source of truth (D9)

`src/world/seagen.js` computes a signed-distance-like **island field** `field(x, z)` in JS:
three octaves of seeded value noise (size 15 units) minus a threshold, divided by its gradient
— roughly **the distance to the waterline in world units** (negative = sea).

The same numbers drive all three consumers (invariant from WH-001):

1. **Collision** — the boat probes `world.isSea` (= field < −0.04) at 8 hull points.
2. **The picture** — `world/book.js` writes the field into a **16×16 half-float texture per
   cell** (32×32-cell torus), which `render/water.js` samples: 0.5 = waterline,
   1 = 0.2 units offshore, 0 = top of the beach.
3. **The chart** — `game/atlasmap.js` paints sea cells from the field (D14).

## The world generator (replaces the WFC for the sea)

Why replace (I1, accepted): the upstream WFC can't express a sea — edges are only grass/path/
river, 95 of 96 option slots used. Faltwerk keeps `wfc.js` alive for `?walk=1`.

`createSeaGen` returns cells with the **same record as the WFC**
(`{x, z, tileId, model, rot, sockets, tags, biome}`) and the **same API**
(`seed, get, peek, ensureRegion, size, stats, chunkSize, chunkInfo`) plus
`field`, `isSea`, `isLandCell` — `main.js` passes it to the world in place of `createWFC`.

- **Island cell:** field > 0.42 everywhere in the cell → an **island tile** from upstream's
  set, folding up as usual: all-grass tiles plus one-lane tiles turned so the lane faces the
  beach, weighted by upstream WFC weights × biome, no twin side by side. Streets, rivers and
  ponds are excluded (they need neighbours that continue them).
- **Sea cell:** the **meadow tile with every prop removed** (D10) — coast grass then matches
  island tiles exactly and no new art is needed (I3).
- **Archipelago tuning (D8):** size 15 / threshold 0.6 → many mid-size islands; open water in a
  5-unit circle at the start and one guaranteed island 8 units up-screen (I10 fixed: the bump
  is centred on cell (3, −4)). Checked over 8 seeds: 11–42 island tiles within 6 cells.

## Drawing the sea (`src/render/water.js` — water kind 7)

The mask comes from the island-field texture instead of the baked tile print. Everything
upstream draws for ponds then works on the sea: stepped depth bands (deeper = further from
land), cream ripple dashes, spreading rings, the light net, the darker waterline, the cream
cut rim and sand band. New for the sea: no lily pads, deep water pulled toward blue, and
twinkling surf foam that breathes along the beach.

`world.js classify()`: a sea cell is water where field < 0, else grass.

## The paper-theatre sea (`src/render/waves.js`, D3 — Tianyi's choice)

Three instanced sets of code-built paper, about 3 draw calls in total:

- **Wave strips:** scalloped cards with three crests (darker at the foot, lighter at the crest,
  cream rim behind). They stand on a **world lattice** (rows 1.05 apart, staggered, 55 % of
  points) so they don't slide with the boat. Within 7.5 units of the boat they **fold up**
  about a hinge at their foot, like the tiles. Alternate rows **slide sideways** in opposite
  directions (a stage wave machine) with the wind's strength. A strip stays down if either end
  is near a shore or within 0.75 of the boat. Always faces the camera's yaw.
- **Wake:** every 0.22 units sailed, two cream lens marks drop behind the stern; they drift
  apart (a V), grow longer and thinner, gone after 2.2 s.
- **Wind streaks:** 4 long thin cream curls drift downwind above the water (no shadow — it
  read as a scratch).

## Game pieces at sea

| Piece | Module | Rule |
|---|---|---|
| **Lighthouses** (D13) | `src/game/lighthouses.js` | New module beside the lanterns (lanterns are bound to lamp meshes inside baked tiles — no Blender pipeline, I3). At most one per 7×7-cell region, on a beach of a coast cell with open water within 1.3. Paper tower built in code (5 red/cream bands, gallery, lamp room, red cap, door, rock). Folds up within 9 units; sailing within 1.9 **lights it for good** (`progress.light`, lantern chime, flash); at night a slow additive beam sweeps. |
| **Keepsakes** (D12) | `src/game/scraps.js` | Upstream's five biome keepsakes (pressed leaf, fossil shell, snowflake, blossom, feather) + night star, **floating on open water** (field < −0.3, I13); pick radius 0.6; sea density 0.14 (`sea.game.scrapDensity`, I20). Upstream's collection screen/counts work unchanged. |
| **Lamps** | `src/game/lanterns.js` | Catch radius 1.6 at sea; lamps inside islands mostly unreachable (I17, accepted — lighthouses are the sea's lamps). |
| **Chart** (D14/D15) | `src/game/atlasmap.js` | Sea cells painted from the island field (D14); at sea the **3×3 cells around the boat count as explored** (D15). Legend (2026-12-13, WP-…-dungeon-map): **lighthouses get their own lit-count row** (split out of the lanterns count, which now counts lamps only) + a **caves-visited** row + a **keys line** — all guarded on `wfc.isSea`, so `?walk=1` keeps its upstream page (Invariant 1). **Cave mouths are marked on the chart** with a distinct dark-arch glyph at each `wfc.caveAt` cell (charted land only — "besser zu erkennen", owner). The map key is realm-gated: **Tab** ("Karten immer über Tab", owner — the walk game keeps E+Tab too), the surface page above, the dungeon page below (WH-005); E = benutzen (board/leave, first function) — the full key reference is **WH-006**. |
| **Cave entrances** (D25/D26) | `src/world/cavefield.js` + `cave.js` + `seagen.js` | The **cave field**: a cave is a property of each **land mass** (rolled once per mass, `CONFIG.caves` size bands — the chance RISES with the mass, owner 2nd round: small 10 % → medium 25 % → large 45 %), each with its **own variant** (stone common / mine rare, `caves.mineChance` 15 %), its **own size step** (`caves.scaleSteps` → tile `cave_<variant>_<step>`, 2×3 = 6 tiles) and its **own dungeon seed**. The tiles are excluded from the sea pool and dressed with a natural ring of rocks/hills/forest (the southern approach corridor stays open). Meadow clone + upright front card + floor mat (I3 art in `public/textures/art/cave/`). The realm below (one dungeon per cave) is WH-005. |
