# WP-2026-12-17-FEAT-CAVE-glb-entrance-wiring

BY: — / opencode / opencode:glm-5.3-flash / frontier
Status: closed (2026-12-17)
Continues: WP-2026-12-17-RES-GLB-cave-entrance-attempt (closed — round trip proven), WH-007 §7

## Goal

Owner delivered `WORKING/TOOLS/example/hoehle_felsen_einzeln.glb` + `hoehle_felsen.py`
(a layered mine-shaft paper diorama: tunnel plug with light point, brick tunnel walls, rock
dome with the shaft hole, angled rock masses, timber frame with lantern, boulders, crystals,
ore cart, skull sign — 13 hinged parts, correct hinge extras) and said it is BETTER than the
agent's procedural arch as THE cave entrance. **Judged: agreed — adopted.** "ok, go" = wire
the cave GLB tile into the runtime and swap the live tiles.glb.

## Result: wired and live

- **Merge** (`scripts/blender-cave-tile.py` rewritten as the merge tool — the procedural
  builder superseded, in git history): imports tiles.glb + the owner's cave GLB, renames
  `hoehle_felsen` → `cave_mine` (+ children `cave_mine__*`, extras `{model}`), re-orients the
  facade +X → +Z south by applying the −90° rotation to the CHILDREN (the loader resets the
  top-level transform). Verified in the dump: plug (tunnel back) at z −0.30 (north), frame
  (facade) at z +0.14 (south), approach to the south edge. 2.5 s, machine-friendly (bmesh/
  data-level, only imports+export are ops).
- **Loader** (`src/assets/loader.js`): after the MODEL_IDS adoption, top-level nodes matching
  `^cave_[a-z]+$` are adopted the same way (prefix strip, shared materials, hinge
  normalisation, base+hinges validation) into `assets.caveGlBProtos` — never in MODEL_IDS, so
  the WFC pools (island + walk game) never see them.
- **`src/world/cave.js registerCaveModel`:** prefers the GLB prototype (`cave_<variant>`, else
  the shared look), clone + scale by `CONFIG.caves.scaleSteps[s]` (authored at step 1.0);
  PNG `buildVariant` stays as the I3 fallback. Variant roll (stone common / mine rare) keeps
  its ids — both variants render the same look until a second tile exists.
- **Swapped into `public/models/tiles.glb`** (7.6 MB).

## Gates

- Node dump: 913 nodes, 51 top-level tiles, cave extras correct, COLOR_0 + TEXCOORD_1, villas
  intact (42 nodes).
- `node scripts/test-sailing.mjs` — **10/10** ✓ (after the wiring)
- `node scripts/test-dungeon.mjs` — **25/25** ✓ (after the wiring)
- `npm run build` — ✓ (`dist/assets/index-D_7YLncs.js`)
- Headless Chrome `?seed=25` (cave `cave_mine_1` at cell (3,−4), 10 units north of spawn):
  boots with **0 [assets] warnings** ✓
- Live-GLB preview (`docs/shots/2026-12-17-cave-live-preview.png`): the mine entrance renders
  beautifully — red rock dome with snow caps, timber frame with GLOWING lantern, deep dark
  tunnel, ore cart, skull sign, cyan crystals, gravel path south.

## Traps (session)

- The `public/` SPA-fallback trap (LTM 19) hit AGAIN (twice): a preview page created after
  the dev server started serves the game's index.html with HTTP 200 — ALWAYS restart the
  server after adding public/ files, and verify the BODY, not just the status code.
- `pkill`/`pgrep -f` self-match killed the shell twice more: the bracket trick
  (`--hos[t]`) only hides the PATTERN text — the same string elsewhere in the command
  (e.g. a nohup restart in the SAME command) still self-matches. Kill and restart must be
  SEPARATE shell calls.

## Decisions

- The owner's tile became THE cave look for both variants (the variant roll stays for a
  future second look) — owner said the new tile is "better … als höhleneingang. oder?" and
  the agent agreed + adopted (this line = the decision record; a `decisions.md` entry is the
  owner's call if wanted, D26 slot).
- The agent's procedural arch is retired (script rewritten as the merge tool; the builder
  lives in git history only).

## File protocol

- Read: WH-007, ltm-index, `src/world/cave.js`, `src/world/fold.js` (hinge mechanics),
  `src/assets/loader.js`, owner files (`hoehle_felsen.py` + GLB dumps), config/caves.js.
- Written: `scripts/blender-cave-tile.py` (merge), `src/assets/loader.js`, `src/world/cave.js`,
  `public/models/tiles.glb` (swap), `WORKING/TOOLS/example/tiles_mit_hoehle.glb` (candidate),
  `docs/shots/2026-12-17-cave-{live-preview,in-game-seed25}.png`, WH-007 §7 (rewritten to the
  DONE state), this workpaper, LTM 31, diary.

## Next steps

1. **Owner live review:** cave entrance look + feel in the game (sail seed 25: cave at
   (3,−4)); deploy on request (`npm run build` + `npx wrangler deploy`).
2. Optional: a stone-specific tile (the mine look currently serves both variants).
3. Optional: WH-007 §7 line into `decisions.md` (D26) if the owner wants it as a formal
   decision entry.
4. Villa rarity review still pending from 2026-12-16 (weights/biomes tunables).
