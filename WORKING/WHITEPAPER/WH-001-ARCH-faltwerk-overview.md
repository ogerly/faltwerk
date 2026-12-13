# WH-001 — Faltwerk overview: what this project is and how it fits together

status: stable (accepted by owner 2026-12-09)
captured: 2026-12-09 (AAMS bootstrap)
source: README.md, architecture.md, progress.md, decisions.md, src/main.js, package.json

## Identity

**Faltwerk** is a little paper sailboat on an endless paper sea: a fork of
[xikhar/papertrails](https://github.com/xikhar/papertrails) (MIT, by Shikhar) — a Three.js
"pop-up book" where a paper traveller walks an endless page and the scenery folds up around
him. Faltwerk keeps the pop-up paper world, art, engine and sounds, and replaces two parts:

1. the **walking traveller** → a paper sailboat (`src/player/boat.js`, `sailing.js`, `helm.js`),
2. the **WFC land generator** → an island/sea generator (`src/world/seagen.js`),
3. **a cave on the island → a second realm below**: an endless paper dungeon, entered on foot,
   built with the same engine patterns (D25 → WH-005).

Live: **https://faltwerk.onlinedemo44.workers.dev/** (Cloudflare Worker `faltwerk` with static assets — only the built site is deployed — **no GitHub Pages, D24**).
The original walking game is still in: `?walk=1`.

## Tech stack

- **three.js** `^0.187.0` (only runtime dependency), vanilla ESM JavaScript, no framework.
- **Vite** `^8.3.8` (dev + build); dev server on `http://127.0.0.1:5273/`.
- Node `v20.19.2` runtime; no test runner wired in — checks are plain scripts.
- Assets are pre-baked (Blender pipeline lives upstream, not in this repo — I3):
  `public/models/{tiles,traveller}.glb`, `public/textures/{art,paper}/` (~19 MB total).

## Repository layout

| Path | What |
|---|---|
| `src/core/` | config (incl. `config/sea.js` — every sea tunable), events bus, loop, rng, state, models, biomes |
| `src/world/` | `world.js` (tiles rise/fold, collision), `book.js` (printed page + island-field texture), `seagen.js` (island field + cells), `cave.js` (cave entrance), `dungeng.js` (endless dungeon generator), `dungeonworld.js` (dungeon realm), `wfc.js` (upstream land gen, still used by `?walk=1`), `fold.js`, `cards.js`, `tiles.js` |
| `src/player/` | `boat.js` (the sailboat), `sailing.js` (pure sailing maths), `helm.js` (A/D, W/S), `traveller.js` (upstream walker, `?walk=1`), `controls.js` |
| `src/render/` | `renderer.js`, `materials.js` (the paper look), `post.js` (AO/tilt-shift/grain), `lights.js`, `daynight.js`, `water.js` (incl. sea kind 7), `waves.js` (paper-theatre sea), `governor.js` (quality ladder) |
| `src/game/` | `lanterns.js`, `scraps.js` (keepsakes), `lighthouses.js` (faltwerk), `atlasmap.js` (Tab chart), `progress.js`, `catalog.js` |
| `src/life/`, `src/audio/`, `src/camera/`, `src/assets/` | ambient life, synthesized paper sounds + music, follow camera + views, asset loader |
| `scripts/` | `test-sailing.mjs` (10 checks), `test-dungeon.mjs` (15 checks), `sea-map.mjs <seed>` (ASCII island map), `gen-dungeon-sheet.py` + `gen-cave-entrance.py` (art-in-code generators, I3) |
| `docs/` | `WALKTHROUGH.zh.md` (中文总览), `shots/` (screenshots per milestone) |
| root docs | `README.md`, `architecture.md`, `decisions.md` (D0–D19), `issues.md` (I1–I22), `progress.md` |
| `index.html` | game shell + inline loading page (D18) |
| `vite.config.js` | dev server + plugin writing asset totals into the page for the loading bar |

## How to run

```
npm ci && npm run dev            # http://127.0.0.1:5273/
node scripts/test-sailing.mjs    # sailing maths checks (10)
node scripts/test-dungeon.mjs    # dungeon generator + cave checks (15)
node scripts/sea-map.mjs 7       # ASCII map of the islands for a seed
npm run build                    # production build
```

Controls: **W/S** sail up/down (3 steps) · **A/D** rudder · **Tab** chart · **N** night ·
**M** music · **V** view · **?** `?seed=N` another sea, `?walk=1` walking game, `?ghost=1`
boat ignores land, `?quality=low|med|high` pins quality (disables the governor).

## Invariants (must keep holding)

1. **`?walk=1` gives the original walking game unchanged** — the upstream path is a live reference.
2. **The paper look comes from `materials.paper()` + post**, so code-built meshes (boat, sail,
   waves, lighthouse) inherit fibre/lighting for free — new art should stay code-built (I3).
3. **What you see and what you bump into are the same numbers** (D9): one island field drives
   collision, the water shader and the chart.
4. **Publish is from `main` only; hosting = Cloudflare Worker (D24, no GitHub Pages):**
   `npm run build` + `npx wrangler deploy` → `https://faltwerk.onlinedemo44.workers.dev/`
   (Pages does not come back without an explicit owner instruction).
5. **Never a silent freeze**: the loading page always communicates (D18/D19).
