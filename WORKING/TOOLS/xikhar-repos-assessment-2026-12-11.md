# xikhar repos — assessment for Faltwerk (2026-12-11)

Local copies (shallow clones, reference material): `papercraft/` (12M), `pixelcore/` (29M),
`playbanana3/` (344M), `terrabanana/` (144M). All **MIT** (except where noted).
Checked: READMEs, lib/ headers, prompts, repo layout. Agent: OpenCode / mantis:qwen/qwen3.8-27b.

## TL;DR — do we need anything?

| Repo | Verdict | Take now | Take later |
|---|---|---|---|
| **papercraft** | **YES — it IS our art style** | `paper-sound.js` → **I16 (sea sound)**, `paper-music.js` → music; `references/image-gen.md` → local image workflow | structures (dungeons/caves), `paper-motion` (flying), `paper-ui` (items), `capture.py` (tests), `paper-life` (weather/creatures), `paperkit-3d` (shadows/lens) |
| **pixelcore** | PARTIAL — different style (pixel art), strong process | — (keep as reference) | the **look-round / budget-clock process**, headless tools (`shot.mjs`, `record.mjs`, `refkit.mjs`) as method; engine only if we ever want a pixel variant |
| **playbanana3** | YES for the **image→3D pipeline** (reference) | — | image + depth/normals → relightable 3D scene + GLB export; run with local flux + local depth model |
| **terrabanana** | **YES for terrain generation** (reference) | — | layout → satellite → depth/normals/water → **heightmap (16-bit, up to 8K)** + erosion + PBR — our islands (seagen) + future caves; run with local models |

## 1. papercraft — the style skill (highest value)

An agent skill for building games/scenes in **one handcrafted pop-up papercraft style** — the
exact look of Faltwerk/papertrails. "Carries the hard-won numbers from a shipped three.js
pop-up game." Everything in code, image gen optional. MIT.

**Take now (low risk, plain ESM, zero deps):**
- `skills/papercraft/assets/lib/paper-sound.js` — procedural paper foley (Web Audio, seeded,
  no samples): card flaps, footsteps, "book on a table" room. *Taste approved by ear on a
  shipped game.* → solves **I16 (sea sound)**: hull creaks, sail flap, water slaps in paper style.
- `skills/papercraft/assets/lib/paper-music.js` — procedural storybook music (felt piano,
  harp, bells, wooden-hall reverb), designed to sit with paper-sound (foley 16–20 dB under).
  → the M-key music, in style.

**Take when we build the future vision (owner's ideas from 2026-12-11):**
- `references/structures.md` + `paperkit-3d.js` (box folds, prism folds, domes, tunnels,
  platforms) → **dungeons & caves**.
- `paper-motion.js` (glideSchedule, latched paper spring, wind sway) → **flying**.
- `references/paper-ui.md` + `paperkit-2d.js` → **items/inventory** UI as paper.
- `paper-life.js` (weather, flyers, smoke, cloud shadows, terrain-aware creatures) → ambient life.
- `scripts/capture.py` — headless frames + MP4 at standard sizes, build report, hero-clipping
  check → a stronger version of our test/capture harness.
- `references/image-gen.md` — **the prompt method for our style** (medium/material/edges/
  palette/light/camera), model-agnostic → works with local flux (see §4).
- `assets/gallery/` + `references/gallery.md` — the quality bar (5 worlds + 16 range frames).
- `lights.json` — light presets by condition.

**How to integrate without a rewrite:** Faltwerk already runs its own paper system
(upstream + our sea). Don't swap the core — **copy the libs we need as ESM modules** (MIT)
and use the skill's references when building new content. Optionally install the skill for the
agent: `npx skills add xikhar/papercraft` (or copy `skills/papercraft/` to the agent skills
folder) so new builds follow the style method.

## 2. pixelcore — pixel-art engine + process (reference)

Different art direction (lit pixel art, WebGL2 engine, 146 ES modules, palette snap) — not our
current style, so **no code integration now**. Valuable:
- **Process**: budget clock → plan (one row per visible thing: plane/shape/form/material/light/
  motion in frame fractions) → first lit page → **look rounds** (`round.mjs`: frame + crops +
  measures + verdict, "CAPTURE NOW" at 80 % of budget) → checks → handover notes.
- Headless tools as method: `shot.mjs` (settled PNGs, per-light-operator debug views, light
  sweeps), `record.mjs` (frame-stepped MP4/GIF with scripted input + seam verdict),
  `refkit.mjs` (region-by-material checks), `node-run.mjs` (step a page in Node).
- If we ever want a **pixel variant** of Faltwerk, the engine + pages (`still/loop/game/
  character/ui`) are the starting point.

## 3. playbanana3 — image + maps → 3D scene (pipeline reference)

One picture + depth/normal/segmentation maps → orbitable, relightable 3D scene (ray-marched
shadows, ball/paintball physics, flashlight, **GLB export**). Runs fully client-side.
Today it pairs Nano Banana 3 (`google/nano-banana-3`, `dense-perception`, `layer-decomposition`)
via fal.ai. **The reconstruction math (depth decode → slope/normal offset fix → Poisson
refinement → meshing) is model-agnostic** — any depth/normal provider works.
Use for: generated props/scenes, depth-based assets, quick 3D from a picture.

## 4. Local image pipeline (owner has qwen3.8-27b, minimax, **flux** locally)

Both banana repos are **fal.ai-bound today**; the reusable parts are model-agnostic:

| Step | Their model (fal) | Local substitute | Where the reusable code lives |
|---|---|---|---|
| Image (satellite/scene/prop) | `nano-banana-3` | **flux** (local) or **minimax** | terrabanana `src/fal/prompts.js` (fixed prompt contract: satellite / depth / normals / water) · papercraft `references/image-gen.md` (style prompt method) |
| Metric depth | `dense-perception` | **Depth Anything V2 / MiDaZ** (local, e.g. ComfyUI or ONNX) | playbanana3 `src/maps.js` (decode + refine), terrabanana `src/pipeline/` (worker math) |
| Normals / water mask | `dense-perception` | same local depth model (normal map) or segmentation model | terrabanana `src/fal/prompts.js` (the *prompts* steer it) |
| Terrain heightmap | — (their pipeline) | terrabanana `src/pipeline/` as-is (pure JS worker: depth decode, FFT integration, fusion, droplet/thermal erosion, upscale) | → **16-bit heightmaps up to 8K for our islands/caves** |
| Scene 3D / GLB | — | playbanana3 `src/` (pure JS) | → props from a picture |

**Concrete recipes (future sessions):**
1. **I16 sea sound (now):** copy `paper-sound.js` (+ `paper-music.js`) into `src/audio/`, wire
   the boat's motion to foley events, verify with the headless harness (audio levels — headless
   is muted, needs ears or OfflineAudioContext render).
2. **Island upgrade (later):** paint a layout in terrabanana's painter → local flux satellite →
   local depth → `src/pipeline/` → heightmap + water mask → feed `seagen`/textures.
3. **Social card / boot hero (now, cheap):** papercraft `image-gen.md` prompt method + local
   flux → replaces the generated-image idea behind D22 (API balance was empty).

## What stays OUT

- No engine replacement: Faltwerk keeps its own paper system + sea (invariant 2/3, D1–D9).
- pixelcore engine: not our style today.
- fal.ai dependencies: never ship their API calls; local models only (owner's stack).
- Keep the clones as **local reference** (uncommitted, ~530 MB) unless the owner says to commit.
