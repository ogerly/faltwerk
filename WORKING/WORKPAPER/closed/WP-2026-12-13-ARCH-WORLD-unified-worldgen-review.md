# WP-2026-12-13-ARCH-WORLD-unified-worldgen

status: closed (2026-12-13 — owner live review of the balance pending, see "Next")
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: ARCH / SUBTOPIC: worldgen
date: 2026-12-13
continued_from: WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys (open), WP-2026-12-12-FEAT-DUN-dungeon-landscape (closed)

## Request

Owner (Tianyi), 2026-12-13 — after approving P0–P3 of the dungeon-map workpaper, a new, broader
direction. Verbatim:

> *"1. ok / 2. ok / 3. ok / 4. ok"*
>
> *"frage: wir haben eine endlose welt. eine höhle macht dann keinen sinn. ich hatte schon mal
> erwähnt das höhlen durch einen zufallsmechanismus zu 10% auf der endlosen welt auftaucht. auch die
> gröss der höhle und was in der höhle ist soll automatisch zufällig sein."*
>
> *"schau bitte noch mal das repro an. WORKING\TOOLS\papercraft an."*
> *"und ich habe das hauptpaper mit in tools gelegt. WORKING\TOOLS\papertrails. das ist das repro von
> dem diesen projekt ein fork ist. die see und boot wurde hier dazugebaut."*
> *"aber wir brauchen nicht nur inseln. wir brauchen auch dieses land. von daher sollten wir noch mal
> prüfen in einem weiteren workpaper ob alles sauber zusammen läuft."*
> *"und die configs sollten zusammen liegen."*
> *"und wir müssen uns gedanken machen wir wir die verteilung und berechnung momentan ist. wie wird
> land berechnet? wie wird die see und inseln berechent. und wie berechnen wir die dungeons."*
> *"wir richten uns an dem hauptpaper d:\Entwicklung\Projekte\paperboat\WORKING\TOOLS\papertrails"*

→ This is a **review + design workpaper**, not an implementation. The owner asks us to (a) understand
how land / sea + islands / caves / dungeons are each computed, (b) check that they fit together cleanly
in ONE endless world, (c) move toward **random caves at ~10 % with random size and content**, (d)
**consolidate the world configs**, and (e) keep **papertrails** as the reference. No code yet — the
owner decides the forks, then we build.

## The reference, verified (2026-12-13)

- **`WORKING/TOOLS/papertrails/`** = the upstream this project forks. `package.json` name `papertrails`,
  *"a paper traveller walks across an endless pop-up book (Three.js walking toy)"*. Its `src/world/` is
  `book / cards / fold / tiles / wfc / world` and its `src/core/config/` is
  `animals / assets / audio / fold / game / life / player / render / shared / wfc / world`.
  **There is no `sea.js`, no `cave.js`, no `dungeng.js`, no `seagen.js`, no `lighthouses.js`.**
  → papertrails is **pure endless LAND**: a chunked wave-function-collapse world with rivers, roads,
  villages, biomes (see `src/world/wfc.js` header). It is the "land" the owner means.
- **`WORKING/TOOLS/papercraft/`** = the *agent skill* (the craft method + paperkit libs), not a world.
  It is the style/quality reference, not the world-gen reference.

## Current state (verified 2026-12-13)

### Three generators, two of them ours

| Generator | File | What it produces | Selection |
|---|---|---|---|
| **Land** (upstream) | `src/world/wfc.js` (1218 L) | Endless land: 8×8 chunks solved by WFC; rivers (corner-label field), roads (one per chunk → connected), villages, biomes. Rich, networked. | `?walk=1` |
| **Sea + islands** (ours) | `src/world/seagen.js` (215 L) | **Replaces** `wfc.js` with the SAME public API (`seed, get, peek, ensureRegion, size, stats, chunkSize, chunkInfo`). A value-noise field `field(x,z)`: `<0` sea, `>0` land; a cell fully land gets an upstream island tile, otherwise the printed 'sea' tile (the page shader paints water/beach from the same field). | default |
| **Dungeon** (ours) | `src/world/dungeng.js` (229 L) | Endless dungeon, SAME public contract. A block lattice: every block is a ROOM; a parent-corridor chain guarantees connectivity to the ORIGIN block = the fixed EXIT ROOM (banner + torches + trigger). | the realm below the cave |

