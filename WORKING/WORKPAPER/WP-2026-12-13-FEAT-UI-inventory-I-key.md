# WP-2026-12-13-FEAT-UI-inventory-I-key

status: open (the next building block — planned 2026-12-13, owner asked for the workpaper; NOT built yet)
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

## Open question (owner)

- **What exactly goes in?** (a) the four collected lists (keepsakes, lamps, lighthouses, caves),
  (b) also things you've SEEN but not collected (unlit lighthouses in range?), (c) already the
  future dungeon items (a "wood / stone" section that stays empty until there is something to chop)?
- **Page or list?** a full paper page (like the charts) or a compact strip (like the legend, just
  under the I key)?

## Execution log

- 2026-12-13: workpaper opened (owner's request, verbatim above); code verified (the four saved
  lists, no upstream collection screen, I free in both worlds). NOT implemented — this is the
  next building block after the owner's live review of the map + key rebind (Tab/E).
