# WH-002 — The boat and the sailing: player system

status: stable (accepted by owner 2026-12-09)
captured: 2026-12-09 (AAMS bootstrap)
source: architecture.md §1–§2, decisions.md (D4–D6, D11), issues.md (I4, I9, I11), src/player/*

## The boat (`src/player/boat.js`)

- **Interface parity with the upstream traveller**, so nothing else in the engine changed:
  `group` (named `traveller-root` so the water mirror finds it), `position`, `velocity`,
  `moveDir`, `speed`, `update(dt, input)`, `teleport`, `canStand / canPass / groundAt`,
  and `'step'` events — one bow splash every 0.8 units, surface `water`, reusing the
  upstream water footstep sound (I16: still not tuned for the sea).
- **Built in code from paper** with `materials.paper()`: folded hull with raised bow/stern
  tips, red printed band, crease down the floor, mast, boom, a triangular sail (6×9 grid
  whose vertices move every frame: bellies with the wind, flutters when luffing), red pennant.
- **The traveller sits at the stern**: upstream `traveller.glb`, legs folded forward, one arm
  on the tiller; his lantern still lights at night.
- **Layers:** `group` (position, heading) → `rig` (bob, pitch, roll, heel) → meshes. Only the
  `rig` moves with the swell, so camera and gameplay read a steady position.
- **Floats ON the page, not in it** (D11): the page is opaque — a keel below it would let the
  printed water show through inside the hull. The keel sits 2 cm above the printed water
  (`sea.boat.float`); bobbing never takes it below.

## Collision (shore-safe by construction)

- **8 probe points** around the hull must all be on water (`world.isSea`).
- A step that would put fewer points on water is **refused**, then it tries sliding along x or z.
- A turn that would swing the bow onto land is **refused**.
- Rule: **never make a bad spot worse** — the boat can always get out.
- Known engine limitation (I4, open): upstream's `world.clearance()` treats water as a wall
  (−0.05) and `isWalkable` = clearance > 0; the boat inverts that locally ("water is free,
  land blocks").

## Sailing maths (`src/player/sailing.js` — pure functions, tested)

`scripts/test-sailing.mjs` holds **10 checks** (all passing at capture time):

- **Wind** = a function of time and seed: direction swings ±110° over 5 minutes plus ±35° over
  83 s; strength gusts ±18 %.
- **Point of sail** `f(rel)`, `rel` = angle between bow and where the wind blows to: a smooth
  curve through run 0.75, beam reach 1.0, dead upwind 0.35 (D6: upwind is slow, never stopped;
  `sea.sail.noGo: true` would make it a realistic hard no-go zone — currently off).
- **Speed** eases toward `maxSpeed × sail step × wind strength × f(rel)`: quick to build
  (1.4 s), slow to coast (2.6 s).
- **Rudder:** A/D move it, it centres itself on release. Turn rate = rudder × 1.35 rad/s ×
  min(1, speed / 0.9), with a small floor so a stopped boat can still turn away from shore.
- **Sail steps** (W/S, D5 — 3 discrete steps, not hold-to-accelerate): furled 0 / half 0.55 / full 1.
- Port/starboard naming pitfall documented (I9): in three.js a model facing +Z has local +x on
  its **left** (port) — the maths was right, the first comments were not.

## Helm and controls (`src/player/helm.js`)

- **Rudder + throttle + wind** (D4, Tianyi's choice over arrow-keys+inertia or click-to-sail).
- Keyboard only for now — **no touch controls at sea (I14, open)**; planned: left/right half
  of the screen = rudder, swipe up/down = sail.
- Spawn search starts at **north** (up-screen) so the first island is in front (I11 fixed).

## All tunables

Every sea tunable lives in `src/core/config/sea.js` (`CONFIG.sea.*`): boat float, sail steps,
wind amplitudes, no-go switch, perf ladder, scrap density, lighthouse placement, etc.
Tuning the *feel* (speed, turning, wind changes) is the standing next step — owner call.
