# WP-2026-12-13-FEAT-UI-inventory-I-key

status: closed (2026-12-13, implemented + deployed; owner's live look at the page pending)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: FEAT / SUBTOPIC: UI
date: 2026-12-13
continued_from: WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys (closed)

## Request

Owner (Tianyi), 2026-12-13:

> *"bitte ein workpaper anlegen das wir das, was wir eingesammelt haben, unter*
> ***I = Invantar*** *haben."*
>
> *"I = INventar liegt momentan unter der Karte."* (its current home: the chart's legend)

## What the code says (verified 2026-12-13)

- **"Das eingesammelte" = four saved lists** (all in `progress.js`, per seed):
  - **Keepsakes** (`scraps` + `scrapCounts`): five biome keepsakes (leaf, shell, snowflake,
    blossom, feather) + the night star — `src/game/scraps.js`, floating on open water at sea.
  - **Lit lamps** (`lanterns`, keys `cx,cz,i`) — `src/game/lanterns.js`.
  - **Lit lighthouses** (`lanterns`, keys `lh:rx,rz`) — `src/game/lighthouses.js`.
  - **Visited caves** (`caves`, with variant/step/dunSeed) — the cave field, D26.
- **Today it is only shown in the chart legend** (the owner: "liegt momentan unter der karte"):
  scraps by kind, lanterns, lighthouses, caves-visited — small glyphs + counts on the paper page
  (`atlasmap.js` legend, `dungeonmap.js` legend strip). No dedicated key, no page, no detail.
- **There is NO upstream collection screen in the fork** (verified: no `collection`/`inventory`
  UI module) — the walk game only carries the same legend.
- **The future vision (LTM 14, owner 2026-12-09):** items — chopping wood, collecting, storing
  (e.g. to build a boat). The inventory is the natural home for those later; design for it.
- **I is free** in the sailing world (verified: no `KeyI` handler anywhere) — the rebind of
  2026-12-13 (L→E, map→Tab) left I untouched; the walk game also has no I (upstream).

## RFL

- **Invariant 1 (`?walk=1`):** the walk game is upstream — no I key there. The inventory lives in
  the SAILING world (where all the collected stuff is), like everything else since D25.
- **I3 / paper idiom:** the inventory page (if a page) reuses the atlas/dungeonmap paper-page
  idiom — no new UI chrome, no DOM overlay.
- **WH-006 (controls):** I = Invantar is already the stable reference (the key is reserved; this
  workpaper delivers it).
- **PROJEKT-READ:** config first (any tunables → `CONFIG.game`), docs in English,
  deterministic (the inventory is SAVED state — no generation involved).
- **One page at a time:** `game.modal()` must cover the inventory page too; Tab/E/I must never
  open two pages (the realm gates already do this for the two charts).

## Plan (sketch — refine when building)

- **P0 — the content contract:** what goes in the inventory (keepsakes by kind + count; lit lamps;
  lit lighthouses; visited caves with variant + position; LATER: dungeon items — wood etc.).
  Decision: the SAME four lists as the legend, or a superset (e.g. also the not-yet-lit lighthouses
  you've seen)? — owner to confirm.
- **P1 — I opens the inventory page:** a third paper page beside atlas/dungeonmap
  (new `src/game/inventory.js`, the same idiom: one quad + canvas textures, free while closed).
  Realm: BOTH (the inventory is shared above and below); opens on I in both realms;
  `game.modal()` covers it; opening it closes the chart and vice versa.
- **P2 — the pages point to it:** the key line already says "I Invantar" (done 2026-12-13) —
  verify it reads true after P1.
- **P3 — docs:** WH-006 (I = active), README, hints; tests for the content contract; build; deploy.

## Open question (owner) — RESOLVED 2026-12-13 (owner: "also I funktioniert noch nicht." = build it now)

- **What goes in:** (a) — the four collected lists (keepsakes by kind + count, lamps lit,
  lighthouses lit, caves visited with variant + position). No "seen but not collected", no
  future dungeon items yet — the page is built from the `progress` API and the same four
  sections join as the future items appear (LTM 14: wood / stone etc.).
- **Page or list:** a **full paper page** like the charts (the idiom the owner's list of keys
  already implies: "I Invantar" beside "Tab Karte").

## Implementation (2026-12-13)

- **P0 — content contract:** `inventoryContent(progress)` in `src/game/inventory.js` — pure,
  testable: keepsakes by kind (via `summary().scraps`) + total; **lamps = lanterns minus
  lighthouses** (the keys split, like the atlas legend: `lh:` prefix); the visited caves
  (`eachCave`, variant + position, the dungeonmap's naming); cells explored; an `empty` flag
  (the "nothing yet" line).
- **P1 — the page:** new `src/game/inventory.js` — the SAME paper-page idiom as the charts
  (I3): one screen quad after the post chain (the charts' slide-in vertex shader + the charts'
  paper/night fragment shader, without the map window) + ONE canvas texture (cream cardstock
  mottling/fibres/specks, the double neatline, the ink). Title "INVENTAR — what the world has
  given"; sections **Keepsakes** (the six glyphs by kind + count + name — the SAME shapes as
  the legend, now exported from `atlasmap.js`: `scrapShape` is the single source), **Lights**
  (lamps + lighthouses side by side, the legend's two rows), **Caves visited** (arch + count +
  each by name and place, the dungeonmap's list), the explored-cells footnote. Zeroes are
  drawn DIM (the legend's 0.32 alpha — the page shows what there is to gather). Redraws only
  on `game:collect` / `game:lantern` / `game:cave-visited` / `game:reset` / `resize`.
- **P2 — input + modal:** **I opens / closes in BOTH realms** (the save is one above and
  below); **Escape closes**; only one paper page at a time — **the pages replace each other**
  (I closes an open chart, Tab closes an open inventory; `atlasmap.js` + `dungeonmap.js` got
  the one-line `ctx.game.inventory.show(false)` before their `api.toggle()`). `game.modal()`
  covers the page (walking input paused); created ONLY in the sailing world
  (`deps.world.isSea` — `?walk=1` stays upstream, Invariant 1); `update()` runs in
  `game.update` AND `game.updateDungeon` (shared by both realms); render hook in `main.js`
  after the charts. Config: `CONFIG.game.inventory` (duration/lift/liftPitch/texture).
- **P3 — docs + gates:** new test in `test-dungeon.mjs` (the content contract incl. the
  lamp/lighthouse split + reset) → suite 25/25; test-sailing 10/10; build; WH-006 (I =
  active); README (controls + "what it can do"); workpaper closed.

## Execution log

- 2026-12-13: workpaper opened (owner's request, verbatim above); code verified (the four saved
  lists, no upstream collection screen, I free in both worlds).
- 2026-12-13: owner: "also I funktioniert noch nicht." → the questions resolved (content = the
  four collected lists; form = a full paper page like the charts) and **implemented** per
  P0–P3 above. Gates: test-dungeon **25/25** (+ the content contract) + test-sailing **10/10**
  + build green (`index-DA9YvupY.js`); **deployed** — live bundle verified (KeyI handler + the
  page strings in it, `?walk=1` 200). WH-006 (I = active), README (Gather it + controls),
  workpaper closed.
