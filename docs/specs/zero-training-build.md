# Zero-training rebuild — build contract

**Status:** COMPLETE 2026-12-30, S1 to S9. Report: `docs/audits/2026-12-30-zero-training-build-report.md`.
**Design of record:** `docs/specs/zero-training.md` (D1–D20 binding). This file is how it is built and proven.
**Method:** `app-dc81/docs/FEATURE_DEV_STANDARD.md`. Run with `feature-build-run`; one `build-orchestrator` per sprint; `feature-coder` writes the code.
**Sprint order is frozen:** S1 → S9.

> **Safety sentence:** this build must never change a price and must never contact a real customer — the parity suite stays 15/15 at every gate, `quote_chaser_enabled` stays `false`, and every email the run causes goes to `delivered@resend.dev`.

## Frozen constraints

1. D1–D20 are binding. A coder that meets an open business decision reports it; it does not guess.
2. **Untouchable:** `src/lib/pricing-engine.ts`, the quantity semantics of `src/lib/survey-mapping.ts`, `pricing_config` / `materials_catalog` / `costing_line_templates` / `costing_sections` data, `parity/oracle/**`, `parity/scenarios/*.json` (new files may be added; existing ones never edited), the token gates on `/q`, `/pay`, `/report`, `lib/customer-send-guard.ts` behaviour.
3. `survey-core` is pure: it imports only from its own folder and `src/types/survey-wizard.types.ts`. No Supabase, no React, no Node APIs.
4. Project rules in `AGENTS.md` apply in full (profile.id not user.id; sonner not alert; ConfirmDialog not confirm; `serializeWrite` for `survey_data`; theme tokens; no dev servers; no Playwright against our app).
5. Git: commit to `main`, push `origin main`. No branches, no PRs, no `gh`.
6. LLM calls: OpenRouter only, `anthropic/claude-sonnet-5`, the app's own key.
7. Mobile: Expo SDK 57 to match `wma-motors/mobile` (read its `package.json`, `metro.config.js`, `eas.json`, `README.md` as the house pattern; do not copy WMA business code). EAS auth via `EXPO_TOKEN` sourced from `~/.credentials/.expo-eas` — never printed.
8. No apt installs, no root work. If something needs root, pause with the exact ask.

## Pre-verified groundwork (checked 2026-12-29 against live code/DB)

| # | Fact | Consequence |
|---|---|---|
| G1 **load-bearing** | Parity suite passes 15/15 (commands in AGENTS.md → How to work locally) | Re-run at every gate; any regression is a stop |
| G2 | Coolify builds from `survey-system/` (Dockerfile there). Files outside it are not in the image | `survey-core` must live under `survey-system/src/lib/survey-core/`; `mobile/` at repo root is automatically excluded |
| G3 | `survey-mapping.ts` reads room data only via `room.issues_identified` + `room.room_data.{damp,condensation,timber_decay,woodworm}` and `survey_data.additional_works` | `toLegacy()` must fill exactly those shapes |
| G4 | Parity scenarios are wizard-shaped JSON in `parity/scenarios/` (15 files, 4 survey types, full-coverage file per type) and `scripts/parity/run-engine.ts` feeds them through the real pipeline using `setSupabaseOverride` | The capture-path harness wraps the same runner; server-side costing is feasible with the same override pattern |
| G5 | `TimberRoomData` contains ~20 duplicate property declarations (pasted woodworm block); build ignores type errors | Coverage test dedupes by key name; do not "fix" the type in this build beyond removing exact duplicates if needed for tsc in `mobile/` |
| G6 | Existing API routes authenticate by cookie (`createServerClient` + `auth.getUser()`); none accept a Bearer token | S2 adds one shared `getMobileUser(request)` helper; existing routes unchanged |
| G7 | `payments.recorded_by`, `communication_log.sent_by`, `enquiry_activity.user_id`, `notifications.user_id` reference `user_profiles.id` | Every new write uses the profile id |
| G8 | Photo metadata lives in `survey_data.photos[]`; offline uploads use `${surveyId}/${step}/${photo.id}.jpg` with upsert; `appendPhotoMetadata` dedupes by id | Mobile photo API reuses the same service functions and paths |
| G9 | Wizard completion queues: `wizard_completed`, enquiry → `survey_complete`, office notification (`lib/offline/sync-engine.ts` ~413) | Mobile submit calls the same server-side functions; S7's auto documents hook the same point |
| G10 | Report generation is `generateReport()` / `regenerateReport()` in `lib/report-generator.ts`, callable only client-side today via relative fetch to `/api/generate-report` | S7 must make generation callable server-side without changing its output |
| G11 | Quotation creation `POST /api/surveys/[id]/quotation` accepts totals from the request body (client computes) | S7 adds server-side computation via `costing-summary.ts`; the body-totals path stays for the costing page |
| G12 | Expo: account `dominic_clauzel`; `EXPO_TOKEN` present; Expo MCP tools authenticated (`simulator_list` returned OK); WMA app is iOS-only | Android is new ground: use EAS-managed keystore, `distribution: internal`, `buildType: apk` |
| G13 | No App Store Connect app record exists for TTDP | iOS TestFlight is a human pre-flight item; **not** on the run's critical path |
| G14 | Scheduled tasks on the app container must use `wget` (no curl in the image) against `http://0.0.0.0:3000` | Any new cron follows the pattern of the two existing tasks |
| G15 **load-bearing** | Row-count baseline 2026-12-29: enquiries 38, surveys 36, survey_rooms 48, quotations 53, survey_reports 25, customers 35, communication_log 49, payments 12, survey_bookings 39 | Re-proved at close-out; organic changes attributed in the progress file |
| G16 | UX-audit office + surveyor accounts exist (`~/.credentials/.ux-audit-credentials`), with profiles and surveyor availability | Use them for authenticated probes; never the client's accounts |
| G17 | TTDP OpenRouter key reaches `anthropic/claude-sonnet-5` only, £10/week cap | LLM criteria use small prompts; a 404 "guardrail" error is account config, not code |
| G18 | Last real client activity 2026-07-20; platform not in daily use | Low organic-noise risk; still treat as production |

