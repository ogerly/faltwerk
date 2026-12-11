# WP-2026-12-11 — Cool start image for the boot page (replaces the SVG scene)

status: closed (2026-12-11)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b (LM Studio) / local
date: 2026-12-11
continued_from: closed/WP-2026-12-11-UI-BOOT-new-start-graphic.md (D22: current SVG scene) +
closed/WP-2026-12-11-RESEARCH-TOOL-xikhar-repos-review.md (local image pipeline + papercraft image-gen method)

## Requested

Tianyi: *"dann versuchen wir ein cooles startbild und ersetzen das von jetzt"* — after the
AAMS checkpoint: make a **cool start image** and replace the current boot-page graphic
(the D22 SVG scene).

## Owner decisions (2026-12-11, during generation)

- First 3 candidates (generic papercraft sailboat + lighthouse) → **"keins davon"**.
  What the owner wants instead: **the game's own boat** (refs: `docs/shots/2026-12-03-loading-rowing-poses.jpg`,
  `2026-12-03-paper-theatre-waves-closeup.jpg`, `2026-12-03-paper-theatre-waves.jpg`) sailing on the
  game's teal paper sea (scallop wave clusters) and **arriving at the shore** — the village world of
  `screenshots/hero.png` ("und er geht dann an Land").
- **Progress UI:** *"wir lassen wie in dem spiel karten nach oben klappen mit zahlen in prozent.
  das können 10 verschiedene dinge sein."* → confirmed: **10 paper cards flip up in sequence, each with
  a small icon (10 different things) + a percent number (10–100 %)**.
- **Selection:** `hero-1` (boat center, beach top-right, clean waterline) → becomes `public/boot-sea.jpg`.

## Generation pipeline (working, local, no API balance)

- **Atomic Chat** app (`E:\Atomic Chat\`, v2.6.6, data `D:\App\Atomic Chat\data\`) hosts a local
  API on `127.0.0.1:1337` (OpenAI-compatible, `/v1` prefix, no key) — but image models must be
  loaded in the UI and get unloaded after idling (`core: unloading the image model after idling`).
- **The working path (what we used):** launch the diffusion backend directly:
  ```
  cd /mnt/d/App/Atomic Chat/data/diffusion
  ./backends/master-1203-da1c031-a42f01b7/win-cuda12-x64/sd-server.exe \
    -m models/flux.2-klein/flux-2-klein-4b-Q4_K_M.gguf \
    --llm models/shared/unsloth--Z-Image-Turbo-ComfyUI/qwen_3_4b.safetensors \
    --vae models/shared/unsloth--FLUX.2-VAE/flux2-vae.safetensors \
    --listen-port 3003
  ```
  - CWD **must** be `D:\App\Atomic Chat\data\diffusion` (relative model path; WSL→Windows CWD with
    spaces is the trap). GPU: RTX 5090 32 GB, ~9.5 it/s.
  - `POST /v1/images/generations` (JSON, b64_json) and `POST /v1/images/edits` (**multipart**,
    `prompt`, one or more `image=@path;type=…`, `n`, `size`) — reference-image img2img works; we used
    the game close-up + `hero.png` as style refs.
  - **Networking trap:** WSL `127.0.0.1` ≠ Windows `127.0.0.1` (NAT) — call the server with the
    Windows `curl.exe` (`/mnt/c/Windows/System32/curl.exe`), output to a Windows path.
  - Server exits after a while (observed after first job) — relaunch per batch; kill zombies with
    `taskkill /F /IM sd-server.exe` (Linux `kill` leaves the Windows process).
- Iterations: 3 generic candidates (rejected) → 6 game-style candidates (hero-1/2/3, vill-1/2/3) →
  **hero-1 chosen**. The 4B model reliably renders boat+sea+beach but not the full village (sand +
  a few flowers instead of houses) — acceptable per owner.

## Design direction (SUPERSEDED — see owner decisions above)

- **Keep (D22 core):** "Faltwerk" as the star (crisp HTML title), subtitle
  "ein werk aus faltungen · a little sailboat on a paper sea", the paper card, the
  progress/status line, `window.__boot` API, 97 % opacity (D19), 90 s hang timeout +
  "try again", WebGL2 pre-check, `?walk=1` sharing the page, reduced-motion off-switch.
- **New:** a **generated hero image** as the scene (replaces the SVG boat/waves/lighthouse
  layers) — richer, "cool", in the game's paper style (matte cardstock, thin cut edges,
  soft world-tinted shadows, cream sky so it melts into the card, palette: `#f3e8cf`
  paper, `#c4553a` red, `#8fd0d6/#4f8f98` sea, `#efc65a` gold).