All three are deterministic from `(seed, coords)` — chunk/cell order independent, evicted cells
regenerate identically. That invariant is what makes streaming work and must be preserved.

### How they are wired (`src/main.js`)

- `sailing = CONFIG.sea.enabled !== false && params.get('walk') !== '1'`
- **`const wfc = sailing ? createSeaGen({ seed }) : createWFC({ seed });`** → the surface world is
  **either** the sea **or** the land, never both at once. They are mutually exclusive today.
- The cave is **one** cell: `const caveCell = findCaveCell(...)` (a ring search near the first island)
  and **one** variant per world seed (`pickCaveVariant(seed)`: stone / rare mine). `cavePos` is that
  single cell.
- The dungeon is **one** global instance: `gen = createDungeonGen({ seed })`, one EXIT ROOM at the
  origin. `enterDungeon()` teleports the walker to `gen.exitSpawn`; `leaveDungeon()` returns him to the
  single `cavePos`.
- Realm switch is a visible toggle (`realm = 'surface' | 'dungeon'`); the walker is the only system that
  crosses realms, via the `realmWorld` facade (so `traveller.js` / `controls.js` stay untouched).

### Where the world configs live (the scatter the owner wants fixed)

| Config file | Holds |
|---|---|
| `config/sea.js` → `sea.world` | island noise (scale, octaves, threshold, firstIsland, landMin, tileWeights) |
| `config/sea.js` → `sea.lighthouses / .game / .boat / .sail / .wind / .waves / .perf / .motion` | the sea's pieces |
| `config/wfc.js` | the LAND generator (rivers, roads, biomes, tile weights, rotations) |
| `config/dungeon.js` | the dungeon (blocks, rooms, corridors, palettes, creatures, exit room) **+ the cave** (`caveVariant`, `caveMineChance`, `cavePxUnit`, `caveDressRadius`, `caveDressBoost`) |
| `config/world.js` | streaming / reveal / cards / walkable (shared by surface + dungeon realms) |

→ The "world" tunables are split across **four** files, and the cave (a surface feature) sits inside
`dungeon.js`. That is the "die configs sollten zusammen liegen" problem, concretely.

### The cave today (what "eine Höhle" means now)

One deterministic land cell near the first island, one of two hand-built art variants, a fixed size
(`cavePxUnit`), opening into the ONE shared dungeon. "Besuchte Höhlen" (plural) and "10 % of the world"
do not exist yet — there is exactly one, and it is the same shape and scale in every seed (only the
stone/mine roll and the dressing ring vary).

## The gaps (owner's vision vs. current)