## Test-data protocol

- Test entities are prefixed **ZZTEST** (customer name, lead name). Every created id is appended to the progress file's manifest the moment it exists.
- Authenticated probes use the UX-audit accounts. JWTs are obtained at run time from Supabase Auth and never printed.
- Customer email on every ZZTEST entity is `delivered@resend.dev`. After every sprint: `select count(*) from communication_log where created_at > <run start> and recipient_email <> 'delivered@resend.dev'` must be 0.
- Expected real sends in the whole run: fewer than 10, all to the sink.
- Close-out: `pg_dump` of the affected rows to `/home/dominic/backups/` first, purge from the manifest, re-prove G15.

## Sprints

### S1 — Survey core

**Goal:** a pure library that turns capture v2 into today's wizard data, proven against the workbooks.

**Scope**
1. `src/lib/survey-core/types.ts` — `CaptureV2` and friends per the spec.
2. `catalogue/{damp,condensation,timber,woodworm,property}.ts` — work items and findings fields binding every live legacy field once.
3. `derive.ts` — `calculated` / `suggested` rules; `applyDerivations(capture)` recomputes non-overridden values and returns provenance.
4. `legacy.ts` — `toLegacy()`, `fromLegacy()`.
5. `checks.ts` — deterministic blocking/warning checks.
6. `plan.ts` — `renderPlanSvg(room | capture)` (walls to scale, labels, affected walls and treatments marked, no customer-hidden measurements in the customer variant).
7. `scripts/core/coverage.ts`, `scripts/core/roundtrip.ts`, `scripts/parity/run-engine.ts --via-capture` flag.

**Success criteria**
- [ ] `npx tsx scripts/core/coverage.ts` exits 0 and prints 0 unbound, 0 double-bound live fields across the six legacy interfaces; with one catalogue binding deliberately removed (must-fail control) it exits non-zero naming that field.
- [ ] `npx tsx scripts/core/roundtrip.ts` — for all 15 scenarios, `toLegacy(fromLegacy(s))` equals `s` on every key the mapping reads (deep-equal, numeric exact); control: a scenario with one mutated quantity fails.
- [ ] Parity via capture: `run-engine.ts --all --via-capture` then `compare.py --all` → 15/15 PASS. Normal parity also 15/15.
- [ ] Derivation unit fixtures: a 4.0 × 3.0 × 2.4 room with membrane at 1.2 m on two walls yields `membrane_wall_lengths` = those lengths (calculated), fillet suggested = their sum and **absent from `toLegacy` output until accepted**.
- [ ] `checks()` returns a blocking item for each of: no front photo, issue with no finding, work item on with empty required quantity, active extraction with 0 fans.
- [ ] `renderPlanSvg` output parses as XML and contains one wall element per wall; customer variant contains no digit followed by `m`.
- [ ] `grep -R "from '@/\|from \"@/" src/lib/survey-core | grep -v survey-wizard.types` is empty (purity).

