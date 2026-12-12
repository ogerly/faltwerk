# WP-2026-12-12-GOV-NAME-repo-rename-followup

status: closed (2026-12-12)
BY: — / OpenCode / mantis:qwen/qwen3.8-27b / local
TOPIC: GOV / SUBTOPIC: NAME
continued_from: WP-2026-12-11-GOV-NAME-project-rename.md

## Request

Owner (Tianyi): open item 2 first — **rename the GitHub repository**
`Tianyi-2000/paperboat` → `Tianyi-2000/faltwerk`, then update the canonical/og
URLs in `index.html` + README + whitepapers (the follow-up recorded in D21/LTM 14).

## RFL Consistency Check

- Prior: WP-2026-12-11-GOV-NAME-project-rename (D21) — the in-repo rename is done;
  the GitHub repo rename + URL follow-up was explicitly left to the owner. This
  session executes that follow-up. No conflict.
- LTM 14: "live URL + repo name (owner follow-up: rename repo → then update
  canonical/og URLs in index.html + README/WH-001)".
- Owner rule in force: **no push** (commits stay local) — the rename is an API
  operation, not a push.
- Keep-list (do NOT rewrite history): closed workpapers, `progress.md` session
  logs — they record the state at that time.

## Plan

1. ~~Rename `Tianyi-2000/paperboat` → `…/faltwerk` via API~~ — **not possible**:
   the `.env` @ogerly token has only `pull` on that repo (verified 2026-12-12).
   **Owner changed course:** owner created a fresh repo —
   **`github.com/ogerly/faltwerk`** (empty, public, default branch `main`,
   @ogerly = full admin there, Pages not yet configured).
2. Switch the local `origin` to `https://github.com/ogerly/faltwerk.git`.
3. Update current-state URL references to `https://ogerly.github.io/faltwerk/`:
   `index.html` (canonical/og/twitter, 4 lines), `README.md` (play link),
   `WH-001` (live line), `READ-AGENT.md` (live line), `decisions.md`
   (D16 URL note, D21 follow-up note), `docs/WALKTHROUGH.zh.md` (lines 3, 23–24).
   Keep-list untouched: `progress.md`, closed workpapers, LTM (audit log — the
   new entry records the move).
4. Commit (docs only — `package-lock.json` diff + `docs/boot-candidates/` +
   `edit-test*.json` stay owner-held).
5. **On owner GO:** set the new repo's Pages source to "GitHub Actions" (API) →
   push `main` → `pages.yml` (upstream deploy workflow, unedited per I7) runs →
   verify `https://ogerly.github.io/faltwerk/` is live.
6. Close: complete this workpaper, LTM entry, diary line, commit AAMS artifacts.

## Execution log

- 2026-12-12: API check — @ogerly token on `Tianyi-2000/paperboat`: `pull` only
  (no admin) → rename via API impossible. No `gh` CLI, no other credentials.
- 2026-12-12: owner created `ogerly/faltwerk` (empty, public, `main` default,
  Pages: none). @ogerly has full admin there.
- 2026-12-12: `pages.yml` (upstream, unedited per I7) = Actions deploy from
  `main` → the new repo needs Pages source "GitHub Actions" around the push.
- 2026-12-12: **Owner GO** (question tool). Executed: Pages source set to
  "GitHub Actions" (POST /pages → build_type `workflow`, site
  `https://ogerly.github.io/faltwerk/`), `origin` → `https://github.com/ogerly/faltwerk.git`,
  docs commit `df665a2` pushed (`main` created on the new remote).
- 2026-12-12: **Deploy blocked — owner-side issue.** Run 48952856903 failed in
  3 s (0 steps, no runner, no logs — GitHub "BlobNotFound"). Diagnosis via
  check-run annotations (job 150565030983):
  **"The job was not started because your account is locked due to a billing issue."**
  The @ogerly account's Actions are blocked by GitHub billing. Rerun (HTTP 201)
  never materialised a run; `workflow_dispatch` actually created run
  48953199192 (delayed) → same failure. Token scopes verified OK
  (`repo, workflow, admin:org, delete_repo, …`).
