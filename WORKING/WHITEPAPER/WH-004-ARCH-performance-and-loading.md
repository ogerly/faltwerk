# WH-004 — Performance and the loading page: governor, shader trims, honest boot

status: stable (accepted by owner 2026-12-09)
captured: 2026-12-09 (AAMS bootstrap)
source: architecture.md §7–§9, decisions.md (D16–D19), issues.md (I6, I18, I19, I21, I22), progress.md (session 2), src/render/governor.js, index.html

## The problem (I19, fixed)

The cost is **per pixel**, not the mirror pass or the waves: at a MacBook-like 2× screen
(3024×1890 px) the default "high" quality ran the sea at ~18 fps (56 ms median), the walking
game at ~29 fps; at 1× density everything held 60 fps — which is why early checks missed it.
"high" draws 5.7 M pixels with 4× MSAA plus AO, depth-of-field and bloom, and at sea almost
every pixel also runs the water shader.

## The quality governor (`src/render/governor.js`, D17)

- **Ladder** (`sea.perf.ladder`), pixel density changes first (no recompile), then upstream
  presets (`renderer / lights / post / materials.setQuality`):
  `high@2× → high@1.5× → med@1.25× → med@1× → low@1× → low@0.75×`.
- **Measuring:** every rendered frame feeds the governor; a verdict comes from the **median of
  a 1.2 s window**; windows restart after a change (0.6 s settle), after a stall over 250 ms,
  and while the tab is hidden.
- **Stepping:** median > 19 ms → one rung down; > 33 ms → two. **Never up within a session.**
- **Memory:** the rung is saved in localStorage (`paperboat:rung:v1`); the next visit boots
  one rung better (including boot-time quality: bake size, anisotropy) and settles again.
- **Shaders:** after every step, `renderer.compile(scene, camera)` compiles everything in the
  scene at once, behind the loading page.
- `?quality=` still forces a fixed level (disables the governor).

**Measured result** (Chrome, 2× screen, production build): sea 18 → **60 fps** (median
16.7 ms, p90 17.4 ms) from the moment the loading page fades, first and repeat visits;
walking 29 → ~50 fps; 1× screens stay on the top rung at 60 fps.

## Sea shader trim (keep-gate ≥ 10 %, measured 50 → 60 fps)

In `pageColor()`: the island field is sampled **before** the ground print; pixels of a sea
cell with field < −0.6 (`gDeepSea`) skip the ground print; sea water also skips the lily-pad
maths and the twin-layer fetch. The sea looks identical.

## The loading page (`index.html`, D18 — Tianyi's ask; D19 — honesty fix)

- **Inline** in `index.html`, so it shows before the ~1 MB game script arrives: a torn cream
  paper card on the dark table.
- **Motion:** a little man in a straw hat rows a paper boat along a dotted route toward a
  lighthouse over two layers of paper waves; oars stroke (catch, pull, lift, return), the boat
  bobs, wake marks fade behind.
- **Every moving part is an HTML layer with a CSS transform animation**, so the compositor
  keeps it moving while JavaScript is busy — measured **68 different frames during a 3 s freeze**.
  (Animations inside an SVG would freeze.)
- **Progress** (`window.__boot`, inline script):
  - 0–80 %: downloads — a `PerformanceObserver` sums `decodedBodySize` of finished
    `/models/` + `/textures/` files against a total the Vite plugin in `vite.config.js`
    writes into the page (~19.7 MB); between files the boat creeps on slowly.
  - 88 %: `stage('world')` after the assets ("folding the islands").
  - 96 %: `stage('calibrate')` after the first frame ("launching the boat").
  - `done()` once the governor has had one good window (≤ 4.5 s first visit, 1.6 s later);
    the lighthouse lights and the card fades.
- **Never a silent freeze:** after 15 s without a new file → "slow seas, still rowing";
  `boot()` error → "the boat ran aground" + **try again**; no WebGL2 → says so; no `done()`
  after 90 s → the same button.
- **Honest calibration (D19):** the page is **97 % opaque, not 100 %** — Chrome stops drawing
  a fully covered canvas, which made calibration measure frames twice as cheap as they really
  are (I21: 17.6 ms covered vs 32–40 ms uncovered → rung 0 picked, then a 1.2 s freeze on
  first visits). At 97 % the game behind is invisible to the eye but Chrome keeps drawing it.

## Publishing (D16)

Commit on `sea`, push, fast-forward the fork's `main`; the upstream Pages workflow only deploys
from `main` and can't be edited here (I7: token lacks `workflow` scope). Actions + Pages enabled
on the fork. I18 (accepted): the workflow's Node-20 actions are deprecated but harmless.

## Known performance debts

- **I22 (open):** first visit only, one ~0.3 s hitch where ~22 shader programs compile when the
  first lighthouse/keepsake comes into view (`renderer.compile` behind the loading page only
  covers what already exists then). Planned fix: build one of each, hidden, before the hand-off.
- **I6 (accepted for now):** the water mirror pass (`renderReflection`) redraws the scene with
  a mirrored camera whenever any water cell is on screen — at sea that's always. 60 fps
  measured; `?quality=low` turns it off. Recheck on weaker machines/phones.
- **Download size:** `animals.png` 4.5 MB + `atlas.webp` 2.8 MB finish last on slow
  connections, so the bar jumps late; shrinking (WebP) is the known next step.
  Live check at 5 Mbps: boat moved the whole time, game took over at ~30–35 s, no errors.
