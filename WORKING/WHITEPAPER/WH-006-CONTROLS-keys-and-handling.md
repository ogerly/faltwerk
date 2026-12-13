# WH-006 — Controls: keys, handling, functions

status: stable (created 2026-12-13, WP-2026-12-13-FEAT-UI-keys-tab-E-handling — the owner asked
"wir haben schon ein whitepaper die das händling und tasten und funktionen sauber aufführen?" →
there was none; this is the stable reference)
source: src/main.js (the key handlers), src/game/{atlasmap,dungeonmap}.js (the map keys),
src/player/controls.js (move/run/stroll), src/game/helm.js (sail/rudder), decisions.md (D20),
the owner's key list (2026-12-13)

## The principles

1. **Karten immer über Tab** (owner, 2026-12-13): the chart opens with Tab — on the surface
   (the atlas) AND below (the dungeon chart). E is NOT a map key in the sailing world.
2. **E = benutzen** (owner): E is the USE / interact key. Boarding & disembarking is its first
   function ("ist auch einsteigen, aber es wird noch mehr benutzt werden können") — more
   interactions will hang on E over time.
3. **The walk game (?walk=1) is upstream** (Invariant 1): it keeps its own keys — map on E + Tab,
   board on L. None of the sailing-world rebinds apply there.
4. **L is free** in the sailing world (was board, now E); it only still means board in the walk game.
5. **I = Invantar** (owner): everything collected lives under I — the chart's legend
   ("liegt momentan unter der karte") takes its own page: `src/game/inventory.js`, a paper page
   like the charts, open with I in BOTH realms (the save is one above and below), the pages
   replace each other (only one paper page at a time). Sailing world only (`?walk=1` upstream).

## The keys (sailing world)

| key | on the surface | below (dungeon) |
|---|---|---|
| **WASD / arrows** | sail (W/S) & rudder (A/D) — in the boat | move (click also works) |
| **Shift** (held) | — (boat: no effect) | **schnell** (run, ×1.8) |
| **Ctrl** (lone tap) | — | slow stroll (×0.6, upstream) |
| **Tab** | **the chart** (the atlas) | **the chart** (the dungeon) |
| **E** | **benutzen** → board / leave (L's old job) | reserved (benutzen — nothing yet) |
| **I** | **the inventory** (the gathered: keepsakes, lamps, lighthouses, caves visited) | the inventory (the save is shared) |
| **N** | day / night | toggles the SURFACE day/night (applies when back above; the dungeon stays lantern-lit) |
| **M** | music on / off | music on / off |
| **V** | next view | next view |
| **Esc** | close the chart | close the chart |
| **L** | free (upstream: board) | free |

While a chart is open (both pages): **WASD / arrows / drag** pan, **wheel / + / −** zoom,
**Esc / Tab / a plain click** closes. The inventory page (I): **Esc / I** close.
Only ONE paper page at a time — the pages replace each other (I closes an open chart, Tab
closes an open inventory). Walking input is paused while any page is open (`game.modal()`
gates the walker and the cave/exit triggers).

## The keys (walk game, `?walk=1` — upstream, unchanged)

| key | function |
|---|---|
| WASD / arrows / click | move (W/S = sail when aboard the boat, A/D = rudder) |
| **Shift** held / **Ctrl** tap | run (×1.8) / stroll (×0.6) |
| **E or Tab** | the atlas chart (upstream) |
| **L** | board / leave (upstream, D20) |
| N / M / V | night / music / view |
| Esc | close the chart |

No cave, no dungeon chart, no lighthouse/cave legend rows, no keys line — Invariant 1.

## The URL parameters

`?walk=1` the upstream walk game · `?seed=N` another world (deterministic) ·
`?quality=high|mid|low` fixed quality rung · `?mute=1` start muted · `?hint=0` hide the hint
· `?night=1` start at night · `?ghost=1` ghost mode (no saving) · `?life=0` / `?animals=0`
disable the life layers.

## Where the key lists live (keep them in sync)

- **The chart pages' small print** (the owner's list, both pages):
  `WASD moving (bewegen) · Shift schnell · Tab Karte · E einsteigen · I Invantar · V ansicht · M Musik · N Nacht`
  — drawn in `atlasmap.js` (sailing world only) + `dungeonmap.js`; small italic serif.
- **The in-game hints**: `HINT_SAIL` + `HINT_DUNGEON` in `main.js` (the flash line).
- **README** controls line (the plain list).
- **WH-006** (this file) = the stable truth; decisions.md records the change (L→E, Tab-always).

## Invariants

- **Invariant 1** (`?walk=1` upstream) — the key rebinds are sailing-world only (the board key is
  `sailing ? 'KeyE' : 'KeyL'` in `main.js`; the atlas map keys are Tab-only in the sailing world,
  Tab+E in the walk game).
- **Determinism** untouched — keys are input, not world generation.
- **I3** — the key list is ink on the paper page, no new UI chrome.
