# WP-2026-12-12-GOV-NAME-repo-rename-followup

status: open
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
