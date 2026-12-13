# PROJEKT-READ.md — project-specific rules (owner area)

Project-specific instructions for Faltwerk. **AAMS updates never touch this file.**
Referenced from `READ-AGENT.md`; this file belongs to the project, not to AAMS.

## Owner & language

- Project owner: **Tianyi** — final calls on taste, feel and sound (decisions D0–D4, I15, I16).
  中文总览: `docs/WALKTHROUGH.zh.md`.
- Project documentation language: **English** (README, architecture, decisions, issues,
  progress). Keep new project docs in English to stay consistent.

## The project's own records (authoritative, pre-AAMS)

| File | Role |
|---|---|
| `progress.md` | one entry per working session: asked / did / changed / stuck / next |
| `decisions.md` | every design decision with options and why (D0–D19, owner vs. agent labelled) |
| `issues.md` | every problem found with status (I1–I22) |
| `architecture.md` | the current design |
| `docs/shots/` | screenshots per milestone |

AAMS workpapers **complement** these (session protocol, memory, whitepapers) — they do not
replace them. If a decision or issue changes, update the matching `decisions.md` / `issues.md`
entry in the same session.

## Invariants (do not break)

1. `?walk=1` must keep delivering the **unchanged upstream walking game**.
2. The paper look comes from `materials.paper()` + post — **build new art in code**, there is
   no asset pipeline in this repo (I3: Blender scripts are not committed).
3. One island field (`seagen.field`) drives collision + water shader + chart (D9).
4. **No GitHub Pages (D24):** hosting is Cloudflare — Worker `faltwerk` with static
   assets → `https://faltwerk.onlinedemo44.workers.dev/` (only the built site is
   deployed). GitHub Pages was removed 2026-12-12 (pages.yml deleted, Pages site
   disabled) — it does NOT come back without an explicit owner instruction. R2 is off
   the table (paid). Cloudflare **Pages** delivery is blocked on this account (empty
   404s even for a single-file project) — Workers delivery works.
5. Deploy = local `npm run build` + `npx wrangler deploy` (assets-only config, wrangler
   4.173.1 on Node 22); the repo holds source only (no deploy workflows).
6. The loading page must never freeze silently (D18/D19).

## Working conventions

- Config first: sea tunables live in `src/core/config/sea.js` (`CONFIG.sea.*`), dungeon tunables
  (look, lantern, fog, creatures, cave variant/scale, dress ring) in `src/core/config/dungeon.js`
  (`CONFIG.dungeon.*`) — tune there, not by editing module code.
- New code in `src/` is plain ESM, no framework, no new runtime dependencies without a decision
  entry in `decisions.md`.
- Verify before claiming done (I19 lesson — *measure first*):
  `node scripts/test-sailing.mjs` (10 checks), `npm run build`, and a real browser check
  (headless Chrome with GPU flags works; headless is muted — sound needs human ears, I16).
- Screenshot milestones into `docs/shots/YYYY-MM-DD-*.jpg`.
- Label suggestions vs. owner decisions clearly (see `decisions.md` style).

## Tool notes (this repo)

- Dev server: `npm run dev` → `http://127.0.0.1:5273/` (port fixed in `vite.config.js`).
- `WORKING/LOGS/hermes.log` is an external model-registry log (Hermes, passive, log-only) —
  leave it alone.
- Node 20 runtime; `package-lock.json` is tracked — do not casually regenerate.