- 2026-12-12: empty commit `e7bd63b` ("Trigger Pages deploy …") pushed as the
  last trigger attempt; harmless, stays in history (can be dropped if owner
  prefers a cleaner history — it's after `df665a2`, before any future fixup).
- **Waiting on owner:** fix GitHub billing on the @ogerly account
  (Settings → Billing), then re-trigger; or alternative deploy path (see below).
- 2026-12-12: **Owner: deploy via Cloudflare ("cloudflare, siehe .env").**
  `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` found in `.env` (CRLF file —
  values carry a trailing `\r`, must be stripped for URLs; the GitHub token was
  also swapped by the owner: now a 40-char PAT + `\r`).
- 2026-12-12: **Cloudflare Pages attempt (API v2026, base `api.cloudflare.com/client/v4`
  — the `/client/v4` prefix is mandatory; docs at docs.cf-api-docs.workers.dev):**
  - project `faltwerk` created → subdomain **`faltwerk-8p5.pages.dev`**
    (project id `395b3516-…`); Pages source "GitHub Actions" was set first.
  - **Direct Upload flow (2026):** `GET …/pages/projects/faltwerk/upload-token` →
    JWT → `POST /pages/assets/upload` (KV-style bulk, `key` = **MD5** of content,
    `base64:true`) → **`POST /pages/assets/upsert-hashes` (mandatory — without it
    `check-missing` still reports all hashes missing!)** →
    `POST …/deployments` (multipart: `manifest` = path→MD5 map, `branch: main`).
  - Both deployments (ddd0d5b9, 3952a15b) = production, stage `deploy` → success,
    all 23 files in the manifest; asset store verified via `check-missing` → 0 missing.
  - **But:** `faltwerk-8p5.pages.dev` → empty 404 (edge knows the host, wildcard
    cert OK); deployment subdomains `ddd0d5b9./3952a15b.faltwerk-8p5.pages.dev`
    → TLS handshake failure (no SNI route). Unresolved — suspected account-level
    restriction (GitHub account was billing-locked the same day).
- 2026-12-12: **Owner: R2/S3 for hosting + "GitHub-Pages sauber aus dem Repo
  entfernen".** Done: `git rm .github/workflows/pages.yml` (commit **d5d6dcd**,
  pushed to ogerly/faltwerk — explicit owner instruction supersedes I7 for this
  file) + `DELETE /repos/ogerly/faltwerk/pages` → HTTP 204 (Pages site disabled).
  R2 blocked: `GET /accounts/{acct}/r2/buckets` → 403 code 10042
  **"Please enable R2 through the Cloudflare Dashboard"** — service not enabled
  on the account (S3 creds `CLOUDFLARE_S3_ACCESS_KEY_ID/SECRET` + endpoint
  `{acct}.r2.cloudflarestorage.com` are in .env; endpoint has no SNI yet →
  TLS handshake failure). **Waiting on owner:** enable R2 in the dashboard.
  Deploy script ready: `/tmp/opencode/r2_deploy.py` (create bucket `faltwerk`,
  enable public, SigV4 PUT all 23 files, verify `https://pub-<id>.r2.dev/`).
- Remaining owner items: (b) old repo `Tianyi-2000/paperboat` still has its Pages
  site live (no admin rights there).
- 2026-12-12: **Owner (angry, unambiguous): GitHub Pages is OUT permanently.**
  *"…dokumentiere das! und halte dich dran. das kommt nicht selbstständig wieder
  rein wenn ich nichts sage! entferne alles bei uns was gh-pages beinhaltet!"*
  → **D24 recorded in decisions.md** (permanent decision + rule: never re-introduce
  without explicit owner instruction; agent suggestions that would re-introduce it
  are out of scope). All current-state references updated to
  `https://faltwerk-8p5.pages.dev/` (index.html canonical/og/twitter, README play
  link, READ-AGENT live line, WH-001, WALKTHROUGH.zh lines 23–24, decisions D16
  note). PROJEKT-READ.md invariants 4+5 rewritten per owner instruction (no
  GitHub Pages; hosting = Cloudflare Pages; deploy = build + upload; R2 off the
  table). Kept as history (project model): progress.md, closed workpapers, LTM
  entries. R2 stays out (paid, owner: "kann ich nicht anstellen") — the r2_deploy
  script in /tmp/opencode is NOT a standing option; it dies with this session.
- **Open question for the owner (unresolved):** Cloudflare Pages project `faltwerk`
  has 2 successful production deployments (all 23 files, verified in-store) but the
  edge serves empty 404s + no SNI on deployment subdomains; R2 is not enabled.
  Control plane works, data plane is blocked → suspected account/plan restriction.
  Owner to check the Cloudflare dashboard (banner / Settings → Subscription).
- 2026-12-12: **Owner: "r2 ist nicht aktiviert. stop."** — R2 path closed for good.
- 2026-12-12: **Owner deleted the Pages project** in the dashboard (*"habe ich
  erstmal wieder gelöscht"* — account now at 0 projects, host no longer resolving).
  Then: *"lege es bei cloudflare neu an … nur statische seiten also was im dist
  ordner ist."* → project recreated via API (new id `64171250-…`, **same subdomain**
  `faltwerk-8p5.pages.dev` — docs URLs stayed valid).