**Error handling:** unknown catalogue ids in stored capture are preserved, not dropped; non-finite numbers are rejected; `fromLegacy` on a survey with deprecated fields keeps them in a passthrough bag so nothing is lost on save.

**Bug-hunt:** membrane height buckets across rooms; tanking legacy bundle vs component fields; resin "top-coat only" legacy fallback; `floor_treatment: 'none'` pricing nothing; timber's two Warmline fields; per-wall vs per-room radiators/sockets/skirting between damp and timber/woodworm; undefined vs 0 (the mapping distinguishes them for tanking/resin).

### S2 — Mobile API

**Goal:** everything the app needs from the server, provable with curl.

**Scope**
1. Migrations `20261229000001..3` (spec DDL), applied via docker exec.
2. `lib/mobile-auth.ts` — `getMobileUser(request)`: verify Bearer JWT with Supabase, load profile, return `{ profile, service }`.
3. Routes under `/api/mobile/`: `GET me`; `GET jobs` (assigned surveys with booking, customer, address, notes; admin sees all); `GET surveys/[id]` (capture — `fromLegacy` when only legacy exists — plus photos); `PUT surveys/[id]` (idempotency key; validates with zod; stores `capture_data`, runs `toLegacy`, writes `survey_data` + `survey_rooms` through the existing merge functions, regenerates the plan SVG to storage); `POST surveys/[id]/photos` (multipart, deterministic path, metadata via existing append); `DELETE …/photos/[photoId]`; `POST surveys/[id]/submit` (runs `checks`; 422 with the list if blocking; otherwise completes exactly as the wizard does); `POST transcribe` (Bearer wrapper over the existing transcription).
4. Report generator: when `plan_svg_path` exists and the sketch-plan section has no photo, attach the plan.
5. Web wizard: read-only banner when `capture_source = 'native'` (D11).
6. `docs/DEPLOYMENT.md` facts kept current.

**Success criteria** (live, after deploy)
- [ ] No token → 401 on every `/api/mobile/*` route; UX surveyor token → 200 on `me` with role `surveyor`.
- [ ] `GET jobs` as the UX surveyor returns only surveys whose `surveyor_id` is that profile (SQL cross-check); as admin-role test returns ≥ that count.
- [ ] Surveyor `PUT` on a survey assigned to someone else → 403.
- [ ] End-to-end by API on a ZZTEST survey: PUT a damp capture → `survey_rooms.room_data` in DB deep-equals `toLegacy` output computed independently by a script; repeat PUT with the same idempotency key creates no duplicate rooms.
- [ ] Photo upload → object exists at `{surveyId}/{step}/{photoId}.jpg`; re-upload same id → still one metadata row.
- [ ] `submit` with a missing front photo → 422 listing it; after fixing → 200, survey completed, enquiry `survey_complete`, one office notification row.
- [ ] `/survey/{id}/costing` data for that survey (computed by script through the real pipeline) equals the same capture's legacy data run through `run-engine` locally — same grand total to the penny.
- [ ] Plan SVG exists in storage; after report generation the sketch-plan section carries it.
- [ ] Parity 15/15.

**Error handling:** expired/forged JWT; inactive profile; malformed capture (400 with zod path); survey not found; storage failure (photo route returns 502, client retries); concurrent PUTs (last-write-wins on `capture_data` with `updated_at` returned; stale `If-Match` → 409).

**Bug-hunt:** RLS bypass by service client — every route must check assignment itself; `serializeWrite` is client-only, so the server path needs its own row-level merge that does not clobber `photos[]`; room deletes vs room ids on re-PUT; the web wizard's autosave overwriting native data (D11 banner must also stop autosave).

### S3 — App foundation

**Goal:** an installable app that signs in and shows the surveyor's day, online or offline.

