# WP-2026-12-09-BOOT-INIT — AAMS bootstrap + system check

status: closed (2026-12-09)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-09
topic: BOOT
subtopic: INIT
continued_from: —

## Purpose

Bootstrap the AAMS workspace (contract AAMS/2.7.0) into the Paperboat repository.
Per `agent_conventions.on_first_entry`, step 6: this first workpaper is the SYSTEM CHECK.
OBERSTE REGEL applied: existing project files are captured and documented, never modified.
The only touch outside `WORKING/` is the AAMS-owned bootstrap set (`.agent.json`,
`AGENTS.md`, `READ-AGENT.md`, `PROJEKT-READ.md`, `.aams-version`) and an idempotent
append of AAMS `gitignore_patterns` to `.gitignore` — flagged here for review.

## setup_status

- AAMS contract adopted: **AAMS/2.7.0** (`_contract`), `_version_date` 2026-12-06, via
  `curl https://raw.githubusercontent.com/ogerly/AAMS/main/.agent.json` → repo root `.agent.json`.
- No prior AAMS state: no `.aams-version`, no `READ-AGENT.md`/`PROJEKT-READ.md`/`AGENTS.md`.
  `WORKING/` existed with a single foreign log: `WORKING/LOGS/hermes.log` (Hermes model-registry
  log, 2026-12-09, log-only, kept untouched per `never_delete`).
- PRE-CHECK passed: `WORKING/WORKPAPER/` was empty → `on_first_entry` (not `on_session_start`).
- Runtime: Node **v20.19.2**, npm **10.8.2**, Linux (WSL), git repo with remote `origin`
  (github.com/Tianyi-2000/paperboat).
- Workspace folders created (idempotent, `create_if_missing`):
  `WHITEPAPER/`, `WORKPAPER/closed/`, `WORKPAPER/observe/`, `MEMORY/`, `AGENT-MEMORY/`,
  `DIARY/`, `LOGS/` (existing), `GUIDELINES/`, `TOOLS/` + `.gitkeep` markers.
- `WORKING/TEAM.md` created (roster), `WORKING/MEMORY/ltm-index.md` initialized (LTM init
  block + project doc index), `WORKING/DIARY/2026-12.md` started.

## repository_inventory

