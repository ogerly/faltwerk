# AGENTS.md

**If you are an AI agent working in this repository — read before touching anything:**

1. [`.agent.json`](./.agent.json) — the **AAMS workspace contract** (workspace structure,
   documentation model, session protocol, guard order). Describes, does not enforce.
2. [`READ-AGENT.md`](./READ-AGENT.md) — project context + AAMS session conventions.
3. [`PROJEKT-READ.md`](./PROJEKT-READ.md) — project-specific rules (owner area).

Then follow the AAMS session protocol:

- **Session start:** check `.aams-version` against `.agent.json` `_contract`/`_version_date`;
  read the memory index (`WORKING/MEMORY/ltm-index.md`) for your topic; **open a workpaper**
  in `WORKING/WORKPAPER/` *before* any write/edit.
- **Session end:** complete the workpaper, update whitepapers on structural decisions,
  ingest into memory, move the workpaper to `WORKING/WORKPAPER/closed/`.

This file is the bridge: every tool that reads `AGENTS.md` (Copilot, Cursor, Claude Code,
Codex, Windsurf, Aider, …) lands on the same contract. No `CLAUDE.md`, no `GEMINI.md`.