**Scope**
1. `mobile/` Expo project (SDK 57, expo-router, TS strict, eslint, jest + RNTL), Metro `watchFolders` + `@core/*` alias to `survey-system/src/lib/survey-core` (+ the types file).
2. Design system `mobile/theme/` (tokens per spec, light/dark) and primitives in `mobile/components/ui/`: Screen, LargeTitle, Card, Button, Chip, Switch card, NumberPad sheet, Sheet, Toast/undo, SyncPill, TrafficLight, EmptyState, Skeleton.
3. Auth: sign-in, secure token storage, refresh, biometric unlock, sign-out wipes local data.
4. Local store: expo-sqlite (`surveys`, `outbox`, `photos`, `kv`), repository layer, outbox sync engine with idempotency and backoff, connectivity monitor.
5. Today, All surveys, Survey home (stage checklist with progress from `checks`).
6. EAS: `eas init` (project under `dominic_clauzel`), `eas.json` profiles `development` / `preview` (Android APK internal; iOS simulator build) / `production`; expo-updates channel `preview`.
7. `mobile/README.md` — how it ships and is debugged.

**Success criteria**
- [ ] In `mobile/`: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` green, `npx expo export --platform android` and `--platform ios` succeed.
- [ ] A jest test imports `@core` and runs `toLegacy` on a fixture (proves the shared-code wiring in the mobile toolchain).
- [ ] EAS Android `preview` build finishes with an installable APK artifact URL (recorded in progress file).
- [ ] Cloud simulator (Expo MCP `simulator_start` + automation tools), Android: sign in as the UX surveyor → Today shows the ZZTEST job from live (screenshot saved to `/home/dominic/app-dc81/logs/ttdp-mobile/`). If the simulator service is unavailable, record a judgement call and prove the same flow with an RNTL integration test against the live API instead.
- [ ] Offline proof (jest, real SQLite-backed repo with fetch mocked to fail): a queued mutation survives app-store reload and is sent exactly once when fetch recovers; control test with idempotency disabled double-sends and fails.
- [ ] Sign-out leaves zero rows in all local tables.
- [ ] Web checks unaffected: `npm run build` + `npm run lint` in `survey-system/` pass; parity 15/15.

**Error handling:** wrong password; no network at sign-in; token refresh failure mid-sync (queue pauses, banner); 401 on sync (re-auth, queue kept); 409 from server (refetch, re-apply local outbox).

**Bug-hunt:** Metro resolving the web app's `node_modules` through `watchFolders`; TS path alias vs Metro alias divergence; SQLite migrations on app upgrade; clock skew in idempotency keys; Android back button on the stack root.

### S4 — Capture

**Goal:** property, outside, rooms and findings captured the way the spec describes.

**Scope:** Property; Outside; Rooms list + Measure (keypad → live plan); wall editor; Findings sheets generated from the catalogue's findings fields for all four issue types; moisture profile entry; photos (camera + library, compression, visibility tier, caption, markup with flatten + original kept, delete with undo); voice note → transcript into notes (queue offline).

**Success criteria**
- [ ] RNTL: entering 4, 3, 2.4 creates four walls 4/3/4/3 and the plan SVG has four wall paths; editing a wall length updates dependent calculated values in store.
- [ ] RNTL: for each issue type, every catalogue findings field renders a control and writes its legacy key (driven by the catalogue, so a field without a renderer fails the test).
- [ ] Simulator pass (Android): create ZZTEST room, mark a wall affected, add two readings, attach a photo from the library → after sync, live DB shows the wall, readings and one photo metadata row (SQL).
- [ ] Markup: uploaded object differs from `.orig.jpg`, both exist.
- [ ] Turning an issue tile off and on restores its findings (no data loss) — test.
- [ ] tsc / lint / jest / export green; parity 15/15.

**Error handling:** camera permission denied (inline explainer + open settings); photo write failure; transcription failure (keeps audio, retry); non-numeric keypad input impossible by construction.

**Bug-hunt:** wall ids stable across shape edits (readings must not jump walls); decimal comma locales; large photo memory on low-end Android; plan scaling for very long thin rooms; undo after navigation.

### S5 — Works, check and submit

**Goal:** a complete survey of any type, submitted from the app, costs exactly as the web wizard would.

**Scope:** Works screen generated from the catalogue (switch-cards, wall picker on plan, calculated/suggested/asked fields, Accept, override, restore); Whole-property; Check & submit (plan thumbnails with treatments, plain-English works list, blocking/warning lists with jump links, proposal + limitation chips, comments); submit flow and "Sent to the office"; reopening a submitted survey read-only.

**Success criteria**
- [ ] RNTL catalogue-driven test: every work item of every issue type renders, switches on, and every field writes its legacy key.
- [ ] **Equivalence, all four types:** for the four `full-coverage-*.json` scenarios, a script builds the capture via `fromLegacy`, PUTs and submits it through the live mobile API on four ZZTEST surveys; the server-computed costing grand totals equal the oracle's expected totals for those scenarios to the penny.
- [ ] Simulator pass (Android): complete a small damp survey end to end in the UI and submit; live shows enquiry `survey_complete` and a costing total equal to the script-computed expectation for the same inputs.
- [ ] A suggested value left unaccepted is absent from the submitted legacy data and listed as a warning on Check (test + live SQL).
- [ ] Blocking check prevents submit in UI and API (422).
- [ ] tsc / lint / jest / export green; parity 15/15; new EAS Android build artifact recorded.

**Error handling:** submit offline (queued, clear state shown); server rejects with new blocking items (shown with jump links); partial sync at submit.

**Bug-hunt:** switching a work item off must drop it from `toLegacy` but keep values locally; wall deleted while referenced by a work item; override then geometry change (override must hold); property-scope items duplicated across rooms; timber's shared field names with woodworm.

### S6 — Intelligence

**Goal:** talking and photographing fill the form — always as proposals.

**Scope:** `POST /api/mobile/extract` (transcript + room context + catalogue → zod-validated proposal cards); `POST /api/mobile/read-meter` (image → number + confidence); `POST /api/mobile/review` (advisory gaps); mobile UI: hold-to-talk, proposal card tray (accept / dismiss / accept all), meter-photo button on reading entry, advisory section on Check; provenance `ai` stored; usage events emitted like existing LLM routes.

**Success criteria**
- [ ] Live: `extract` with a fixed transcript ("front wall of the lounge, readings twenty-eight at skirting level dropping to fourteen at a metre, salts visible, I'd inject and membrane to one point two") returns ≥ 1 reading proposal bound to an existing wall id and a membrane work-item proposal with height `1.2m`; every returned field key exists in the catalogue (validator rejects unknown keys — control: a response with a made-up key is rejected in a unit test).
- [ ] No proposal is written to capture without an accept action (store test); accepted values carry `source: 'ai'`.
- [ ] `read-meter` on three stock meter-display test images returns the displayed number for at least two, and never writes without confirmation.
- [ ] With the LLM endpoint forced to fail, the capture flow still completes (test) and the user sees a non-blocking toast.
- [ ] Parity 15/15 (the model never touches quantities directly).

**Error handling:** LLM timeout (20 s abort), malformed JSON, guardrail 404, over-budget; offline (queue the audio, proposals appear after sync).

**Bug-hunt:** prompt injection through transcripts into field keys; proposals referencing walls from another room; unit confusion (mm vs m) — validator range checks per field; duplicate proposals on retry.

### S7 — Office flow

**Goal:** from submitted survey to sent quote with one human decision.

**Scope:** server-side `computeCosting(surveyId)` and `ensureDocuments(surveyId)` (draft quotation + generated report, idempotent) invoked on submit (native and web) when `auto_documents_enabled`; one-step report approve action; `/jobs/[id]/review` Review & send screen; Today page as `/` for admin/office with task rules from the spec, snooze/dismiss; chaser cron route + templates, gated by `quote_chaser_enabled`; Coolify scheduled task for chasers.

**Success criteria**
- [ ] Submitting a ZZTEST survey creates exactly one draft quotation whose totals equal the costing page's for that survey, and one generated report; re-submitting creates no duplicates (SQL).
- [ ] Review & send as UX office: page 200; Send delivers one email to `delivered@resend.dev`, enquiry → `sent`; second click hits the duplicate-send guard (409).
- [ ] Today: for staged ZZTEST jobs in each condition of the rules table, the API returns exactly the expected task key (independent SQL expectation); a job meeting no rule returns none; snooze hides until its time.
- [ ] Chaser cron with toggle **false** on an eligible ZZTEST job sends 0 emails (eligibility proven by SQL); with toggle temporarily true **and recipient the sink** sends exactly 1 and a second run the same day sends 0; toggle restored to false and asserted.
- [ ] Customer preview for the auto-generated report renders (200) with no measurement leakage (existing guard strings).
- [ ] Build + lint green; parity 15/15; comms allowlist assertion 0 violations.

**Error handling:** costing fails (documents skipped, task shows "needs attention" with reason); report LLM fallback text path; Resend failure (send claim released, as today).

**Bug-hunt:** `setSupabaseOverride` is process-global — the server path must not leak a service client into user-scoped code; double submit race creating two quotations; Today timezone boundaries (Europe/London); chaser eligibility after a customer has declined.

### S8 — Office structure

**Goal:** one page per job, one vocabulary, find anything, and pricing a non-developer can run.

**Scope:** `/jobs/[id]` job page with stage rail and current-stage action, linking into existing sub-pages (D19); pipeline cards and Today link to it; "Job" vocabulary sweep in UI strings (D16) incl. status label map as single source; global search (⌘K) over customers/addresses/postcodes/job numbers; `/admin/prices` Price book over `pricing_config` + `materials_catalog` with reference-job effect preview (existing smoke baselines) using existing NumberField + PricingSaveConfirm; `/admin` reorganised: Price book, Team, Availability, Company, Advanced (rates/materials/costing); Setup checklist; remaining native `confirm()` calls replaced with ConfirmDialog.

**Success criteria**
- [ ] `/jobs/{zztest id}` 200 for office, shows the stage matching `enquiries.status` (DOM assertion on `aria-current`) and exactly one primary action; surveyor role is refused.
- [ ] Search API returns the ZZTEST job by name fragment, postcode and job number; returns nothing for a random string (control).
- [ ] `grep -RInE "\\b(Enquiry|Enquiries|Lead|Leads)\\b" src --include=*.tsx` over user-visible strings: zero remaining outside an allowlist file of intentional uses (recorded).
- [ ] Price book: editing a rate as UX office is refused (RLS), as an admin test path shows the diff modal and the reference-job preview numbers equal `scripts/smoke/seed-baselines.ts --check` deltas; **no price is actually changed by the run** (pricing_change_log row count unchanged).
- [ ] `grep -RIn "window.confirm\|confirm(" src --include=*.tsx` returns no native confirms.
- [ ] Build + lint green; parity 15/15.

**Error handling:** job with no survey yet; legacy enquiries with odd states; search with special characters.

**Bug-hunt:** stage rail for `on_hold` / `lost`; links from old bookmarks (`/enquiries?highlight=`) still work; search SQL injection / wildcard handling; light-theme legibility on new surfaces.

### S9 — Close-out

Per standard §10: full-feature matrix on live; purge ZZTEST from the manifest after a dump; re-prove G15; `update-project-docs`; final EAS Android build + OTA channel proven (publish a no-op update and see it in `eas update:list`); build report at `docs/audits/YYYY-MM-DD-zero-training-build-report.md` delivered via `dc81-report`; activation runbook (chasers; app distribution to the team; iOS TestFlight once the ASC record exists); final assertions (tree clean, HEAD == origin/main, site healthy, `quote_chaser_enabled = false`).

## Cross-sprint regression suite (after every sprint)

1. Parity: oracle → engine → compare, 15/15.
2. `survey-system/`: `npm run build`, `npm run lint` (zero-delta by stash-and-relint).
3. From S3: `mobile/`: `npx tsc --noEmit`, `npm run lint`, `npm test`.
4. Live probes per `docs/DEPLOYMENT.md` → Live verification facts.
5. Comms allowlist assertion (Test-data protocol) = 0.
6. `select value from platform_settings where key='quote_chaser_enabled'` = `false` (from S2).
7. `select count(*) from pricing_change_log` unchanged since run start.
8. The web wizard still loads for a non-native survey (authenticated probe 200).

## Deployment gate

Standard §4 with this project's facts block. Mobile-only sprints still run the web regression suite; their "deploy" step is the EAS build/update named in the sprint.

## Retry protocol

Standard §5: three attempts per criterion with a written diagnosis before each retry; third failure pauses the run with a report. Criteria are never weakened.

## Human pre-flight (not blocking the run)

- Create an App Store Connect app record for `uk.co.tyneteesdampproofing.survey` (needed only for iOS TestFlight distribution).
- Decide how Steven's team installs the Android APK (direct link is ready from S3).
- Review and, when ready, switch on `quote_chaser_enabled`.

## Explicitly out of scope

Everything in the spec's Non-goals; RLS tightening on non-pricing tables; Supabase Auth SMTP; the survey-type enum cleanup; training-guide content refresh (close-out notes it as follow-up); any pre-existing lint debt.