- **Composition (wide banner ≈ 492×150):** folded-sail paper sailboat afloat, folded-paper
  islands, lighthouse with a lit lamp, soft dusk sun, gull or two — the D22 scene, but
  rendered with more depth and light.
- **Progress metaphor options:**
  - A) image as full scene + keep a **small moving CSS boat** overlay sailing across it with
    the progress (best of both: rich image + motion meaning);
  - B) full image scene, progress via the status line only.
  - Default: **A** (owner may prefer B).
- **"Lit on done":** the lighthouse lamp glow (CSS `.lit` layer) stays as the beat.

## Generation (local first — owner's stack: qwen3.8-27b, minimax, **flux**)

- **Owner endpoint (2026-12-11, confirmed working):** **Atomic Chat** (chat.atomic.app,
  v2.6.6) installed at `E:\Atomic Chat\` (data: `D:\App\Atomic Chat\`), local API server at
  **`http://127.0.0.1:1337`**, prefix `/v1`, **no API key** (`data/local-api-server.json`).
  Reached from WSL via the Windows `curl.exe` interop path
  (`/mnt/c/Windows/System32/curl.exe`) — plain WSL→127.0.0.1 works too once the app is up.
  API (Swagger at `/openapi.json`, saved to `/tmp/opencode/atomic-openapi.json`):
  - `POST /v1/images/generations` — body `{prompt, model, n, size, negative_prompt, seed,
    response_format: "b64_json"}` → `{data: [{b64_json}], atomic: {job_id, paths, seed}}`
  - `POST /v1/images/edits` — image-to-image (accepts data-URL / base64 refs) — usable
    later to steer style with a game screenshot
  - `GET /v1/models` — lists **loaded** models only
  - Image models on disk (`data/diffusion/models/`): **`flux.2-klein/flux-2-klein-4b-Q4_K_M.gguf`
    (2.4 GB, ready)**; `flux.3-klein/FLUX-3-Image-Klein-AD-Q5_K.gguf.tmp` (4.1 GB, download
    not finalized)
  - **Gotcha:** generation returns `503 model_not_loaded` until the image model is **loaded
    in the Atomic Chat UI** (no load endpoint in the API, probed). The app was started from
    WSL on 2026-12-11 (`Start-Process 'E:\Atomic Chat\Atomic-Chat.exe'`); owner still has
    to select/load the flux model in the app once, then it stays loaded.
1. Generate with the papercraft `image-gen.md` style prompt (medium/material/edges/palette/
   light/camera) + a game screenshot as style reference (if the app accepts image inputs).
2. Fallbacks: OpenCode `generate_image` (needs balance — **empty, tried twice**),
   `ollama pull flux` (~23 GB, needs owner go), or an improved hand-built SVG (D22) if no
   model is reachable.
3. The generated file goes to `public/` (like `social-card.jpg`) — **no asset pipeline**
   needed (I3), static asset is fine.

**Style prompt (ready to fire):** macro photograph of a handmade pop-up paper world,
ultra-wide banner (~4:1, empty warm-cream top third for the title); a small hand-folded
paper sailboat — cream sail folded along a central crease into two tone panels, thin dark
cut edge on every silhouette with pale highlight on the lit side, red-orange pennant, cream
hull with one warm red stripe — on a calm sea of layered teal cut-paper waves with soft
white foam; far right a folded-paper island with a tiny red-and-cream lighthouse, lamp
glowing warm gold; one small paper gull; palette strictly cream #f3e8cf / brown #5a3a28 /
red-orange #c4553a / teal #8fd0d6→#4f8f98 / gold #efc65a; soft warm evening light,
world-tinted soft shadows, matte cardstock, chunky craft, nothing sculpted, no text.

