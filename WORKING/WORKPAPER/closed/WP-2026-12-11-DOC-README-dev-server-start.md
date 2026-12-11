# WP-2026-12-11 — README: how to start the dev server (Windows/WSL)

status: closed (2026-12-11)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: closed/WP-2026-12-11-UI-BOOT2-cool-start-image.md (the dev-server traps surfaced while testing boot page v2)

## Requested

Tianyi: *"sauber in der README updaten, wie gestartet wird. danke. alles zwischenspeichern und sauber dokumentieren"*

## Findings (2026-12-11, all verified hands-on)

1. **Port:** `npm run dev` uses the Vite default **5273** (`vite.config.js`) — on Tianyi's machine that
   port is held by the **papertrails dev server** (owner's other project, never touch) → run with
   another port, e.g. `--port 4000`.
2. **Windows browser ↔ WSL:** WSL2 localhost forwarding was not active (no `.wslconfig`; a WSL/Windows
   state issue). Vite's default bind is `127.0.0.1` (WSL's loopback) → Windows browser gets
   `ERR_CONNECTION_REFUSED`. **Fix that works:** `--host` (binds `0.0.0.0`) + open the WSL IP instead
   of localhost — `hostname -I` in WSL, e.g. `http://172.19.231.68:4000/`. **Verified from the Windows
   side** (Windows `curl.exe`): `172.19.231.68:4000` → HTTP 200 (root) and `boot-sea.jpg` 164407 bytes
   `image/jpeg`; the same URL on a `127.0.0.1`-only server → refused. Permanent alternative:
   `wsl --shutdown` from a PowerShell re-enables 127.0.0.1 forwarding (restarts the WSL VM, though).
   Note: a WSL IP can change after a VM restart.
3. **Two Vite servers in one folder** share `node_modules/.vite` and invalidate each other's optimized
   deps → `504 Outdated Optimize Dep` (happened with our 5274 + owner's 4000). **Rule: one server at a
   time**; if it goes weird: kill it + `rm -rf node_modules/.vite`.
4. **New files in `public/`** are answered with the SPA-fallback HTML (`200`, `text/html`) until the dev
   server is restarted — cost us one broken boot image + a confused screenshot round on 2026-12-11.
5. **Harmless on startup:** `Failed to run dependency scan … papercraft/lib/…` — Vite crawling the
   vendored `WORKING/TOOLS/papercraft` templates (their relative imports don't resolve); the server
   starts and serves fine.

## Plan

| # | Task | Acceptance |
|---|---|---|
| T1 | Workpaper open | this file |
| T2 | README quick start: port note + Windows/WSL access + one-server + public/-restart | clean, short, English |
| T3 | Close workpaper, diary + LTM 19, local commit (no push) | AAMS save point |

## Constraints

- README stays English, short, "clean" (owner: *sauber*).
- No push (owner hold). `package-lock.json` stays uncommitted (owner-held).

## Results (2026-12-11)

| # | Task | Status |
|---|---|---|
| T1 | Workpaper open | ✅ |
| T2 | README quick start updated | ✅ port note + Windows/WSL access + one-server + public/-restart + harmless-scan note |
| T3 | AAMS save point | ✅ this close |

**Changed:** `README.md` — the quick-start block now reads `npm run dev -- --host --port 4000`, plus a
short "Starting the dev server (Windows + WSL)" section (the five findings above). No code touched.

## file_protocol

- created this workpaper (open)
- closed 2026-12-11 — results above; moved to `closed/`