| Owner wants | Current | Gap |
|---|---|---|
| Caves at **~10 %** of the endless world | **one** cave, near the first island | No spatial distribution / density knob; no "cave field" |
| Cave **size random** | one fixed `cavePxUnit` | No per-cave scale roll |
| Cave **content random** | one global dungeon, fixed exit room | No per-cave dungeon instance / seed |
| **Land AND sea** in the world | land (`?walk=1`) and sea (default) are **exclusive** | No unified land+sea world |
| "not only islands, also this land" (papertrails' land) | sea world has islands; land world is separate | Land and sea don't share one generator / one world |
| **Configs together** | world tunables in 4 files | No consolidated world config |
| Reference = papertrails | sea replaced the WFC | The rich land (rivers/roads/villages) is off the default path |

## Central design decisions (the forks the owner must pick)

These are independent enough to decide separately. I give a recommendation for each, but the owner rules.

### D-A — Land + Sea: one world or two?
The crux. Today they are mutually exclusive. Options:

- **A1 — Unified generator (recommended if the owner wants one seamless world).** One field decides,
  per cell: open sea / beach / land. Land cells reuse the papertrails land (tiles, and where it fits the
  river/road/village structure); sea cells use the sea tile + shader. One `gen`, one world, the boat sails
  the same cells the walker walks. Caves sit on land. *Cost:* the richest piece of papertrails (the WFC
  river/road network) does not trivially run "inside" a noise field — this is the main engineering risk
  and the reason to scope it carefully.
- **A2 — Two worlds + a bridge.** Keep `wfc.js` land and `seagen.js` sea as they are; add a rule that
  caves can appear on BOTH (land caves + island caves), and the dungeon below is shared or per-cave.
  Less risky, keeps the proven generators, but "land and sea" stay two modes rather than one place.
- **A3 — Sea-dominant, land as islands (status quo, extended).** Keep the sea world as the world; make
  its land massier and more varied (bigger islands, some with the papertrails land pieces); caves on the
  islands. Smallest change; does not fully deliver "this land".

> What I need from the owner: **which of A1 / A2 / A3 is the target world?** This drives everything else.
> (A1 is the most faithful to "wir brauchen auch dieses land … wir richten uns an papertrails", but is the
> biggest build. A2 is the safe middle. A3 is the cheapest.)

### D-B — The "10 %": 10 % of WHAT?
A cave is a single tile today; "10 % of cells" would put a cave in most of the land. So "10 %" must mean
10 % of some coarser unit. Candidate definitions (all deterministic from seed):

- **B1 — per region:** a coarse grid (e.g. every `R×R` cells is a region); each region rolls a cave with
  probability 0.10 and, if so, places it on a suitable land cell inside the region. Tunes density by `R`
  and the probability. Clean, bounded, easy to test ("how many caves per N² cells").
- **B2 — per island / landmass:** each contiguous land region rolls a cave with p=0.10. Ties caves to
  land shape; density follows island count (depends on the island noise).
- **B3 — per chunk:** reuse the 8×8 chunk lattice (like lighthouses do: `sea.lighthouses.region`); each
  chunk rolls a cave with p=0.10 on a land cell. Reuses an existing idiom.

> I need from the owner: **which unit (B1 / B2 / B3), and is 10 % the target density or a starting value
> he will tune?** (Recommendation: B1 with a `CONFIG.world.caveDensity` knob defaulting to 0.10, region
> size a knob — it is the most predictable and testable.)

### D-C — Random size + content = a dungeon per cave?
"die Größe der Höhle und was in der Höhne ist soll automatisch zufällig sein." Two sub-parts:

- **C1 — entrance size:** roll a per-cave scale (e.g. 0.8–1.4 × `cavePxUnit`) from the cave's position
  hash. Cheap, pure config.
- **C2 — content:** give **each cave its own dungeon instance**, seeded from the cave's position
  (`seed ^ cavePosHash`), so the rooms, corridors, palette mix, creatures and the exit layout differ per
  cave. This changes the current single-global-dungeon model: `enterDungeon(cave)` must build/bind that
  cave's generator and its own exit room, and `leaveDungeon` must return to THAT cave. The streaming +
  facade already support "a realm per generator", so this is a wiring change, not a rewrite — but it is
  the real work in this workpaper.

> I need from the owner: **confirm C2 (a distinct dungeon per cave)** and give a rough size range for C1
> (or say "you pick a sensible one"). Recommendation: yes to C2; C1 range 0.8–1.3×.

### D-D — Config consolidation (target layout)
Proposed shape (owner approves before we move files):

- **One `config/world.js` section (or a new `config/wc.js` "world composition")** that owns the *world
  composition* knobs: the land/sea split (A), the cave field (density, region size, size range — B/C),
  and the pointer to the dungeon generator. The existing `sea.world` (island noise) and `wfc` (land)
  stay as the *surface generators'* tunables, but the **world-level** composition (how land/sea/caves
  relate) lives in ONE place.
- **Move the cave knobs out of `config/dungeon.js`** into the world section (the cave is a surface
  feature; `dungeon.js` keeps only the *below* tunables). `dungeon.js` then becomes purely "the realm
  below", which is cleaner.
- Keep the owner's existing convention: **every look/feel knob in `CONFIG.*` so he tunes without code**,
  and the three generators keep their same public contract (that invariant is load-bearing).

## Plan (final, A3) — each step with a gate

- **P0 — the cave field** (`cavefield.js`): deterministic per-mass roll (size bands), cave cell, variant,
  size step, per-cave dungeon seed. Pure function of `(seed, mass)` — order-independent.
  **Gate:** a check that (a) is deterministic across call order, (b) puts caves only on land, (c) rolls the
  mine at ~`mineChance`, (d) gives larger masses a lower cave share; `test-sailing.mjs` green.
