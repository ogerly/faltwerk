# WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys

status: closed (2026-12-13, P0–P3 shipped + deployed; owner's live review of E-above / E-below pending)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: FEAT / SUBTOPIC: UI
date: 2026-12-13
continued_from: WP-2026-12-12-FEAT-DUN-dungeon-landscape (closed)

## Request

Owner (Tianyi), 2026-12-13, after the README round:

> *"jetzt bitte in neues workpaper anlegen. wenn wir die höhle betreten dann
> fehlen die MAP die ich mit E aufrufen kann. deweiteren fehlen die angaben
> welche tasten belegt sind.*
> *- shift: rennen*
> *- L: boot aus / einsteigen*
> *- E: karte, explorer und was man gesammelt hat.*
> *- laternen sind da die lampen die angehen wenn man auf dem land unterwegs ist.*
> *- es fehlen die lichter anzahl der leuchttürme*
> *- die besuchten höhlen. die höhlen solten auf der karte besser zu erkennbar sein.*
> *- es sollte auch eine auflistung der tastenfunktionen geben."*

## What the code says (verified 2026-12-13)

- **E is already the map key on the surface** (`atlasmap.js:711`: `Tab || KeyE`
  toggles the paper chart page); Tab works too. The page shows the explored
  patchwork + a legend strip from `progress.summary()` (cells, scraps by kind,
  lanterns).
- **The dungeon has no map by design (D25):** `main.js:173` stops Tab/E in the
  dungeon realm ("the paper chart is a surface thing — it must not open in the
  dungeon"). → the owner now wants the map BELOW too. This request supersedes
  that D25 detail: the SURFACE chart stays surface-only, but a DUNGEON chart is
  new.
- **Shift = run already exists** (upstream `controls.js:311`, with Control =
  stroll) — it works in the walking mode, including the dungeon realm; it just
  needs to be documented (hint, legend, README).
- **L = board / disembark** (D20) — works in both directions, in the hint.
- **Progress is per seed** (`progress.js`, localStorage `popup-atlas:v1:<seed>`):
  `cells` (explored), `scraps` (collected + counts), `lanterns` (lit lamps —
  lighthouses share this section via `progress.light`). Explore tracking
  (`game.update`) runs on the SURFACE realm only — dungeon cells are not tracked
  today (so the surface chart is not polluted, and there is no data for a
  dungeon chart yet).
- **Lighthouse count** exists as data (`lighthouses.litNearby` + the site list)
  but is not shown as its own legend row (lanterns are one lump).
- **The cave** is one deterministic cell per world (`seagen.caveCell`); the
  surface chart draws it like any explored land patch — no distinct marker, and
  "visited" is not tracked.

## RFL

- **D25 / WH-005:** the dungeon-realm gate ("the chart is a surface thing") was
  a D25 implementation detail; the owner now supersedes it: the dungeon gets its
  OWN map. No other D25 conflict.
- **Invariant 1 (`?walk=1`):** the walk world keeps upstream behaviour — the
  dungeon map + legend changes live in the SAILING world only (as with all of
  D25).
- **I3 / paper look:** the dungeon chart reuses the atlas-page paper idiom (the
  paper page, ink, legend strip) — no new art style.
- **PROJEKT-READ:** config first (new tunables → `CONFIG.dungeon` /
  `CONFIG.game`), project docs in English, keys documented (hint + README + the
  page's legend).

## Plan

### P0 — dungeon exploration data (the basis for the map below)
- Track the walker's visited DUNGEON cells (the dungeon realm records cells as
  he walks — the `game.update` idiom, dungeon flavour) in a SEPARATE store
  section (e.g. `progress.dungeonCells`): surface and dungeon charts must never
  mix — both realms share the coordinate space, so a dungeon cell (4,3) must not
  appear on the surface chart (and vice versa).
- **Cave-visited flag** (per seed): set when the walker enters the cave (the
  `enterDungeon` moment) — "die besuchten höhlen".
- **Gate:** pure checks (surface/dungeon separation, determinism, the flag
  flips on enter) + the existing suites green.

### P1 — the dungeon map (E / Tab below)
- The dungeon realm gets its own paper-page chart — the atlas-page idiom, a new
  `dungeonmap.js` beside `atlasmap.js`: visited rooms + corridors as the
  patchwork, lit torches / lamps as marks, the **EXIT room flagged** (banner +
  marker — "find the banner"), the traveller's pin; zoom / pan / fit like the
  surface page.
- `main.js`: the Tab/E gate flips from "block below" to "open the REAM'S chart"
  (surface → atlas page, dungeon → dungeon page); `game.modal()` covers both,
  so walking input stays paused while either page is open.
- **Gate:** build green; E/Tab opens the dungeon page below, Esc closes; the
  surface page is unchanged; `test-dungeon.mjs` + `test-sailing.mjs` green.

### P2 — the explorer legend (both pages)
- **Lighthouses:** their own legend row — "Lighthouses lit X / Y" (distinct
  from the lamps row), from the lighthouses API.
- **Caves:** the surface chart draws the cave as a DISTINCT marker (a dark arch /
  mouth glyph at `caveCell`) so it is "besser zu erkennen"; the legend shows the
  cave state (visited ✓ / not yet).
- **Keys:** a legend row listing the key functions (see P3) — "es sollte auch
  eine auflistung der tastenfunktionen geben".
- **Gate:** the owner's browser: E on the surface (new legend rows + the cave
  marker) and E below (dungeon map + the same legend).

### P3 — the key list (everywhere it helps)
- In-game hint (the `HINT_SAIL` line + the cave hint): + **Shift run**, +
  **E map**, + **WASD / click move**, + **Esc close** — L already there.
- README controls line: + Shift run, E map, WASD / click walk, Esc.
- (Shift-run itself already exists — upstream `controls.js`; verified it works
  in the dungeon realm, documented only.)
- **Gate:** hint + README + the legend agree; no behaviour change to test.

## Open question (owner)

- ~~"die besuchten höhlen" (plural): today a world has exactly **ONE** cave…~~
  **RESOLVED 2026-12-13 (D26):** the world now has **several caves** — the cave field
  (`src/world/cavefield.js`, WP-2026-12-13-ARCH-WORLD, closed) rolls one cave per land mass
  (rare, size-band probability), each with its own cell/variant/size step/dungeon seed.
  → The legend becomes a **list of visited caves** (name/variant + "visited ✓"), and the
  surface chart gets **one marker per cave** (a dark arch / mouth glyph at each cave cell —
  the cave cell is now `caveField.caveAt(x,z).cell`, exposed on the sea generator). The map
  mechanism itself (E/Tab, dungeon gets its own chart) is unchanged.

## Execution log

- 2026-12-13: workpaper opened; code verified (E/Tab = the surface chart; the
  dungeon gated by design in `main.js:173`; Shift-run already exists; progress
  per seed with surface-only explore tracking; lighthouse data present but not
  shown separately; no cave marker / visited flag).
- 2026-12-13: **P0 done** — `progress.js`: the dungeon cells live PER CAVE
  (`dungeons: { caveId: { cells } }`, caveId = the cave's cell "x,z", stable per
  seed — each cave opens into its own dungeon with its own coordinate space, so a
  cell (4,3) in cave A is not a cell (4,3) in cave B; the surface `cells` store
  stays untouched) + `caves` (the visited list, with variant/step/dunSeed info for
  the legend names). New API: `exploreDungeon/exploredDungeon/eachDungeonCell/
  dungeonCellCount/dungeonCaveIds` + `visitCave/caveVisited/caveInfo/eachCave/
  caveCount`; new bus events `game:dungeon-explore`, `game:cave-visited`;
  `summary()` + `reset()` + the save shape cover both (old saves load: unknown
  sections are simply absent). 5 new pure checks in `test-dungeon.mjs`
  (separation, per-cave stores, idempotent `visitCave` + single event, per-cave
  event scoping, reset) → suite 23/23, `test-sailing.mjs` 10/10.
- 2026-12-13: **P1 done** — new `src/game/dungeonmap.js` (same paper-page idiom
  as `atlasmap.js`: one screen quad after the post chain + two canvas textures,
  redrawn only on open / view-leave / progress change; the dungeon page is read
  by lantern light, always). It charts the CURRENT cave's explored cells (via
  `progress.eachDungeonCell` + the live generator `ctx.getGen` for floor / wall /
  doorway / prop / exit), the lit torches & lamps as marks, the EXIT room flagged
  ("THE WAY UP" banner), the traveller's pin, zoom / pan / fit, Esc / click to
  close. Realm-gated input (each page owns E/Tab in its own realm — the D25
  global gate in `main.js` is removed); `game/index.js` creates the chart only
  where the dungeon realm exists (`?walk=1` never does, Invariant 1),
  `game.updateDungeon(dt, caveId)` tracks cells into the cave's own store (its own
  last-cell state — a new cave is a new coordinate space), `game.modal()` covers
  BOTH pages. `main.js`: `enterDungeon` records the cave in the visited list; the
  dungeon branch runs `updateDungeon`; the render hook draws the page after
  `post.render` (no-op while closed).
