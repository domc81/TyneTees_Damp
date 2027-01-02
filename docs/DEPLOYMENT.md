# TyneTees Damp — Deployment

## Deploy mechanism

Push-to-deploy via Coolify. The flow:

1. Commit and push to `main` on GitHub (`domc81/TyneTees_Damp`)
2. Coolify webhook detects the push and builds the Docker image
3. Multi-stage Dockerfile: `node:22-alpine` builder → standalone Next.js output → runner image on port 3000
4. Traefik (coolify-proxy) handles TLS termination and routes `ttdp.dc81.io` to the container
5. Cloudflare sits in front as DNS proxy and CDN

**Never run `npm run dev`, `docker run`, or `docker-compose up` for this app.** Commit, push, let Coolify deploy.

## Container details

- **App container:** `es4ws4gosc4g84gkosk4c008` (Next.js standalone, port 3000)
- **Supabase stack:** 14 containers with prefix `y04kk0wwoswogw0oowcs04gw` (db, kong, auth, rest, realtime, storage, meta, studio, analytics, vector, edge-functions, supavisor, imgproxy, minio)
- **Supabase API:** `https://api.ttdp.dc81.io` (via Kong gateway)
- **Docker network:** `coolify` (shared across all deployed projects)

## Required environment variables

Set in Coolify dashboard (injected at build time):

| Variable | Source |
|----------|--------|
| `NEXT_PUBLIC_SUPABASE_URL` | `.ttdp-supabase-credentials` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.ttdp-supabase-credentials` |
| `SUPABASE_SERVICE_ROLE_KEY` | `.ttdp-supabase-credentials` |
| `OPENROUTER_API_KEY` | `/home/dominic/app-dc81/.env` |
| `DEEPGRAM_API_KEY` | `.deepgram-credentials` |
| `RESEND_API_KEY` | `.resend-credentials` |
| `CRON_SECRET` | Generated, stored in Coolify |
| `NEXT_PUBLIC_APP_URL` | `https://ttdp.dc81.io` |
| `NEXT_PUBLIC_SITE_URL` | `https://ttdp.dc81.io` |

All credential files live at `/home/dominic/.credentials/` (symlinks to `/root/`). Never hardcode values.

## First-time setup

Follow the server-wide deployment playbook at `/home/dominic/app-dc81/docs/DEPLOYMENT_PLAYBOOK.md` for the general procedure. TTDP-specific steps:

1. Create the GitHub repo (`domc81/TyneTees_Damp`) and push the codebase
2. In Coolify, create a new project and resource pointing to the repo
3. Set all environment variables listed above in the Coolify resource settings
4. Configure the build: Dockerfile path `survey-system/Dockerfile`, base directory `survey-system/`
5. Add DNS record in Cloudflare: `ttdp` CNAME to server, proxied
6. Coolify auto-provisions the TLS certificate via Traefik
7. Set up the Supabase stack separately (14 containers) — see `docs/setup/DATABASE.md`
8. Apply all migrations: `docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres < supabase/migrations/<file>.sql`
9. Run seed data if needed: `survey-system/supabase/seed.sql`

## Database migrations

Migrations are applied manually (no automated migration runner):

```bash
docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres < survey-system/supabase/migrations/<filename>.sql
```

63 migrations exist (62 in `survey-system/supabase/migrations/` + 1 in root `supabase/migrations/`). All applied to the live TTDP database through `20261230000003` (job search).

## Sign-in service settings (security, 2027-01-02)

The TTDP Supabase service in Coolify (`y04kk0wwoswogw0oowcs04gw`) must carry `DISABLE_SIGNUP=true`, `ENABLE_PHONE_SIGNUP=false` and `ENABLE_PHONE_AUTOCONFIRM=false`. Staff accounts are created only by `/api/admin/team` through the admin API. Do not set `ENABLE_EMAIL_SIGNUP=false` (it turns email sign-in off).

These were saved through the Coolify API on 2027-01-02 but **the running sign-in container still has sign-up open**: Coolify's service restart failed while pulling `minio/mc` and changed nothing. The settings take effect at the next successful restart of that service, which restarts the production database stack and pulls its images; do it at a quiet time, with a fresh backup. Verify afterwards: `GET https://api.ttdp.dc81.io/auth/v1/settings` with the anon key as `apikey` must return `"disable_signup": true` and `"phone": false`. Until then the database rule "Active staff only" (migration `20270102000001`) and the routes' active-staff test (commit `df2eac1`) give a self-made account nothing.

## Rollback procedure

1. In Coolify dashboard, navigate to the TTDP resource
2. Click "Deployments" to see the deployment history
3. Select a previous successful deployment and click "Redeploy"
4. Alternatively, revert the commit on `main` and push — Coolify will rebuild from the reverted state

