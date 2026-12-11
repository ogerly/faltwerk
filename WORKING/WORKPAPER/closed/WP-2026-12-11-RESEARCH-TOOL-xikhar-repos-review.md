# WP-2026-12-11 — Review xikhar repos: papercraft, pixelcore, playbanana3, terrabanana

status: closed (2026-12-11, re-closed after owner decision + checkpoint commit)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: closed/WP-2026-12-11-UI-BOOT-new-start-graphic.md (boot graphic done in code; image API needs balance)

## Requested

Tianyi:
1. *"brauchen wir etwas davon? check das bitte genau. lege es in WORKING\TOOLS. danke"* →
   **https://github.com/xikhar/papercraft** and **https://github.com/xikhar/pixelcore** —
   check carefully whether Faltwerk needs anything from them; keep local copies in
   `WORKING/TOOLS/`.
2. *"grafisch wäre in den beiden folgenden repos für uns interessant alles was erstellen von
   grafiken. mit flux oder einem anderen freien modell was wir hier lokal nutzen können. wir
   haben hier lokal qwen3.8 27b, ich habe auch minimax und flux für bilder."* →
   **https://github.com/xikhar/playbanana3** and **https://github.com/xikhar/terrabanana** —
   mine them for **graphics-creation workflows** we can run with **local/free models**
   (flux, minimax — the owner has them locally). This is the path around the empty image-API
   balance (D22 pivot note).
3. *"und zum gameplay"* — **message cut off**; the gameplay part of the request is missing →
   ask the owner what they intended (probably: which of these repos also has gameplay-relevant
   material, or a new topic). **Resolved 2026-12-11 (owner):** the repo the owner meant to
   share has **nothing to do with this project — ignore it.**

## Plan

| # | Task | Acceptance |
|---|---|---|
| T1 | ✅ Workpaper open | this file |
| T2 | Clone all four repos (shallow) into `WORKING/TOOLS/` | four dirs present |
| T3 | Read: READMEs + key sources of all four repos | notes per repo: what it is, what it does, deps, license |
| T4 | Assessment for Faltwerk: what we could take (code, patterns, assets, prompts), what we can't (license, scope), what stays out | honest keep/use/reject list |
| T5 | Local image pipeline: how playbanana3/terrabanana generate graphics, how to point it at local flux/minimax (owner's setup) | a concrete "how to generate our start-card / social card locally" recipe |
| T6 | Notes file in `WORKING/TOOLS/` (the "es" to keep), workpaper result, diary + LTM | owner can re-read without the conversation |

## Constraints

- Clones are **reference material** — read-only for us; do not merge upstream code into `src/`
  without a decision entry (I3 / new-dependency rule).
- Licenses: check each repo's license before taking anything (papertrails is MIT; these may differ).
- No push (owner: "bevor gepusht wird noch warten").
- Owner's local model stack: **qwen3.8 27b (LM Studio, this agent's brain), minimax, flux (images)**.

## Result (2026-12-11) — DONE (assessment in `WORKING/TOOLS/xikhar-repos-assessment-2026-12-11.md`)

- **T2 ✓** all four cloned (shallow) into `WORKING/TOOLS/` — kept as **local reference,
  uncommitted** (~530 MB; owner decides if they should be committed).
- **T3/T4 ✓ careful check** (READMEs, lib headers, prompts, layout):
  - **papercraft = our art style** (skill for pop-up papercraft three.js games, MIT). Take now:
    `paper-sound.js` → **I16 (sea sound)**, `paper-music.js` → music. Take with the future
    vision: structures (dungeons/caves), motion (flying), paper-ui (items), `capture.py`
    (tests), `paper-life` (weather/creatures), `image-gen.md` (style prompt method).
  - **pixelcore** (MIT): pixel style — no code integration; **process** (budget clock, look
    rounds, region checks, handover) + headless tools worth copying as method.
  - **playbanana3** (MIT): image + depth/normals → relightable 3D + GLB; reconstruction math
    is model-agnostic → local flux + local depth model works.
  - **terrabanana** (MIT): layout → satellite → depth/normals/water → **heightmap up to 8K**
    + erosion → our islands (seagen) + future caves.
  - **Local image pipeline** (owner stack: qwen3.8-27b, minimax, flux): reusable parts are
    the prompt contracts (terrabanana `src/fal/prompts.js`, papercraft `image-gen.md`) + the
    model-agnostic pipeline math (terrabanana `src/pipeline/`, playbanana3 `src/maps.js`);
    fal → local flux + Depth Anything V2. Recipes for I16, island upgrade, social card/boot
    hero written up.
