# WH-007 — The tile GLB pipeline (tiles.glb): how tile models are built, added and edited

Stable truth of how our glTF tile assets work end to end: the file, its conventions, how the
runtime adopts it, how a new tile is added (the villas as the worked example), how to edit the
GLB in Blender (including via MCP for Blender), and the planned cave-entrance tile.

## 1. The files

| File | What it is |
|---|---|
| `public/models/tiles.glb` | ALL surface tile models in one Blender-exported glTF (48 models + `sea` registered at runtime). Served as a static asset; **not built from this repo** (I3 — the Blender pipeline lives with whoever models, now partly with us, see §5). |
| `public/models/traveller.glb` | The paper traveller (kept byte-identical to upstream, D20). Separate file, separate pipeline — NOT covered here except: same adopt() machinery. |
| `WORKING/TOOLS/example/tiles_mit_villen.glb` | The owner's revised tiles.glb (2026-12-15/16, built by Claude-in-Blender) = current tiles.glb **+ `villa_blau` + `villa_rot`**, nothing removed. Copied over `public/models/tiles.glb` 2026-12-16 (git-tracked, reversible). |
| `WORKING/TOOLS/example/villa-houses.json` + `villa-loader.js` + 2 PNGs | The owner's earlier standalone villa experiment (JSON-driven plane loader). Kept as reference; the game does NOT use it — the villas live in the GLB now. |

## 2. The GLB conventions (the contract the loader reads)

Verified against the file itself (node-tree dump, 2026-12-16) and `src/assets/loader.js`.

1. **One top-level node = one tile model**, named exactly like the `MODELS` id in
   `src/core/models.js` (`house`, `villa_blau`, …). The loader maps `MODEL_IDS` over the
   top-level children by name; anything not in `MODEL_IDS` is ignored (that is why the villas
   shipped first as "invisible" nodes — registration is §4, step 3).
2. **Every child object carries the model id as a name prefix:** `<model>__<part>`
   (`villa_blau__front`, `house__fence_l_0`). Blender object names are globally unique, so the
   prefix is what makes them so; the loader strips `id + '__'` on adoption. Nested groups are
   fine (cross-trees: `villa_blau__tree_a` with children `…_xb` / `…_xf` — the two slotted
   planes of a cross).
3. **The ground plate is named `base`** (no hinge extras). It spans the full tile
   (`TILE_SIZE` = 2 world units), carries the printed art (TEXCOORD_1 into the art atlas) and
   never casts a shadow.
4. **Everything else is a hinged flap.** Blender **custom properties** on the object export as
   glTF node `extras` and arrive in three.js as `userData`:
   - `hinge: true` — marks a flap;
   - `foldAngle` — radians, sign = fold direction (≈ ±π/2 standing up);
   - `delay` — 0..1, the stagger order of the rise;
   - `layer` — stack layer (drives the `FLAP_LAYER_GAP` lift so flat cards never z-fight).
   A tile needs **`base` + at least one hinge**, otherwise the loader falls back to the
   procedural placeholder tile and warns (`tile <id> has no base / flaps`).
5. **One material named `paper`** for all cardstock, **no textures on it** — colour lives in
   **vertex colors (`COLOR_0`)**. The loader disposes every imported material and swaps in the
   shared `materials.paper()` (fibre, night tint, quality governor). Meshes with a material
   whose name matches `*glow*` (window panes, lantern glass) get the shared emissive material.
6. **Axes and origin:** +X = east, −Z = north, +Y = up (glTF convention); origin = tile centre
   on the ground; the modelled orientation is `rot 0` (its "front" faces south/+z, the camera
   side). `rot` = clockwise quarter turns seen from above (`rotToY`).
7. Geometry scale: 1 Blender unit = 1 world unit; a tile is 2×2 units.

## 3. How the runtime adopts the file

`src/assets/loader.js → loadAssets()`:
1. `GLTFLoader` loads `CONFIG.assets.tilesUrl` (`./models/tiles.glb`).
2. For every `MODEL_IDS` id: take the top-level node by name, reset its transform, run
   `adopt(node, id + '__', mats)` (strip prefixes, normalise hinge userData — non-finite
   `foldAngle` becomes +π/2 and is counted as `bad` — swap materials, set shadow flags,
   accumulate triangle counts), require `base` + hinges, then keep it as the shared prototype.
3. Missing / broken tiles fall back to procedural placeholders with the same hinge convention
   (`source: 'placeholder' | 'mixed' | 'gltf'` in the assets handle; `?` console warnings).
4. Consumers clone per instance: `getTilePrototype(id).clone(true)`. NEVER mutate the prototype.
5. At sea, `main.js` additionally registers the runtime `sea` model (`seagen.registerSeaModel`),
   and `cave.js` registers the procedural cave-entrance tiles from the PNG art sheets — those
   are NOT in the GLB (see §7).

## 4. Adding a new tile — the villa round trip (worked example, 2026-12-16)