- 2026-12-12: **Batch-upload bug found & fixed:** upload batches whose base64 body
  exceeds ~10 MB report `successful_key_count` but the writes are silently lost
  (`check-missing` → all missing). **Upload one file at a time** (even the 6.15 MB
  `tiles.glb` persists) → all 23 files verified present (`check-missing` → 0 missing).
- 2026-12-12: **Deployment `018c4d09`** (production, canonical): all 23 files in the
  `files` manifest, stage deploy → success. DNS resolves (188.114.96.x), TLS OK —
  **edge still serves an empty 404 (content-length: 0)**. The minimal single-file
  control project (fw-test) behaved identically → account-level delivery block,
  not a content issue.
- 2026-12-12: **Owner confirmed: `Onlinedemo44@gmail.com` IS their account**
  (*"Onlinedemo44 IST mein Account"*). Account state: 0 subscriptions, 0 orgs,
  R2 not enabled, `/user` not reachable with this account-scoped token (9109).
  → The next step is on Cloudflare's side: dashboard banner / Settings →
  Subscription, or CF support.

## Result

- **Home repo moved:** `origin` → `https://github.com/ogerly/faltwerk.git`; `main`
  in sync (commits `df665a2` docs, `e7bd63b` trigger, `d5d6dcd` pages.yml removal,
  `5bafc4c` D24+URLs). Old repo `Tianyi-2000/paperboat` untouched (no admin rights
  there — owner's item; its Pages site may still be live).
- **GitHub Pages removed per owner (D24, permanent rule):** `.github/workflows/pages.yml`
  deleted (commit `d5d6dcd`), Pages site on `ogerly/faltwerk` disabled (API HTTP 204),
  invariants 4+5 in PROJEKT-READ.md rewritten. It does NOT come back without an
  explicit owner instruction. History records (progress.md, closed WPs, LTM) keep
  their entries — that is the project's documentation model.
- **Live URLs** (index.html canonical/og/twitter ×4, README play link, READ-AGENT,
  WH-001, WALKTHROUGH.zh, decisions D16 note) now point to
  `https://faltwerk-8p5.pages.dev/` — **the target is set, the site is not serving
  yet** (see unresolved).
- **Cloudflare control plane (verified working):** project `faltwerk` created
  (`faltwerk-8p5.pages.dev`, id `395b3516-…`); all 23 dist files (21 MB) uploaded
  via Direct Upload flow and verified in-store (`check-missing` → 0 missing);
  deployments `ddd0d5b9` + `3952a15b` (production, stage deploy → success,
  full 23-file manifests).
- **Unresolved (Cloudflare-side):** the site is 100% prepared — project `faltwerk`
  (id `64171250-…`, subdomain `faltwerk-8p5.pages.dev`), all 23 files verified
  in-store, canonical production deployment `018c4d09` with the full 23-file
  manifest, DNS + TLS working — but the edge serves an **empty 404
  (content-length: 0)**. A minimal single-file control project behaved identically
  → account-level delivery block (not a content issue). Owner confirmed the
  account is theirs; it lists 0 subscriptions, 0 orgs, R2 not enabled. Blocked
  paths confirmed by owner: R2 (paid — off the table), GitHub Actions on @ogerly
  (billing-locked). **Next (owner):** check the Cloudflare dashboard banner /
  Settings → Subscription, or contact CF support — the moment the account serves,
  `https://faltwerk-8p5.pages.dev/` is live, no further work needed.
  Re-deploy recipe (if ever needed): upload **one file at a time** (batches with
  >~10 MB base64 bodies are silently dropped despite "success"), then deploy —
  one-shot scripts in /tmp/opencode (`pages_upload_onebyone.py`,
  `cf-pages-deploy2.py`), not project artifacts.
- **Not touched (owner-held):** `package-lock.json` diff, `docs/boot-candidates/`
  (33 MB), `edit-test*.json`.

## file_protocol

- created this workpaper (open) at session start
- verified: GitHub token scopes + repo rights (pull on old repo, admin on new),
  Cloudflare R2 status (403 code 10042 "Please enable R2"), Pages project +
  deployment JSON, `accounts/…/subscriptions` (empty), entitlements (empty)
- edited: `decisions.md` (D24 new; D16 marked superseded), `index.html` (4 URLs),
  `README.md` (play link), `READ-AGENT.md` (live line),
  `WORKING/WHITEPAPER/WH-001-ARCH-faltwerk-overview.md` (live line),
  `docs/WALKTHROUGH.zh.md` (live line + deploy description), `PROJEKT-READ.md`
  (invariants 4+5), `WORKING/MEMORY/ltm-index.md` (entry 21), `WORKING/DIARY/2026-12.md`
- deleted (git rm): `.github/workflows/pages.yml` (explicit owner instruction —
  supersedes I7 for this file)
- pushed to `ogerly/faltwerk`: `df665a2`, `e7bd63b`, `d5d6dcd`, `5bafc4c`
- helper scripts (outside repo, /tmp/opencode): `cf-pages-deploy.py`,
  `cf-pages-deploy2.py`, `pages_control_test.py`, `r2_client.py`, `r2_deploy.py`
  — one-shot tools of this session, not project artifacts
- closed this workpaper (owner: stop)

## Follow-up (same session, after close — owner continued the hosting thread)

- 2026-12-12: **Owner's hypothesis "everything must be in the root folder,
  nesting doesn't work" — tested & refuted.** Created control project `fw-flat`
  with a **single `index.html`, no subfolders at all** → upload OK, deploy
  "success" → **also no content served**. Nesting is NOT the cause. (fw-flat
  deleted after the test.)
- 2026-12-12: **New evidence on the block:**
  - non-browser client (curl UA) to `fw-flat.pages.dev` → **HTTP 403
    "error code: 1010"** (Cloudflare WAF: "banned based on browser signature");
    with a browser User-Agent the 1010 disappears → all hosts then give the
    same **empty 404 (content-length: 0)**.
  - **different network** (webfetch from outside the owner's machine) →
    **also 404** → not an IP/connection block; the block is at the **account**
    level.
  - Dashboard (owner's own view) shows the deployment as "success", 23 files
    uploaded — the control plane is fine, only edge delivery is missing.
- 2026-12-12: **Conclusion (unchanged, now triple-confirmed):** the account
  `Onlinedemo44@gmail.com` (owner-confirmed) cannot deliver Pages content —
  nested project, flat single-file project, and cross-network tests all fail
  the same way. Account has 0 subscriptions, R2 not enabled. **Owner's next
  step:** dashboard banner / Settings → Subscription, or CF support (message
  provided in chat with the full evidence list). The site needs nothing more
  when delivery starts — URL, files, deployment are all in place.

## Follow-up 2 (RESOLVED — same session)

- 2026-12-12: **Owner's breakthrough:** their other working site on the same
  account (`https://github.com/ogerly/SCHWERTKAMPF-Duell-Prototyp`, local
  `D:\Entwicklung\Projekte\Games\example-fights\example-combat-duell`) runs as
  a **Cloudflare Worker** (`schwertkampf-duell-prototyp`, production since
  2026-09-30, `has_assets: true`, `has_modules: false` = pure static Worker) —
  and it **serves fine** (HTTP 200, 3.3 MB) at
  `https://schwertkampf-duell-prototyp.onlinedemo44.workers.dev/`.
  → **Workers delivery works on this account; only Pages is blocked.**
- 2026-12-12: **Game deployed as Worker `faltwerk` (static assets):**
  Node 22.24.0 installed via nvm (additive; Node 20 default untouched);
  assets-only `wrangler.jsonc` (`name: faltwerk`, `assets.directory: ./dist`)
  in /tmp/opencode/fw-worker (dist symlinked from the repo);
  `npx wrangler deploy` (wrangler 4.173.1) → all 23 assets uploaded.
- 2026-12-12: **LIVE VERIFIED:** `https://faltwerk.onlinedemo44.workers.dev/`
  → HTTP 200 + `<title>Faltwerk</title>`; all 23 assets → 200 (boot-sea.jpg
  164 KB, tiles.glb 6.1 MB, atlas.webp 2.9 MB, …); `index.html` → 307 to `/`
  (normal static-assets behaviour); JS served as `text/javascript`. One
  transient 404 on the JS bundle right after the upload cleared on retry
  (edge propagation).
- 2026-12-12: **All live URLs updated** to the workers.dev URL: index.html
  (canonical/og/twitter ×4), README play link, READ-AGENT, WH-001,
  WALKTHROUGH.zh (×2), decisions D24 (+D16 note), PROJEKT-READ invariants 4+5
  (deploy = `npm run build` + `npx wrangler deploy`).
- Leftovers: the (not-serving) Pages project `faltwerk` + its deployments
  still exist in the account — deletable in the dashboard; /tmp/opencode
  helper scripts are one-shot, not project artifacts.
