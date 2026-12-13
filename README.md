# Faltwerk

**[Play Faltwerk](https://faltwerk.onlinedemo44.workers.dev/)**

A little paper sailboat on an endless paper sea — **an experiment, still in the making**: inspired by the work of [xikhar](https://github.com/xikhar) and built on [Papertrails](https://github.com/xikhar/papertrails) (MIT, by Shikhar), whose pop-up paper-book world, art, engine and sounds it keeps. We keep working on it — where things stand: [progress.md](progress.md). The original walking game is still here: add `?walk=1` to the URL.

And the island hides a **cave** — walk in and find an endless paper dungeon below: torch light, roving creatures, and a way back out.

![Sailing past an island](docs/shots/2026-12-03-sailing-past-island.jpg)

```
npm ci && npx vite --port=4000      # dev server -> http://127.0.0.1:4000/
node scripts/test-sailing.mjs       # sailing maths checks
node scripts/sea-map.mjs 7          # ASCII map of the islands for a seed
```
W / S sail up / down · A / D rudder · Tab chart · N night · M music · V view · L board / leave · `?seed=N` another sea

**If the Windows browser refuses `127.0.0.1:4000`** (the WSL→Windows localhost bridge can go off by itself): `wsl --shutdown` in a PowerShell, then start again. Without a WSL restart: `npx vite --port=4000 --host` and open the WSL IP instead (`hostname -I` in WSL, e.g. `http://172.19.231.68:4000/`).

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
