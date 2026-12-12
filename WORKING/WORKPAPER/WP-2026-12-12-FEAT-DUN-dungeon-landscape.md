# WP-2026-12-12-FEAT-DUN-dungeon-landscape

status: open
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: FEAT / SUBTOPIC: DUN
date: 2026-12-12
continued_from: — (new feature; builds on D20 walker + the future vision of WP-2026-12-11-GOV-NAME)

## Request

Owner (Tianyi), after the hosting session (site live on Cloudflare Workers):

> *"bitte ein workpaper anlegen und eine weitere landschaft / Dungon planen und
> umsetzen. hier sind example dateien. WORKING\TOOLS\dungeon"*
> — and: *"vorher alles zwischenspeichern sauber und comitten. dann das neue workpaper."*

Done before this workpaper: working tree clean, all open AAMS artifacts committed,
dungeon example files vendored + pushed (commit `6477cbf`).

**The ask:** plan AND implement a new landscape — a **dungeon** — using the
owner-provided example material in `WORKING/TOOLS/dungeon/`:

| file | what it is |
|---|---|
| `gen-dungeon-sheet.py` | 948-line "art in code" generator (PIL/numpy, I3-compliant): cut-paper look — cream cut rim, drop shadow, paper fibre noise |
| `dungeon.png` | generated sprite sheet 2048×576 (7 floors, 10 walls, torches/lamps/glow, 6 animals × poses) |
| `dungeon.json` | generated atlas in the **same format as `animals.json`** (floors/walls/props/lights/animals; `footY`, `ax`, `unit`, animals face RIGHT) |
| `dungeon_demo.json` | sample map 24×16: 4 rooms + corridors, floor/wall palette indices, `walkable` string, props (torch/lamp lit/off), spawns |
| `1e6837d6-…png` | 3072×2128 reference render — the **target look**: top-down dungeon, warm torch pools in ambient darkness, skeletons/rats/mice, arches, doors, banner, pits, moss |

## RFL Consistency Check

- **Future vision (WP-2026-12-11 rename, LTM 17):** "dungeons/caves (walkable, below
  or inside the islands)" was recorded as vision-only — this session is its first
  concrete step. No conflict.
- **D20 (walker + click-to-walk):** the dungeon is a walking space; the existing
  walker (`player/traveller.js`) + `controls.setClickToWalk` can be reused. The
  dungeon does NOT touch the sailing mode (invariant 1: `?walk=1` stays the
  unchanged upstream game; the sea game stays intact).
- **I3 (no asset pipeline / art in code):** the owner's generator is PIL code that
  writes PNG+JSON — exactly the project policy. We run it, we do not hand-paint.
- **animals.json convention:** the dungeon animals follow the same rect/footY/ax/unit
  contract and face RIGHT — the `life/animals.js` system is a strong reuse candidate.
- **D24 (no GitHub Pages):** untouched; deploy stays build + wrangler to the Worker.
- **Governor / loading / boot invariants (D17/D18/D19):** the new mode must boot
  behind the loading page like the others (precompile, calibrate).
- **Keep-list:** upstream credits, closed workpapers, LTM — untouched.

## Plan (phased, each phase ends with a green check)

### P0 — art into the repo
- Check PIL+numpy availability; run `gen-dungeon-sheet.py` from repo root.
- Outputs land in `public/textures/art/{dungeon.png,dungeon.json}` +
  `public/maps/dungeon_demo.json` + preview shot `docs/shots/`.
- Commit art (new, owner-approved material).
- **Gate:** sheet + atlas load; preview image matches the reference render.

### P1 — dungeon world mode `?dungeon=1`
- New mode in `main.js` (3rd world): `dungeon` flag → skip sea/boat/waves;
  build a **dungeon world** from `dungeon_demo.json`:
  - floors: flat tiles, 1 tile = 2 world units (128 px), atlas-driven
  - walls: upright cards anchored at the cell's bottom edge, painter's order
    (rows top→bottom) — front/side/corner/arch/door from the map's wall grid
  - walkable: the map's `walkable` string drives `canPass/canStand/groundAt`
    (2.5D like the surface: walker on the floor plane)
  - camera: follow camera + views reuse; initial position = a spawn cell
  - no boat, no helm, no waves; walker + click-to-walk active
- **Gate:** headless: dungeon boots, walker moves between rooms, arches/doors
  block correctly, sailing + `?walk=1` still 100% green.

### P2 — torches, lamps & light
- props from the map: torch/lamp sprites on wall cards (off/lit_a/lit_b)
- lighting per `dungeon.json → lights` (color/radius/intensity/flickerHz):
  ambient darkness + warm additive pools + flicker — the reference render is
  the target; implementation = lightmap pass or shader (decide in P2, record here)
- **Gate:** headless screenshot vs reference: warm pools, dark corners, flicker
  visible; perf budget OK (governor unaffected).

### P3 — dungeon animals
- skeleton, rat, mouse, bat, snake, spider from the dungeon atlas
  (same animals.json contract → reuse `life/animals.js` patterns: 2 draw calls,
  walk/idle/fly/coil/hang, face-flip)
- spawns from `dungeon_demo.json`; roving behavior v1 (no combat — open question Q2)
- **Gate:** headless: creatures animate + stay inside rooms; perf OK.

### P4 — polish, docs, deploy, close
- spawn/exit (open question Q1: `?dungeon=1` only vs cave entrance — default: URL param)
- full test suite (sailing 10/10, headless 30/30 + new dungeon checks), build
- deploy to the Worker (build + `npx wrangler deploy`), verify live `?dungeon=1`
- docs: decisions (D25), WH-001 (dungeon section), README (one line),
  WALKTHROUGH.zh (new section), LTM entry, diary, close this workpaper

## Open questions (owner, non-blocking)

1. **Entry:** v1 = URL param `?dungeon=1` (fast, isolated)? Cave entrance from the
   sea = a later feature?
2. **Creatures:** v1 = roving/ambient (like surface animals), **no combat**?
   (skeletons hold rusty swords, but fighting is a much bigger step)
3. **Maps:** only the provided `dungeon_demo.json` for now (yes, default)?

## Execution log

- 2026-12-12: workpaper opened (request + RFL + plan). Precondition met: tree clean,
  examples committed `6477cbf`, live site healthy (owner: "geht ok").
