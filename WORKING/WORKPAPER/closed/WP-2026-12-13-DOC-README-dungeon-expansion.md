# WP-2026-12-13-DOC-README-dungeon-expansion

status: closed (2026-12-13, task complete per the owner's request)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: DOC / SUBTOPIC: README
date: 2026-12-13
continued_from: WP-2026-12-12-FEAT-DUN-dungeon-landscape (closed)

## Request

Owner (Tianyi), after confirming the live URL works:

> *"ok die https://faltwerk.onlinedemo44.workers.dev/ geht. sorry ich hatte noch
> die alte url in github stehen. … in der readme bitte anpassen das wir das spiel
> erweitert haben und an land rumlaufen können und auf der see und jetzt auch
> höhlen haben. … das wir gerade dabei sind die dungons zu bauen und dem spiel
> hinzuzufügen."*

→ (a) the README must reflect the EXPANDED game: sail the sea + walk around the
islands + **caves now exist**; and that we are **right now building the dungeon
and adding it to the game** (the owner's framing — the dungeon is in iteration).
(b) He attached TWO game screenshots to use in the README:
`public/cave-dungon.png` (1559×1019, the cave entrance on the island) and
`public/dungon.png` (1550×989, the dungeon below — banner wall, torch, the
traveller's lantern).

## RFL

- **D25 / WH-005 (stable):** the dungeon realm exists, is live, and is in owner
  iteration ("es gibt weiteres"). The README tone follows the owner: the game
  is expanded, the dungeon is being built and added (his words, 2026-12-13).
- **PROJEKT-READ:** project docs in **English**; screenshots belong in
  `docs/shots/YYYY-MM-DD-*` (not `public/` — `public/` ships into `dist/`).
- **D24:** the live URL is `https://faltwerk.onlinedemo44.workers.dev/`
  (no pages.dev). Verified: the GitHub repo **homepage already points there**
  (API check 2026-12-13) — the "alte URL in GitHub" was a browser bookmark,
  nothing in the repo to fix.

## Plan

1. Screenshot: `public/cave-dungon.png` → `docs/shots/2026-12-13-cave-entrance.png`
   (the project's screenshot convention; out of `public/` so the live site does
   not carry a 2.5 MB doc image).
2. README: intro → "What it can do now" (sea / islands / cave) + "What we're
   building right now" (the dungeon) + the two milestone images; the
   "Where to read what" table: architecture.md line gains the cave/dungeon.
3. Commit + push (owner's standing pattern).

## Execution log

- 2026-12-13: workpaper opened; GitHub repo homepage verified via API —
  **already `workers.dev`** (the owner's "alte url in github" was a browser
  bookmark, nothing in the repo to fix).
- 2026-12-13: both owner screenshots moved to the project's screenshot
  convention (out of `public/`, so `dist/` stays lean):
  - `public/cave-dungon.png` → `docs/shots/2026-12-13-cave-entrance.png`
    (the cave on the island — stone variant, dress ring, lighthouse, boat)
  - `public/dungon.png` → `docs/shots/2026-12-13-dungeon-room.png`
    (the dungeon below — banner wall, torch, moss, the traveller's lantern)
- 2026-12-13: README updated per the owner's exact ask:
  - "**What it can do now:**" — Sail the sea · Walk the islands (L) ·
    Find the cave (stone arch / rarely a mine shaft).
  - "**What we're building right now:**" — the dungeon below the cave
    (endless, torch-lit, roving creatures) **is being built and added to the
    game** (the owner's framing, 2026-12-13).
  - Both new screenshots in the README + the architecture.md table line gains
    "cave + dungeon (D25)".
- 2026-12-13: workpaper closed; LTM 23 + diary line; commit + push to
  `ogerly/faltwerk`.

## File protocol

**New:** `docs/shots/2026-12-13-cave-entrance.png`,
`docs/shots/2026-12-13-dungeon-room.png` (both moved from `public/`,
unmodified bytes).
**Edited:** `README.md` (intro: what it can do now / what we're building
right now + images; table: architecture.md line).
**Untouched (owner-held):** `package-lock.json`, `docs/boot-candidates/`,
`edit-test*.json`, `WORKING/TOOLS/dungeon/` originals.
