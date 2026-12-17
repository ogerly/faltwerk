# Progress

One entry per working session, newest first.

---

## Session 8 — 2026-12-16/17: the villas + the cave entrance in the GLB (WH-007), then the README "What's new"

**Asked**
- Tianyi: the villas into the sea (delivered by him via Claude-in-Blender as `tiles_mit_villen.glb`); "wie weit kommst du / musst du Blender öffnen?" (the cave entrance as a foldable GLB tile, like the villas); "ok, go" (wire the cave, swap the live GLB); then: *"lass uns in der README aufführen mit foto, was wir neu hinzugefügt haben — die zwei villen, der Höhleneingang, die dungeon und die tiefe, spinne, ratte, skelett, und wenn wir sonst noch neues haben."*

**Did**
- **Villas live:** the owner's GLB → `public/models/tiles.glb`; `wfc.js` solver domain 96 → 128 bit (95/96 options were full — two more would throw at boot; the villas are appended LAST, indices 95/96, existing option indices stable); registered as rare all-grass landmarks; rarity measured first (0.45 = suburb, 0.05 = ~6–8 villas in ±40 cells, nearest 10–25 from spawn).
- **Cave entrance live:** the headless round trip proven first (Blender 5.2.2 LTS on `D:`, `--background --factory-startup --python` from WSL; all geometry as bmesh data-ops — `bpy.ops` geometry stalls after a big glTF import; 2.9 s). Then the owner's own `hoehle_felsen` diorama (13 hinged parts: tunnel plug with light point, brick walls, rock dome with the shaft hole, timber frame + lantern, boulders, crystals, ore cart, skull sign) judged **better** than the agent's procedural arch → adopted: merged + renamed to `cave_mine`, facade re-oriented +X → south (the rotation lives on the CHILDREN — the loader resets the top-level transform). Wiring: `loader.js` adopts top-level `^cave_[a-z]+$` nodes into `assets.caveGlBProtos` (same adopt path + base/hinges validation; **never in MODEL_IDS** → the WFC pools never see them), `cave.js registerCaveModel` prefers the GLB prototype, clone + scale per `CONFIG.caves.scaleSteps` (authored at step 1.0), the PNG `buildVariant` stays as the I3 fallback; swapped into the live GLB (7.6 MB).
- **README "What's new":** the new features get a photo each — the two villas (a FRESH, accurate shot from the live GLB, `docs/shots/2026-12-17-villas-preview.png`; the Dec-16 preview showed three buildings — not accurate enough), the cave entrance (the new mine look replaces the stale stone-arch photo), the dungeon room, and the deep with its creatures (spider on the wall, rat + skeleton on the floor, the bat — verified visible in the shot); the "Find the cave" bullet corrected (both variants now render the mine look).

