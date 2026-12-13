# WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys

status: open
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