1. **Blender:** model the tile as base + hinged flaps; name every object `<model>__<part>`;
   set the custom properties from §2.4 on each flap.
2. **Export:** glTF 2.0 into the existing single `tiles.glb` — **include Custom Properties**
   (without it the hinges are silently lost — the loader then warns and falls back to
   placeholders), include **Vertex Colors**, +Y up, keep all other tiles in the file.
3. **Register the model** in `src/core/models.js` — `MODELS[id] = { sockets, tags, biomes }`.
   **Append at the END of the table:** the solver's option indices follow MODELS order, and
   every earlier index must stay stable (the start-area pins `ORIGIN_FIXED` and determinism
   depend on it).
   - All-grass tiles (`S(g, g, g, g)`) are rotation-free for the solver (one option), join
     seagen's island pool automatically (`poolFor`), and their visible rotation is limited via
     `CONFIG.wfc.rotations[id]` (villas: `[0, 2]` — front stays on the camera side).
   - `tags` use the standard vocabulary ('house', 'landmark', 'blocker', …); note that at sea
     only seagen's `pick()` sees them (no landmark-spacing logic there — rarity comes from
     weight alone).
4. **Weights** in `src/core/config/wfc.js`: `weights[id]` (config-first convention) ×
   `biomes[biome]` from models.js. **Calibrate by measurement, not feel** — the villas went out
   at 0.45 heartland and landed 30–93× per ±40 cells (a villa suburb); 0.05 lands ~5–8 per
   ±40 with the nearest 10–25 cells from spawn (7-seed scan, see WP). Cave lesson (I-2026-12-13):
   too rare = the owner never finds one.
5. **GATE (mandatory since the 2026-12-18 incident):** `node scripts/verify-tile-glb.mjs
   <merged.glb>` must print **VERIFY OK** — the REAL three.js GLTFLoader parses the file (in Node,
   no browser needed) + a full cross-reference integrity scan + a per-tile mesh/vertex report; exit
   1 on any failure. A structure dump is NOT verification: on 2026-12-17/18 a merged GLB passed the
   dump but was unparseable in three.js (double-counted material/bufferView references +
   `buffers[0].byteLength` not updated) → the live world fell back to white placeholder tiles
   (WP-2026-12-18-INC, rollback + protocol). The merge is not done until the runtime loader accepts
   it.
6. **Swap the GLB** into `public/models/` and run the gates: `node scripts/verify-tile-glb.mjs
   public/models/tiles.glb` (again, on the final file), `node scripts/test-sailing.mjs` (10),
   `node scripts/test-dungeon.mjs`, `npm run build`, plus a headless load of the game checking the
   console for `[assets]` warnings (a silent GLB swap that drops hinges degrades to placeholders —
   the tests do NOT catch that; the warnings do). **The full binding protocol (GATE 2 boot check,
   owner look + GO before deploy, "a fallen gate = SHIP-STOP", rollback-first) lives in
   WP-2026-12-18-INC-glb-merge-broken-live — follow it for EVERY new tile.**

## 5. Editing the GLB in Blender (owner's local setup)

The owner has Blender locally; the models were built by Claude-in-Blender. The clean tool path
for agent-driven edits is **MCP for Blender** (github.com/ahujasid/mcp-for-blender, 27K★,
open source; site: mcp-for-blender.com) — two parts, both needed:

1. **The Blender addon** — lives inside Blender and listens on localhost:9876
   (install: Blender → Edit > Preferences > Add-ons → `blender_mcp.py` / "MCP for Blender";
   per-user addons folder on Windows:
   `%APPDATA%\Blender Foundation\Blender\<version>\scripts\addons`).
2. **The MCP server** — the `mcp-for-blender` Python package the AI app launches; with uv:
   `uvx mcp-for-blender setup --yes` configures the MCP clients it finds and installs/enables
   the addon (Windows: `winget install --id=astral-sh.uv -e` first if uv is missing).

Rules of engagement (protecting the repo):
- Edit on a COPY of `tiles.glb`; the repo keeps the last-known-good file (git-tracked).
- After every edit run the §4.5 gates; the fastest asset regressions are lost custom
  properties (hinges), lost vertex colors (white paper), and stray renames (the `<model>__`
  prefixes feed the loader and the shared-name assumption of Blender).
- Only one AI app may be connected to Blender at a time (project rule of the tool).

## 6. The solver option cap (widened 96 → 128, 2026-12-16)

`src/world/wfc.js` collapses each cell over a bitmask domain of **options** — one per
(tile, distinct rotated socket signature); all-grass tiles contribute exactly ONE option.
The domain was 3×32-bit words = **96 options, 95 used**; the two villas made 97 → the module
would have thrown `wfc: more than 96 solver options` AT BOOT (a broken game, not missing
villas — this coupling is why the GLB swap and the models.js entry ship together).
The domain is now **4 words = 128 options** (`MASK_W3` / `domW3` / `stW3` / `W3_ALL`; the cap
throw fires above 128). Option indices of existing tiles did not move (villas appended last:
95, 96). Next tile additions should re-measure `OPTIONS.length` (currently 97) and plan the
next widening before 128.