**Changed**
- `public/models/tiles.glb` (villas + cave_mine), `src/world/wfc.js` (128-bit domain), `src/core/models.js` + `src/core/config/wfc.js` (villa registration), `src/assets/loader.js` + `src/world/cave.js` (cave wiring), `scripts/blender-cave-tile.py` (rewritten as the merge tool), `README.md` (What's new + cave bullet), `docs/shots/2026-12-17-villas-preview.png` (new).
- Docs: WH-007 (new whitepaper — the tile GLB pipeline), LTM 29–32, workpapers closed (villa, cave round-trip, cave wiring, README).

**Verified**
- `test-sailing` 10/10 + `test-dungeon` 25/25 + `npm run build` green; headless boot 0 `[assets]` warnings (seeds 25/38); node dumps (913 nodes, 51 tiles, extras + COLOR_0 intact, villas intact); preview renders for the cave and the two villas.

**Stuck or waiting**
- Owner's live look-round: the villa rarity (tunables in `models.js` / `config/wfc.js`), the cave entrance feel; deploy on request (`npm run build` + `npx wrangler deploy`).
- Optional: a stone-specific cave tile (the mine look currently serves both variants), a `decisions.md` D26-line for the GLB art, the villa-rarity sign-off.

---

## Session 7 — 2026-12-13: the cave field — rare caves per land mass, each with its own dungeon (D26)

**Asked**
- Tianyi: *"wir haben eine endlose welt. eine höhle macht dann keinen sinn. ich hatte schon mal erwähnt das höhlen durch einen zufallsmechanismus zu 10% auf der endlosen welt auftaucht. auch die gröss der höhle und was in der höhle ist soll automatisch zufällig sein."*
- *"wir brauchen nicht nur inseln. wir brauchen auch dieses land … wir richten uns an dem hauptpaper … papertrails"* — check that land / sea / caves / dungeons fit together in ONE world.
- *"und die configs sollten zusammen liegen."*
- His decisions after the review (WP-2026-12-13-ARCH-WORLD): **A3** (the sea world stays the world, the land gets **more massive** — A1/A2 off the table) + **B** (caves a property of the **whole land mass**, rare: small ≈10 %, medium ≈7 %, **large <5 %**) + **C** (*"ausprobieren, muss ich mir live ansehen"*: random entrance size + a **distinct dungeon per cave**) + **D** (*"eine config in unserem spiel. sinnvoll zusammenführen"*) + *"alles sauber dokumentieren zwischendurch"*.

**Did**
- **P0 the cave field (`src/world/cavefield.js`, new):** a deterministic map `(seed) → caves`. A **land mass** = connected component of `isLandCell` (bounded flood fill, cap `maxMassCells 20000`, per-mass cache; canonical key = lexicographically-minimal cell → **order-independent** — the streaming invariant). One roll per mass via size bands (`chanceSmall 0.10` / ≤200 cells, `chanceMedium 0.07` / ≤2000, `chanceLarge 0.04`); each cave rolls its **entrance cell** (interior near the mass centre), its **variant** (stone common / mine rare, `mineChance 0.15`), its **size step** (0/1/2), and its **own dungeon seed** `dunSeed`.
- **Cave tiles (`src/world/cave.js`, rewritten):** every `(variant, step)` combo is a sea-pattern tile — model id `cave_<variant>_<step>` (2 × 3 = **6 tiles**), `caveModel(variant, step)`, `caveModelIds()`, `registerCaveModel(assets, art)` registers ALL combos (MODELS + prototypes). `findCaveCell`/`pickCaveVariant` (the single-cave era) are **removed**.
- **Placement (`src/world/seagen.js`):** the single `caveCell`/`caveVariant` are replaced by the field — `make(x,z)` asks `caveField.caveAt(x,z)`; the dress ring now keys off the **mass's** cave cell; the 6 cave ids are excluded from the sea tile pool; `caveAt`/`caveField` exposed.
- **Per-cave dungeon (C2):** `dungeonworld.js` + `dungeonanimals.js` gained **`setGen(g)`** (swap the realm's generator, reset the streaming window / release all spawns); `main.js`: the trigger finds the **nearest cave** to the walker (cell + 8 neighbours) — **every cave in the world is a door**; `enterDungeon(cave)` binds `createDungeonGen({seed: cave.dunSeed})` + `setGen` on realm + animals, `leaveDungeon()` returns to **that cave's** cell (`currentCave`).
- **Config (D):** new **`CONFIG.caves`** (`src/core/config/caves.js`) — where caves are + the surface entrance (bands, mass cap, `variant`, `mineChance`, `pxUnit`, `scaleSteps`, `dressRadius`, `dressBoost`); the cave knobs leave `CONFIG.dungeon` (below-realm + trigger radii only).
- **A3 land (`config/sea.js`):** `threshold 0.6→0.55`, `islandScale 15→17` — **massier land** (tunable; the owner judges the balance live).
- **Bug found + fixed:** `hash2(x, y, seed)` takes 3 args — the 4th (salt) was silently dropped, so variant/step/dunSeed shared one hash (mine share measured **36 %** instead of ~15 %); salted by XOR into the seed slot → independent rolls, mine back in the 10–20 % band (the test caught it).

**Changed**
- New: `src/world/cavefield.js`, `src/core/config/caves.js`, `WORKING/WORKPAPER/WP-2026-12-13-ARCH-WORLD-unified-worldgen-review.md`.
- Edited: `src/world/{cave,seagen,dungeonworld}.js`, `src/life/dungeonanimals.js`, `src/main.js`, `src/core/config/{dungeon,sea}.js`, `src/core/config.js`, `scripts/test-dungeon.mjs`, `decisions.md` (D26), `WORKING/WHITEPAPER/WH-005` (cave field + per-cave dungeon), `WORKING/MEMORY/ltm-index.md` (24), `WORKING/DIARY/2026-12.md`.
- Untracked (owner call, untouched): `package-lock.json` diff, `docs/boot-candidates/` (33 MB), `edit-test*.json`, `WORKING/TOOLS/{dungeon,papertrails,papercraft}/`.

**Stuck or waiting**
- **Owner live review** (the "C ausprobieren" gate): rarity of the cave field, the entrance size steps, the per-cave dungeons, and the A3 land-mass balance — all tunable in `CONFIG.caves` / `CONFIG.sea.world` without code.
- The dungeon-map workpaper's **multi-cave legend** (visited-caves list + cave markers on the surface chart) — unblocked by the cave field, sequenced next.
- (unchanged: I16 sea sound, I22 first-visit shader hitch, I14 touch.)

**Next** (suggested, in order)
1. Owner live review → tune `CONFIG.caves` (bands, size steps, mine chance) + `sea.world` (threshold/scale) to taste — no code needed.
2. Dungeon-map workpaper: the multi-cave legend (visited caves + cave markers) — now unblocked.
3. I16 / I22 / I14 — as before.

---

## Session 6 — 2026-12-12/13: the dungeon — a second endless realm (D25)

**Asked**
- Tianyi: *"bitte ein workpaper anlegen und eine weitere landschaft / Dungon planen und umsetzen. hier sind example dateien. WORKING\TOOLS\dungeon"*
- His three decisions: entry = **cave entrance IN the world** (not a URL param); creatures = **ambient / roving, no combat**; maps = **ENDLESS**, *"die selbe spielengine … die selbe art und weise"* as the surface.
- First preview: *"für den anfang ganz ok. aber es läuft noch nicht wirklich was rum. und so ist es auch sehr dunkel. sinn macht es das er seine lampe die er in der hand hat an hat …"*
- Iteration 2: *"die höhle müssen wir stylisch umbauen … es ist sehr eckig"* → two new stylised variants (stone / mine).
- Iteration 3: *"die mine sollte selten sein … 10-20% … es sollten auch vermert felsen, steine oder wald und den eingang in einen dungon geben"* — plus the sign-off: *"bitte alles ziwschenspeichern und comitten und pushen. zu github und zu cloudflare"*.

**Did**
- **P0 art (I3):** the owner's PIL generators moved to their documented home `scripts/{gen-dungeon-sheet,gen-cave-entrance}.py` and run → `public/textures/art/dungeon.{png,json}` + `public/textures/art/cave/` (2 variants × front card + floor mat + `cave_entrance.json`). **The owner's vendored copies are canonical** (dungeon sheet byte-identical, cave art pixel-identical — verified).
- **P1 `src/world/dungeng.js`:** the endless dungeon generator — the SAME public contract as wfc/seagen (`get/peek/ensureRegion/size/stats/chunkSize:8`), deterministic, chunk-independent; room lattice (block 10) + every room block owns one corridor to its east/south neighbour (+ hashed extras) → **one connected network by construction**; walls derived from floor edges; torch/lamp props; sparse spawns of 6 species; a guaranteed **EXIT room** at the dungeon origin (banner wall + 2 lit torches + trigger cell) — the only way out, always reachable.
- **P2 realm + cave:** `src/world/dungeonworld.js` (streams a ~10-cell window around the walker; instanced paper cards — 4 InstancedMeshes, ONE shared Lambert material; the walker contract `isWalkable/heightAt/clearance/surfaceAt`) + `src/world/cave.js` (the `cave_entrance` sea tile: stone/mine variants, deterministic per seed — mine rare `caveMineChance 0.15`; both variants join MODELS, only the selected one gets a prototype; the entrance sits in a natural dress ring of rocks/hills/forest, the southern approach stays open) + the realm switch in `src/main.js` (a **facade world** delegates surface ⇄ dungeon, so `traveller.js`/`controls.js` stay unchanged; fade → teleport → light rig + background + animal pools; the boat stays moored; exit-room trigger → back to the cave). `?walk=1` untouched (no cave — invariant 1).
- **P3 light + creatures:** purple ambient (CONFIG) + 3 PointLights bound each frame to the nearest LIT torches (flicker at the atlas `flickerHz`) + additive glow billboards; **the traveller's hand-lantern STAYS ON below** (owner: *"seine lampe die er in der hand hat an"* — re-boosted per frame after `lights.update()` to `dungeon.lanternIntensity 2.2 / distance 9` vs. surface 1.1/6.5); 6 ambient creatures (`src/life/dungeonanimals.js`, 1 InstancedMesh, roving, bats hover, **no combat** — owner).
- **Look (three owner iterations, all values in `src/core/config/dungeon.js`):** less dark (ambient 0.85, fog `#181325` 18–40, torch base 3.0); creatures read clearly and move (scale 2.2, spawn 0.14, livelier gait); the mine is the rare entrance (owner: 10–20 %); the entrance is a landmark in a natural setting (dress ring, open approach).
- **Verified:** `scripts/test-dungeon.mjs` **15/15** (incl. cave variant rarity + dress ring) + `test-sailing.mjs` **10/10** + `npm run build` green; `?walk=1` invariant intact.

**Changed**
- New: `src/world/{dungeng,dungeonworld,cave}.js`, `src/life/dungeonanimals.js`, `src/core/config/dungeon.js`, `scripts/{test-dungeon.mjs,gen-dungeon-sheet.py,gen-cave-entrance.py}`, `public/textures/art/dungeon.{png,json}`, `public/textures/art/cave/*` (5 files), `docs/shots/2026-12-12-{dungeon-preview,cave-entrance-preview}.png`.
- Edited: `src/main.js`, `src/world/seagen.js`, `src/core/config.js` (registers the dungeon config), `decisions.md` (D25), `architecture.md` (§11), `README.md`, `PROJEKT-READ.md`, `docs/WALKTHROUGH.zh.md`, `WORKING/WHITEPAPER/{WH-001,WH-003,WH-005 (new),INDEX.md}`, `WORKING/MEMORY/ltm-index.md` (22), `WORKING/DIARY/2026-12.md`, `.gitignore` (`__pycache__/`).
- Untracked (owner call, untouched): `package-lock.json` diff, `docs/boot-candidates/` (33 MB), `edit-test*.json`, the owner's originals in `WORKING/TOOLS/dungeon/` (byte-identical to the committed canonical copies).

**Stuck or waiting**
- Owner re-check of the dungeon feel (three feedback rounds so far; more expected — *"es gibt weiteres"*).
- (unchanged: I16 sea sound, I22 first-visit shader hitch, I14 touch, I15 island colour, `public/social-card.jpg` old name, `docs/boot-candidates/` keep-or-delete.)

**Next** (suggested, in order)
1. Further dungeon look/feel iterations per owner feedback — every knob is in `CONFIG.dungeon` (no code needed for tuning).
2. I16 (sea sound), I22 (first-visit hitch), I14 (touch) — as before.

---

## Session 5 — 2026-12-11: cool start image + ten-card progress (boot page v2)

**Asked**
- Tianyi: *"dann versuchen wir ein cooles startbild und ersetzen das von jetzt."*
- On the first candidates (generic boat + lighthouse): *"keins davon. das boot … und er geht dann an Land."*
- Progress UI: *"wir lassen wie in dem spiel karten nach oben klappen mit zahlen in prozent. das können 10 verschiedene dinge sein."* → confirmed: exactly so.

**Did**
- Cracked the **local image pipeline** (no API balance needed): Atomic Chat's diffusion backend `sd-server` (stable-diffusion.cpp) on the RTX 5090 — flux.2-klein-4B-Q4 + qwen3-4B T5 + flux2-VAE; text2img + img2img with reference images; WSL↔Windows networking via the Windows `curl.exe`.
- Generated 9 candidates in `docs/boot-candidates/`: 3 generic (rejected — "keins davon") → 6 game-style (hero-1/2/3 boat+beach, vill-1/2/3 village); **owner picked hero-1** → optimized 1.9 MB PNG → **`public/boot-sea.jpg` (160 KB)**.
- **Rebuilt the boot page (D23):** scene = hero image (`object-fit: cover`) + **10 paper cards flip up** (CSS 3D, `rotateX(86°)→0`, spring easing) with inline-SVG icons sun/wave/boat/island/tree/house/dog/bee/cat/flag + 10–100 %; card N flips at ≥ N/10; done-beat = gold last card + warm shore glow (`.lit`). D18/D19 invariants kept (`__boot` API, 97 % opacity, 90 s hang timeout, WebGL2 pre-check, reduced-motion); status text kept; `%FALTWERK_BOOT_BYTES%` unchanged.
- Debug wins: Vite serves stale `public/` files (SPA-fallback HTML instead of the image) until restart; two Vite servers sharing `node_modules/.vite` → 504 "Outdated Optimize Dep"; `page.screenshot()` hangs on the boot page → CDP `Page.captureScreenshot` + route-stub `main.js` to hold the page.
- Verified: build ✓ (`./boot-sea.jpg` relative — GitHub-Pages safe), headless **12/12**, 3 boot-page screenshots (`docs/shots/2026-12-11-boot-cards-{start,mid,done}.jpg`), `traveller.js` untouched (0 diff).
- **README: dev server startup documented** (owner: *"sauber in der README updaten, wie gestartet wird"*): quick start now `npm run dev -- --host --port 4000` + "Starting the dev server (Windows + WSL)" section — port 5273 taken by the papertrails server, WSL/Windows access (`--host` + WSL IP, e.g. `http://172.19.231.68:4000/`; `wsl --shutdown` re-enables 127.0.0.1 forwarding), one-server rule (shared `.vite` cache → 504s), new `public/` files need a restart, harmless papercraft dependency-scan warning. All verified hands-on (Windows-side curl: HTTP 200 + `boot-sea.jpg` 164407 B).

**Changed**
- `index.html` (boot scene CSS/markup/JS → image + cards), `public/boot-sea.jpg` (new), `docs/shots/2026-12-11-boot-cards-*.jpg` (3 new), `decisions.md` (D23), `README.md` (quick start + dev server section), `progress.md`, workpapers closed, diary, LTM 18+19.
- Untracked (owner call): `docs/boot-candidates/` (9 PNGs + 2 base64 JSON API responses, 33 MB), `edit-test.json`, `edit-test2.json` (sd-server test responses).

**Stuck or waiting**
- (unchanged: repo rename + URL follow-up, `public/social-card.jpg` old name, `package-lock.json` owner-held, **no push**)
- Owner: keep the candidate images (33 MB) in the repo, or clean up?

**Next**
1. I16 (sea sound) — `WORKING/TOOLS/papercraft/assets/lib/paper-sound.js` is the lead candidate.
2. I22 (first-visit shader hitch), I14 (touch), D20 polish candidates (session 3).

---

## Session 4 — 2026-12-11: Faltwerk — rename, experiment framing, new start graphic

**Asked**
- Tianyi: *"da wir quasi zwei repos zusammengemergt haben, würde ich einen eigenen Namen für unser Spiel finden. Lege ein Workpaper an, in dem wir das ganze Projekt vom Namen her ändern. Wir wollen ein paperspiel daraus machen."*
- Future vision (recorded, **not built**): dungeons/caves, flying, items (chopping wood, collecting, storing — e.g. to build a boat).
- Tianyi: *".env ist der zugang zu meinem account @ogerly"* + *"die readme anpassen, dass dies ein experiment ist, inspiriert durch https://github.com/xikhar, und dass wir weiter an der sache arbeiten werden."*
- Tianyi: *"lass uns den grafischen start des Spiels auf unseren Namen anpassen und eine andere Startgrafik verwenden."*
- Tianyi: *"bevor gepusht wird noch warten"* — commits stay local.

**Did**
- Owner picked the name from five candidates: **Faltwerk** (D21).
- Clean rename through the whole project: `// paperboat:` → `// faltwerk:` markers (18 src files + 2 scripts), `window.__paperboat` → `window.__faltwerk`, governor key `paperboat:rung:v1` → `faltwerk:rung:v1` **with one-time localStorage migration** (players keep their quality rung), `%FALTWERK_BOOT_BYTES%` placeholder pair (vite.config.js ↔ index.html), `index.html` title/meta (xikhar credit preserved), `package.json` name + description + `package-lock.json` name fields (targeted edit, not regenerated), docs (README, architecture, D21, READ-AGENT, PROJEKT-READ, WH-001 + filename + INDEX, WH-003/004, WALKTHROUGH.zh URLs untouched).
- Kept verbatim: upstream credits (Papertrails / xikhar), live URLs + repo name (owner follow-up), local folder paths, closed workpapers, `hermes.log`, `traveller.js` (byte-identical to upstream — 0 diff lines).
- Verified: 10/10 sailing checks, build ✓, headless **12/12** (title Faltwerk, boot sailing, L flow, `?walk=1` invariant, no page errors), grep sweep: remaining `paperboat` hits are only in the documented keep-list.
- **README reframed (owner):** now reads as an experiment — *"an experiment, still in the making: inspired by the work of xikhar and built on Papertrails (MIT, by Shikhar) … We keep working on it"*; credit + `?walk=1` intact.
- **`.env` safety (owner):** the file holds the owner's account access (@ogerly: `GITHUB_API_TOKEN`, `HUGGINGFACE_API_KEY`) — it was untracked but **not** ignored; added to `.gitignore` (verified: `git check-ignore .env` matches, no `.env` in `git status`).
- **New start graphic (D22):** the boot page's rowing boat is replaced by the game's own paper **sail**boat — folded sail (two panels + crease, the Faltwerk signature), pennant, traveller aboard, sun glow, gull, lighthouse — all in code (SVG + CSS, compositor-only motion: bob, sail "breathing", fold-in on load, reduced-motion off-switch). Name as the star; subtitle *"ein werk aus faltungen · a little sailboat on a paper sea"*. Boot mechanics untouched (`window.__boot`, 97 % opacity D19, hang timeout, WebGL2 pre-check). *Pivot:* AI image generation needs a balance (empty) → hand-built SVG, which is also the I3 art-in-code policy.
- Re-verified after the boot-page change: headless **12/12** again; boot-page screenshot `docs/shots/2026-12-11-boot-faltwerk.jpg` (checked visually).

**Changed**
- Edited: 18 `src/` files (name markers + `window.__faltwerk`), `scripts/{test-sailing,sea-map}.mjs`, `vite.config.js`, `index.html` (title/meta + **new boot scene** CSS/markup/subtitle + `paint()` max), `package.json`, `package-lock.json` (name fields), `README.md` (intro), `architecture.md`, `decisions.md` (D21 + D22), `progress.md`, `READ-AGENT.md`, `PROJEKT-READ.md`, `.gitignore` (+ `.env`), `WORKING/WHITEPAPER/WH-003`, `WH-004`, `WH-INDEX`.
- Renamed: `WORKING/WHITEPAPER/WH-001-ARCH-paperboat-overview.md` → `WH-001-ARCH-faltwerk-overview.md` (git mv).
- Added: `src/render/governor.js` legacy-key migration (~8 lines); `docs/shots/2026-12-11-boot-faltwerk.jpg`.
- No other functional change.

**Stuck or waiting**
- Owner: rename the GitHub repo (`Tianyi-2000/paperboat` → `…/faltwerk`); then update the canonical/og URLs in `index.html` + the links in README / WH-001 (follow-up).
- Owner: `public/social-card.jpg` carries the old name as an image (I3: no asset pipeline).
- Owner: **wait before pushing** (reconfirmed 2026-12-11) — everything so far is local commits only.
- Optional: add balance to the image API → a generated illustration could replace the SVG boot scene (D22 note).

**Next**
1. Repo rename + URL follow-up (owner).
2. I22 (first-visit shader hitch), I16 (sea sound), I14 (touch) + D20 polish candidates (session 3).

## Session 3 — 2026-12-10: L = board & disembark (D20)

**Asked**
- Tianyi: *"wenn wir Ufer erreichen könnten wir L benutzen und aus und einzusteigen. Wenn wir ein Boot finden, können wir mit L einsteigen und segeln."*
- Feasibility first (2026-12-09, closed): the walker (`traveller.js`, byte-identical to upstream) and the click-to-walk A* were already in the repo — the real work was the player facade, the shared-GLB conflict and the water-mirror name.

**Did**
- **Player facade** in `src/main.js`: one stable `traveller` for every system; delegates to the active player (boat ⇄ walker) and mirrors position/velocity/moveDir each frame.
- **Clean fork kept:** `traveller.js` untouched (upstream verbatim, keeps the original GLB); the boat's sitter is a clone (shared geometry + materials → no new programs); `controls.js` +2 lines (runtime `setClickToWalk`); `boat.js` +1 method (`setSitterVisible`).
- **L key** (`src/main.js`): disembark (nearest walkable spot within `sea.embark.radius` = 3, ring search via `walker.canPass`), board (boat within reach), otherwise a brief hint. Boat moors where it is; sitter hidden while ashore; walker faces the boat.
- **Water mirror:** only the active player carries the name `traveller-root` (renamed on toggle) — it always reflects the active hero.
- **Tested** (headless Chrome, rate-independent): 30/30 — boot state, L at shore (walker out, sitter hidden, mirror name), walking (input + movement), L at boat (sitter back), sailing (rudder + turn), both out-of-reach guards, no page errors, `?walk=1` unchanged (no boat, L does nothing). 10/10 sailing checks; build passes.
- **Found while testing:** headless SwiftShader runs ~10–20 fps — time-based assertions must be input-based (rudder/step values + deterministic `update()` calls), not frame-count based.

**Changed**
- Edited: `src/main.js` (facade, L, hint), `src/player/boat.js` (`setSitterVisible`), `src/player/controls.js` (`setClickToWalk`), `src/core/config/sea.js` (`embark.radius`), `README.md`, `architecture.md` (§10), `decisions.md` (D20), `issues.md` (I17 worked around).
- `traveller.js`, `world.js`, `water.js`, `waves.js`: **unchanged**.
- Screenshots: `docs/shots/2026-12-10-{aboard-moored,disembark-beach,walking-island,aboard-again}.jpg`.

**Stuck or waiting**
- Needs Tianyi's eyes/feel on a real screen (sail to an island, L, walk around, L back).
- Polish candidates: furl the sail while moored (S3), the moored boat's reflection while the walker is active, a "find the boat" hint when it is far behind.

**Next**
1. Tianyi plays the L switch on a real screen.
2. I22 (first-visit shader hitch), I16 (sea sound), I14 (touch).
3. Make the download smaller (WebP), so the rowing is shorter.

## Session 2 — 2026-12-03: smooth frames + the rowing loading page

**Asked**
- Tianyi: *"the fps is a bit weird feel like the frame is not continuous"*.
- Tianyi: *"there's a loading page (same art style), and the loading bar is like a little man in the boat rowing"*.

**Did**
- **Measured before changing anything** (I19). At a MacBook-like 2× screen the default "high" quality ran the sea at **~18 fps**; the original walking game ran at ~29. At 1× everything was 60, which is why my session-1 check missed it. The cost is per pixel, not the mirror pass or the waves.
- **Quality governor** (`src/render/governor.js`, D17): steps pixel density, then quality, down until the median frame is under 19 ms, and remembers the result per browser.
- **Sea shader trim**: open water skips the hidden ground print. 50 → 60 fps at a fixed setting; the plan's keep-gate was ≥ 10 %.
- **Loading page** (`index.html`, D18): a paper card where a little man rows a boat toward a lighthouse as the download progresses. It keeps moving even while the page is busy (68 distinct frames during a 3 s freeze). "Slow seas, still rowing" when slow; "the boat ran aground" + try again on errors.
- **Found and fixed** (I21): the opaque loading page made Chrome skip drawing the game, so the calibration measured too-fast frames. Now 97 % opaque (D19).
- Fewer floating keepsakes (I20: about 1 per 7 cells, like upstream).

**Result** (Chrome, 2× screen, production build)

| | before | after |
|---|---|---|
| sea | 18 fps | **60 fps** (median 16.7 ms, p90 17.4 ms), first and repeat visits, from the moment the loading page fades |
| walking | 29 fps | ~50 fps |
| 1× screen | 60 | 60 (keeps the top quality) |

- Loading page throttled to 5 Mbps: the boat moves the whole time; the game took over at ~35 s.
- **Live check after deploy** (https://tianyi-2000.github.io/paperboat/, real internet, 2× screen):
  - cold first visit: loading page 11 s, then 60 fps (p90 17.4 ms, no frame over 25 ms);
  - repeat visit: loading page 3.5 s, then 60 fps;
  - at 5 Mbps the boat moved 0 → 2 → 12 → 82 % ("folding the islands") and the game started at 30 s, no errors.
  - The bar jumps late on slow connections because the biggest files (animals.png 4.5 MB, atlas.webp 2.8 MB) finish last; making them smaller is the next step.

**Changed**
- New: `src/render/governor.js`.
- Edited: `index.html`, `vite.config.js`, `src/main.js`, `src/render/renderer.js`, `src/render/water.js`, `src/world/book.js`, `src/core/config/sea.js`.
- Screenshots: `docs/shots/2026-12-03-loading-*.jpg`, `…-auto-quality-2x.jpg`.

**Stuck or waiting**
- Needs Tianyi's eyes on a real screen: does it feel smooth now?
- Open: I22 (one short hitch the first time something new appears, first visit only), I16 (sound), I14 (touch).

**Next**
1. Tianyi checks the live site.
2. I22: build one of each thing hidden before the hand-off.
3. Make the download smaller (WebP), so the rowing is shorter.
4. Sound, touch.

## Session 1 — 2026-12-02 / 03: fork, the boat, the sea, waves, lighthouses

**Did**
- Read papertrails (Three.js + Vite, MIT) and asked Tianyi four design questions (decisions D1–D4).
- Forked to **github.com/Tianyi-2000/paperboat**; all work is on branch **`sea`** (nothing committed or pushed yet).
- **Phase 0**: dev server runs (`npm run dev` → http://127.0.0.1:5273/); logs created.
- **Phase 1, the boat**: paper sailboat built in code, the traveller sitting at the stern; sailing maths with wind, sail steps and rudder; 10 checks in `scripts/test-sailing.mjs` (all pass).
- **Phase 2, the sea**: island generator in place of the WFC; island tiles fold up from the page; the shader prints sea, depth bands, surf and beaches from one island field; the boat collides with the shore.
- **Phase 3, the paper-theatre sea**: scalloped cut-paper wave strips that fold up around the boat and sway like a stage wave machine; a wake of cream chevrons; wind streaks.
- **Phase 4, light goals**: lighthouses that fold up on beaches and light when you sail past (with a night beam); upstream's keepsakes floating on the water; the Tab chart paints the sea and charts a 3 × 3 patch around the boat.
- Checked: `npm run build` passes; 60 fps in headless Chrome; `?walk=1` still gives the original game unchanged.
- **Published** (Tianyi: "commit and push it, turn on github pages"): committed on `sea`, fast-forwarded `main`, pushed both. Actions and Pages are on for the fork; the deploy run passed. **Live: https://tianyi-2000.github.io/paperboat/**: opened in headless Chrome, the boat sails, no console errors (D16).
- Screenshots: `docs/shots/2026-12-03-*.jpg`.

**Changed**
- New: `src/player/{boat,sailing,helm}.js`, `src/world/seagen.js`, `src/render/waves.js`, `src/game/lighthouses.js`, `src/core/config/sea.js`, `scripts/{test-sailing,sea-map}.mjs`.
- Edited: `main.js`, `core/config.js`, `player/controls.js`, `world/world.js`, `world/book.js`, `render/water.js`, `game/index.js`, `game/scraps.js`, `game/atlasmap.js`, `README.md`.
- Details: `architecture.md`.

**Why**: Tianyi's choices D1–D4. Everything else is labelled Claude's suggestion in `decisions.md` (D5–D15).

**How to try it**: `cd paperboat && npm run dev`, open http://127.0.0.1:5273/.
- **W / S** raise / lower the sail (3 steps), **A / D** rudder, **Tab** chart, **N** night, **M** music, **V** camera view.
- `?seed=3` another sea, `?walk=1` the original walking game, `?ghost=1` the boat ignores land.

**Stuck or waiting**
- Nothing blocking. Published; from now on, a push to `main` redeploys the site.
- Needs Tianyi: how it *feels* to sail (speed, turning, wind changes) and how it *sounds* (I16), since headless runs are muted.
- Open: I16 sound, I14 no touch controls, I5 pop-up vs boat speed (looks fine so far), I15 island colour (taste question).

**Next** (suggested, in order)
1. Tianyi plays it, then tune the feel in `src/core/config/sea.js`.
2. Sea sound: a soft wash ambience, splash and creak voices.
3. Touch: tap the left / right half of the screen for the rudder, swipe up / down for the sail.
4. (done) commit, push, GitHub Pages.
