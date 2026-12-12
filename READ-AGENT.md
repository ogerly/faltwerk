# READ-AGENT.md — AAMS core

Project context + session conventions for **Faltwerk** (contract: `.agent.json`,
**AAMS/2.7.0**; version marker: `.aams-version`).

## What you are looking at

**Faltwerk** — a little paper sailboat on an endless paper sea. A fork of
`xikhar/papertrails` (MIT): same pop-up paper world, art, engine, sounds; new boat, new sea.
Live: https://faltwerk.onlinedemo44.workers.dev/ (Cloudflare Worker "faltwerk" with static assets; **no GitHub Pages — D24**) · Original game still at `?walk=1`.

**Start here, in order:**

1. `WORKING/WHITEPAPER/INDEX.md` → the whitepapers (stable truth of architecture and design).
2. `PROJEKT-READ.md` → project-specific rules (owner area — **never overwritten by AAMS updates**).
3. Project docs: `README.md`, `architecture.md`, `decisions.md` (D0–D19), `issues.md` (I1–I22),
   `progress.md` (session log, pre-AAMS), `docs/WALKTHROUGH.zh.md` (中文总览 for the owner).

## Workspace

All agent work happens under `WORKING/`:

```
WORKING/
├── WORKPAPER/     active session workpapers (status: open) — one open per writer
│   ├── closed/    finished sessions (move on close)
│   └── observe/   paused, waiting for continuation
├── WHITEPAPER/    stable architecture truth + INDEX.md
├── DIARY/         pointer-only time log ({YYYY}-{MM}.md)
├── MEMORY/        LTM — ltm-index.md (markdown mode, zero dependencies)
├── AGENT-MEMORY/  vector store (optional — currently unused, markdown mode)
├── GUIDELINES/    coding standards & conventions
├── TOOLS/         helper scripts, skills, guards
├── LOGS/          audit trail (kept, never deleted)
└── TEAM.md        roster — who works here
```

## Session protocol

**On start** (per `.agent.json` `agent_conventions.on_session_start`):
0. Version-check `.aams-version` vs `.agent.json` (`_contract`, `_version_date`).
1. Read this file + `PROJEKT-READ.md`.
2. Query `WORKING/MEMORY/ltm-index.md` for your topic.
3. RFL: scan `WORKPAPER/closed/` for prior work on the same TOPIC tag; flag conflicts under
   `## ⚠ RFL Consistency Flag`.
4. **Open or create the session workpaper** (`WP-{DATE}-{TOPIC}-{SUBTOPIC}-{description}.md`,
   TOPIC tags in `.agent.json` `topic_registry`) **with the BY header** before any write/edit:
   `BY: {name|—} / {tool} / {model} / {capability}` — passively detected, never asked.

**On end** (`on_session_end`): complete the workpaper (file protocol, decisions, next steps) →
update whitepapers if architectural decisions were made (knowledge chain **WP → WH → LTM,
never skip**) → ingest into `ltm-index.md` → move workpaper to `closed/` → append the diary line.

**Guard order** (descriptive): `manifest_read → workpaper_open → authorship_present → tools_gated`.
Error style: descriptive, not imperative (see `guard.error_format` in `.agent.json`).

## House rules (AAMS-owned)

- **OBERSTE REGEL:** never modify project files during AAMS operations; AAMS manages only its
  own files. `create_if_missing`, **`never_delete`**.
- **File safety outside `WORKING/`:** check `git log --all --diff-filter=D -- <file>` before
  deletion; never `rm -rf` with manual lists.
- **Secrets:** never in workpapers, whitepapers, memory or manifests — `.env` or external
  secret manager only.
- **Max 5 open workpapers** — beyond that: warn and propose closing.
- **Feedback** (optional, never automatic): `https://github.com/ogerly/AAMS/issues` — what
  didn't work, tool + model, AAMS version.
