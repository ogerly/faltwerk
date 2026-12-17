# WP-2026-12-17-RES-GLB-cave-entrance-attempt

BY: — / opencode / opencode:glm-5.3-flash / frontier
Status: closed (2026-12-17)
Continues: WP-2026-12-16-RES-GLB (villas + WH-007), WP-2026-12-13-ARCH-WORLD (cave field)

## Goal

Try to bring the cave entrance INTO `tiles.glb` as a hinged paper tile ("mit Scharnieren
klappbar", like the villa parts), per WH-007 §7. Owner asked: how far can the agent get alone;
can the agent open Blender — **answer: no GUI needed, Blender 5.2.2 LTS runs headless from WSL**
(`D:\Program Files\Blender Foundation\Blender 5.2\blender.exe --background --python …`).
The owner only opens Blender for interactive hand-tuning (then MCP-for-Blender is the bridge).

## Result: the full round trip WORKS

- **`scripts/blender-cave-tile.py` (NEW, committed tooling, I3-compatible "art in code"):**
  imports the current `public/models/tiles.glb`, builds the STONE variant as paper parts,
  exports a candidate. Runs headless in **~3 s**, machine-friendly (see Lessons).
- **Candidate verified** (`WORKING/TOOLS/example/tiles_mit_hoehle.glb`, 8.6 MB, 51 top-level
  tiles): 7 new nodes `cave_stone` (+extras `{model}`) with children `__base` (2×2 plate,
  painted grass/moss/sand-path/dark tunnel mouth), `__arch` (rock mound WITH a real hole —
  see-through arch, foldAngle −π/2, delay 0.9, layer 7, origin on the fold line, hinge lift
  0.032 = FLAP_LAYER_GAP×8), `__rock_l/r` (mossy flanks, delays 0.32/0.45, layers 3/4),
  `__bush_a/b` (delays 0.10/0.18, layers 1/2). All COLOR_0 (VEC4), material "paper",
  translations on the glTF Y-up convention. Round-trip: all 898 pre-existing nodes intact —
  the 694 "diffs" are float32 precision only (extras byte-identical).
- **Visual check** (`docs/shots/2026-12-17-cave-preview.png`): cave_stone renders correctly —
  arch with see-through opening, mossy rocks, sandy path, mouth disc showing through the hole.
- **Runtime gates NOT re-run** — nothing in `src/` changed this session; the candidate is NOT
  wired into the game yet (see Next steps), the live `tiles.glb` is untouched.

## Lessons (machine safety — the owner's machine stalled on the first attempt)

1. **No system/resource check was made before the first run — my mistake** (the repo's own
   I19 lesson: measure first). RAM was never the problem (46 Gi, 44 free); the stall came
   from the script shape.
2. **`bpy.ops` geometry work STANDS STILL after a big glTF import** (850+ meshes): the first
   version hung after the import inside edit-mode switches / `mesh.subdivide` /
   `modifier_apply` — no progress line for 10+ minutes while the desktop stuttered.
   **Fix: ALL topology on the bmesh data layer** (`bmesh.ops.subdivide_edges`,
   `recalc_face_normals`, `solidify`, `from_pydata`) — the ONLY `bpy.ops` calls now are the
   glTF import and export. Total runtime 2.9 s.
3. `--factory-startup` on every headless run (no user addons/HPROF init).
4. **Blender's glTF I/O is Z-up ↔ Y-up converting:** author in BLENDER axes (cards stand in
   +z, plates in the XY plane, south = −y); the first version authored in glTF axes and put
   the arch BELOW the plate. Measured, then fixed (node-transform dump).
5. **`pkill -f` / `pgrep -f` with a pattern that appears in the invoking shell's own command
   string kills the shell itself** (three times in two sessions: SIGTERM 143 with no output).
   Use exact process names, or `pgrep -x`, or check `tasklist.exe` on the Windows side.

## Decisions

- Generator script committed (`scripts/blender-cave-tile.py`) instead of a hand edit — the
  tile stays reproducible/reviewable, same pattern as `scripts/gen-cave-entrance.py`.
- Candidate stays OUT of `public/models/` until the runtime wiring exists (a swapped GLB with
  unwired cave nodes = dead 1.7 MB); the owner reviews the LOOK first (taste is the owner's,
  D0–D4 pattern).

## File protocol

- Read: WH-007, WH-INDEX, ltm-index, `src/world/cave.js`, `src/world/{world,fold}.js`
  (hinge mechanics: `quaternion = rest × RotX(foldAngle·(1−p))`, origin = the fold line),
  `src/core/config/shared.js` (FLAP_LAYER_GAP 0.004), GLB node dumps (villa transforms as the
  template), mcp-for-blender.com.
- Written: `scripts/blender-cave-tile.py` (NEW), `WORKING/TOOLS/example/tiles_mit_hoehle.glb`
  (candidate), `docs/shots/2026-12-17-cave-preview.png`, this workpaper, LTM, diary.

## Next steps

1. **Owner look-round on the preview** (the sun emblem is subtle; arch proportions/flank
   shapes are taste) — iterate in the script, 3 s per round.
2. **Runtime wiring** (small, next session): `loadAssets` additionally adopts top-level
   `cave_*` nodes into an extra prototype map; `cave.js registerCaveModel` clones+scales them
   for the 3 size steps (PNG path stays as fallback, I3). Then swap the candidate into
   `public/models/tiles.glb` and run the full gates (sailing 10/10, dungeon 25/25, build,
   headless boot, screenshots).
3. **Mine variant** (`cave_mine`: timber frame + lantern) — same recipe, after the stone look
   is approved.
4. Watch the solver option budget: cave tiles stay OUT of `MODELS` (walk-game pool) — only
   runtime-registered; no new options, budget still 97/128.
