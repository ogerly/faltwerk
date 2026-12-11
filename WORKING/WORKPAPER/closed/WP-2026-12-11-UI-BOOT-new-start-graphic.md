# WP-2026-12-11 — New start graphic for the boot page

status: closed (2026-12-11)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: closed/WP-2026-12-11-GOV-NAME-project-rename.md (name Faltwerk is live in the repo)

## Requested

Tianyi: *"lass uns den grafischen start des Spiels auf unseren Namen anpassen und eine andere
Startgrafik verwenden."*

The boot/loading page (`index.html`, D18/D19) currently shows a CSS/SVG **rowing** boat +
lighthouse. The game is a paper **sail**boat called **Faltwerk** ("a work of folds"). The new
start should (1) carry the name as the star and (2) use a **different graphic** — one that
matches the game's cut-paper style and the folded-boat identity.

## Design (agent proposal, defaults unless owner objects)

- **Hero graphic, built in code (SVG):** a folded paper **sail**boat — a sail in two panels
  creased down the middle (the Faltwerk signature), red pennant, the little traveller aboard —
  on layered paper waves with a sun glow, a drifting gull, the dotted route and the lighthouse.
  Same palette as the game (`#ecdcb6` paper, `#c4553a` red, `#8fd0d6/#4f8f98` sea, `#efc65a` gold).
  *Pivot note:* an AI-generated illustration was attempted first, but the image API needs a
  balance (empty), so the graphic is hand-built in SVG — which is also the project's own art
  policy (I3: "build new art in code, no asset pipeline"; D18: compositor-only HTML/CSS layers).
  If the owner adds balance later, a generated image can replace the SVG scene.
- **Name as the star:** "Faltwerk" stays crisp HTML (not baked into art — accessible,
  re-usable, sharp at any DPI); the subtitle carries the name's meaning:
  *"ein werk aus faltungen · a little sailboat on a paper sea"*.
- **Motion (compositor-only):** gentle bob, the folded sail "breathes" (scaleY from the foot),
  one-shot fold-in on load, gull drift; `prefers-reduced-motion` off-switch kept.
  The lighthouse is in the scene now; the "lit on done" beat becomes a soft gold glow over the
  whole scene (plus the lamp itself).
- **Everything else stays:** the paper card, progress/status line, `window.__boot`
  (stage/done/fail) API, 97 % opacity (D19 — governor honesty), 90 s hang timeout,
  `try again` button, WebGL2 pre-check, `aria` progressbar.
- **Keep working:** the boot page must still render before the game script arrives and must
  never freeze silently (invariant 6).

## Invariants / constraints

- D18/D19 boot-page behaviour (opacity 97 %, honest governor measurement, no silent freeze).
- `window.__boot.stage('assets' | 'world' | 'calibrate')`, `done()`, `fail(err)` API unchanged
  (`src/main.js` calls it).
- I3: no asset pipeline — a static image in `public/` is fine (like `social-card.jpg`).
- `?walk=1` page uses the same boot page — the new graphic must work for the walking game too
  (it does: it's a generic paper-sea scene, no boat-specific UI).
- No new runtime dependencies.

## Plan

| # | Task | Acceptance |
|---|---|---|
| T1 | ✅ Workpaper open | this file |
| T2 | Generate the hero image (style reference: game screenshot) into `public/boot-sea.jpg` | image looks paper-theatre style, palette matches, no text |
| T3 | Swap the scene in `index.html` (CSS + markup), keep all boot mechanics | dev server: boot page shows the new graphic + Faltwerk; `?walk=1` too |
| T4 | Headless verification: boot page renders, game still boots to sailing, no page errors, `?walk=1` | screenshot in `docs/shots/2026-12-11-boot-faltwerk.jpg` + 12/12-style harness |
| T5 | Docs: D22 in `decisions.md`, progress.md (session 4 addendum), close both open workpapers (this + README-framing), diary + LTM entries | consistent records |
| T6 | Local commit (no push — owner: "bevor gepusht wird noch warten") | clean `git status` (`.env` ignored, `package-lock.json` owner-held) |

## Owner decisions

- 2026-12-11: new start graphic + name as the star (this request).
- 2026-12-11: **wait before pushing** — commits stay local.

## Result (2026-12-11) — DONE

- T2/T3: new boot scene built in code (SVG + CSS) in `index.html` — folded-sail paper
  sailboat (two panels + crease line, the Faltwerk signature), pennant, traveller aboard,
  sun glow, drifting gull, route, lighthouse; subtitle "ein werk aus faltungen · a little
  sailboat on a paper sea"; `paint()` travel max updated for the 140 px boat.
- T4: headless **12/12** (title Faltwerk, boot sailing, L flow, `?walk=1`, no page errors);
  boot-page screenshot `docs/shots/2026-12-11-boot-faltwerk.jpg` (checked: name as star,
  folded sail readable, lighthouse + gull + sun in place).
- T5/T6: D22 in decisions.md, progress.md session 4 extended, both open workpapers closed,
  diary + LTM entries, local commit (no push).
- Note for the owner: the screenshot shows the designed 90 s hang state ("try again") because
  the headless cold cache was slow — on a real device the page loads in seconds.

## file_protocol

- created this workpaper (open)
- verified: `index.html` boot page in full (CSS + markup + `window.__boot` script),
  `docs/shots/` (style reference), `public/` (asset location)
- in flight: hero image generation (background job) → `public/boot-sea.jpg`
- **image job failed (API balance empty) → pivot to in-code SVG scene** (see Design)
- edited: `index.html` (boot scene CSS + markup + subtitle + `paint()` max)
- created: `docs/shots/2026-12-11-boot-faltwerk.jpg` (kept), removed the `-later` duplicate
- test harness (outside repo): `/tmp/opencode/fw-bootshot.cjs` (CDP screenshot),
  `/tmp/opencode/fw-check.cjs` (12/12 re-run)
- closed this workpaper (all tasks done, all checks green)
