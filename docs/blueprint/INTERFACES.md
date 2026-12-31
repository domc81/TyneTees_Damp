# TyneTees_Damp — Interfaces

**Status:** AS-IS 2026-12-31

Read from the code at commit `d37cf56`. It describes what exists, not what should. Every route is a file at `survey-system/src/app/api/<route>/route.ts`. All routes use the service-role key, so database row rules do not apply inside them: the check in "Who may call it" is the only gate. The middleware protects nothing; it only refreshes the session (`survey-system/src/middleware.ts` lines 38 to 40).

Who-may-call shorthand: **office** = signed-in, active, role admin or office (`getCaller` in `survey-system/src/lib/office-db.ts`, or an inline copy of the same check); **admin** = role admin; **any staff** = any signed-in user, no role check; **app** = Bearer token from the native app, active profile (`survey-system/src/lib/mobile-auth.ts`); **app + own survey** = also admin or the survey's own surveyor; **link** = nothing but the token in the link; **cron secret** = `CRON_SECRET` bearer (`survey-system/src/lib/cron-auth.ts`).

## Routes

### Office: jobs, Today, review

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| GET /api/today | Office web: Today | office, surveyor | jobs, bookings, payments, quotes, reports, task state | nothing | no |
| POST /api/today/state | Office web: Today | office | nothing | `job_task_state` (snooze, not needed) | no |
| POST /api/today/mark-sent | Office web: Today | office | job, survey, quote | job stage to Sent (only from Surveyed), activity | no |
| GET /api/search | Office web and surveyor web: search | office, surveyor (own jobs only) | `search_jobs()` | nothing | no |
| GET /api/jobs/[id] | Office web: job page | office | job, activity, payments, quotes, bookings, reports, survey | nothing | no |
| GET /api/jobs/[id]/review | Office web: Review and send (every 4 seconds) | office | job, customer, quote, report, rooms, send history | nothing | no |
| PATCH /api/jobs/[id]/price | Office web: Review and send | office; refused once sent | section adjustments, costing tables | section adjustments; draft quote rewritten | no |
| POST /api/jobs/[id]/update-quote | Office web: Review and send | office; refused once sent | costing tables | draft quote rewritten | no |
| POST /api/jobs/[id]/approve-report | Office web: Review and send | office; refused if anything is missing | report | report published with its link token; staff notifications | no |
| POST /api/jobs/[id]/remind | Office web: Today, job page | office | job, survey, quote, reminders, customer | reminder record, activity, send log | Yes: reminder email to the customer |
| POST /api/quotations/[id]/extend | Office web: Today | office | quote | quote expiry date | no |

### Office: surveys, quotes, reports

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| POST /api/surveys/[id]/documents | Surveyor web wizard (after submit); Review and send (rebuild) | any role; rebuild needs office | settings, survey, rooms, quote, report | draft quote, generated report, drafting state | Yes: text to the AI writer. Nothing to the customer |
| POST /api/surveys/[id]/quotation | Office web: costing page | office | survey, staff, quotes | quote and its sections, activity | no |
| POST /api/surveys/[id]/approve-and-send | Office web: Review and send; pipeline drawer | office | survey, report, quote, send history | report and quote marked sent, job stage to Sent, activity, send log | Yes: report and quote email with the quote PDF |
| POST /api/quotations/[id]/send | Office web: quotation page | office | quote, survey, send history | quote marked sent, staff notifications, send log | Yes: quote email |
| POST /api/reports/[id]/send | Office web: report editor | office | report, survey, send history | report marked sent, staff notifications, send log | Yes: report email |
| GET /api/quotation-pdf/[quotationId] | Office web: quotation page, review, job page | any staff | quote, survey, sections | nothing | no |
| GET /api/surveys/[id]/photos-zip | Office web: handover page | office | survey, photo storage | nothing | no |
| POST /api/generate-report | Office web: report editor (browser) | any staff | company profile | nothing | Yes: survey text to the AI writer |
| POST /api/polish-observation | Surveyor web wizard | any staff | company profile | nothing | Yes: note text to the AI writer |
| POST /api/transcribe | Surveyor web wizard | any staff | nothing | nothing | Yes: audio to the speech service |
| POST /api/notifications/trigger | Surveyor web wizard (survey completed); report editor (report published). Three other event branches have no caller | any staff | staff, survey, preferences | staff notifications | no |

