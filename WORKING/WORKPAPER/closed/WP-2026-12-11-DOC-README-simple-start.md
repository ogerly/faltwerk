# WP-2026-12-11 — README: back to the simple start command

status: closed (2026-12-11)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: closed/WP-2026-12-11-DOC-README-dev-server-start.md

## Requested

Tianyi: *"ist mir irgendwie zu kompliziert. ich will npx vite --port=4000 aus führen, und gut. wie vorher!"*

## What was done

- **README simplified** back to the owner's plain command: `npm ci && npx vite --port=4000`
  (→ `http://127.0.0.1:4000/`) + **one line** for the WSL/Windows bridge case
  (`wsl --shutdown` in a PowerShell, or without restart: `--host` + WSL IP).
- The deeper gotchas (port 5273 taken by papertrails, shared `.vite` cache → 504s, `public/`
  restart, harmless papercraft scan warning) stay in LTM 19 + the closed README workpaper —
  not in the README (owner: *sauber*, simple).
- **Port 4000 released:** the agent's `--host` dev server (started for the Windows-IP
  workaround) was stopped so the owner's own `npx vite --port=4000` binds cleanly; the owner's
  4001 duplicate dies with a WSL restart.
- Diagnosis for the record: WSL 2.4.13.0, no `.wslconfig` (localhost forwarding default ON) →
  the broken 127.0.0.1 bridge is a WSL/Windows state issue. Owner-side fix: `wsl --shutdown`
  from a Windows PowerShell (restarts the WSL VM — agent sessions inside die; all work was
  committed before advising this).

## Plan

| # | Task | Acceptance |
|---|---|---|
| T1 | Workpaper open | this file |
| T2 | README simple start + one-line WSL note | `npx vite --port=4000` reads as THE way |
| T3 | Port 4000 released for the owner | 4000 + 4001 free |
| T4 | Close + diary + LTM 20 + local commit (no push) | AAMS save point |

## Results (2026-12-11)

| # | Task | Status |
|---|---|---|
| T1 | Workpaper open | ✅ |
| T2 | README simple start + one-line WSL note | ✅ |
| T3 | Port 4000 released | ✅ 4000 + 4001 free (agent's `--host` server stopped) |
| T4 | AAMS save point | ✅ this close |

**Changed:** `README.md` — the quick start reads `npm ci && npx vite --port=4000` again (the owner's
plain way), the 5-bullet section replaced by one line for the WSL/Windows bridge case.

## file_protocol

- created this workpaper (open)
- closed 2026-12-11 — results above; moved to `closed/`
