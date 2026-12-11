# Faltwerk

**[Play Faltwerk](https://tianyi-2000.github.io/paperboat/)**

A little paper sailboat on an endless paper sea — **an experiment, still in the making**: inspired by the work of [xikhar](https://github.com/xikhar) and built on [Papertrails](https://github.com/xikhar/papertrails) (MIT, by Shikhar), whose pop-up paper-book world, art, engine and sounds it keeps. We keep working on it — where things stand: [progress.md](progress.md). The original walking game is still here: add `?walk=1` to the URL.

![Sailing past an island](docs/shots/2026-12-03-sailing-past-island.jpg)

```
npm ci
npm run dev -- --host --port 4000   # dev server (see "starting the dev server" below)
node scripts/test-sailing.mjs       # sailing maths checks
node scripts/sea-map.mjs 7          # ASCII map of the islands for a seed
```
W / S sail up / down · A / D rudder · Tab chart · N night · M music · V view · L board / leave · `?seed=N` another sea

### Starting the dev server (Windows + WSL)

- **Port:** 5273 is the Vite default, but it is taken on Tianyi's machine by the papertrails dev server — use another one, e.g. `--port 4000`.
- **Windows browser:** Vite binds to `127.0.0.1` (WSL's loopback) by default, which Windows may not see ("connection refused"). Add `--host` and open the WSL IP instead of localhost — `hostname -I` in WSL, e.g. `http://172.19.231.68:4000/`. (`wsl --shutdown` in a PowerShell re-enables 127.0.0.1 forwarding, if it is off.)
- **One server at a time:** two Vite servers in the same folder share `node_modules/.vite` and invalidate each other's cache ("504 Outdated Optimize Dep").
- **New files in `public/`** only appear after a dev-server restart (until then Vite answers with the SPA-fallback HTML).
- Harmless on startup: `Failed to run dependency scan … papercraft/…` — Vite crawling the vendored `WORKING/TOOLS/` templates.

## Where to read what

| File | What's in it |
|---|---|
| [docs/WALKTHROUGH.zh.md](docs/WALKTHROUGH.zh.md) | 中文总览: where things stand, what's decided, what's waiting for Tianyi |
| [progress.md](progress.md) | One entry per working session: did / changed / why / stuck / next |
| [decisions.md](decisions.md) | Every design decision with the options and why |
| [issues.md](issues.md) | Every problem found, with status |
| [architecture.md](architecture.md) | The current design: boat, sailing, island generator, sea shader |
| [docs/shots/](docs/shots/) | Screenshots per milestone |

---

## Upstream README (Papertrails)


[Play Papertrails](https://xikhar.github.io/papertrails/)

<img src="screenshots/hero.png" alt="Papertrails — a traveller exploring the paper world" width="100%">

<img src="screenshots/village.png" alt="Papertrails — the paper village by day" width="100%">

<img src="screenshots/village-night.png" alt="Papertrails — the village illuminated at night" width="100%">