### Office: bookings, jobs on hold, payments

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| POST /api/bookings/notify | Office web: calendar, on cancel only. The confirmation and updated branches have no caller | any staff | staff, booking, preferences | send log | Yes: booking email to the customer |
| POST /api/enquiries/[id]/notify-on-hold | Office web: pipeline | office | job, on-hold templates | activity, send log | Yes: on-hold email to the customer |
| POST /api/payments/[paymentId]/mark-paid | Office web: calendar, Today, job page | office | payment, booking, survey, quote | payment paid; booking to scheduled; job to Booked; won date | Yes: booking confirmed email |
| POST /api/payments/[paymentId]/send-confirmation | Office web: pipeline drawer | office | payment, booking, send log | send log | Yes: booking confirmed email |
| POST /api/payments/send-link | No caller found | office | payment, booking, quote, company profile | send log | Yes: payment link email |

### Admin and settings

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| POST /api/admin/prices/preview | Admin web: Price book | office | rates, materials | nothing | no |
| GET /api/admin/setup | Admin web: Setup | office | company, locations, staff, availability, three named settings, pricing tables | nothing | no |
| POST, PATCH /api/admin/team | Admin web: Team | admin | staff | sign-in account, staff profile | No email. The temporary password is returned to the admin's browser |
| GET, PATCH /api/settings/company | Admin web: Company | GET any staff; PATCH admin | company profile | company profile | no |
| POST /api/settings/company/logo | Admin web: Company | admin | company profile | logo in storage, company profile | no |
| GET, POST, PUT /api/settings/company/locations | Admin web: Company | GET any staff; others admin | locations | locations | no |
| GET, POST /api/settings/notifications | Admin web: Notifications | admin | settings, preferences | settings (including email keys), preferences | no |
| POST /api/settings/notifications/test-email | Admin web: Notifications | admin | staff, email settings | send log | Yes: test email to the admin |

### Customer links

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| POST /api/q/[token]/view | Customer quote page | link | quote | view record, view count, staff notifications | no |
| POST /api/q/[token]/respond | Customer quote page | link; refuses a second answer | quote, company, survey, customer, job | acceptance record, quote status, deposit payment record, job stage, activity, staff notifications, send log | Yes: accepted or declined email to the customer |
| GET /api/q/[token]/pdf | Customer quote page | link | quote, sections | nothing | no |
| POST /api/report/[reportId]/view | Customer report page | link | report | view record, view count, staff notifications | no |
| GET /api/report/[reportId] | No caller found (the page reads the database itself) | link | report, survey, customer, surveyor, company | nothing | no |
| GET /api/pay/[token] | No caller found (the page reads the database itself). Its company query names columns that do not exist | link | payment, booking, company | nothing | no |
| POST /api/client-error | Customer pages, when one fails | none; limited per address | nothing | error record | no |

### Native app

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| GET /api/mobile/me | Native app | app | staff profile | nothing | no |
| GET /api/mobile/jobs | Native app | app | surveys, customers, bookings | nothing | no |
| GET, PUT /api/mobile/surveys/[id] | Native app | app + own survey | survey, rooms | survey, rooms, plan drawing in storage | no |
| POST /api/mobile/surveys/[id]/submit | Native app | app + own survey | survey, job | survey complete; job to Surveyed; staff notifications; starts drafting | Yes: text to the AI writer through drafting. Nothing to the customer |
| POST /api/mobile/surveys/[id]/photos | Native app | app + own survey | survey | photo in storage, photo record | no |
| PATCH, DELETE /api/mobile/surveys/[id]/photos/[photoId] | Native app | app + own survey | survey | photo record; delete removes the file | no |
| POST /api/mobile/transcribe | Native app | app | nothing | nothing | Yes: audio to the speech service |
| POST /api/mobile/extract | Native app: talk it through | app + own survey | survey, company | nothing | Yes: spoken notes to the AI |
| POST /api/mobile/read-meter | Native app: meter photo | app + own survey | survey, company | nothing | Yes: the photo to the AI |
| POST /api/mobile/review | Native app: second look | app + own survey | survey, company | nothing | Yes: the survey to the AI |

### Timed