- **P1 — placement + per-cave dungeon** (`seagen.js`, `cave.js`, `dungeonworld.js`, `main.js`): cave tiles
  placed per the field (variant + size step), dressing per mass; `setGen` swaps the realm's generator;
  `enterDungeon(cave)` / `leaveDungeon()` bind + return the right cave; the trigger finds the nearest cave.
  **Gate:** two caves → two different dungeons + the return lands at the cave you came from;
  `test-dungeon.mjs` + `test-sailing.mjs` green; `?walk=1` unchanged (Invariant 1).
- **P2 — config consolidation (D):** `CONFIG.caves` holds all cave/distribution knobs; the cave knobs leave
  `config/dungeon.js`. **Gate:** the game reads the new paths; all suites green; no dead knobs.
- **P3 — A3 land** (`config/sea.js`): more massive islands / landmasses (threshold + a `mainland` bias),
  tunable. **Gate:** the owner's browser — bigger land, still a sea world; caves sit on it; `?walk=1` intact.

> The dungeon-map workpaper's multi-cave legend (visited-caves list + cave markers on the surface chart)
> sequences AFTER P0 (it needs the field to exist). `?walk=1` stays untouched throughout (Invariant 1).

## Decisions (owner, 2026-12-13)

> *"A3 umsetzen. B – bei der landmasse, höhlen gibt es selten. 5 - 10% pro landmasse / insel. also aller
> 20 bis 10 inseln gibt es mal eine höhle, oder bei grösser landmasse, dann unter 5 %. was denkst du ?
> C ausprobieren, muss ich mir live ansehen. eine config in unserem spiel. sinnvoll zusammenführen.
> alles sauber dokumentieren zwischendurch."*

- **A = A3.** The sea world stays the world; the land is **more massive** (bigger islands / landmasses), and
  the caves sit on that land. (A1/A2 are off the table for now.)
- **B = per land mass, rare, size-dependent.** A cave is a property of the **whole land mass (island)**, not
  of a region. Small island ≈ **10 %**, medium ≈ **7 %**, **large landmass < 5 %** (1 cave per 10–20 islands,
  rarer on big land). → implemented as a per-mass roll, probability = a band function of the mass's size
  (all bands tunable in `CONFIG.caves`). My recommendation (accepted): the band model is exactly the owner's
  numbers, and it is deterministic + tunable.
- **C = build it, the owner will judge it live.** Both parts: **C2** a distinct dungeon per cave (seed from
  the cave), and **C1** a random entrance size (quantised to a few size steps, each its own prototype).
- **D = one meaningful config.** The cave/distribution knobs are consolidated into a single `CONFIG.caves`
  section; the cave knobs leave `config/dungeon.js` (which keeps only the *below* tunables).
- **Document as we go.** This workpaper is updated at each step; the whitepaper (WH-005), LTM and diary are
  updated at the close.

## Concrete design (v1)

**The cave field (`src/world/cavefield.js`, new).** A deterministic map `(seed) → caves`. For each **land
mass** (a connected component of land cells in the sea field) it rolls one cave:

- **Mass = connected component of `isLandCell`**, found by a bounded flood fill (cap `caves.maxMassCells`);
  cached per mass so it runs once. The mass's canonical key is its lexicographically-minimal cell, so every
  cell of the mass resolves to the same roll (order-independent, deterministic — the streaming invariant).