## 7. The cave entrance as a GLB tile (DONE 2026-12-17)

The entrance lives in `tiles.glb` now: **`cave_mine`** — the owner's layered mine-shaft paper
diorama (`WORKING/TOOLS/example/hoehle_felsen_einzeln.glb` + `hoehle_felsen.py`, judged better
than the agent's procedural arch; WP-2026-12-17-FEAT-CAVE): tunnel plug with light point,
brick tunnel walls, rock dome with the shaft hole, angled rock masses, timber frame with a
glowing lantern, boulders, crystals, ore cart, skull sign — 13 hinged parts, hinge extras set.
The merge (`scripts/blender-cave-tile.py`, rewritten as the merge tool) renames it into the id
scheme and re-orients the facade (+X) to SOUTH (+z) by applying the −90° rotation to the
CHILDREN (the loader resets the top-level transform).

Runtime wiring:
- `src/assets/loader.js` additionally adopts top-level nodes matching `^cave_[a-z]+$` into
  `assets.caveGlBProtos` (same adopt path + the base/hinges validation; never in MODEL_IDS →
  the WFC pools never see them).
- `src/world/cave.js registerCaveModel` prefers the GLB prototype (`cave_<variant>`, else the
  shared look), clones + scales it by `CONFIG.caves.scaleSteps[s]` (the tile is authored at
  step 1.0); the PNG `buildVariant` stays as fallback (I3). The variant roll (stone common /
  mine rare) keeps its ids — both variants render the same look until a second tile arrives.
- Gates at wiring time: sailing 10/10, dungeon 25/25, build, headless boot 0 [assets]
  warnings, live-GLB preview render.

## 8. The kraken — the first WATER tile (DONE 2026-12-18)

`kraken_wasser` (the owner's fold-up sea diorama: foam → head with glowing eyes → six tentacles →
wave crests, 14 hinge parts) is the first tile whose **base is water** — it replaces the plain `sea`
tile at rare open-water cells instead of joining a land pool. The wiring (WP-2026-12-17-FEAT-KRAKEN):

- **Merge:** `scripts/merge-tile.mjs` (NEW, transform-only) — a convention-clean tile needs NO
  Blender: the script copies the tile's JSON tree + BIN bytes into tiles.glb and applies the facade
  turn (−90° yaw on the CHILDREN, `t' = (−z, y, x)`, `q' = RotY(−90°) ⊗ q`) with asserts (no
  images/skins/animations in the tile, identical extensionsUsed). The Blender merges stay for tiles
  that need geometry work; this one runs anywhere Node runs. **Incident note (2026-12-18): the
  first version of this tool had three reference-arithmetic bugs that made the merged file
  unparseable in three.js — the live world degraded to placeholders until the rollback. The tool is
  fixed, and no merge output is trusted without the VERIFY gate of §4 step 5
  (`verify-tile-glb.mjs`) anymore.**
- **Loader:** adopts `^kraken_[a-z_]+$` into `assets.seaGlBProtos` (same pass shape as the cave).
- **Field:** `src/world/krakenfield.js` (NEW) — the sea is divided into coarse blocks
  (`CONFIG.kraken.blockSize` 24); a block rolls once (`chance` 0.35) and places its kraken on the
  block's open-water cell with the smallest hash (argmin, order-independent); "open water" = no land
  within `clearRadius` 2 (Chebyshev). All knobs in `src/core/config/kraken.js`.
- **Registration + override:** `src/world/kraken.js` (NEW) registers the runtime id into MODELS
  (tiles.js froze the solver catalogue at module load — the budget stays 97/128; test-pinned) and
  serves the GLB prototype through the getTilePrototype hook; `seagen.make` returns the kraken cell
  instead of the plain sea (the cave pattern, on water; guarded on `MODELS[KRAKEN_MODEL]`, so an
  older GLB keeps the plain sea). Rot 0 — the folded facade faces south.
- Measured (30 seeds): ~4.0 kraken in ±40 cells, nearest 5–42 from spawn (median 22). Gates:
  test-dungeon 30/30 (+5 kraken checks), test-sailing 10/10, build.

## 9. Traps (learned the hard way)

- **A GLB swap without the models.js registration = invisible tiles** (loader ignores unknown
  top-level nodes). **With registration but the old 96-bit solver = boot crash** once options
  exceed the cap. Ship both together.
- **Custom Properties not included in the glTF export** = silent hinge loss → placeholder
  fallback with a console warning. Check the warnings, not just "it loads".
- **Vertex colors missing** = white paper (the shared material has no textures).
- **New tiles at the END of MODELS** — option indices, start pins and saved-world determinism
  all lean on the order.
- **Rarity needs measurement at sea** (seagen has no landmark spacing): weight × biome
  multiplier is the only knob there.
- Dev-server trap (LTM 19): a NEW file under `public/` is served as SPA-fallback HTML by a
  running dev server — restart the server before previewing it.
