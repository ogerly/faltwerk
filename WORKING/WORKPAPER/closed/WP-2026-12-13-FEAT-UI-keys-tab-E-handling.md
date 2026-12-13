# WP-2026-12-13-FEAT-UI-keys-tab-E-handling

status: closed (2026-12-13, implemented + deployed; owner's live review of Tab/E pending)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: FEAT / SUBTOPIC: UI
date: 2026-12-13
continued_from: WP-2026-12-13-FEAT-UI-dungeon-map-explorer-keys (closed)

## Request

Owner (Tianyi), 2026-12-13, after the dungeon-map round:

> *"die erklärung für die tasten, bitte kleinere schrift."*
> *"AWSD = moving (bewegen) · Schift = schnell · E = Karte · L = einsteigen · V = ansicht · M = Musik · N = Nacht"*
> *"die karte liegt auch auf der umschalttaste. Dann können wir E auch zum benutzen nehmen.
> und würden L zu E machen."*

Clarified by the owner (question, 2026-12-13):

> *"die karte liegt schon auf der Tab taste. Auch die Dungeon soll über Tab geöffnet werden.
> Karten immer über Tab. E = benutzen (ist auch einsteigen, aber es wird noch mehr benutzt
> werden können.) I = INventar liegt momentan unter der karte.
> wir haben schon ein whitepaper die das händling und tasten und funktionen sauber aufführen?"*

→ **Final key layout:** Tab = the chart (surface AND dungeon, "Karten immer über Tab");
**E = benutzen** (first function: board / leave — moved from L; reserved for more); L free;
**I = Invantar** = the collected stuff (currently the chart legend → separate workpaper, open);
the key explanation in the legend = **smaller print**, the owner's list. And: there was NO
whitepaper for handling/keys/functions → create one (WH-006).

## What the code says (verified 2026-12-13)

- Map toggle: `atlasmap.js` + `dungeonmap.js` both reacted to **Tab OR E** (capture phase,
  realm-gated since the dungeon-map round). `main.js:346` had the board key on **L**
  (`KeyL && boat → toggleBoard()`), shared by sailing and walk game.
- The key line was drawn in `atlasmap.js` (sailing world only, guarded on `wfc.isSea`) and
  `dungeonmap.js` — in the legend's small print, with the old key list (L board, E chart).
- `Shift` = run (×1.8) / lone `Ctrl` tap = stroll (×0.6) — upstream `controls.js`, walker only
  (verified: no Shift handling in `helm.js` — the boat ignores Shift).
- `I` was free in both worlds (no `KeyI` handler anywhere).

## RFL

- **Invariant 1 (`?walk=1` upstream):** the rebinds are SAILING-WORLD ONLY. The walk game keeps
  its upstream keys: map on **E + Tab**, board on **L**. (Owner: "Karten immer über Tab" — applied
  to the sailing world; the walk game is the preserved upstream game. If the owner wants the new
  layout there too, it is a 5-minute follow-up.)
- **WH-005/WH-003:** the realm semantics are untouched (the maps, the realms) — only their KEY.
  The whitepapers' key mentions are updated.
- **I3:** the key list stays ink on the paper page (smaller, not a new UI).
- **PROJEKT-READ:** config first — no new tunables this round (font sizes stay inline like the
  existing legend print).

## Plan + implementation (2026-12-13)

- **Keys:** `main.js` board key = `sailing ? 'KeyE' : 'KeyL'`; `atlasmap.js` map keys = Tab in the
  sailing world (`mapKeysIncludeE = !(wfc && typeof wfc.isSea === 'function')` — Tab + E in the
  walk game); `dungeonmap.js` map key = Tab only (E reserved as the use key below).
- **Key list (both pages, smaller):** the owner's list, typos normalised, with the new bindings:
  `WASD moving (bewegen) · Shift schnell · Tab Karte · E einsteigen · I Invantar · V ansicht · M Musik · N Nacht`
  (atlas: `S*0.4` italic, alpha 0.6; dungeon: `S*0.42`).
- **Hints:** `HINT_SAIL` (E board / leave, Tab chart), `HINT_DUNGEON` (Tab map).
- **WH-006 (NEW whitepaper, stable):** the controls reference — principles (Tab-always, E = use,
  walk game upstream, L free, I reserved), the key tables (sailing surface / below / walk game),
  the map-pan/zoom keys, the URL params, where the key lists live (keep them in sync), invariants.
- **I = Invantar:** separate WORKPAPER opened (WP-2026-12-13-FEAT-UI-inventory-I-key) — the next
  building block, NOT built (owner asked for the workpaper).
- **README:** controls line (the owner's list) + "what we're building right now" (I = Invantar).
- **Gates:** test-dungeon **23/23** + test-sailing **10/10** + build green
  (`index-BbJbVW2o.js`).

## Execution log

- 2026-12-13: owner's key feedback after the dungeon-map review (list above); question asked and
  answered (Tab-always, E = benutzen, I = Invantar, whitepaper requested).
- 2026-12-13: implemented — board key `sailing ? E : L` (main.js); atlasmap map keys Tab (sailing)
  / Tab+E (walk); dungeonmap Tab only; the owner's key list in smaller print on both pages;
  HINT_SAIL / HINT_DUNGEON updated; stale "E / Tab" comments fixed (config/game.js, game/index.js,
  main.js, both map headers); README controls + "building now" (I = Invantar); **WH-006 created**
  (+ INDEX.md); **WP-…-inventory-I-key opened** (next block, with the owner's open questions on
  the content). `toggleBoard` verified: modal-gated + the dungeon-realm hint ("the boat stays
  above — find the banner first") — E below is a safe reserved key.
- 2026-12-13: gates green — test-dungeon **23/23** + test-sailing **10/10** + build
  (`index-BbJbVW2o.js`); **deployed** to Worker `faltwerk` — live bundle verified (the new key
  list in it, `?walk=1` 200). Workpaper closed; diary + LTM 26; WH-003/WH-005 key lines updated.

## Next

- Owner's browser: Tab above / Tab below, E = board (on the shore, from the boat), the SMALL key
  list on both pages; the walk game keeps E+Tab / L.
- Then: the **I = Invantar** workpaper (open) — answer its open question (what goes in; page or
  list) and build it.
- If the owner wants the new layout in `?walk=1` too: a 5-minute follow-up (his call — Invariant 1).