- **T5/T6 ✓** assessment file in `WORKING/TOOLS/`, diary + LTM entries.
- **Open:** Tianyi's message ended with *"und zum gameplay"* — the gameplay part is missing;
  owner to complete the thought (which repo / what idea for gameplay).

## Owner decisions (2026-12-11, later)

- *"ja alle in tools übernehmen und in einem unserer workpaper notieren was wir haben."* →
  **all four clones are adopted into the repo under `WORKING/TOOLS/` and committed** (the
  clones' own `.git` metadata is dropped — they are vendored reference copies, no history);
  the inventory below is the "what we have" note.
- *"danach AAMS durchführen und alles zwischenspeichern und dokumentieren."* → AAMS checkpoint
  (workpaper + diary + LTM + local commit) **before** the next task.
- *"dann versuchen wir ein cooles startbild und ersetzen das von jetzt"* → **new cool start
  image replaces the current boot graphic** (separate workpaper, next step).
- Push hold unchanged: local commits only.

## Inventory — what is in `WORKING/TOOLS/` now (committed)

| Path | What it is | Size | Use |
|---|---|---|---|
| `papercraft/` | xikhar/papercraft — agent skill for pop-up papercraft three.js (SKILL.md, 16 references, 6 lib modules, templates, gallery, `capture.py`) | 12M | **our art style**; take `paper-sound.js` (I16), `paper-music.js`, structures/motion/paper-ui for the future vision, `image-gen.md` prompt method |
| `pixelcore/` | xikhar/pixelcore — pixel-art skill (146-module WebGL2 engine, scripts, pages, gallery) | 29M | process (budget clock, look rounds) + headless tools as method; engine only for a pixel variant |
| `playbanana3/` | xikhar/playbanana3 — image + depth/normals/segments → relightable 3D scene, ball physics, GLB export | 344M | image→3D pipeline; model-agnostic math → local flux + depth model |
| `terrabanana/` | xikhar/terrabanana — layout → satellite → depth/normals/water → heightmap (16-bit, ≤8K) + erosion + PBR + GLB | 144M | **terrain pipeline** for our islands/caves; `src/pipeline/` is model-agnostic worker math |
| `xikhar-repos-assessment-2026-12-11.md` | our assessment: verdicts, take-now/later lists, local-model recipe table, what stays out | — | the "what we have / what we take" reference |
| `example/HYz0Yj6b0AATsil.jpg` | art-direction contact sheet "ODYSSEY · locked explore inputs (LOCKED.md roles)" (paper style: ships, Trojan horse, cyclops, siren scenes + prop sheets) — owner/other session material, arrived 2026-12-11 | 0.9M | reference for a future Odyssey-style variant (see progress.md future vision) |

All upstream repos: **MIT** (checked). Local model stack for the image pipelines: **qwen3.8-27b
(LM Studio), minimax, flux** (owner).

## file_protocol

- created this workpaper (open)
- cloned (shallow, read-only reference): `WORKING/TOOLS/{papercraft,pixelcore,playbanana3,terrabanana}`
- verified: all four READMEs + LICENSEs (all MIT), `papercraft/skills/papercraft/assets/lib/*`
  (headers), `references/image-gen.md`, `terrabanana/src/fal/{prompts,generate}.js`,
  `paper-sound.js` / `paper-music.js` headers
- created: `WORKING/TOOLS/xikhar-repos-assessment-2026-12-11.md` (the assessment + recipes)
- clones left **uncommitted** (reference material, ~530 MB) — owner decides
- closed this workpaper (assessment done; gameplay question pending owner)

### reopened 2026-12-11 (owner decision)

- owner: adopt all four clones into the repo → dropped the clones' own `.git` metadata
  (vendored reference copies), committed `WORKING/TOOLS/` (clones + assessment + ODYSSEY sheet)
- added: Owner decisions + `WORKING/TOOLS/` inventory (the "what we have" note)
- re-closed at the checkpoint commit (this is the AAMS save point the owner asked for)