- **Cave roll** = `hash(seed, massKey) < chanceForSize(massSize)`, where
  `chanceForSize` is the band function: `size ≤ smallMaxCells → chanceSmall (0.10)`;
  `≤ mediumMaxCells → chanceMedium (0.07)`; else `chanceLarge (0.04)` (owner's 5–10 % / <5 %).
- **Cave record** (when rolled): `{ cell:[cx,cz], variant:'stone'|'mine', step:0|1|2, dunSeed }` where
  - `cell` = a deterministic interior land cell near the mass centre (the entrance);
  - `variant` = the rare-mine roll (per cave, `caves.mineChance` ~15 %);
  - `step` = the entrance size step (0 small / 1 base / 2 large, from `caves.scaleSteps`);
  - `dunSeed` = a per-cave dungeon seed (`hash(seed, cell)`), so each cave opens into its own dungeon.
- A sea cell is never a cave; the flood fill only touches land.

**Placement (`seagen.js`).** `make(x,z)` asks the cave field `caveAt(x,z)`; if this cell is a cave entrance
and is land, it serves the cave tile `cave_${variant}_${step}` (the dressing ring now keys off the mass's
cave cell, per mass). The single `caveCell`/`caveVariant` are replaced by the field; `caveAt` is exposed.

**Per-cave dungeon (`dungeonworld.js` + `main.js`).** The one dungeon realm gains a `setGen(g)`: it keeps the
shared atlas + instanced meshes but swaps the generator and resets its streaming window. `enterDungeon(cave)`
binds `createDungeonGen({ seed: cave.dunSeed })`, walks to its exit room, and `leaveDungeon()` returns the
walker to **that cave's** cell. The trigger finds the nearest cave cell to the walker (any of them), so every
cave in the world is a door.

**Config (D).** New `src/core/config/caves.js` → `CONFIG.caves`:
`enabled, chanceSmall, smallMaxCells, chanceMedium, mediumMaxCells, chanceLarge, maxMassCells, mineChance,
scaleSteps, pxUnit, dressRadius, dressBoost`. The cave knobs are removed from `config/dungeon.js` (which
keeps only the *below* realm: blocks, rooms, corridors, palettes, creatures, exit room, look, streaming).

**A3 (more massive land).** `config/sea.js → sea.world`: lower the land `threshold` modestly and add a
`mainland` bias so the islands read as landmasses (all tunable; the owner tunes the amount live). The sea
keeps its character — this is "bigger land", not "mostly land".

**Out of scope for v1 (next):** the dungeon-map workpaper's multi-cave legend (visited-caves list, cave
markers on the surface chart) — it sequences AFTER the cave field exists. `?walk=1` (upstream land) is
untouched (Invariant 1).

## Relation to the open dungeon-map workpaper

`WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys` (P0–P3 approved) tracks **one** cave ("cave visited ✓",
a single cave marker on the surface chart). P0 of THIS workpaper (the cave field, multiple caves) supersedes
that premise: it becomes a **list of visited caves** and **multiple cave markers** on the surface map. I will
reconcile that workpaper's P2 (explorer legend) to the multi-cave model once P0 lands. The map *mechanism*
(E/Tab opens the realm's chart; the dungeon gets its own chart) is unaffected and stays as planned.

## RFL

- **papertrails = the reference** (owner: *"wir richten uns an dem hauptpaper … papertrails"*). It is pure
  endless land; our sea/cave/dungeon are the additions. The "land" the owner wants is papertrails' land.
- **Invariant 1 (`?walk=1`):** the upstream walking game must keep working unchanged; all world-gen work here
  lives in the SAILING world's composition (as with all of D25).
- **Determinism invariant:** every generator derives from `(seed, coords)` only, order-independent — the
  streaming + identical-regeneration guarantee. New cave/dungeon logic must stay inside it.
- **I3 (art in code):** cave/dungeon art stays code-generated from `scripts/`; the owner's vendored PNGs are
  canonical. Per-cave size is a *scale* of the existing art, not new art (unless the owner asks for new pieces).
- **PROJEKT-READ:** config-first (new knobs → `CONFIG.*`), project docs in English, keys documented.

## Execution log

- 2026-12-13: workpaper opened. Verified: papertrails = pure endless land (no sea/cave/dungeon files);
  `seagen.js` replaces `wfc.js` with the same public API; land (wfc) and sea (seagen) are selected
  mutually exclusively in `main.js`; the cave is one deterministic cell + one variant per seed; the dungeon
  is one global instance with a fixed exit room; the world tunables are split across `config/{sea,wfc,
  dungeon,world}.js`. Drafted the four design forks (A/B/C/D) + a provisional P0–P3 plan + open questions.
  No code touched (review workpaper).
- 2026-12-13: owner decided A3 / B (per land mass, 5–10 % small → <5 % large) / C (build it, judge live) /
  D (one meaningful config) + "document as we go". Decisions + concrete design recorded above.
- 2026-12-13: **P2 (config)** — new `src/core/config/caves.js` → `CONFIG.caves` (the per-mass probability
  bands, the entrance variant / mine chance / size steps / dressing); the cave knobs left
  `config/dungeon.js` (which keeps only the *below* realm + the triggers); `config.js` exports `caves`.
- 2026-12-13: **P0 (cave field)** — new `src/world/cavefield.js`: a cave is a property of each land mass
  (connected component of `isLandCell`, bounded flood fill + per-mass cache, order-independent); one roll
  per mass via the size bands; each cave rolls its cell / variant / size step / **per-cave dungeon seed**.
  Fixed a real bug found in review: `hash2` is `(x, y, seed)` (3 args) — the 4th (salt) was dropped, so
  variant/step/dunSeed shared one hash; now salted by XORing into the seed slot (independent rolls).
- 2026-12-13: **P1 (placement + per-cave dungeon)** — `cave.js` now registers every
  `(variant, step)` combo (model id `cave_<variant>_<step>`, 3 size steps); `seagen.js` places the cave
  tile per the field (variant + step) and dresses per mass; `dungeonworld.js` + `dungeonanimals.js` gained
  `setGen(g)` (swap the realm's generator + reset the window / spawns); `main.js` finds the nearest cave
  (any of them) and enters its own dungeon, returning to that cave.
- 2026-12-13: **P3 (A3 land)** — `config/sea.js → sea.world`: `threshold 0.6→0.55`, `islandScale 15→17`
  (massier land; tunable, owner judges live).
- 2026-12-13: tests — `test-dungeon.mjs` cave section rewritten to the field API (determinism, on-land,
  rarity + mine band, distinct dungeons, model registration, tile serving, dressing): **18/18**.
  `test-sailing.mjs` **10/10**. Build green; deployed to the Worker; live verified (new bundle, cave assets
  200, field markers in the bundle).

## Close (2026-12-13)

- **P0–P3 all landed and green:** cave field (`cavefield.js`), 6 cave tiles (`cave.js`), field placement +
  per-mass dressing (`seagen.js`), **per-cave dungeon** via `setGen` (`dungeonworld.js`,
  `dungeonanimals.js`, `main.js`), config consolidated into **`CONFIG.caves`** (the cave knobs left
  `CONFIG.dungeon`), A3 land (`sea.world.threshold 0.6→0.55`, `islandScale 15→17`).
- **Gates passed:** `test-dungeon.mjs` **18/18** (the cave section rewritten to the field API:
  determinism + order-independence, on-land, rarity + mine band, **distinct dungeon seeds per cave**,
  model registration, tile serving, dress ring) + `test-sailing.mjs` **10/10** + `npm run build` green.
  **Bug caught by the test:** `hash2` salt was silently dropped → mine share 36 % (fixed: salted via XOR).
- **Deployed per D24:** Worker `faltwerk` — live bundle `index-DSQyARmk.js` verified (cave-field markers
  present, cave assets 200). `?walk=1` untouched (Invariant 1); the determinism invariant holds
  (everything from `(seed, mass)` / `(dunSeed, cell)`).
- **Docs closed:** WH-005 updated (cave field + per-cave dungeon), WH-003 cave row, `architecture.md` §11,
  `decisions.md` (**D26**), `progress.md` (Session 7), LTM (24), diary.
- **Owner gate (pending):** *"C ausprobieren, muss ich mir live ansehen"* — the owner reviews the cave
  rarity / entrance sizes / per-cave dungeons / land-mass balance **live** and tunes `CONFIG.caves` +
  `CONFIG.sea.world` without code (every knob is config-first).
- **Next (sequenced, out of scope for v1):** the dungeon-map workpaper's **multi-cave legend**
  (visited-caves list + cave markers on the surface chart) — now unblocked by the cave field.

## File protocol

**New:** `src/core/config/caves.js`, `src/world/cavefield.js`.
**Edited:** `src/core/config.js` (export `caves`), `src/core/config/dungeon.js` (cave knobs out),
`src/core/config/sea.js` (A3 land), `src/world/cave.js` (per-(variant, step) tiles),
`src/world/seagen.js` (cave field), `src/world/dungeonworld.js` + `src/life/dungeonanimals.js` (`setGen`),
`src/main.js` (multi-cave trigger + per-cave dungeon), `scripts/test-dungeon.mjs` (field API).
**Untouched (owner-held):** `package-lock.json`, `docs/boot-candidates/`, `edit-test*.json`,
`WORKING/TOOLS/dungeon/` + `WORKING/TOOLS/papertrails` + `WORKING/TOOLS/papercraft` (references).
