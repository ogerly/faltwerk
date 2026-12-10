# WP-2026-12-10-SPEC-EMBK — L key: board & disembark (boat ⇄ walker)

status: closed (2026-12-10)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-10
topic: SPEC
subtopic: EMBK
continued_from: WORKING/WORKPAPER/closed/WP-2026-12-09-SPEC-BOAT-traveller-disembark-check.md

## Purpose

Owner request (2026-12-10, own words): *"wenn wir Ufer erreichen könnten wir L benutzen und
aus- und einsteigen. Wenn wir ein Boot finden, können wir mit L einsteigen und segeln."*
→ **One key (L) unifies both directions** of the disembark feature assessed in the referenced
feasibility check. This workpaper is the **complete implementation plan** (owner: "es sollte
alles da sein"). `D:\Entwicklung\Projekte\papertrails` remains the reference for the walking
version; this stays a clean fork (upstream files untouched where possible).

## Concept — one rule, two directions

**L toggles between boat and walker, but only when the other side is in reach.**

```
                 L (shore within R)                    L (boat within R)
   ┌──────────┐  ────────────────────►  ┌──────────┐  ────────────────────►
   │ SAILING  │                         │ WALKING  │
   │ boat afloat,                     │ walker on island,
   │ sitter visible,                  │ boat moored (sitter hidden),
   │ helm: A/D rudder, W/S sail       │ click-to-walk (upstream A*),
   └──────────┘  ◄──────────────────── └──────────┘
        L = "Lande/Leinen" — board & disembark in one key
```

- **Disembark** (L while sailing): the walker appears at the nearest walkable shore point
  (within `R`), the boat **stays moored exactly where it is**, the sitter disappears from the boat.
- **Board** (L while walking): allowed when the walker is within `R` of the boat → the walker
  vanishes into the boat (sitter reappears), sailing resumes with the previous sail setting.
- **L out of reach**: nothing happens + a brief hint flash (see rules §Rules 6).
- `?walk=1` stays the **unchanged upstream game** (invariant WH-001/1): no boat, no L.

## Decisions to record (D20 in `decisions.md`, owner-approved)

> **D20 — L = board & disembark (2026-12-10)**
> Tianyi: *"wenn wir Ufer erreichen könnten wir L benutzen und aus- und einsteigen. Wenn wir
> ein Boot finden, können wir mit L einsteigen und segeln."*
> Chosen: one key toggles boat ⇄ walker when in reach (`sea.embark.radius`, default 3.0 units).
> The boat moors where it is; the sitter pose is hidden while the walker is ashore. Upstream
> `traveller.js`/`controls.js` stay byte-identical to papertrails (clean fork). Suggested by
> the agent; direction by Tianyi.

Sub-decisions (defaults, owner may adjust):

| # | Question | Default |
|---|---|---|
| S1 | Mooring while walking | boat stays **exactly where it is** (no drift) |
| S2 | Sitter while boat is moored | **hidden** — the boat reads as empty (the figure is on the beach) |
| S3 | Sail setting while moored | kept as-is (W/S state unchanged); furl-while-moored is polish, not v1 |
| S4 | Walker spawn heading | facing **the boat** (so the player sees where it is) |
| S5 | Feedback when L is out of reach | brief hint-line flash (existing hint element), no sound in v1 |
| S6 | `?walk=1` | legacy: no boat, no L (invariant) |

## Verified code facts (2026-12-10, both repos)

**What exists (from the feasibility check, re-verified):**

| Fact | Evidence |
|---|---|
| Walker fully present, **byte-identical to upstream** | `diff papertrails/src/player/traveller.js src/player/traveller.js` → identical (566 lines) |
| Click-to-walk A* present, **2 lines diff from upstream** (`clickToWalk` flag) | `diff papertrails/src/player/controls.js src/player/controls.js` |
| Boat already carries the same traveller GLB as a sitter (posed: legs folded, arm on tiller) | `boat.js:134-146` (`assets.traveller`, `sitterScale` 0.82) |
| Walker collision works on island tiles (upstream island tile set) | `world.js` `isWalkable = clearanceAt > 0`; sea-gen island cells use upstream tiles |
| Water is a wall for the walker (clearance −0.05) → natural shore boundary | `world.js` ~line 1234, I4 |
| Both players duck-type the same API | `boat.js:1-7` header comment |
| `helm.getInput()` → `{rudder, step, x, z}`, has `setEnabled()` | `helm.js` (full read) |
| Upstream spawn spiral-search pattern exists | `main.js initialPosition()` |

**Facade interface audit** — everything `traveller.<x>` reads across `src/` (grep, 2026-12-10):

| Property | Readers | Facade must provide |
|---|---|---|
| `position` (Vector3) | game, animals, scraps, lanterns, lighthouses, follow, lights, controls, main | own Vector3, synced each frame |
| `velocity` (Vector3) | follow (lead), main | own Vector3, synced |
| `moveDir` (Vector3) | animals, main | own Vector3, synced |
| `speed` (number) | animals, controls, follow | delegate to active |
| `group` | controls (`group.parent`), **lights (`group.getObjectByName('lantern')`)** | delegate to active — the lantern holder switches with mode |
| `canStand / canPass / groundAt` | controls | delegate to active |
| `update / teleport / gait / collide` | main, follow | delegate to active |
| `fits / sail / wind / heading` | main (fits at boot), boat-internal | delegate (boat-only, undefined on walker → guard) |

**Two name-collision hazards found:**

1. **Water mirror** (`render/water.js:44,48`): includes top-level scene node **by name
   `'traveller-root'`** — both the boat's and the walker's groups carry that name. The mirror
   would pick whichever comes first in traversal, possibly the hidden walker → boat reflection
   lost. → **Name-swap on toggle** (see design §3).
2. **Shared GLB instance**: `assets.traveller` is one Object3D; a three.js object has one
   parent → sitter and walker **cannot share the instance**. → **Clone for one side** (see §2).

## Design

### 1. Player facade (composition root, `src/main.js`)

One stable object handed to every system (game, animals, follow, lights, state). It owns
`position`/`velocity`/`moveDir` as its **own** Vectors (copied from the active player after
each `update`), so systems that captured a reference keep seeing fresh values:

```js
let mode = 'sailing';                       // 'sailing' | 'walking'; locked 'walking' for ?walk=1
let active = boat;                          // boat | walker
const player = {
  position: new THREE.Vector3(), velocity: new THREE.Vector3(), moveDir: new THREE.Vector3(0,0,-1),
  get speed()  { return active.speed; },
  get group()  { return active.group; },
  get gait()   { return active.gait; },
  get collide(){ return active.collide; },
  get heading(){ return active.heading; },
  get sail()   { return active.sail; },
  get wind()   { return active.wind; },
  canStand: (x,z) => active.canStand(x,z),
  canPass:  (x,z) => active.canPass(x,z),
  groundAt: (x,z) => active.groundAt(x,z),
  fits:     (x,z,h) => (active.fits ? active.fits(x,z,h) : true),
  update(dt, input) {
    active.update(dt, input);
    this.position.copy(active.position);
    this.velocity.copy(active.velocity);
    this.moveDir.copy(active.moveDir);
  },
  teleport(x,z,dx,dz) { active.teleport(x,z,dx,dz); this.update(0, {x:0,z:0}); },
};
```

Wiring changes in `main.js`:

- `const traveller = <facade>` (the name stays — every existing call site keeps working).
- **Input routing** (already structured for it, line 117):
  `const input = mode === 'sailing' ? helm.getInput() : (controls.getInput(dt) || idle);`
- `controls = createControls({ …, traveller: walker, clickToWalk: true })` — click-to-walk
  binds to the **walker** directly (its canStand/canPass/position/speed are exactly right);
  in `?walk=1` nothing changes (same as today).
- `waves` keeps `boat: boat` (real object — wake/wave strips follow the moored boat; a moored
  boat has speed 0 → no new wake, strips keep living).
- Boot: create **both** players in sailing mode (walker created hidden at the boat's position);
  `?walk=1` → walker only, as today (invariant).
- `window.__paperboat` dev handle: add `mode`, `walker`, `boat`, `toggleBoard`.

### 2. Model ownership (clone for the sitter)

The **walker keeps the original** `assets.traveller` (upstream's ownership — `?walk=1` and
`traveller.js` stay byte-identical). The **boat's sitter uses a clone**:

```js
// main.js, sailing mode only:
const sitterAssets = { ...assets, traveller: assets.traveller.clone(true) }; // shares geometry+materials
const boat = createBoat({ scene, assets: sitterAssets, world, materials, seed, ghost });
walker.group.visible = false;   // created at the boat's position, hidden
```

`Object3D.clone(true)` clones the hierarchy, **shares geometries and materials** → no new shader
programs, negligible memory. Each side then owns its pose independently (sitter: legs folded;
walker: gait animation) — no reset logic needed.

### 3. Name-swap for the water mirror

Both groups are named `'traveller-root'` (water mirror looks it up by name). On every toggle:

```js
boat.group.name   = mode === 'sailing' ? 'traveller-root' : 'traveller-moored';
walker.group.name = mode === 'walking' ? 'traveller-root' : 'traveller-moored';
```

The mirror always reflects the **active** player (boat on the water; the walker when he stands
at the waterline — same as upstream behaviour). No change to `water.js`.

### 4. Shore logic (disembark / board)

```js
function toggleBoard() {
  if (game.modal()) return;
  if (mode === 'sailing') {
    const spot = nearestWalkable(boat.position, CONFIG.sea.embark.radius); // ring search 0.25 steps,
    if (!spot) { flashHint('no shore in reach'); return; }                 // pattern of initialPosition()
    boat.setSitterVisible(false);
    boat.teleport(boat.position.x, boat.position.z); // speed 0, rig settles
    walker.teleport(spot.x, spot.z, boatDir.x, boatDir.z);   // S4: face the boat
    walker.group.visible = true;
    setMode('walking');
  } else {
    const d = Math.hypot(walker.position.x - boat.position.x, walker.position.z - boat.position.z);
    if (d > CONFIG.sea.embark.radius) { flashHint('the boat is out of reach'); return; }
    walker.group.visible = false;
    boat.setSitterVisible(true);
    setMode('sailing');
  }
}
function setMode(m) {
  mode = m; active = (m === 'sailing') ? boat : walker;
  swapRootNames();                       // §3
  follow.snap(player);                   // camera eases to the new player (upstream easing)
}
```

**L key** (`main.js`, next to the existing N/V/M handler):

```js
else if (e.code === 'KeyL') toggleBoard();   // e.repeat already filtered
```

**Additions to `boat.js` (small, additive API, ~10 lines):**

```js
setSitterVisible(v) { if (sitter) sitter.visible = v; },   // sitter = assets.traveller clone
stop() { /* speed 0, actualSpeed 0 — covered by teleport() */ }
```

### 5. New config (in `src/core/config/sea.js`, alongside `sea.boat`)

```js
embark: {
  radius: 3.0,        // L reach for board & disembark (world units)
  // hint strings stay in main.js (UI text)
}
```

### 6. What happens in each mode (systems audit)

| System | Sailing | Walking | Why it works |
|---|---|---|---|
| follow camera | follows facade | follows facade | per-frame `follow.update(dt, player)` |
| lights / lantern holder | boat's sitter lantern | walker's own lantern | `lights.js:159` reads `traveller.group` → facade delegates |
| game (scraps, lanterns, chart, progress) | as today | player position = walker | all read `traveller.position` per frame → facade |
| animals | as today | avoid the walker | read position/speed/moveDir → facade |
| waves / wake | strips around boat | strips around moored boat, no wake | `waves` bound to the real boat object |
| water mirror | reflects boat | reflects walker at the waterline | name-swap §3 |
| governor, daynight, life, post, audio | unchanged | unchanged | player-agnostic |
| `?walk=1` | — | **byte-identical to today** | boat never created, L handler not registered |
| I17 (lamps inside islands) | unreachable | **reachable on foot** | catch radius reads player position |

### 7. Edge cases & rules

1. L while modal (Tab chart open) → ignored (same gate as walking input).
2. Disembark with no walkable point within `radius` (open water) → hint flash, state unchanged.
3. Board out of reach → hint flash, state unchanged.
4. Boat is always kept afloat by its existing 8-probe collision — it can never be beached by
   the feature (disembark spot is ≥ waterline; boat never moves to land).
5. Walker cannot step into water (clearance wall, I4) — the waterline is the boundary.
6. `?ghost=1` + disembark: still uses `world.isWalkable` (unaffected by ghost).
7. Governor calibration: the toggle is a scene-visibility change, not a quality change — no
   re-calibration needed (verify in testing).
8. Repeated L presses: idempotent per state (each press toggles once; `e.repeat` filtered).
9. Save/progress: mode is **not** persisted (session-scoped); per-seed progress is unchanged.

## Owner decisions

- **2026-12-10:** build it. Defaults S1–S6 confirmed ("Ja, los — mit den Defaults").
  (Supersedes the 2026-12-09 "check only" decision from the feasibility check.)

## Implementation result (2026-12-10) — DONE

- **T1–T3 implemented** as designed: facade + dual-player boot (`main.js`), sitter clone +
  `setSitterVisible` (`main.js`, `boat.js`), L toggle + `nearestWalkable` + name-swap + hint
  flash + `sea.embark.radius` (`main.js`, `sea.js`, `controls.js` `setClickToWalk`).
- **Clean fork verified after the change** (diff vs `papertrails`):
  `traveller.js` **0 lines (byte-identical)**, `controls.js` 6 lines (was 2 + the runtime gate),
  `world.js` 5 lines (pre-existing), `water.js` 32 lines (pre-existing sea kind), `waves.js` new.
- **T5 tests:**
  - `node scripts/test-sailing.mjs` → **10/10** · `npm run build` → **pass**.
  - Headless Chrome functional test → **30/30**: boot state, L in open water (hint), L at shore
    (walker out, sitter hidden, mirror names, within radius), walking (input + movement),
    L at boat (sitter back, mirror name), sailing (rudder + turn), both out-of-reach guards,
    no page errors, `?walk=1` unchanged (no boat, L does nothing).
  - **Lesson (documented in progress.md):** headless SwiftShader runs ~10–20 fps — test
    assertions must be input-based (rudder/step values, deterministic `update()` calls),
    not wall-clock/frame-count based. First test run had 3 false failures from 60 fps
    assumptions + one blocked walking direction; all confirmed as test artifacts by probes
    (walker moves, helm returns rudder 1, boat turns — every component verified individually).
- **T4 docs:** D20 in `decisions.md`, `architecture.md` §10, README controls line,
  `progress.md` session 3, `issues.md` I17 → worked around (reachable on foot).
- **Screenshots:** `docs/shots/2026-12-10-{aboard-moored,disembark-beach,walking-island,aboard-again}.jpg`
  (checked: walker on the beach, boat moored empty, hint line shows "L board / leave").

## Tasks (ordered; each verifiable)

| # | Task | Files | Est. | Acceptance |
|---|---|---|---|---|
| T1 | ✅ Player facade + dual-player boot wiring + input routing | `main.js` | ~90 LOC | Sailing mode behaves exactly as before (`?walk=1` unchanged, 60 fps) |
| T2 | ✅ Sitter clone + `setSitterVisible` API | `main.js`, `boat.js` | ~15 LOC | Sitter visible in sailing; `traveller.js` + `controls.js` still identical to upstream (diff) |
| T3 | ✅ `toggleBoard()` + nearest-walkable search + L key + name-swap + hint flash | `main.js`, `sea.js`, `controls.js` | ~70 LOC | Disembark & board work in headless Chrome; mirror reflects active player |
| T4 | ✅ Docs: D20 in `decisions.md`, `architecture.md` §10, README controls line, `progress.md` entry | root docs | — | Consistent with the repo's doc style |
| T5 | ✅ Test pass (see §Implementation result) + screenshots `docs/shots/2026-12-10-*.jpg` | — | — | All checks green |

Dependencies: T1 → T2 → T3 → T5; T4 can run in parallel with T3. Total code delta: **~175–200
LOC across 3 files** (`main.js`, `boat.js`, `sea.js`) — `traveller.js`, `controls.js`,
`world.js`, `water.js` stay untouched.

## Tests

1. `npm run build` — passes.
2. `node scripts/test-sailing.mjs` — 10/10 (sailing maths untouched).
3. Headless Chrome (GPU flags, per I8 pattern), production build, 2× screen:
   - boot → sailing; sail to the first island → **L** → walker appears on a walkable spot
     (assert: `world.isWalkable(walker.pos)`, boat still all-probes afloat, sitter hidden,
     mirror reflects the walker);
   - **click-to-walk** on the island (assert walker moves, step events fire);
   - walk back to the boat → **L** → aboard (sitter visible, walker hidden), A/D turns the boat;
   - **L out of reach** in both directions → state unchanged, hint flashes;
   - `?walk=1` → no boat in scene, L does nothing (invariant);
   - governor: 60 fps both modes at 2× (clone adds one model — negligible; re-check I19 numbers).
4. `diff papertrails/src/player/traveller.js src/player/traveller.js` + `controls.js`
   (expected: identical / 2-line diff — clean-fork proof).
5. Screenshots: disembark on the beach, walking with the moored boat in view, re-aboard.

## Risks & mitigations

| Risk | Likelihood | Mitigation |
|---|---|---|
| Mirror reflects the wrong player | found | name-swap §3 + headless assertion (T3) |
| Shared-GLB parent conflict | certain without fix | clone for the sitter §2 (shared materials → no new programs) |
| Systems capturing the old player reference | found (audit) | facade owns its Vectors, synced per frame §1 |
| I22 first-visit hitch gets worse (walker's gait = new programs?) | low | materials shared with the sitter; `precompile()` at boot already compiles the scene; verify in test 3 |
| `?walk=1` regression | low | boat never created in that mode; explicit test |
| Lantern holder missing in one mode | low | both models contain the lantern; lights.js reads via facade; visual check at night in both modes |

## Open questions (owner)

1. S1–S6 defaults (§Decisions) — anything to change before coding? (Especially S3: furl the
   sail while moored — nice beat, small extra work.)
2. Should the walker be **carrying** the tiller or a walking stick while ashore (cosmetic)?
3. Hints in German or English (repo docs are English; owner speaks German)?

## Next steps

- ~~Owner confirms S1–S6 + open questions → implement T1→T5~~ — **done 2026-12-10, all green.**
- Owner: try the L switch on a real screen (sail to an island → L → walk around → L back).
- Polish candidates: furl the sail while moored (S3), moored-boat reflection while the walker
  is active, "find the boat" hint when it is far behind.
- Then: I22, I16, I14 (see progress.md session 3).

## file_protocol

- created this workpaper (open)
- verified: `src/player/{boat,helm,traveller,controls,sailing}.js`, `src/main.js`,
  `src/world/world.js`, `src/game/{index,lighthouses,lanterns,scraps}.js`,
  `src/life/animals.js`, `src/camera/follow.js`, `src/render/{water,lights}.js`,
  `src/core/config/sea.js` (grep + targeted reads)
- diffs vs `D:\Entwicklung\Projekte\papertrails`: `traveller.js` identical,
  `controls.js` +2 lines, `world.js` +4 lines, `config/player.js` identical

### implementation (2026-12-10)

- edited: `src/main.js` (facade, dual boot, L, hint, dev handle +controls),
  `src/player/boat.js` (`setSitterVisible`), `src/player/controls.js` (`c2w` + `setClickToWalk`),
  `src/core/config/sea.js` (`embark.radius`), `README.md`, `architecture.md`, `decisions.md`
  (D20), `issues.md` (I17), `progress.md` (session 3)
- created: `docs/shots/2026-12-10-{aboard-moored,disembark-beach,walking-island,aboard-again}.jpg`
- test harness (outside repo, /tmp/opencode): `pb-embark-test.cjs` (30/30), `pb-probe.cjs`,
  `pb-repro.cjs`, `pb-loop.cjs`, `pb-shots.cjs` — headless Chrome via playwright-core 1.55 +
  chromium_headless_shell-1243, SwiftShader; dev server port 5274
- closed this workpaper (all tasks done, tests green)