| Route | Called by (surface) | Who may call it | Reads | Changes | Sends anything outside? |
| --- | --- | --- | --- | --- | --- |
| POST /api/cron/release-unpaid-bookings | Coolify scheduled task, 09:00 UTC daily | cron secret | expired unpaid survey fees, bookings | payment cancelled, provisional booking cancelled, job back to New, surveyor notification | no |
| POST /api/cron/quote-chasers | Coolify scheduled task, 10:00 UTC daily | cron secret | settings, sent jobs, quotes, reminders | only when switched on: reminder record, activity, send log | Yes, when switched on: reminder email. Switched off today |
| POST /api/cron/booking-reminders | Coolify scheduled task, 16:00 UTC daily | cron secret | tomorrow's bookings, today's send log, preferences | surveyor notification, send log | Yes: reminder email to the customer |

The three scheduled tasks exist and are enabled in Coolify (checked through the Coolify API on 2026-12-31). Nothing in the repository schedules them.

## Events and timed jobs

| Name | Trigger | What it does | Sends anything outside? |
| --- | --- | --- | --- |
| Draft documents on submit | A surveyor submits, from the app or the web wizard | If `auto_documents_enabled` is on, writes a draft quote and a generated report. One run per survey at a time (`survey-system/src/lib/auto-documents.ts`) | Text to the AI writer. Never the customer |
| Job to Surveyed | A surveyor submits | Moves the job stage (`survey-system/src/lib/mobile-surveys.ts`, `survey-system/src/lib/offline/sync-engine.ts`) | no |
| Quote answered | Customer accepts or declines on the link | Sets the quote and job stage; on accept creates the deposit record | Email to the customer |
| View tracking | Customer opens a quote or report link | Records the view and tells staff in the app | no |
| Staff notification bell | Any of twelve events (`survey-system/src/lib/notifications-server.ts`) and calendar changes (`survey-system/src/lib/calendar-data.ts`) | Inserts a notification row; the bell listens live. The only live subscription in the product | no |
| Stage-changed timestamp | Database trigger on the job's stage | Sets `status_changed_at` | no |
| Price change log | Database trigger on the four pricing tables | Writes `pricing_change_log` | no |
| Quote number and expiry | Database trigger on a new quote | Sets the quote number and valid-until date | no |
| Web wizard sync | Start-up, signal returns, tab shown, every 60 seconds with work waiting | Sends queued survey edits, photos and voice notes (`survey-system/src/lib/offline/sync-engine.ts`) | Audio to the speech service |
| Web wizard prefetch | Start-up, signal returns, every 15 minutes | Copies today's and tomorrow's surveys to the device (`survey-system/src/lib/offline/prefetch.ts`) | no |
| Service worker | Page loads | Keeps pages and photos for offline use; never keeps data calls or customer pages (`survey-system/src/app/sw.ts`) | no |
| Native app sync | Start, sign-in, return to foreground, signal returns, every 60 seconds with work waiting | Sends and fetches surveys, photos and voice notes (`mobile/lib/sync.ts`, `mobile/lib/media-sync.ts`) | Through the routes above |
| App updates | App start | Expo delivers over-the-air updates by channel (`mobile/eas.json`) | Expo |

No database trigger changes a business status or calls out of the database. Every automatic stage change is in application code.

## Outside services

| Service | Used for | Costs money per call? | What happens when it is down |
| --- | --- | --- | --- |
| Resend | Every email. One caller: `survey-system/src/lib/email-service.ts` | Yes, per email | The send returns a failure and logs it; it never throws. Three callers do not read the result (see findings) |
| OpenRouter, model `anthropic/claude-sonnet-5` | Report wording, note polishing, app suggestions, meter reading, second look. Three separate callers: `survey-system/src/lib/report-narrative.ts`, `survey-system/src/app/api/polish-observation/route.ts`, `survey-system/src/lib/mobile-assistant.ts` | Yes, per use | Report: no time limit; a failed section comes back empty. Polish: 30 second limit, error shown. App: 20 second limit, "carry on by hand" |
| Deepgram | Voice notes to text. One caller: `survey-system/src/lib/transcription.ts` | Yes, per minute | 60 second limit, two retries, then an error; the recording stays queued on the device |
| Supabase (self-hosted) | All data, sign-in, files, live notifications. Called from about 100 files | No | No general handling: office routes return an error; the wizard and the app keep working from the device |
| Supabase Auth email | Password reset | No | Not configured: reset emails are never sent (`AGENTS.md`, Gotchas) |
| DC81 usage tracker | Records each paid call. One caller: `survey-system/src/lib/usage.ts` | No | Dropped silently |
| Expo (EAS Update) | App updates | Not verified | No handling in the app |
| Google Maps | Directions links only, no API | No | Nothing to fail |

Not used: any postcode, distance, text-message, push-notification, payment or error-reporting service.