- 2026-12-13: **P2 done** — `atlasmap.js`: cave mouths get a DISTINCT dark-arch
  marker on the chart (at each `wfc.caveAt` cell in the drawn window, charted
  land only — `?walk=1` has neither, guarded) + legend rows: **Lighthouses lit**
  (their own row, split out of the lanterns count, which now counts lamps only)
  and **Caves visited** (the count) + a **keys line** under the legend (the
  sailing world only, Invariant 1). The dungeon page carries the same: rooms /
  torches lit / lamps lit / the way up / caves visited + the visited-cave list
  (variant + position per cave) + the keys line.
- 2026-12-13: **P3 done** — `HINT_SAIL` + `HINT_DUNGEON` now list the keys the
  owner asked for (Shift run · E map · WASD / click move · Esc · L board / leave);
  the README controls line + "what it can do" updated (the chart, both realms,
  the cave markers). Config: the page's tunables live in `CONFIG.game.dungeonmap`
  (config-first).
- 2026-12-13: gates — `test-dungeon.mjs` 23/23, `test-sailing.mjs` 10/10,
  `npm run build` green, headless smoke of `createDungeonMap` (create / events /
  dispose) green.
- 2026-12-13: **Deployed** (Worker `faltwerk`, bundle `index-CszZ6Nyd.js` live,
  `?walk=1` 200, the bundle carries the new code) for the owner's live review.
  Workpaper closed; whitepapers WH-003 (chart row) + WH-005 (dungeonmap row +
  verification) updated; LTM 25; diary entry.

## Next

- Owner's browser: E on the surface (lighthouses row, caves row, keys line, the
  dark-arch cave markers) and E below (the dungeon chart: rooms, torches, lamps,
  "THE WAY UP", the visited-cave list, the keys).
- If a legend row feels cramped at his screen size: tune `CONFIG.game.dungeonmap`
  / the atlas legend widths — no code.
- Candidate follow-ups (owner's call, NOT built): the cave's name on the markers
  (a short label), a "not yet visited" state per cave in the list, minimap.