## Plan

| # | Task | Acceptance |
|---|---|---|
| T1 | ✅ Workpaper open | this file |
| T2 | Find a reachable image model (local flux/minimax first) | model + endpoint confirmed |
| T3 | Generate 1–2 candidates (style reference: game screenshot; papercraft prompt method) | owner-visible candidates, in-style |
| T4 | Owner picks (or agent defaults); integrate into the boot page (option A default) | dev server: new boot page |
| T5 | Verify: headless 12/12 harness + boot screenshot; D18/D19 invariants intact | green + screenshot kept |
| T6 | Close workpaper, diary + LTM, local commit (no push) | AAMS save point |

## Results (2026-12-11)

| # | Task | Status |
|---|---|---|
| T1 | Workpaper open | ✅ |
| T2 | Reachable image model | ✅ local `sd-server` (Atomic Chat backend) — flux.2-klein-4B + qwen3-4B + flux2-VAE |
| T3 | Generate candidates | ✅ 9 candidates — 3 generic rejected ("keins davon"), 6 game-style |
| T4 | Owner pick + integrate | ✅ hero-1 → `public/boot-sea.jpg` (160 KB) + 10-card flip progress UI |
| T5 | Verify | ✅ build ✓ (`./boot-sea.jpg` relative), headless 12/12, 3 screenshots, `traveller.js` 0 diff |
| T6 | AAMS save point | ✅ this close |

**What changed in `index.html`:**
- `.scene`: SVG layers (sun/gull/route/lighthouse/waves/track/boat) → `<img src="./boot-sea.jpg">`
  (`object-fit: cover`, `object-position: 50% 60%`) + `.glow` (the done-beat — now a warm light over
  the shore).
- New `.cards`: 10 paper cards (42×56 px, alternating ±1° tilt) flip from `rotateX(86°)` to 0 with
  spring easing when `shown ≥ (i+1)/10`; icons sun/wave/boat/island/tree/house/dog/bee/cat/flag;
  numbers 10–100; the last card turns gold on done (`.c.up:last-child`).
- `paint()` now toggles `.c.up`; the `.pct/.sep/.pc` text spans are gone (numbers live in the cards).
- Kept verbatim: the `window.__boot` API (stage/done/fail), 97 % opacity (D19), 90 s hang timeout +
  "try again", WebGL2 pre-check, `prefers-reduced-motion` off-switch, status text, creep
  (+0.0007/tick), cap logic (`min(0.99, g+0.05)`), `%FALTWERK_BOOT_BYTES%` flow.

**Bugs found + solved on the way:**
1. **Vite + new public files:** the running dev server answered `/boot-sea.jpg` with `index.html`
   (SPA fallback) — Vite picks up new `public/` files only on restart (the "restart" had silently
   crashed on `strictPort` because the old server still held the port).
2. **504 Outdated Optimize Dep:** two Vite servers (ours on 5274 + owner's on 4000) sharing
   `node_modules/.vite` → mutual cache invalidation. Fix: kill, delete cache, single server.
3. **Boot-page screenshots:** `page.screenshot()` hangs on the boot page → CDP
   `Page.captureScreenshot`; to hold the boot page up: route-stub `main.js` (never fulfilled) +
   `waitUntil: 'commit'` (module scripts delay DCL) + `__boot.fail({})` to stop the live tick loop
   before scripting the card states.

**Left untracked (owner call):** `docs/boot-candidates/` (33 MB: 9 PNGs + 2 base64 JSON API
responses), `edit-test.json`, `edit-test2.json` (sd-server test responses, ~1.6 MB).

## file_protocol

- created this workpaper (open)
- closed 2026-12-11 — results above; moved to `closed/`