For database rollbacks, there are no down-migrations. Restore from the daily Postgres dump (backed up at 03:00 daily to Hetzner Storage Box, 7-day retention).

## Post-deploy verification

1. Visit https://ttdp.dc81.io — confirm the page loads without errors
2. Log in with an office account and confirm Today renders
3. Navigate to Enquiries — confirm the Kanban board loads with existing data
4. Navigate to Surveys — confirm the survey list loads
5. Check the Coolify deployment log for any build warnings or errors

## Live verification facts

Read by the feature-build-run orchestration skill (see app-dc81/docs/FEATURE_DEV_STANDARD.md §8).

- **Deploy verification:** Coolify rebuild on push to `main`. Before push record `docker ps --format '{{.Names}}' | grep es4ws4gosc4g84gkosk4c008`; after push poll ≤12 min at 20s until the container-name suffix (a timestamp) changes; timeout = deploy FAILED, check the Coolify deployment log. Docs-only pushes also rebuild.
- **URL probes:** `https://ttdp.dc81.io/login` → 200; `https://ttdp.dc81.io/` → 200 or 307 to `/login`; `https://ttdp.dc81.io/api/mobile/me` without a token → 401.
- **Log check:** `docker logs --since 5m $(docker ps --format '{{.Names}}' | grep es4ws4gosc4g84gkosk4c008)` | grep -iE 'error|unhandled|fatal' → nothing new.
- **DB access:** `docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres` (always `-i` for heredocs). Schema changes are repo migrations in `survey-system/supabase/migrations/`, applied manually with the same command.
- **Authenticated probes:** UX-audit office and surveyor accounts in `~/.credentials/.ux-audit-credentials` (`UX_TTDP_*`); obtain a JWT from `https://api.ttdp.dc81.io/auth/v1/token?grant_type=password` with the anon key from `~/.credentials/.ttdp-supabase-credentials`. Never print tokens.
- **Mobile API live harness:** from `survey-system/`, `npx tsx scripts/mobile/live.ts` drives every `/api/mobile/*` route on the live site against the ZZTEST job in `scripts/mobile/zztest-manifest.json`; `--reset` returns that job to booked with nothing captured. Completing the job writes an in-app notification for every active office and admin user, and `--reset` deletes them.
- **Survey plan images:** `company-assets` bucket, `survey-plans/{surveyId}/` (the `survey-photos` bucket does not accept SVG).
- **`platform_settings` holds live API keys.** Never `select *` from it; select named keys. `value` is `text`, so JSON settings must be parsed.
- **Outbound-comms test allowlist:** `delivered@resend.dev` only (Resend sandbox sink). Assert on stored `communication_log.recipient_email` rows, never on a send function's return value.
- **Safety toggles:** `platform_settings.quote_chaser_enabled` (required `false` during builds; activation is the owner's). Pricing tables are admin-RLS-gated and trigger-audited — `pricing_change_log` row count must not move during a build.
- **Project checks:** in `survey-system/`: `npm run build`, `npm run lint` (warnings exist on clean HEAD — zero-delta by stash-and-relint); parity: `python3 parity/oracle/run_oracle.py --all` → `cd survey-system && npx tsx scripts/parity/run-engine.ts --all` → `python3 parity/compare.py --all` (15/15). In `mobile/` (once it exists): `npx tsc --noEmit`, `npm run lint`, `npm test`.
- **ZZTEST jobs after 2026-12-30:** only the demo job TT-2026-0037 remains, and `scripts/mobile/live.ts` wipes and resubmits it. Recreate the others with `npx tsx scripts/mobile/zztest-setup.ts` and `npx tsx scripts/mobile/equivalence.ts --setup`. `scripts/office/live.ts` is written for seven jobs numbered 0037 to 0043 and must be repointed first; its `send` step works once per job, because the duplicate-send guard reads `communication_log`. Remove the demo with `survey-system/scripts/mobile/remove-demo-job.sql`.
- **Mobile release:** `mobile/README.md` → Shipping. The web deploy does not touch the app.
- **Scheduled tasks** (`release-unpaid-bookings`, `quote-chasers`, `booking-reminders`; schedules in `ARCHITECTURE.md`): Coolify scheduled tasks on the app; commands must use `wget` against `http://0.0.0.0:3000` (the image has no curl).

## References

- Server-wide deployment playbook: `/home/dominic/app-dc81/docs/DEPLOYMENT_PLAYBOOK.md`
- Database setup: `docs/setup/DATABASE.md`
- Authentication setup: `docs/setup/AUTHENTICATION.md`
- Architecture: `docs/ARCHITECTURE.md`
