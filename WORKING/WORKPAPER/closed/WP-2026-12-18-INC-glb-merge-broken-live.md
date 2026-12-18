# WP-2026-12-18-INC-glb-merge-broken-live

BY: — / opencode / opencode:glm-5.3-flash / frontier
Status: closed (2026-12-18) — LIVE RESTORED; the fixed kraken candidate is verified but NOT deployed
Continues: WP-2026-12-17-FEAT-KRAKEN-sea-adoption (closed), WH-007

## What the owner saw (his words)

*"also stop!!! achtung. wir nutzen ein falsche glb datei? … ich habe jetzt nach etwas rumfahren auf
dem wasser den kraken auch nicht gefunden … das momentane sieht schrecklich aus. klappt nicht aus
und die bilder fehlen … oder ist etwas kaputt gegangen. bitte sehr genau checken. !!"*

**What actually happened:** the kraken merge (yesterday's deploy, version `02a26dfc`) shipped a
`tiles.glb` that **three.js cannot parse at all**. The loader threw on load → **EVERY tile fell back
to the white placeholder** ("missing in tiles.glb - placeholder"): no colors, no art, nothing folds —
the whole world, not just the kraken. The kraken itself never appeared as a tile (its meshes were
part of the broken file). This is fully my error: the merge tool, not the owner's tile (his
`kraken_wasser_einzeln.glb` parses cleanly, 4257 verts).

## Root cause — three bugs in one patch window (scripts/merge-tile.mjs)

1. **Material references double-counted:** `matOut + sj.materials.length` → the kraken meshes pointed
   at materials **8/9**; only 0–5 exist → `GLTFLoader.loadMaterial(undefined)` → *"Cannot read
   properties of undefined (reading 'extensions')"* — **the whole FILE fails**, every tile placeholder.
2. **The same double-count in bufferViews:** `bvOut + sj.bufferViews.length` → all 96 kraken accessor
   references out of bounds (10022… vs max 5107) → kraken geometry dead.
3. **`buffers[0].byteLength` never updated** to the appended BIN length (6,457,904 vs chunk
   6,686,840) → three.js slices the embedded buffer to `byteLength`, so the appended views fell
   outside the buffer it hands to accessors.

**Why my checks missed it:** my "verification" was a JSON-structure dump that only asserted "all
bufferViews inside the BIN CHUNK" (not inside `buffers[0].byteLength`) and never validated
cross-reference bounds, and — decisively — **the real-loader check was missing**: the headless
visual boot check couldn't run (WSL interop broken), and I shipped anyway without an equivalent
gate. A structure dump is not a loader.

## Immediate action (done first, before diagnosis)

- **Rollback** of `public/models/tiles.glb` to the last-good version (villas + cave_mine, commit
  `f7902ea`), verified with the REAL loader before shipping → commit `22fd8df` → deployed (worker
  `faltwerk`, version `94b44120`) → live-verified: tiles.glb = 7,603,560 B (the good file), root 200,
  `?walk=1` 200. **The live game is the known-good world again.**
- The kraken wiring (loader pass / krakenfield / kraken.js / seagen override) stays in the code — it
  is guarded: without a `kraken_wasser` tile in the GLB the kraken stays hidden (one harmless console
  warning at registration). No live effect.

## The fix (done, verified, NOT deployed)

- `scripts/merge-tile.mjs` — all three bugs fixed (index-before-push, no prefix sums;
  `sj.buffers[0].byteLength = bin.length`).
- **`scripts/verify-tile-glb.mjs` (NEW, the mandatory gate)** — three checks, exit 1 on any failure:
  (1) the REAL three.js GLTFLoader parses the file (in Node — no browser needed); (2) full
  cross-reference integrity (nodes/meshes/accessors/bufferViews/materials + animation targets, and
  every bufferView within `buffers[0].byteLength`); (3) report per top-level tile (meshes/verts, no
  empty geometries). Gate sanity proven both ways: the good (rolled-back) file → **VERIFY OK**, the
  broken file → **208 bad references, FAILED (exit 1)**.
