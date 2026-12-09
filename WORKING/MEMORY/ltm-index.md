# LTM — long-term memory index (audit log)

Shared collaboration artifact — **intentionally tracked** (not gitignored).
Mode: **markdown** (zero dependencies, works everywhere).
Columns: `# | Datum | Typ | BY | Datei | Inhalt`
Typ: `init` | `wp` | `wh` | `doc` | `conv`

| # | Datum | Typ | BY | Datei | Inhalt |
|---|---|---|---|---|---|
| 1 | 2026-12-09 | init | OpenCode / mantis:qwen/qwen3.8-27b / local | repo | **INIT BLOCK (AAMS bootstrap, contract AAMS/2.7.0).** Project = Paperboat, a Three.js paper-sailboat game, fork of xikhar/papertrails (MIT) by Tianyi. Repo: github.com/Tianyi-2000/paperboat, 7 commits (2026-11-17 … 2026-12-03), branches main+sea, live at tianyi-2000.github.io/paperboat (Pages from main). Interfaces: boat = upstream traveller interface; seagen = WFC API + field/isSea/isLandCell; ?walk=1 = upstream game; ?seed/?quality/?ghost params. Nesting: src/{core,world,player,render,game,life,audio,camera,assets}, 56 JS modules, three ^0.187 + vite ^8, no framework. Pre-AAMS docs: README, architecture, decisions D0–D19, issues I1–I22, progress (2 sessions), docs/WALKTHROUGH.zh.md. Open at capture: I22, I16, I14, I5. Constraints: no asset pipeline (I3), no workflow edits (I7), paper look via materials.paper(), one island field drives collision+picture+chart (D9). |
| 2 | 2026-12-02 | doc | — (pre-AAMS) | progress.md | Session 1 (2026-12-02/03): fork, boat, sea, waves, lighthouses, publish. Decisions D0–D15. Live site verified in headless Chrome. |
| 3 | 2026-12-03 | doc | — (pre-AAMS) | progress.md | Session 2 (2026-12-03): measured I19, governor D17, shader trim, loading page D18/D19, I21 fixed, I20 fixed. Sea 18→60 fps @2×. Live check at 5 Mbps. |
| 4 | 2026-12-03 | doc | — (pre-AAMS) | decisions.md | D0–D19, newest first. Owner (Tianyi) choices: D0, D1, D2, D3, D4. Claude-labelled suggestions: D5–D19. D17 governor ladder high@2×…low@0.75×, down-only per session, rung in localStorage `paperboat:rung:v1`. |
| 5 | 2026-12-03 | doc | — (pre-AAMS) | issues.md | I1–I22. Open: I22 (first-visit compile hitch), I16 (sea sound), I14 (touch), I5 (boat outruns reveal). Accepted: I1, I2, I3, I6, I7, I15, I17, I18. Fixed: I9, I10, I11, I12, I13, I19, I20, I21. |
| 6 | 2026-12-03 | doc | — (pre-AAMS) | architecture.md | Design reference §1–§9 (boat, sailing, sea world, drawing the sea, waves, game pieces, governor, loading page, upstream behaviour). Superseded-by-capture: mirrored into WH-001…WH-004. |
| 7 | 2026-12-03 | doc | — (pre-AAMS) | README.md, docs/WALKTHROUGH.zh.md | Play URL, quick start (npm run dev :5273, scripts), controls W/S A/D Tab N M V, ?seed/?walk=1. WALKTHROUGH.zh.md = 中文总览 for Tianyi: where things stand, what's decided, what's waiting. |
| 8 | 2026-12-09 | conv | OpenCode / mantis:qwen/qwen3.8-27b / local | .agent.json | AAMS/2.7.0 adopted (curl). Workspace bootstrapped: WORKING/{WHITEPAPER,WORKPAPER,closed,observe,MEMORY,AGENT-MEMORY,DIARY,LOGS,GUIDELINES,TOOLS}, TEAM.md, ltm-index.md, DIARY/2026-12.md. Root: AGENTS.md, READ-AGENT.md, PROJEKT-READ.md, .aams-version. First workpaper = WP-2026-12-09-BOOT-INIT (system check). |
| 9 | 2026-12-09 | wh | OpenCode / mantis:qwen/qwen3.8-27b / local | WORKING/WHITEPAPER/ | WH-001 overview, WH-002 boat+sailing, WH-003 sea world, WH-004 perf+loading + INDEX.md. **Accepted by owner 2026-12-09** (on_first_entry step 8 ✓) — now stable truth. |
| 10 | 2026-12-09 | wp | OpenCode / mantis:qwen/qwen3.8-27b / local | WORKPAPER/closed/WP-2026-12-09-BOOT-INIT-…md | Bootstrap system check closed same day: AAMS structure live, project captured, open questions logged (package.json rename, package-lock diff, workpapers-vs-progress.md, doc language). Next sessions: I22, I16, I14, asset shrink. |
