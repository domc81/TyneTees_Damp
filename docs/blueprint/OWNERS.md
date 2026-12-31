# TyneTees_Damp — Owners

**Status:** AS-IS 2026-12-31

For each job the code does, where it is done today, found by asking the eight questions in the standard. This file records what is, so a job done in several places is listed with all of them and marked "No single owner". Those rows are findings, not a design. Paths are from the repository root.

## Jobs that have one owner today

| Job | The one owner (file or module) | Callers | Check that enforces it |
| --- | --- | --- | --- |
| Send any email | `survey-system/src/lib/email-service.ts` | Twelve send sites: three send routes, the quote answer route, payment routes, calendar, on-hold, reminders, two timed jobs | None scripted. Confirmed by search: no other file imports the email provider |
| Word every email | `survey-system/src/lib/email-templates.ts` | The send sites above | None |
| Stop a customer document being sent twice | `survey-system/src/lib/customer-send-guard.ts` | The three document send routes only | None scripted; rule written in `AGENTS.md` |
| Send a quote reminder | `survey-system/src/lib/quote-chaser.ts` | Timed job; "Send reminder" on Today and the job page | Live test script `survey-system/scripts/office/live.ts` |
| Turn speech into text | `survey-system/src/lib/transcription.ts` | Web and app transcribe routes | None |
| Record a paid outside call | `survey-system/src/lib/usage.ts` | Email, AI and speech callers | None |
| Work out the price of each line | `survey-system/src/lib/pricing-engine.ts` | Costing page, server costing, price preview, parity runner | Parity suite `parity/compare.py`, 15 of 15, required before any costing push |
| Turn a survey into priced quantities | `survey-system/src/lib/survey-mapping.ts` | Costing page, server costing, parity runner | Parity suite `parity/compare.py` |
| Turn the app's capture into the form pricing reads | `survey-system/src/lib/survey-core/legacy.ts` | App save route; mobile app (shared code) | Parity through the capture route; a test that every field is bound exactly once |
| Work out what the customer sees on a quote | `survey-system/src/lib/quotation-presentation.ts` | Customer quote page, quote PDF, staff preview | A guard inside it logs any mismatch with the stored total |
| Work out operative pay, materials cost and travel | `survey-system/src/lib/contractor-costs.ts` | Operations page | Parity suite `parity/compare.py` |
| Work out what to buy | `survey-system/src/lib/material-purchase-list.ts` | Operations page | Parity suite `parity/compare.py` (damp only) |
| Decide what appears on Today | `survey-system/src/lib/today-rules.ts` | Today route | Script `survey-system/scripts/office/live.ts` |
| Write the draft quote and report on submit | `survey-system/src/lib/auto-documents.ts` | App submit; web wizard submit; Review "rebuild" | Live test script `survey-system/scripts/office/live.ts` |
| Create a survey | `createSurveyFromEnquiry` in `survey-system/src/lib/supabase-data.ts` | Convert and Book in the job drawer | None scripted; rule written in `AGENTS.md` |
| Name the job stages | `survey-system/src/lib/status-labels.ts` | Board, drawer, job page, dashboard, search | Script `survey-system/scripts/office/vocabulary.ts` |
| Decide who the native app may serve | `survey-system/src/lib/mobile-auth.ts` | All ten app routes | Live test script `survey-system/scripts/mobile/live.ts` |
| Decide who may run a timed job | `survey-system/src/lib/cron-auth.ts` | Three timed routes | None |
| Decide who may change prices | Database rule `is_pricing_admin()` in `survey-system/supabase/migrations/20260711000007_pricing_rls_audit_baselines.sql` | Every write to the four pricing tables | The database itself |
| Define how the native app looks | `mobile/theme/colors.ts`, `mobile/theme/tokens.ts` | Every app screen | Lint in `mobile/`; three raw colours remain in `mobile/lib/app.tsx` |
| Draw the native app's shared controls | `mobile/components/ui/index.ts` (30 components) | Every app screen | None |

## Jobs with no single owner today