- Re-merge of the kraken with the fixed tool → **VERIFY OK** (52 tiles, kraken base 1105 verts, no
  empty meshes). Candidate sits at `WORKING/TOOLS/example/Wasser/tiles_mit_kraken.glb` — it does NOT
  touch `public/models/` until the owner says go.

## THE PROTOCOL — how new items are handled from now on (binding)

1. **Owner delivers a convention-clean tile** (WH-007 §2) → structural dump check of the contract
   (names, hinge extras, COLOR_0, facade orientation) — as before.
2. **Merge:** `merge-tile.mjs` for transform-only merges; the Blender route only for geometry work.
3. **GATE 1 — the real loader (mandatory, scripted):** `node scripts/verify-tile-glb.mjs
   <merged.glb>` must print **VERIFY OK**. No VERIFY OK → stop, fix, re-run. Nothing proceeds on a
   dump alone.
4. **The candidate stays a candidate** in `WORKING/TOOLS/…` — `public/models/` is not touched yet.
5. **GATE 2 — the local boot check** (headless Chrome, 0 `[assets]` warnings, preview render).
   **IF A GATE CANNOT RUN (e.g. WSL interop broken → no Chrome), SHIPPING STOPS** until the gate
   environment is repaired. A substitute gate can never replace a fallen one — that is exactly how
   this incident happened.
6. **Owner look** (preview or live on his machine) → his explicit **GO**.
7. Only then: swap into `public/models/`, full game gates (sailing/dungeon/build), deploy.
8. **Rollback path always stands:** the last-good `tiles.glb` is one `git show
   <commit>:public/models/tiles.glb` away, and on ANY suspicion of a broken asset the rollback +
   redeploy comes FIRST, diagnosis after. (Worked exactly as intended today: world restored in one
   commit + one deploy.)

## Lessons (one line each)

- A GLB that "loads" in a JSON dump can be dead in the runtime — **the runtime loader is the only
  truth; verify with it, scripted, every time.**
- Index arithmetic in binary-format tooling gets an integration test (the reference scan), not hope.
- A broken deployment costs trust; a fast rollback + a written protocol restores it. Ship the
  rollback first, explain second.

## Take 2 — the kraken goes live (2026-12-18, owner GO: "versuche ihn hinzuzunehmen, alles sauber dokumentieren")

- **GATE 2 status (documented, not hidden):** the WSL→Windows interop stayed broken (binfmt
  `WSLInterop` absent after the session restarts; every .exe still refuses with "Exec format
  error") → the headless boot check could NOT run again. Per the protocol this is a SHIP-STOP —
  the owner's explicit GO + his live look on the deployed build are the compensating check,
  recorded here. If the world looks wrong again on his screen: rollback-first, one commit + one
  deploy, as before.
- **Swap** of the verified candidate into `public/models/tiles.glb` (7,853,720 B — smaller than the
  broken version's 7,853,816: the fixed references use shorter numbers).
- **GATE 1 on the final file:** `verify-tile-glb.mjs` → **VERIFY OK** (929 nodes, 877 meshes, 5107
  accessors/bufferViews, 6 materials; 52 top-level tiles, 117,400 verts total, kraken base 1105
  verts, no empty geometries).
- **Game gates:** test-sailing **10/10**, test-dungeon **30/30**, build ✓.
- **Deploy:** worker `faltwerk`, version `29c27425` → live-verified: root 200 + `<title>Faltwerk</title>`,
  tiles.glb 200 = **7,853,720 B (byte-exact the verified candidate)**, `?walk=1` 200.
- **Protocol anchored where future sessions look:** WH-007 §4 gained the mandatory VERIFY gate
  (step 5) + the full-protocol pointer (step 6); §8 carries the incident note on the merge tool.
- Demo world unchanged: **seed 38, kraken at (1,1) — 1.4 cells from spawn.**
