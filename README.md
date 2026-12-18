# Faltwerk

**[Play Faltwerk](https://faltwerk.onlinedemo44.workers.dev/)**

A little paper sailboat on an endless paper sea — **an experiment, still in the making**: inspired by the work of [xikhar](https://github.com/xikhar) and built on [Papertrails](https://github.com/xikhar/papertrails) (MIT, by Shikhar), whose pop-up paper-book world, art, engine and sounds it keeps. We keep working on it — where things stand: [progress.md](progress.md). The original walking game is still here: add `?walk=1` to the URL.

**What it can do now:**
- **Sail** an endless paper sea — W/S sail, A/D rudder, lighthouses to light up, keepsakes to collect.
- **Walk** around the islands — E boards and leaves the boat, lamps to light, villages to explore.
- **Find the cave** — the island hides a cave entrance (a mine shaft with a lantern), marked on the chart, and behind it: the way down.
- **Map it** — Tab opens the paper chart: the atlas of the sea you've walked, and below, the chart of the cave's rooms — what you've explored, the torches, the lamps, the way up, and which caves you've been to.
- **Gather it** — I = Invantar: a paper page with everything the world has given — the keepsakes by kind, the lamps and lighthouses lit, the caves you've been into (above and below; the save is one).

**What we're building right now:** more for **E = benutzen** — the use key keeps growing (boarding is its first job) — and the things of the dungeon below (wood, stone, more to collect); every round of feedback makes the game better.

**What's new:**

![The two villas — rare landmarks that fold up from the island's page](docs/shots/2026-12-17-villas-preview.png)
![The kraken — a rare fold-up on the open water: foam, the head with glowing eyes, six tentacles, wave crests](docs/shots/2026-12-17-kraken-preview.png)
![The cave entrance — a mine shaft with a lantern, the door into the deep](docs/shots/2026-12-17-cave-live-preview.png)
![The dungeon below — torch light, the banner wall, your lantern](docs/shots/2026-12-13-dungeon-room.png)
![The deep — the creatures of the dungeon: the spider, the rat, the skeleton, the bat](docs/shots/2026-12-12-dungeon-preview.png)
![Sailing past an island](docs/shots/2026-12-03-sailing-past-island.jpg)

```
npm ci && npx vite --port=4000      # dev server -> http://127.0.0.1:4000/
node scripts/test-sailing.mjs       # sailing maths checks
node scripts/sea-map.mjs 7          # ASCII map of the islands for a seed
```
WASD moving (bewegen) · Shift schnell · Tab the chart (the atlas above, the rooms of the cave below) · E einsteigen (board / leave) · I Invantar · N night · M music · V view · `?seed=N` another sea

**If the Windows browser refuses `127.0.0.1:4000`** (the WSL→Windows localhost bridge can go off by itself): `wsl --shutdown` in a PowerShell, then start again. Without a WSL restart: `npx vite --port=4000 --host` and open the WSL IP instead (`hostname -I` in WSL, e.g. `http://172.19.231.68:4000/`).

## Where to read what

| File | What's in it |
|---|---|
| [docs/WALKTHROUGH.zh.md](docs/WALKTHROUGH.zh.md) | 中文总览: where things stand, what's decided, what's waiting for Tianyi |
| [progress.md](progress.md) | One entry per working session: did / changed / why / stuck / next |
| [decisions.md](decisions.md) | Every design decision with the options and why |
| [issues.md](issues.md) | Every problem found, with status |
| [architecture.md](architecture.md) | The current design: boat, sailing, island generator, sea shader, cave + dungeon (D25) |
| [docs/shots/](docs/shots/) | Screenshots per milestone |

---

## Upstream README (Papertrails)


[Play Papertrails](https://xikhar.github.io/papertrails/)

<img src="screenshots/hero.png" alt="Papertrails — a traveller exploring the paper world" width="100%">

<img src="screenshots/village.png" alt="Papertrails — the paper village by day" width="100%">

<img src="screenshots/village-night.png" alt="Papertrails — the village illuminated at night" width="100%">
