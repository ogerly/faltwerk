# Decisions

Newest first. Each entry: options → what was chosen → why (Tianyi's own words where they exist). Suggestions from Claude are labelled **(Claude's suggestion)**.

---

## D26 — The cave field: rare caves per land mass, each with its own size and its own dungeon (2026-12-13)
- Tianyi (2026-12-13, after the worldgen review in WP-2026-12-13-ARCH-WORLD): *"eine höhle macht dann keinen sinn. ich hatte schon mal erwähnt das höhlen durch einen zufallsmechanismus zu 10% auf der endlosen welt auftaucht. auch die gröss der höhle und was in der höhle ist soll automatisch zufällig sein."* + *"wir brauchen nicht nur inseln. wir brauchen auch dieses land."* + *"und die configs sollten zusammen liegen."*
- **A = A3 (owner, final):** the **sea world stays the world** — land and sea are NOT unified into one generator (A1) and NOT split into two worlds with a bridge (A2). The land is **more massive** (bigger islands / landmasses, `sea.world.threshold 0.6→0.55`, `islandScale 15→17` — tunable, the owner judges the balance live), and the caves sit on that land.
- **B = per land mass, rare, size-dependent (owner's numbers):** a cave is a property of the **whole land mass (island)**, rolled **once per mass** — small island ≈ **10 %**, medium ≈ **7 %**, **large landmass < 5 %** (*"also aller 20 bis 10 inseln gibt es mal eine höhle, oder bei grösser landmasse, dann unter 5 %"*). Implemented as `CONFIG.caves` size bands (`chanceSmall/smallMaxCells`, `chanceMedium/mediumMaxCells`, `chanceLarge`), all tunable without code.
- **C = build it, judge it live (owner: *"C ausprobieren, muss ich mir live ansehen"*):** **C1** each cave rolls its **own entrance size** (quantised to 3 steps `scaleSteps [0.85, 1.0, 1.2]` of the existing art — a scale of the canonical PNGs, no new art, I3); **C2** each cave opens into **its own dungeon** — a distinct generator seeded from the cave (`dunSeed`), bound on entry via `setGen(g)` (the shared dungeon realm + atlas keep working; the streaming window + animal spawns reset with the generator).
- **D = one meaningful config (owner: *"eine config in unserem spiel. sinnvoll zusammenführen"*):** all cave/distribution knobs consolidated into a new **`CONFIG.caves`** section (`src/core/config/caves.js`); the cave knobs leave `CONFIG.dungeon` (which now holds only the *below* realm + the trigger radii).
- **The cave field (`src/world/cavefield.js`):** a deterministic map `(seed) → caves` — a land mass = connected component of `isLandCell` (bounded flood fill, `maxMassCells 20000`, per-mass cache, canonical key = lexicographically-minimal cell → **order-independent**, the streaming invariant); one roll per mass; each cave rolls its entrance cell (interior near the mass centre), its **variant** (stone common / mine rare, `mineChance 0.15`), its **size step**, and its **dungeon seed** `dunSeed`. The sea generator serves `cave_<variant>_<step>` tiles (2 variants × 3 steps = 6 tiles, `cave.js` rewritten; the old single `findCaveCell`/`pickCaveVariant` are gone). Every cave in the world is a door: the trigger finds the **nearest** cave; entry binds that cave's dungeon; exit returns to **that cave's** cell.
- **Bug fixed during the build:** `hash2(x, y, seed)` takes 3 args — the 4th (salt) was silently dropped, so the variant/step/dunSeed rolls shared one hash (measured mine share 36 % vs. the target ~15 %). Now salted by XOR into the seed slot → independent rolls, mine back in the 10–20 % band.
- **Invariants kept:** `?walk=1` is the unchanged upstream walking game (caves/dungeons are in the SAILING world only); determinism — everything derives from `(seed, mass)` / `(dunSeed, cell)`, order-independent; I3 (art in code, the owner's vendored PNGs canonical).
- **Verified:** `scripts/test-dungeon.mjs` **18/18** (cave field: determinism + order-independence, on-land, rarity + mine band, distinct dungeon seeds, model registration, tile serving, dress ring) + `test-sailing.mjs` **10/10** + build green; **deployed to Worker `faltwerk`** per D24 (live bundle + cave assets verified) — the owner reviews the rarity / size / land-mass balance live and tunes `CONFIG.caves` / `sea.world` without code.
- **Sequenced after (open):** the dungeon-map workpaper's multi-cave legend (visited-caves list + cave markers on the surface chart) — now unblocked by the cave field.

## D25 — The dungeon: a second endless realm behind a cave entrance (2026-12-12)
- Tianyi: *"bitte ein workpaper anlegen und eine weitere landschaft / Dungon planen und umsetzen. hier sind example dateien. WORKING\TOOLS\dungeon"*
- His three decisions (2026-12-12, after the plan was presented): (1) entry = **a cave entrance IN the world** (not a URL param) — the player finds a cave mouth on the island, disembarks (L), walks in; (2) creatures = **ambient / roving, no combat**; (3) maps = *"die dungeons sollen wie die anderen karten endlos sein … wichtig es muss die selbe spielengine sein. die selbe art und weise."* → the dungeon is a **procedural, infinite realm built with the SAME engine patterns as the surface** (chunk contract, seeded hash fields, instanced paper cards) — not a single static 24×16 demo map.
- **Precedent = the sea (D2/D8):** `seagen.js` replaced `wfc.js` "with the SAME public API … so world.js, book.js, life, lanterns keep working unchanged." The dungeon follows the same pattern: `world/dungeng.js` (generator, same public contract as wfc/seagen) + `world/dungeonworld.js` (the realm, the walker contract `isWalkable/heightAt/clearance/surfaceAt`) + `registerCaveModel` (the sea-pattern tile). The walker gets a **realm-facade world** in `main.js`, so `traveller.js`/`controls.js` stay unchanged (invariant 1: `?walk=1` has NO cave).
- **Art in code (I3):** the owner's generators live in their documented home — `scripts/gen-dungeon-sheet.py` → `public/textures/art/dungeon.{png,json}` (the owner's vendored PNG is the **canonical** asset, verified byte-identical) and `scripts/gen-cave-entrance.py` → `public/textures/art/cave/` (verified pixel-identical).
- **The cave entrance (owner, iterations 2–3):** the first arch was *"sehr eckig"* → two stylised variants, **stone** (the common door) and **mine** (the rare one — `dungeon.caveMineChance 0.15`; owner: *"die mine sollte selten sein … 10-20%"*), deterministic per world seed; the entrance sits in a natural cluster (a ring of rocks/hills/forest/grove, the southern approach corridor stays open). All values in `CONFIG.dungeon`.
- **The look (owner, iteration 1 — all values in `src/core/config/dungeon.js`, tunable without code):** the traveller's **hand-lantern stays ON** in the dungeon (*"seine lampe die er in der hand hat an hat und um ihn etwas licht wirft"* — his own pool of light: intensity 2.2 / distance 9 vs. surface 1.1 / 6.5); less dark overall (ambient 0.85, fog `#181325` 18–40, torch base 3.0); creatures read clearly and move (scale 2.2, spawn 0.14, livelier gait).
- **Verified:** `scripts/test-dungeon.mjs` 15/15 + `test-sailing.mjs` 10/10 + build green; deployed to Worker `faltwerk` per D24, live-verified 2026-12-12 (cave assets + new bundle served).

## D24 — No GitHub Pages: hosting is Cloudflare (2026-12-12)
- Tianyi: *"github pages … dokumentiere das! und halte dich dran. das kommt nicht selbstständig wieder rein wenn ich nichts sage! entferne alles bei uns was gh-pages beinhaltet!"*
- **GitHub Pages is out — permanently.** Removed 2026-12-12: `.github/workflows/pages.yml` deleted (commit `d5d6dcd`), the Pages site on `ogerly/faltwerk` disabled (API, HTTP 204), all current-state references in the project updated to the new URL. History records (`progress.md`, closed workpapers, LTM) keep their entries — they document what happened at the time.
- **Hosting = Cloudflare Worker with static assets** (Worker `faltwerk`) → live URL **https://faltwerk.onlinedemo44.workers.dev/**. Only the built site (`dist/`) is deployed — source stays in the repo. Why Workers and not Pages: **Pages delivery is blocked on this account** (empty 404s even for a single-file root project, owner-confirmed account), while Workers delivery works (the existing `schwertkampf-duell-prototyp` worker runs there). Deploy = `npm run build` + `npx wrangler deploy` (assets-only config, wrangler 4.173.1, Node 22).
- **R2 is off the table** (paid; owner: *"kann ich nicht anstellen"*).
- **Rule:** GitHub Pages / GitHub-hosted deployment does NOT come back without an explicit owner instruction. Suggestions that would re-introduce it are out of scope.

## D23 — Boot page v2: generated hero image + ten flipping cards (2026-12-11)
- Tianyi: *"dann versuchen wir ein cooles startbild und ersetzen das von jetzt"*; on the first candidates: *"keins davon. das boot … und er geht dann an Land."*; on the progress: *"wir lassen wie in dem spiel karten nach oben klappen mit zahlen in prozent. das können 10 verschiedene dinge sein."* (confirmed: exactly so).
- **Scene:** the D22 SVG scene (boat/gull/sun/route/lighthouse/waves) is replaced by a **generated hero image** — `public/boot-sea.jpg` (1536×640, 160 KB JPEG q87) from `docs/boot-candidates/hero-1.png`: the game's own paper boat on the game's teal paper sea, **arriving at a sandy shore**. Generated locally (flux.2-klein-4B, img2img with the game close-up + `screenshots/hero.png` as style refs) — the D22 "balance" note is resolved by the local Atomic Chat `sd-server`; recipe in the workpaper.
- **Progress UI:** **10 paper cards flip up** as loading advances (10–100 %), each with a small inline-SVG icon: sun, wave, boat, island, tree, house, dog, bee, cat, flag; card N flips when progress ≥ N/10; the last card gets a gold "done" treatment. The status line (stage names) stays; the numbers moved from the text line into the cards.
- **Kept (D18/D19):** `window.__boot` (stage/done/fail) API, 97 % opacity, 90 s hang timeout + "try again", WebGL2 pre-check, `prefers-reduced-motion` off-switch, honest byte-based progress (0–80 % assets, 88/96/100 % world/calibrate/done).
- *Note:* `I3` (no asset pipeline) is respected — a static image in `public/` is the allowed path. The D22 SVG boat remains in history; the boot page is now "image + cards".

## D22 — New boot/start graphic: the folded sail (2026-12-11)
- Tianyi: *"lass uns den grafischen start des Spiels auf unseren Namen anpassen und eine andere Startgrafik verwenden."*
- **A different graphic, built in code:** the old rowing-boat animation is replaced by the game's own paper **sail**boat — a sail folded along its middle (two panels + a crease line — the Faltwerk signature), a red pennant, the little traveller aboard; plus a soft sun glow, a drifting gull, the dotted route and the lighthouse. Same palette as the game.
- **Name as the star:** "Faltwerk" stays crisp HTML (not baked into the art — accessible, re-usable, sharp at any DPI); the subtitle carries the name's meaning: *"ein werk aus faltungen · a little sailboat on a paper sea"*.
- **Motion stays compositor-only (D18):** gentle bob, the folded sail "breathes" (scaleY from the foot), a one-shot fold-in on load, gull drift; `prefers-reduced-motion` off-switch kept. The "lighthouse lights on done" beat becomes a soft gold glow over the whole scene (plus the lamp itself).
- **Boot mechanics unchanged:** `window.__boot` (stage/done/fail) API, 97 % opacity (D19 — honest governor measurement), 90 s hang timeout with message + "try again", WebGL2 pre-check. `?walk=1` shares the same boot page.
- *Note:* an AI-generated illustration was attempted first, but the image API needs a balance (empty) — so the graphic is hand-built SVG, which is also the project's own art policy (I3: "build new art in code, no asset pipeline"). If the owner adds balance, a generated image could replace the SVG scene.

## D21 — Rename the project: Faltwerk (2026-12-11)
- Tianyi: *"da wir quasi zwei repos zusammengemergt haben, würde ich einen eigenen Namen für unser Spiel finden. Lege ein Workpaper an, in dem wir das ganze Projekt vom Namen her ändern. Wir wollen ein paperspiel daraus machen."*
- **Faltwerk** (chosen by Tianyi from agent candidates): "a work of folds" — the material truth of paper; a German compound, readable in English; not welded to "boat" or "sea", so it also fits the future variants Tianyi sketched in the same message (dungeons/caves, flying, items — recorded in WP-2026-12-11, not built now).
- What it touched: all project-name references — `// faltwerk:` comment markers, `window.__faltwerk` dev handle, governor key `faltwerk:rung:v1` (**with a one-time localStorage migration from `paperboat:rung:v1`**, so players keep their remembered quality rung), the `%FALTWERK_BOOT_BYTES%` placeholder pair, `index.html` title/meta (the xikhar credit stays), `package.json` name + description, `package-lock.json` name fields (targeted edit, not regenerated), docs (README, architecture, decisions, READ-AGENT, PROJEKT-READ, whitepapers, WALKTHROUGH.zh).
- Kept verbatim: upstream credits (Papertrails / xikhar), the live URL and repo name (**follow-up done 2026-12-12**: home repo is now `ogerly/faltwerk`, all URLs updated — see D16), local folder paths, closed workpapers, `traveller.js` (byte-identical to upstream — still 0 diff lines).

## D20 — L = board & disembark (2026-12-10)
- Tianyi: *"wenn wir Ufer erreichen könnten wir L benutzen und aus und einzusteigen. Wenn wir ein Boot finden, können wir mit L einsteigen und segeln."*
- How **(agent's choices, defaults confirmed by Tianyi)**:
  - One key toggles boat ⇄ walker, but **only in reach** (`sea.embark.radius` = 3 units): disembark needs walkable ground within reach, board needs the boat within reach; otherwise a brief hint, state unchanged.
  - The boat **moors exactly where it is**; the sitter pose is hidden while the figure walks (the boat reads as empty).
  - Clean fork: `traveller.js` stays byte-identical to upstream and keeps the original GLB; the boat's sitter is a **clone** (shared geometry + materials, no new programs).
  - A player facade in `main.js` is the stable "traveller" every system reads; it delegates to the active player and mirrors his position/velocity/moveDir each frame.
  - The water mirror reflects the active hero (the active group carries the name `traveller-root`; the other is renamed on toggle).
  - On foot: upstream click-to-walk + WASD (gate switched at runtime via `controls.setClickToWalk`); afloat: the helm. `?walk=1` stays the legacy upstream game — no boat, no L.
- Feasibility first (WP-2026-12-09-SPEC-BOAT, closed 2026-12-09): the walker and A* were already in the repo; the real work was the facade, the shared-GLB conflict and the mirror name.

## D19 — The loading page is 97 % opaque, not 100 % (2026-12-03) **(Claude's suggestion)**
- Chrome stops drawing a fully covered canvas, which made the calibration behind the loading page measure frames twice as cheap as they really are (I21). At 97 % over the dark table colour the game behind is invisible to the eye, but Chrome keeps drawing it and the measurement is honest.

## D18 — A paper loading page with a little man rowing (2026-12-03)
- Tianyi: *"there's a loading page (same art style), and the loading bar is like a little man in the boat rowing … so they know its moving, cuz they might just close it when the page is freezed"*.
- How **(Claude's choices)**:
  - The page is inline in `index.html`, so it shows before the 1 MB game script arrives.
  - It is a cream paper card on upstream's dark table: a little rowing boat moves along a dotted route toward a lighthouse as the download progresses, with paper wave strips sliding underneath.
  - Everything moves with CSS transforms on HTML layers, so it keeps moving even while the page is busy compiling. (Animations inside an SVG would freeze.)
  - Progress is real (bytes of finished files vs. a total that Vite writes into the page), then "folding the islands" (set-up), then a short calibration (D17).
  - Never a silent freeze: "slow seas, still rowing…" after 15 s without progress, and on an error or a 90 s hang, "the boat ran aground" with a try-again button.

## D17 — Automatic quality: lower resolution first, then effects (2026-12-03) **(Claude's suggestion)**
- Options: hand-tune the sea shader / pick a fixed lower default / **measure each device and step down a ladder until it's smooth**.
- Chosen: a governor walks a 6-rung ladder (high@2× → high@1.5× → med@1.25× → med@1× → low@1× → low@0.75×) whenever the median frame is over 19 ms (more than 33 ms: two rungs). It only steps down within a session (no flicker), and remembers the rung per browser; the next visit starts one rung better and settles behind the loading page. After each step it compiles every shader in the scene at once, behind the loading page. `?quality=` still forces a fixed level.
- Plus a measured shader trim: open-sea pixels skip the ground print, the lily-pad maths and the twin fetch (50 → 60 fps at fixed "med" on the 2× screen; the plan's keep-gate was ≥ 10 %).
- Why: the cost is per pixel and depends on the screen and GPU (I19); a 2× laptop and a 1× desktop need different settings, and one tuned shader wouldn't fix both.

## D16 — Publish: commit, push, GitHub Pages from `main` (2026-12-03)
- Tianyi: *"commit and push it, turn on github pages"*.
- How **(Claude's choices)**: commit on `sea`, push it, then fast-forward the fork's `main` to `sea`. The Pages workflow that came with upstream only deploys from `main`, and we can't edit workflows (I7). Turn on Actions for the fork and set Pages to "GitHub Actions". The page is retitled **Faltwerk**, with credit and its share links pointing at our own URL, not upstream's site.
- URL: https://tianyi-2000.github.io/paperboat/ → **superseded 2026-12-12 by D24 (GitHub Pages removed; hosting is Cloudflare)** → https://faltwerk.onlinedemo44.workers.dev/

## D15 — The chart fills a 3 × 3 patch of cells around the boat (2026-12-03) **(Claude's suggestion)**
- Upstream marks only the cell under the walker as explored. A one-cell-wide strip looked thin on a sea chart, and from a boat you see the water around you. "Explored" counts grow faster as a result.

## D14 — Sea cells on the chart are painted from the island field (2026-12-03) **(Claude's suggestion)**
- Shallow to deep blue by distance from land, a sand rim, grass. Island tiles keep upstream's thumbnails.

## D13 — Lighthouses are a new module beside the lanterns (2026-12-03) **(Claude's suggestion)**
- Options: put lamp meshes into island tiles so upstream's `lanterns.js` finds them / **a separate `game/lighthouses.js`**.
- Chosen: separate. Lanterns are tied to lamp meshes inside the baked tiles (no Blender pipeline, I3). Lighthouses save through the same `progress.light()`, so they count as "Lanterns" on the chart and play the same chime. At most one per 7 × 7-cell region, always on a beach the boat can reach.

## D12 — "Drifting bottles" are upstream's paper keepsakes floating on the water (2026-12-03) **(Claude's suggestion)**
- Options: draw a new bottle piece / **reuse the five biome keepsakes (pressed leaf, fossil shell, snowflake, blossom, feather) + the night star, floating**.
- Chosen: reuse for now. Upstream's collection screen, counts and per-biome sets work unchanged; a bottle drawing can be added later if Tianyi wants one (it touches upstream's frozen catalogue).

## D11 — The boat floats ON the page, not in it (2026-12-03) **(Claude's suggestion)**
- The page is opaque. A keel below it would make the page's water show through INSIDE the hull. So the keel sits 2 cm above the printed water (`sea.boat.float`), and bobbing never takes it below.

## D10 — Sea cells reuse the meadow's printed base (2026-12-03) **(Claude's suggestion)**
- Options: a new painted sea texture / a flat colour / **the meadow tile with every prop removed**.
- Chosen: meadow base. The island grass on coast cells then matches the island tiles exactly (the page shader repaints both with the same ground tone), and we need no new art (I3).

## D9 — One island field drives both the picture and the collision (2026-12-03) **(Claude's suggestion)**
- Options: draw coasts in the shader with its own noise / per-tile coast models / **one field computed in JS, uploaded as a texture**.
- Chosen: JS computes a signed-distance-like field (`seagen.field`). The boat collides against it directly; `book.js` writes the same numbers into a half-float texture (16 texels per tile) that the water shader reads. What you see and what you bump into come from the same numbers.

## D8 — Archipelago tuning: many mid-size islands, one guaranteed island at the start (2026-12-03) **(Claude's suggestion)**
- First try (island size 24) gave big continents ~30 units apart: 20 s of empty sea at the start. Now size 15 and threshold 0.6, plus an extra island 8 units up-screen of the start and open water in a 5-unit circle round it. Checked over 8 seeds: 11–42 island tiles within 6 cells of the start.
- Island tiles: every upstream tile whose edges are all grass, plus tiles with ONE lane (houses, church, manor, watchtower, camps...), which are turned so the lane runs down to the beach. Streets and rivers are left out (they need neighbours that continue them). Ponds are left out too. No two identical tiles side by side.

## D7 — Camera stays north-up for now (2026-12-03) **(Claude's suggestion)**
- Options: fixed north-up camera (as upstream) / camera slowly turns to follow the bow.
- Chosen: fixed north-up first, re-evaluate after the first sea trial.
- Why: a rotating camera may show the book edges at odd angles and fight the "cards turn to face the camera" logic. Rudder controls under a fixed camera feel like tank controls, which is fine at slow boat speeds.

## D6 — Upwind is slow, never stopped (2026-12-03) **(Claude's suggestion)**
- Options: realistic no-go zone (dead upwind = 0 speed, must tack) / soft curve (upwind keeps ~35 % speed).
- Chosen: soft curve, with a config switch `sea.sail.noGo` to turn on the hard no-go zone later.
- Why: keep it cozy like the original walking toy; tacking can be added once the world is fun to sail.

## D5 — Sail settings are 3 steps, not hold-to-accelerate (2026-12-03) **(Claude's suggestion)**
- W/S step the sail between 0 furled / 1 half / 2 full. You don't have to hold a key the whole trip.

## D4 — Controls: rudder + throttle + wind (2026-12-02)
- Options: arrow keys + inertia (Claude recommended) / **rudder + throttle + wind** / click to sail there.
- Chosen by Tianyi: **rudder + throttle + wind** — A/D rudder, W/S sail (throttle), and a slowly turning wind decides how fast each heading is.

## D3 — Waves: paper-theatre wave strips (2026-12-02)
- Options: **paper-theatre cut-paper wave strips + printed water** / flat printed water only / real 3D displaced sea.
- Chosen by Tianyi: paper-theatre strips — rows of scalloped cut-paper waves stand up around the boat and sway, like stage scenery.

## D2 — World: endless sea, islands pop up (2026-12-02)
- Options: **endless sea + islands pop up from the page** / same + dock and walk on islands / one fixed hand-made sea chart.
- Chosen by Tianyi: endless sea, islands fold up out of the page as the boat comes near; the boat cannot go ashore.

## D1 — Game loop: sailing + light goals (2026-12-02)
- Options: **sailing + light goals** / pure cozy sailing / quests and deliveries between islands.
- Chosen by Tianyi: sail freely; light lighthouses by sailing past, fish up drifting bottles, chart the sea on the Tab map (re-uses upstream's lantern / scrap / atlas-map systems).

## D0 — Fork papertrails, make "a little boat in the ocean" in its paper art style (2026-12-02)
- Tianyi: *"lets start with https://github.com/xikhar/papertrails, based on what they have, lets fork it and do something fun but it like lilttle boat in the ocean and its gonna be this art style."*
- Read as: keep papertrails' pop-up paper-book look; replace the walking traveller with a boat and the land world with a sea.
- Architecture **(Claude's suggestion)**: keep the renderer / materials / post / day-night / life / audio / map / loop; replace only (1) the player with `src/player/boat.js` and (2) the WFC land generator with a sea generator. Reason: the paper look lives in `materials.paper()` + post, so code-built meshes (boat, waves, lighthouse) get it for free; the WFC can't express a sea (only grass/path/river edges, 95 of 96 option slots used).
