# WP-2026-12-09-SPEC-BOAT — can the figure disembark from the boat?

status: closed (2026-12-09)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-09
topic: SPEC
subtopic: BOAT
continued_from: —

## Purpose

Owner question: **can the figure (the upstream paper-traveller) get OUT of the boat** —
i.e. disembark at an island and walk on land like in the original game?
Context: paperboat is a fork of papertrails; the original walking game lives locally at
`D:\Entwicklung\Projekte\papertrails` (upstream reference) and inside paperboat behind `?walk=1`.

Goal of this workpaper: a factual check of what both codebases already contain, what is
missing, and what an "embark/disembark" feature would touch. No code changes in this pass —
findings + options + open questions for the owner.

## RFL

- `WORKPAPER/closed/` scanned: only BOOT workpapers (2026-12-09 bootstrap) — no prior
  decision on disembark. **No conflict.**
- LTM (ltm-index.md): no prior entry on disembark/embark.
- Relevant stable truth (accepted):
  - WH-002: boat has **traveller interface parity**; the traveller **sits at the stern**
    (upstream `traveller.glb`, legs folded, one arm on the tiller).
  - WH-003: islands are real upstream island tiles that fold up from the page; the boat
    **cannot go ashore** (D2: "the boat cannot go ashore" — owner's original choice).
  - WH-001 invariant 1: `?walk=1` must stay the unchanged upstream game.

## Method

1. Read the current boat/traveller/controls wiring in paperboat (`src/player/*`, `src/main.js`).
2. Read the upstream walker mechanics in `papertrails` (controls, traveller, world collision,
   click-to-walk) to know exactly what "walking" already provides.
3. Compare: what would an embark/disembark switch need?

## Findings

### 1. Both player systems already coexist in the repo

`src/main.js` picks **one at boot** (`const traveller = sailing ? createBoat(…) : createTraveller(…)`).
Everything below is already present and working:

| System | File | State in paperboat |
|---|---|---|
| Walker (the figure) | `src/player/traveller.js` (566 lines) | **100 % identical to upstream** `papertrails` — full gait, collision, `canStand/canPass/groundAt`, `teleport`, `'step'` events. Live behind `?walk=1`. |
| Click-to-walk A* | `src/player/controls.js` (479 lines) | **Only 2 lines differ from upstream**: a `clickToWalk` flag (disabled at sea, where the helm steers). The whole A* route-finder, target mark, "click on water walks to the nearest standable point" logic is there. |
| Boat + sitter | `src/player/boat.js` | The boat already **carries the same traveller model** (`assets.traveller`), posed sitting at the stern: legs folded (`leg.rotation.x = -π/2`), one arm on the tiller, scaled by `B.sitterScale`. |
| Walking collision | `src/world/world.js` | `isWalkable = clearanceAt > 0` — tile-based, works on island tiles. Water = clearance −0.05 (I4): the walker **cannot step into the sea** — the waterline is a natural shore boundary. |

`world.js` differs from upstream by **4 lines only** (sea-cell classify + `isSea`); `traveller.js`
and `config/player.js` are untouched. `boat.js` is documented as a **drop-in replacement for
traveller.js with the same duck-typed API** — camera, lights, mirror, map, lanterns, scraps and
animals keep working with either player.

### 2. Can the figure walk on the islands? — Yes, mechanically already.

- Island cells in `seagen.js` are **upstream island tiles** (all-grass edges + one-lane tiles),
  so the walker's tile/clearance collision works on them exactly as in the original game.
- Beaches: a sea cell classifies as grass where `field > 0` — the walker can stand right up to
  the waterline and no further. No new collision code needed for basic walking.
- `?walk=1` today proves the walker runs on this world (with the WFC generator); with the sea
  generator the island cells are the same tile set, so collision behaviour carries over.
- Bonus: disembarking would make **I17 (accepted — "a boat can't reach lamps inside islands")**
  reachable on foot, and island keepsakes walkable.

### 3. What is missing (build list for a "disembark / board" feature)

1. **Runtime player switch** — today the player is fixed at boot. `main.js` needs one indirection
   (a `player` holder/facade) because some systems capture the player object at creation
   (`game/index.js` reads `traveller.position` per frame, `animals.js` reads position/speed/moveDir)
   while others take it per frame (`follow.update(dt, traveller)`, `lights.update(…)`). With a
   facade both kinds work unchanged.
2. **Model ownership** — the sitter in the boat and the walker would be **the same GLB instance**
   (`assets.traveller`); a three.js object has one parent. Either re-parent it on the switch
   (reset the sitter pose: folded legs, tiller arm, `sitterScale`) or clone the model for one side.
3. **Shore logic** — disembark: find the nearest `world.isWalkable` point (the spiral-search
   pattern already exists in `main.js initialPosition()`); the boat stays moored where it is.
   Board: the inverse (walker must be near the boat, or the boat is moved to the walker's shore).
4. **Input switch** — on foot: upstream click-to-walk (`clickToWalk: true` path, already in the
   repo) ± keyboard; afloat: the helm (A/D, W/S).
5. **Design rules (owner, would be D20+)** — this **extends D2** ("the boat cannot go ashore",
   owner's original choice): the boat stays in the water, the figure walks; what happens to
   sailing state on shore (sail furled? wind kept?), can the figure carry keepsakes ashore,
   do lighthouses/lanterns count when lit on foot, does the chart 3×3 rule apply to the walker.
6. **Cosmetics** — a little "step ashore" beat would sell it (the boat already has rig bob;
   the sitter pose is the sitting one). Optional.

### 4. Effort & risk

- **Effort: medium.** Walker, A* pathfinding, collision and the boat interface all exist; the
  work is the player facade in `main.js`, model re-parenting/pose, and the two shore actions.
- **Risk: low.** `?walk=1` keeps working (invariant WH-001/1); the switch is additive.
  Watch: `animals.js`/`game` captured references (facade solves), the shared GLB instance
  (re-parent or clone), and the I5 reveal-radius issue applies to the walker too.

## Open questions (owner)

1. **Direction:** is this a feasibility check only, or shall we build "disembark/board" as a
   feature (new decision D20, extending D2)?
2. Mooring rule: does the boat stay exactly where it is, or drift to the nearest beach point?
3. While on foot: click-to-walk (upstream), keyboard walk, or both?
4. Scope of the first version: walk + re-board only, or also carry-keepsakes / light-lanterns
   on foot?

## Owner decision (2026-12-09)

**Feasibility check only — no build.** The owner chose "Nur Machbarkeits-Check": the feature
is NOT being implemented now. Findings stand as the record. If revisited later: the build list
in §3 is the starting point, and a D20 (extending D2) must land in `decisions.md` first.

## Next steps

- ~~Owner decides question 1~~ — **done 2026-12-09: feasibility check only, no build.**
- If the owner wants it later: split into workpapers (facade + switch; shore logic + model;
  input switch; polish) and land a D20 in `decisions.md` first.

## file_protocol

- created this workpaper (open)
- read: paperboat `src/player/{boat,traveller,controls, helm,sailing}.js`, `src/main.js`,
  `src/world/world.js`, `src/game/index.js`, `src/life/animals.js`
- read: upstream `D:\Entwicklung\Projekte\papertrails` — `src/player/traveller.js`,
  `src/player/controls.js`, `src/world/world.js` (+ diffs papertrails↔paperboat:
  traveller.js identical, controls.js +2 lines, world.js +4 lines, config/player.js identical)
