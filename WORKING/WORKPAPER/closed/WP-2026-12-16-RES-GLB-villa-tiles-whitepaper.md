# WP-2026-12-16-RES-GLB-villa-tiles-whitepaper

BY: — / opencode / opencode/glm-5.3-flash / frontier
Status: closed (2026-12-16)
Continues: WP-2026-12-11-RESEARCH-TOOL (xikhar repos), WP-2026-12-13-ARCH-WORLD (cave field)

## Goal

The owner delivered a revised tile atlas with two new Victorian villa tiles and asked to
1. test that the villas appear on the sea world's islands,
2. plan the cave entrance as a hinged tile inside `tiles.glb` (like the villa parts),
3. write a clean whitepaper documenting the GLB process (how to add / edit tile models).

Delivered files (owner, via Claude-in-Blender): `WORKING/TOOLS/example/` —
`tiles_mit_villen.glb` (= revised `public/models/tiles.glb`), `villa-loader.js`,
`villa-houses.json`, `victorianisch_haus.png`, `victorianisch_haus_plane.png`.
Owner has Blender locally; tool: https://www.mcp-for-blender.com/ (local MCP server).

## Findings

- **GLB structure (node-tree dump):** `tiles_mit_villen.glb` = old `tiles.glb` + exactly 2 new
  top-level nodes `villa_blau`, `villa_rot` (~20 children each), zero removed. They follow the
  tile convention precisely: `<model>__<part>` naming, `base` plate, hinge custom properties →
  glTF extras `{ hinge: true, foldAngle, delay, layer }`, cross-trees (`tree_a_xb/_xf`),
  single material "paper", colour in COLOR_0 vertex colors.
- **Why they did not appear:** the loader adopts only top-level nodes named in `MODEL_IDS`
  (`src/core/models.js`) — the villas were not registered. Registration + GLB swap together
  make them visible.
- **Solver cap (the hidden trap):** options = (tile × distinct rotated socket signature);
  domain bitmask was 3×32-bit = 96, with 95 used (measured). Two all-grass villas = +2 → 97 →
  `wfc.js` would throw AT BOOT. Widened to 4 words = 128 (MASK_W3/domW3/stW3/W3_ALL; throw
  above 128); existing option indices untouched (villas = 95, 96, appended last).
- **Rarity calibration (sea scan, 7 seeds):** heartland multiplier 0.45 → 30–93 villas per
  ±40 cells (suburb); 0.05 → avg ~6–8 per ±40, nearest 10–25 cells from spawn. All 40 seeds
  0–39 have ≥1 villa within ±30 (nearest: seed 38 at 3.6 cells).
- **MCP for Blender** (owner's local editing path): Blender addon (port 9876) + `mcp-for-blender`
  MCP server (uvx); `uvx mcp-for-blender setup --yes` installs/enables both.

## Changed files

| File | Change |
|---|---|
| `public/models/tiles.glb` | ← `WORKING/TOOLS/example/tiles_mit_villen.glb` (6.9 MB, villas added) |
| `src/world/wfc.js` | solver domain 96 → 128 bit (4th word through masks, propagate, entropy, pick, init, stack, ban) |
| `src/core/models.js` | + `villa_blau` / `villa_rot` (all-grass, tags house/landmark/blocker, biomes B(0.05, 0, 0, 0.08, 0.02)), appended LAST (index stability) |
| `src/core/config/wfc.js` | + weights 1.0 / 1.0, rotations [0, 2] (front stays camera-side) |
| `WORKING/WHITEPAPER/WH-007-ASSETS-tile-glb-pipeline.md` | NEW: the GLB pipeline whitepaper |
| `WORKING/WHITEPAPER/INDEX.md` | + WH-007 row |
| `docs/shots/2026-12-16-villas-seed38.png` | headless boot shot (loads clean, no [assets] warnings) |
| `docs/shots/2026-12-16-villas-preview.png` | villa_blau + villa_rot + house tile side by side (adoption render) |

## Gates

- `node scripts/test-sailing.mjs` — **10/10** ✓
- `node scripts/test-dungeon.mjs` — **25/25** ✓
- `npm run build` — ✓ (`dist/assets/index-Dmc66tp4.js`)
- Worldgen scan (node, 7 + 40 seeds): villas placed deterministically, no solver throw ✓
- Headless Chrome (Windows, CLI): game boots on `?seed=38` with the new GLB, zero
  `[assets]` warnings (no placeholder fallbacks) ✓; throwaway preview page rendered the
  villas correctly (COLOR_0 colours, base plates, scale vs `house`) and was DELETED after.
- Vite trap re-confirmed: a NEW `public/` file served as SPA-fallback until server restart
  (LTM 19) — the first "preview" screenshot showed the game; fixed by restarting the server.

## Decisions

- Villas registered as rare all-grass landmarks; rarity via weight × biome ONLY (seagen has
  no landmark-spacing logic at sea). Values tuned by measurement; owner can retune in
  `models.js` (biomes) / `config/wfc.js` (weights, rotations) without code structure changes.
- `villa-houses.json` / `villa-loader.js` stay untracked reference material in
  `WORKING/TOOLS/example/` — the game path is the GLB + registry, not the JSON loader.

## ⚠ Owner review (not yet given)

- Villa RARITY in the live world (avg ~6–8 per ±40 cells) — feel is the owner's call
  (config tunables listed above).
- Cave entrance as GLB tile touches the D25 "art in code" line (I3) → decision entry in
  `decisions.md` when we build it (plan in WH-007 §7).

## File protocol

- Read: `.agent.json`, `READ-AGENT.md`, `PROJEKT-READ.md`, `ltm-index.md`, WH-INDEX,
  `src/assets/loader.js`, `src/core/models.js`, `src/world/{wfc,tiles,seagen}.js`,
  `src/core/config/{wfc,sea}.js`, GLB node dumps, `WORKING/TOOLS/example/*`,
  `WORKING/TOOLS/xikhar-repos-assessment-2026-12-11.md`, progress.md (headless how-to).
- Written: table above (+ this workpaper, LTM ingest, diary line).

## Next steps

1. Owner: live review of villa rarity (deploy on request: `npm run build` + `npx wrangler deploy`).
2. Next session: cave-entrance GLB tile per WH-007 §7 (needs Blender / MCP-for-Blender on the
   owner's machine + a `decisions.md` entry).
3. Watch the solver option budget: 97 / 128 used (WH-007 §6).
4. The Claude share link (chat conversation) could not be fetched (JS-only page) — if it holds
   extra Blender steps, the owner can paste them; WH-007 §4/§5 is written from the artefacts
   themselves.
