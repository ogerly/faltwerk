# WP-2026-12-13-TUNE-CAVES-band-direction

status: closed (2026-12-13, implemented + deployed; owner's live hunt for the new caves pending)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: TUNE / SUBTOPIC: WORLD
date: 2026-12-13
continued_from: WP-2026-12-13-FEAT-UI-keys-tab-E-handling (closed)

## Request

Owner (Tianyi), 2026-12-13, after the key rebind ("tab und E geht. I = noch unbelegt"):

> *"ich habe aber immer noch keine höhle entdeckt. die prozentzahl etwas höher setzen
> auf grossen inseln sollte die prozentzahl höher sein."*

→ Two changes to `CONFIG.caves`: (1) the cave chance overall a bit HIGHER, (2) the bands
flip direction — **the bigger the land mass, the HIGHER the chance** (they were falling:
small 10 % → medium 7 % → large 4 %, the first-round model).

## What the code says (measured 2026-12-13, box ±80 around the origin)

- **The worlds are mostly TINY masses:** seeds 0/7/999/424242 have 87–97 masses per 161×161
  box — 76–83 "small" (≤200 cells, many of size 1–4!), 11–17 "medium" (201–2000), **ZERO
  "large" (>2000)**. So the old falling bands put most cave rolls on the tiniest specks and
  the few real islands (medium) only 7 %.
- **Seed 7 (the owner's live world): 6 caves per ±80 box — the NEAREST 46 tiles from the
  spawn** (at (38,−26)). That is exactly why he "immer noch keine Höhle entdeckt" — the
  first island (size 10) is a speck on the 10 % band and rolled none; every cave was 40+
  tiles of sailing away.
- The roll is a fixed per-mass hash (`hash2(minCell, seed^901)`) — raising a band's chance
  only ADDS caves (never moves them), and the entrance/variant/size/dunSeed rolls are
  untouched. Endless-world invariant holds: still no hand-placed caves, everything from
  `(seed, mass)`.

## RFL

- **The endless-world invariant (owner):** no anchor caves, no special-casing — the fix is
  the band model, not a placed cave. ✓ (the new (17,2) cave at seed 7 is a rolled one — the
  medium mass (10,−10), size 218, roll 0.206 < 0.25)
- **D26 (decisions.md):** the band VALUES change (10/7/4 → 10/25/45) + their DIRECTION
  (falling → rising). D26's "one roll per mass" mechanism is unchanged.
- **Determinism:** unchanged (same roll, new threshold).
- **Tests:** the cave-field suite's mine-share + rarity checks must stay green (they do —
  mineChance is a separate roll); a NEW check pins the band direction (small ≤ medium ≤ large)
  so the flip can't silently regress.

## Change (2026-12-13)

- `CONFIG.caves`: `chanceSmall 0.10` (kept), `chanceMedium 0.07 → 0.25`,
  `chanceLarge 0.04 → 0.45` — now RISING with mass, overall higher (simulated on the real
  mass rolls: seed 7 = 6 → 10 caves per ±80 box; seeds 0/999/424242 up 12–30 %).
- Comments in `config/caves.js` + `cavefield.js` updated (2nd-round owner direction).
- New test: band direction (small ≤ medium ≤ large) → suite **24/24**.
- **Owner's seed 7 now:** a stone cave at **(17, 2) — 14 tiles from the spawn** (was 46).
- Docs: WH-005 (cave field row), WH-003 (cave entrances row), LTM, diary.

## Gates

- test-dungeon **24/24** + test-sailing **10/10**, build green (`index-CimjTBHG.js`).
- **Deployed** to Worker `faltwerk` — live bundle verified (new cave config in it, `?walk=1` 200).

## Execution log

- 2026-12-13: owner's request (above); measured the mass composition (mostly tiny specks, no
  large masses in the sampled seeds; seed 7's nearest cave 46 tiles out — the diagnosis);
  simulated candidate bands on the real rolls (a: 8/15/30 barely changes the count;
  b: 10/25/45 ≈ +30 % and monotonic; c: 5/25/50 fewer) → **b chosen** (matches "etwas höher"
  + "grossen inseln höher"); config + comments + new direction test; seed 7 cave now at
  (17,2), 14 tiles from start.
- 2026-12-13: gates green (test-dungeon 24/24 + test-sailing 10/10, build `index-CimjTBHG.js`);
  **deployed** — live bundle verified; WH-005/WH-003 cave-field lines updated (rising bands);
  workpaper closed.
- 2026-12-13: gates green (test-dungeon 24/24 + test-sailing 10/10, build `index-CimjTBHG.js`);
  **deployed** — live bundle verified; WH-005/WH-003 cave-field lines updated (rising bands);
  workpaper closed.
