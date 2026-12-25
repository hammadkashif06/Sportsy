# Handoff: how to continue this project in a new Claude session

Claude sessions can hit usage limits. The owner (Hammad) may continue with another Claude account. The repo is the single source of truth: a new session must be able to pick up from here.

## Start here (new session checklist)
1. Read `CLAUDE.md`, `docs/PITCH.md` (rules and stack), `STATUS.md` (done and next), `docs/DECISIONS.md` (why), `docs/PLAN.md` (product scope), `docs/FEATURES.md` (agreed features and phases).
2. Check `git log --oneline -10` and `git status`. Continue from the first unchecked item under "Next" in `STATUS.md`.
3. Check that the connectors work (see below). If one is missing, ask the owner to connect it.
4. Keep replies very short. Do not redo decided things. Do not rewrite working code.

## Connectors this account needs (each Claude account connects separately)
- **GitHub**: repo `hammadkashif06/Sportsy` (private). Connect at https://claude.ai/customize/connectors/integration-github and give the Claude GitHub App access to the repo (https://github.com/settings/installations). Then attach it to the session with `add_repo`.
- **Neon**: official connector. Project `Sportsy`, id `delicate-forest-87307041`, org `org-divine-cloud-68876350`, region aws-ap-southeast-1, Postgres 18, free plan.
- **Cloudflare**: official connector with limited permissions only: Workers Scripts, Workers Routes, KV Storage, R2 Storage (not yet granted), DNS and Zone read (when a domain exists), User Details read. Never grant billing, members, API tokens or account settings write. Account id `e228e2ea98ae694f32a208628e173357`. Worker name `sportsy`, workers.dev subdomain `sportsy`, live at https://sportsy.sportsy.workers.dev.

## Deploy
Push to `main` on GitHub. Cloudflare Workers Builds deploys automatically. Do not paste large bundles through chat.

## Continuity rules for every session (important)
- Work in small steps. After each step: commit, push to `main`, update `STATUS.md` (Done, Next, Notes).
- Uncommitted work in a session's workspace is lost when the session ends or another account takes over. Never leave a half-finished change uncommitted for long.
- If you must stop mid-step, commit what exists (even partial, on a branch if it would break `main`) and write in `STATUS.md` under "In progress" exactly what is done and what remains.
- Record every new decision in `docs/DECISIONS.md` with a one-line reason.
- Never store secrets in the repo. Secrets (database URL, auth secret) go in Cloudflare Worker secrets only.
- Ask the owner before anything that costs money, reaches other people, or cannot be undone.

## Docs rule
All project docs live in this repo (`docs/`). They are the source of truth, because other Claude accounts cannot see Claude docs from this account. Whenever a feature, decision or plan changes, update the matching file in `docs/` in the same commit. Any copies elsewhere (Claude docs) are secondary.
Update docs proactively: after every decision, feature change or finished step, edit the relevant docs and `STATUS.md` without waiting to be told. The owner should never have to ask for docs to be updated.

## Secrets (owner decision 2026-12-24)
- Hammad will remove the Cloudflare secrets/Workers-write permission from Claude. After that, Claude cannot set or read Worker secrets or check builds via the API. Ask Hammad to add any new secret in the Cloudflare dashboard (Workers & Pages > sportsy > Settings > Variables and Secrets) and name it exactly. Deploys still happen on push to `main`.
- Hammad also plans to reset the Neon `neondb_owner` password and update `DATABASE_URL` himself. Never ask for or print secret values.

## Previewing the UI
No browser tool is needed: `npm run build:web`, serve `web/dist` with a tiny static server that falls back to `index.html`, then `google-chrome --headless=new --no-sandbox --window-size=1440,900 --screenshot=out.png http://localhost:4173/signin` and view the PNG. Dark theme: add `class="dark"` to `<html>` in a test copy. Check 390, 820 and 1440 px widths.