**Project:** Paperboat — a paper sailboat sailing an endless paper sea. Fork of
[xikhar/papertrails](https://github.com/xikhar/papertrails) (MIT, upstream kept as is).
Three.js `^0.187.0` + Vite `^8.3.8`, vanilla ESM, no framework, no runtime deps beyond `three`.
56 JS modules under `src/`, ~19 MB static assets (`public/models` 6.1 MB, `public/textures` 13 MB).

- **Layout:** `src/{core,game,life,player,render,world,camera,audio,assets}` — see
  `architecture.md`; new modules marked `// paperboat` in `main.js`.
- **Scripts:** `npm run dev` (port 5273), `npm run build`; `node scripts/test-sailing.mjs`
  (10 sailing-math checks), `node scripts/sea-map.mjs <seed>` (ASCII island map).
- **Git:** 7 commits (`6aac1b3` 2026-11-17 initial papertrails release → `55dd9e6` 2026-12-03
  live check of loading page + frame rate). Branches: `main` (live), `sea` (feature, kept).
- **Publish:** GitHub Pages from `main` only (upstream workflow, not editable — I7).
  Live: https://tianyi-2000.github.io/paperboat/
- **URL params:** `?seed=N` `?quality=low|med|high` `?walk=1` (upstream game) `?ghost=1`
  `?night=1` `?mute=1` `?hint=0` `?life=0` `?animals=0`.
- **Project docs (pre-AAMS, in English):** `README.md`, `architecture.md`, `decisions.md`
  (D0–D19), `issues.md` (I1–I22), `progress.md` (2 sessions), `docs/WALKTHROUGH.zh.md` (中文总览),
  `docs/shots/` (screenshots per milestone).
- **Assets:** `public/models/{tiles.glb, traveller.glb}`, `public/textures/{art,paper}/` —
  baked upstream; **no asset pipeline in repo** (I3), so new art is code-built via
  `materials.paper()`.

## discovered_errors_problems_inconsistencies

- **Uncommitted change:** `package-lock.json` has 30 deleted lines, uncommitted (pre-existing,
  not caused by this session). Left untouched — owner decision.
- **`package.json` identity:** `name` is still `"papertrails"` and the description still says
  "a paper traveller walks across an endless pop-up book". Inconsistent with the project
  (Paperboat). Suggest rename in a later session.
- **No `test` script** in `package.json`; the sailing-math checks run directly via
  `node scripts/test-sailing.mjs` and are not wired into `npm run build`/CI.
- **Open issues** (from `issues.md`): I22 (first-visit shader-compile hitch), I16 (sea sound
  untuned, needs human ears), I14 (no touch controls), I5 (boat outruns pop-up reveal radius),
  I4 (water-is-a-wall in engine — accepted), I2 (no coast tiles — solved via field, entry kept).
- **External tool trace:** `WORKING/LOGS/hermes.log` shows a "hermes" model-registry tool
  probed this repo at 2026-12-09 17:46 (log-only, passive). Noted for awareness; no action.
- **Download-size debt** (from progress.md session 2): `animals.png` 4.5 MB + `atlas.webp`
  2.8 MB finish last on slow connections → "the bar jumps late"; WebP shrink is the known next step.

## open_questions

1. **Abnahme (acceptance) of the whitepapers** WH-001…WH-004 — required by `on_first_entry`
   step 8 before they count as stable truth.
2. Do AAMS workpapers **complement** the existing `progress.md`/`decisions.md`/`issues.md`
   (chosen here: complement, project docs stay authoritative project records) or should the
   project docs migrate into `WORKING/` later?
3. `package.json` rename `papertrails` → `paperboat` — do it in a follow-up session?
4. Uncommitted `package-lock.json` diff: commit or revert (owner call)?
5. Language: project docs are English (kept); AAMS workspace docs were written in English for
   consistency with the repo. Switch to German if preferred — easy to redo.

## file_protocol

Created by this session (AAMS-owned only, nothing else touched):

| File | Role |
|---|---|
| `.agent.json` | AAMS contract AAMS/2.7.0 (curl'd per user instruction) |
| `AGENTS.md` | Bridge file → all AGENTS.md-compatible tools reach the contract |
| `READ-AGENT.md` | AAMS core: project context + session conventions |
| `PROJEKT-READ.md` | Project-specific rules (owner area, never overwritten by AAMS updates) |
| `.aams-version` | Version marker (`installed_version=AAMS/2.7.0`, date) |
| `WORKING/` structure | 10 folders + 6 `.gitkeep` files (see setup_status) |
| `WORKING/TEAM.md` | Roster (Tianyi + this agent) |
| `WORKING/MEMORY/ltm-index.md` | LTM audit log: INIT block + index of pre-existing project docs |
| `WORKING/DIARY/2026-12.md` | Diary: daily entry for this bootstrap |
| `WORKING/WORKPAPER/WP-2026-12-09-BOOT-INIT-…md` | This workpaper (closed 2026-12-09 → `closed/`) |
| `WORKING/WHITEPAPER/WH-001…WH-004, INDEX.md` | Captured state: overview, boat+sailing, sea world, perf+loading |
| `.gitignore` | **Appended** (not rewritten): AAMS `gitignore_patterns` block |

## acceptance & close (2026-12-09)

- Owner accepted the whitepapers WH-001…WH-004 as stable truth (`on_first_entry` step 8 ✓).
- Whitepaper status headers updated to "stable (accepted by owner 2026-12-09)".
- Session-end protocol executed: workpaper completed → `ltm-index.md` + `DIARY/2026-12.md`
  refreshed → workpaper moved to `WORKPAPER/closed/`.

## next_steps

1. ~~Owner accepts or amends the whitepapers~~ — **done 2026-12-09 (accepted).**
2. I22: pre-build one of each late-spawning object (lighthouse, scraps) hidden before hand-off.
3. I16: sea sound pass (wash ambience, splash, creak) — needs human listening.
4. I14: touch helm (left/right half = rudder, swipe up/down = sail).
5. Shrink `animals.png` / `atlas.webp` (WebP) so the loading page is shorter on slow links.
6. Housekeeping (owner call): `package.json` rename, `package-lock.json` diff, `test` script.
