# WP-2026-12-11 — Rename the project (give it its own name)

status: closed (2026-12-11)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: — (new topic; builds on the closed D20 workpaper)

## Requested

Tianyi: *"da wir quasi zwei repos zusammengemergt haben, würde ich einen eigenen Namen für
unser Spiel finden. Lege ein Workpaper an, in dem wir das ganze Projekt vom Namen her ändern.
Wir wollen ein paperspiel daraus machen."*

The merged project (upstream **Papertrails** + this sea/boat fork) currently rides on two
names: `paperboat` (the working name, in ~40 files) and `papertrails` (leftovers in
`package.json`, `package-lock.json`, README credit). It deserves **one name of its own**.
The rename must run **clean through the whole project** — code, config, HTML, docs, memory.

## Future vision (context for the name — NOT in scope now)

Tianyi's ideas for later variants, recorded here so a future session has them:

- **Dungeons and caves** (walkable, below or inside the islands)
- **Flying**
- **Items:** chopping wood, collecting, storing — e.g. to **build a boat** from

Consequence for naming: the name should not be welded to "boat" or "sea" only — the game is
a **paper world** that will grow beyond the sea. (Ideas only — nothing of this is built now.)

## Naming — owner decides

The name is an owner call (taste). Candidates proposed by the agent (all readable in German
and English, none welded to "boat"):

| # | Candidate | Why |
|---|---|---|
| 1 | **Faltwerk** | "a work of folds" — paper's material truth, German compound, unique, fits sea *and* caves *and* flying |
| 2 | **Falz** | the crease — short, minimal, brandable |
| 3 | **Papyrus** | paper's raw material + ancient papyrus boats; a real word, memorable (but not unique as a brand) |
| 4 | **Paperwake** | the wake a boat leaves — strong for now, sea-leaning |
| 5 | **Papierwelt** | "paper world" — most generic, safest for the future scope |

The owner may pick one or name it differently — the workpaper's inventory + plan apply to
any chosen name (written below as `<NAME>`).

## Full inventory (verified 2026-12-11, case-insensitive, excluding node_modules/.git/dist)

### `paperboat` — 39 files, 137 occurrences (top counts)

| Count | File | Kind |
|---|---|---|
| 20 | `src/main.js` | `// paperboat:` comment markers ×17, `window.__paperboat` dev handle ×3 |
| 16 | `index.html` | `<title>Paperboat</title>`, meta/og/twitter descs, `// paperboat:` markers, canonical + og:url + og:image URLs (`…/paperboat/`) |
| 8 | `WORKING/LOGS/hermes.log` | **external log — never edit** |
| 7 | `WORKING/WORKPAPER/closed/WP-2026-12-09-BOOT-INIT-…` | **closed workpaper — historical record, keep** |
| 6 | `src/render/water.js` | `// paperboat:` markers (GLSL + JS) |
| 6 | `WORKING/WORKPAPER/closed/WP-2026-12-09-SPEC-BOAT-…` | closed — keep |
| 5 | `architecture.md` | project name in prose |
| 5 | `WORKING/WHITEPAPER/WH-001-ARCH-paperboat-overview.md` | whitepaper title + body (+ filename) |
| 4 | `progress.md` | prose |
| 4 | `docs/WALKTHROUGH.zh.md` | Chinese walkthrough |
| 3 | `src/world/world.js`, `src/player/controls.js`, `src/game/index.js`, `READ-AGENT.md`, `vite.config.js` (2) | `// paperboat:` markers; vite plugin name + `%PAPERBOAT_BOOT_BYTES%` placeholder |
| 2 | `src/world/book.js`, `src/render/renderer.js`, `src/render/governor.js`, `src/player/boat.js`, `src/game/scraps.js`, `decisions.md`, `WORKING/MEMORY/ltm-index.md`, `README.md` | markers / prose; **`governor.js:7` = `const KEY = 'paperboat:rung:v1'` (localStorage!)** |
| 1 | `src/world/seagen.js`, `src/render/waves.js`, `src/player/sailing.js`, `src/player/helm.js`, `src/game/lighthouses.js`, `src/game/atlasmap.js`, `src/core/config/sea.js`, `src/core/config.js`, `scripts/test-sailing.mjs`, `scripts/sea-map.mjs`, `WH-003`, `WH-004`, `WH-INDEX`, `PROJEKT-READ.md`, `closed/WP-2026-12-10-…` | markers / prose |