| Job | The one owner (file or module) | Callers | Check that enforces it |
| --- | --- | --- | --- |
| Change a job's stage | No single owner. `updateEnquiryStatus` in `survey-system/src/lib/supabase-data.ts` says it is the only way, but five other places write the stage directly: `survey-system/src/app/api/today/mark-sent/route.ts`, `survey-system/src/app/api/cron/release-unpaid-bookings/route.ts`, `survey-system/src/app/api/surveys/[id]/approve-and-send/route.ts`, `survey-system/src/app/api/q/[token]/respond/route.ts`, `survey-system/src/app/api/payments/[paymentId]/mark-paid/route.ts` | Board, drawer, Today, customer answer, timed job, payment | None. Manual moves are unchecked |
| Stamp a job as won | No single owner. Four writers in `survey-system/src/lib/supabase-data.ts`, `survey-system/src/app/api/q/[token]/respond/route.ts`, `survey-system/src/app/api/payments/[paymentId]/mark-paid/route.ts` | Drawer, customer answer, payment | None |
| Mark a payment paid | No single owner. `survey-system/src/app/api/payments/[paymentId]/mark-paid/route.ts` (checks the payment is pending) and `survey-system/src/lib/payment-data.ts` from the browser (does not) | Today, job page, calendar use the first; the drawer uses the second | None |
| Change a booking's status | No single owner. `survey-system/src/lib/calendar-data.ts` (uses the table of allowed moves), `survey-system/src/lib/payment-data.ts`, and two routes that do not | Calendar, payment, timed job | `validateStatusTransition` in `survey-system/src/lib/calendar-types.ts`, used by two of seven writers |
| Change a quote's status | No single owner. Six writers in five files, including `survey-system/src/lib/quotation-create.ts` and three send or answer routes | Send routes, customer view and answer | None |
| Change a report's status | No single owner. `survey-system/src/lib/report-generator.ts`, `survey-system/src/lib/report-data.ts`, `survey-system/src/lib/report-publish.ts`, `survey-system/src/app/api/jobs/[id]/approve-report/route.ts` | Report editor, Review and send | None. The two publish paths disagree on what must come first |
| Mark a survey submitted | Two owners, one per capture route: `survey-system/src/lib/survey-wizard-data.ts` (web), `survey-system/src/lib/mobile-surveys.ts` (app) | Wizard, app | None |
| Write survey data without overwriting | No single owner. Browser writes queue through `survey-system/src/lib/write-queue.ts`; the app route uses its own version check in `survey-system/src/lib/mobile-surveys.ts`; `survey-system/src/app/survey/[projectId]/handover/page.tsx` uses neither | Wizard, photos, sketch upload, app, handover | None |
| Send a customer their quote and report | No single owner. Three routes: `survey-system/src/app/api/surveys/[id]/approve-and-send/route.ts`, `survey-system/src/app/api/quotations/[id]/send/route.ts`, `survey-system/src/app/api/reports/[id]/send/route.ts` | Review and send, drawer, quotation page, report editor | The duplicate-send guard is shared; what each route does to the job afterwards is not |
| Tell staff something happened | No single owner. `survey-system/src/lib/notifications-server.ts`, `survey-system/src/lib/calendar-data.ts` (from the browser), two timed routes | Many | None |
| Keep a customer's details the same everywhere | One function, `propagateEnquiryContactDetails` in `survey-system/src/lib/supabase-data.ts`, with one caller; edits made anywhere else are not copied | Job drawer | None |
| Work out quote totals, VAT and deposit | `survey-system/src/lib/costing-summary.ts`, with part of the same sum repeated in `survey-system/src/app/survey/[projectId]/costing/page.tsx` | Costing page, server costing, parity runner | Parity covers the shared file, not the page's copy |
| Decide a job's next action | No single owner. `survey-system/src/lib/job-page-rules.ts` (job page), `survey-system/src/lib/today-rules.ts` with `survey-system/src/components/today/actions.ts` (Today), and the drawer's own panel in `survey-system/src/components/EnquiryDrawer.tsx` | Job page, Today, drawer | None |
| Decide who may call a route | No single owner. `getCaller` in `survey-system/src/lib/office-db.ts` for the newer routes; about twenty older routes each repeat the check inline; eight routes check sign-in only | Every staff route | None |
| Decide who may see a page | No single owner. `survey-system/src/components/RoleGuard.tsx`, `survey-system/src/components/ProtectedRoute.tsx`, and per-page `isAdmin` blocks; the database lets any signed-in user read and write most tables | Every page | None |
| Call the AI | No single owner. Three callers, each with its own request code and model name: `survey-system/src/lib/report-narrative.ts`, `survey-system/src/app/api/polish-observation/route.ts`, `survey-system/src/lib/mobile-assistant.ts` | Report writing, note polish, app suggestions | None |
| Define how the web app looks | `survey-system/src/app/globals.css` with `survey-system/tailwind.config.ts`; about 600 raw colour values sit outside them | Every web page | None |
| Colour and order the job stages | No single owner. Three copies of the colours (`survey-system/src/app/enquiries/page.tsx`, `survey-system/src/components/dashboard/DashboardHome.tsx`, `survey-system/src/components/EnquiryDrawer.tsx`) and two of the order | Board, dashboard, drawer, send route | None |
| Label quote and report statuses | No single owner. Four label lists each, with different words for the same state | Job page, quotation page, survey hub, dashboard, report editor | None |
| Draw the web app's shared controls | `survey-system/src/components/ui/button.tsx`, `survey-system/src/components/ui/input.tsx`, `survey-system/src/components/ui/card.tsx`, `survey-system/src/components/ui/confirm-dialog.tsx`; most screens draw their own instead | 60 uses of the shared button against 361 hand-made buttons | None |
| Number a new survey | `generateProjectNumber` in `survey-system/src/lib/supabase-data.ts`: a row count plus one | Convert and Book | None. Breaks after any deletion |
