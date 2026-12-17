# WP-2026-12-17-DOCS-README-whats-new

BY: — / opencode / opencode:glm-5.3-flash / frontier
Status: closed (2026-12-17)
Continues: WP-2026-12-17-FEAT-CAVE-glb-entrance-wiring (closed), WP-2026-12-16-RES-GLB-villa-tiles-whitepaper (closed)

## Goal

Owner: "lass uns bitte in der README aufführen mit foto, was wir neu hinzugefügt haben" — the two villas, the
cave entrance, the dungeon + the deep (spider, rat, skeleton), and anything else new. = add a **What's new**
section to `README.md` with a photo per feature.

## Plan

1. **Accurate villa photo:** the existing `2026-12-16-villas-preview.png` shows three buildings; the README
   should show exactly the two villas (`villa_blau`, `villa_rot`). Render a clean throwaway preview from the
   LIVE `tiles.glb` (same adopt-semantic path as the cave preview) → `docs/shots/2026-12-17-villas-preview.png`.
2. **Reuse existing shots** (verified visually):
   - cave entrance → `2026-12-17-cave-live-preview.png` (the new mine diorama, replaces the old stone-arch shot)
   - dungeon room → `2026-12-13-dungeon-room.png` (banner wall, torches, lantern)
   - dungeon deep + creatures → `2026-12-12-dungeon-preview.png` (spider on the wall, rat, skeleton, bat)
3. **README:** add a "What's new" section (villas / cave entrance / dungeon + creatures) with the photos, and
   swap the stale cave-entrance image for the new one.
4. Docs close-out: progress.md entry, LTM, diary, close this workpaper.

## Findings (rolling)

- Live GLB top-level models include `villa_blau`, `villa_rot`, `cave_mine` (51 tiles total) — all present, so the
  preview + README can reference the real models.
- README currently shows the old cave entrance (`2026-12-13-cave-entrance.png`), the dungeon room, and sailing.

## Result

- **New accurate villa photo:** `docs/shots/2026-12-17-villas-preview.png` — `villa_blau` + `villa_rot` rendered
  from the LIVE `public/models/tiles.glb` via a throwaway preview page (same adopt-semantic path as the cave
  preview: shared paper material, vertexColors, shadows, the `__` prefix stripped). The Dec-16 preview showed
  three buildings → not accurate for "die zwei villen". Throwaway page + config deleted.
- **README `## What's new`** (before the dev-setup block): the two villas, the cave entrance (new mine look),
  the dungeon room, the deep with its creatures (spider / rat / skeleton / bat — verified visible in the shot),
  and the sailing hero. The stale cave-entrance image (`2026-12-13-cave-entrance.png`, the retired stone arch)
  is no longer referenced; the "Find the cave" bullet now says "a mine shaft with a lantern" (both variants
  render the mine look until a second tile arrives).
- **Docs:** progress.md Session 8 (covers session-7→now: villas + cave GLB + this README), LTM 32, diary.

## Traps (session)

- **pkill/pgrep -f self-match, 4th occurrence:** the `rm` part of the SAME command contained the literal
  filename `vite.shot.config.mjs` → `pgrep -f 'vite.shot.confi[g]'` matched the invoking bash → SIGTERM 143.
  Lesson (final form): the pattern must not appear ANYWHERE in the same command — not even as an rm argument.
- **Vite 8 CLI has no `--cacheDir`** (CACError: Unknown option) → a small config-override file with
  `cacheDir: /tmp/opencode/vite-cache-4199`. Two Vite servers on ONE `node_modules/.vite` = the 504
  'Outdated Optimize Dep' trap (session 5) → isolate the cache.
- **A foreign dev server was already on :4000** (started 16:28, owner's or another session's) — NOT killed;
  the screenshot server ran on :4199. The :4000 server served the SPA fallback for the new page (LTM 19) —
  expected; the fresh :4199 server served the real file (body verified, not just HTTP 200).

## Next steps

- Owner's live look-round (villa rarity + cave feel) — tunables in `models.js` / `config/wfc.js`; deploy on
  request. Optional: a stone-specific cave tile, a `decisions.md` line for the GLB art (D26 slot).