### `papertrails` — 15 files, 43 occurrences

| Count | File | Kind |
|---|---|---|
| 7 | `WORKING/WORKPAPER/closed/WP-2026-12-10-SPEC-EMBK-…` | closed — keep (upstream reference repo path) |
| 6 | `WORKING/WORKPAPER/closed/WP-2026-12-09-SPEC-BOAT-…` | closed — keep |
| 6 | `README.md` | **upstream credit — keep** (the "Upstream README (Papertrails)" section, xikhar link) + 2 mentions of our own name to rename |
| 5 | `index.html` | meta descriptions "A fork of Papertrails by xikhar" — **credit, keep** |
| 4 | `WORKING/WORKPAPER/closed/WP-2026-12-09-BOOT-INIT-…` | closed — keep |
| 3 | `decisions.md` | upstream credit in decision text — keep where it credits upstream; rename where it means *our* project |
| 2 | **`package.json`** | `"name": "papertrails"` + description — **rename (owner now explicitly requested)** |
| 2 | **`package-lock.json`** | root name field ×2 — sync with package.json (targeted edit, no regenerate) |
| 2 | `WORKING/MEMORY/ltm-index.md` | upstream reference repo path — keep as-is (points at `…/Projekte/papertrails`) |
| 1 | `progress.md`, `docs/WALKTHROUGH.zh.md`, `architecture.md`, `WH-001`, `READ-AGENT.md`, `.github/workflows/pages.yml` | credits / upstream references — keep; **`pages.yml` is upstream-owned (I7), never edit** |

## Scope

**Rename (→ `<NAME>`):**
1. All `// paperboat:` comment markers in `src/**` (they mark *our* additions vs upstream).
2. `window.__paperboat` dev handle (`src/main.js`) → `window.__<name>` (test harness in
   `/tmp/opencode` must be updated to match before testing).
3. `const KEY = 'paperboat:rung:v1'` (`src/render/governor.js`) → `'<name>:rung:v1'`
   **with a one-time migration**: if the new key is absent and the old key exists, move the
   value over (players keep their remembered quality rung, D17).
4. Vite placeholder `%PAPERBOAT_BOOT_BYTES%` (`vite.config.js` ↔ `index.html:117`) →
   `%<NAME>_BOOT_BYTES%` (both sides in-repo; the pair must stay in sync).
5. `index.html`: `<title>`, meta/og/twitter descriptions (drop "A fork of …" only where it is
   *our* description — the xikhar credit sentence itself stays), canonical/og URLs only if the
   owner renames the GitHub repo (see Open decisions).
6. `package.json` name + description; `package-lock.json` root name ×2 (targeted edit).
7. Project docs (English): `README.md` (our own lines), `architecture.md`, `decisions.md`,
   `issues.md`, `progress.md`, `READ-AGENT.md`, `PROJEKT-READ.md`, `docs/WALKTHROUGH.zh.md`.
8. AAMS records: `WORKING/WHITEPAPER/WH-001-…` (title + body + **filename** — filename change
   needs the `WH-INDEX.md` pointer updated), `WH-INDEX.md`, `ltm-index.md` (our-name mentions
   only), `DIARY/2026-12.md` (new entry).
9. `scripts/test-sailing.mjs`, `scripts/sea-map.mjs` (comments).

**Keep (do NOT rename):**
- Upstream credits: README "Upstream README (Papertrails)" section + all `xikhar` /
  `github.com/xikhar/papertrails` links; index.html "A fork of Papertrails by xikhar";
  `LICENSE` attribution.
- Closed workpapers (`WORKING/WORKPAPER/closed/*`) — historical record.
- `WORKING/LOGS/hermes.log` — external model-registry log, never touched.
- `.github/workflows/pages.yml` — upstream-owned (I7).
- LTM mentions of the **upstream reference repo** `D:\Entwicklung\Projekte\papertrails`
  (that directory really is named papertrails).
- `?walk=1` behaviour: the legacy game keeps working exactly as before (invariant 1).
- `src/player/traveller.js`: **stays byte-identical to upstream** (clean-fork invariant).

## Open decisions (owner)

1. **The name.** Candidates above; any owner name works — the plan is name-agnostic.
2. **GitHub repo + Pages URL.** Renaming the repo (`Tianyi-2000/paperboat` → `…/<name>`)
   changes the live URL `tianyi-2000.github.io/paperboat` (GitHub redirects old → new).
   Out of file scope here — agent will flag it as a follow-up for the owner (the canonical/og
   URLs in `index.html` + README link get updated in a follow-up once the repo is renamed).
   **Default for this workpaper: do not change URLs in this pass.**
3. **`public/social-card.jpg`** carries the old name as an image (I3: no asset pipeline —
   it was made externally). Flag for the owner; not regenerable in-repo.

## Execution plan

| # | Task | Files | Acceptance | Result |
|---|---|---|---|---|
| T1 | ✅ Owner confirms the name | — | name recorded here | **Faltwerk** (owner, from the 5 candidates) |
| T2 | ✅ Code rename: comment markers, `window.__faltwerk`, governor KEY + migration, vite placeholder pair | `src/**` (18 files), `vite.config.js`, `index.html`, `scripts/*` | `node scripts/test-sailing.mjs` 10/10; `npm run build` ✓ | 10/10 + build ✓ (1.09 s) |
| T3 | ✅ `index.html` title/meta + `package.json` + `package-lock.json` (targeted) | 3 files | no functional change; `?walk=1` headless check passes | headless 12/12 incl. `?walk=1` invariant |
| T4 | ✅ Docs + AAMS records | ~14 files | grep sweep: remaining hits only in the Keep-list | sweep verified — see results |
| T5 | ✅ Headless verification (new harness with `__faltwerk`) | /tmp/opencode/fw-check.cjs | all green; no page errors | **12/12** (title, boot, L flow, `?walk=1`, no page errors) |
| T6 | ✅ Close workpaper, diary entry, LTM entry, local commit | WORKING/ | clean `git status` except owner-held items | done 2026-12-11 |

## Implementation result (2026-12-11) — DONE

- **Rename executed cleanly through the project:** all `// paperboat:` markers → `// faltwerk:`
  (18 src files + 2 scripts), `window.__paperboat` → `window.__faltwerk`, governor key
  `paperboat:rung:v1` → `faltwerk:rung:v1` **with one-time legacy migration** (a visitor from
  before the rename keeps their remembered quality rung; old key then dropped),
  `%PAPERBOAT_BOOT_BYTES%` → `%FALTWERK_BOOT_BYTES%` (vite.config.js ↔ index.html pair),
  `index.html` title/meta/aria/h1 (xikhar credit preserved in all descriptions), `package.json`
  name `papertrails` → `faltwerk` + description, `package-lock.json` name fields ×2 (targeted
  edit — the owner's uncommitted lock diff otherwise untouched).
- **Docs renamed:** README ("# Faltwerk", "Play Faltwerk"), architecture (title, diagram, prose,
  localStorage key), decisions (D21 added; D16 retitled reference), READ-AGENT, PROJEKT-READ,
  WH-001 (title + body + **filename** via `git mv`) + WH-INDEX pointer, WH-003, WH-004
  (localStorage key), WALKTHROUGH.zh untouched (its `paperboat` hits are only the repo/URL and
  local path — all on the keep-list).
- **Keep-list verified by grep sweep:** every remaining `paperboat` (case-insensitive) hit is
  one of: live/repo URLs (`tianyi-2000.github.io/paperboat`, `github.com/Tianyi-2000/paperboat`),
  local folder paths (`cd paperboat`, hermes.log dir), `governor.js` LEGACY_KEY (intentional),
  ltm-index historical entries (dated records), closed workpapers, this workpaper's inventory.
  `papertrails` hits: upstream credits (README section, index.html "A fork of Papertrails by
  xikhar", README link, decisions D0, architecture/WH-001 fork note, pages.yml) — all intact.
- **Verification:** `node scripts/test-sailing.mjs` → 10/10 · `npm run build` → ✓ (1.09 s) ·
  headless Chrome 12/12 (title = Faltwerk, boot sailing, L in open water hint, moor +
  disembark + board under the new handle, no page errors, `?walk=1` → no boat / no L) ·
  clean-fork: `traveller.js` still 0 diff lines vs upstream.
- **Left to the owner (follow-ups, recorded):** GitHub repo rename → then canonical/og URLs in
  `index.html` + README/WH-001 links; `public/social-card.jpg` (name baked into the image).

## Risks

- **Stale dev server:** WSL `/mnt/d` mtime quirk — restart the paperboat dev server (port
  5274) after edits; never touch port 5273 (owner's papertrails server).
- **Test harness** references `window.__paperboat` — must be updated to the new handle
  before T5 (harness lives in `/tmp/opencode`, outside the repo).
- **Governor key migration** must not crash on a missing/old value (wrap in try/catch, fall
  back to default rung).
- **WH-001 filename change** — `git mv` so history is preserved; `WH-INDEX.md` pointer must
  move with it.
- **Live site** only changes on push to `main` (invariant 5) — commits stay local (owner
  said "nein" to pushing in the previous session; re-confirm before any push).
- `package-lock.json` currently carries the owner's uncommitted 30-line diff — the name
  fields are edited **in place**, the rest of the diff stays untouched.

## Owner decisions

- 2026-12-11: rename requested, "ein paperspiel" — **name chosen: Faltwerk** (from the five
  candidates; "a work of folds" — paper's material truth, not welded to boat/sea, fits the
  future vision).
- 2026-12-11: URLs + GitHub repo name **not changed in this pass** (owner follow-up: rename the
  repo, then update canonical/og URLs in `index.html` + links in README / WH-001).
- 2026-12-11: `public/social-card.jpg` flagged to the owner (old name baked into the image; I3
  no asset pipeline).

## file_protocol

- created this workpaper (open)
- verified: full case-insensitive grep inventory (`paperboat` ×137 in 39 files,
  `papertrails` ×43 in 15 files), targeted reads of `src/main.js`, `index.html`,
  `package.json`, `vite.config.js`, `src/render/governor.js`, README credit section
- edited: 18 `src/` files (name markers, `window.__faltwerk`, governor migration),
  `scripts/{test-sailing,sea-map}.mjs`, `vite.config.js`, `index.html` (title/meta/markers/
  placeholder; URLs kept), `package.json`, `package-lock.json` (name fields ×2, targeted),
  `README.md`, `architecture.md`, `decisions.md` (D21), `progress.md` (session 4),
  `READ-AGENT.md`, `PROJEKT-READ.md`, `WORKING/WHITEPAPER/{WH-003,WH-004,INDEX}.md`
- renamed (git mv): `WORKING/WHITEPAPER/WH-001-ARCH-paperboat-overview.md` →
  `WH-001-ARCH-faltwerk-overview.md`
- test harness (outside repo): `/tmp/opencode/fw-check.cjs` (12/12, headless Chrome via
  playwright-core, SwiftShader; dev server port 5274)
- closed this workpaper (all tasks done, all checks green)
