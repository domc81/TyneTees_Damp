# Tyne Tees Damp: blueprint as-is and findings

**Date:** 31 December 2026. **Commit read:** `d37cf56`. **Standard:** `app-dc81/docs/BLUEPRINT_STANDARD.md` v1.5, section 6.2, steps 1 and 2.
**Blueprint files:** `docs/blueprint/` (all AS-IS). **Canvas:** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs **Reading copy:** https://claude.ai/artifact/N3wzCho4nVEfN3a5MdBHtG
**Changed in the application:** nothing. No code, style, schema, setting or data was touched. The only new files are `docs/blueprint/*` and this report, and they are not committed.

## Verdict

The product is mapped. It has 14 surfaces, 10 journeys, 85 screens and scripted exchanges, 55 routes, 3 timed jobs and 50 tables.

It does not yet meet the blueprint standard on any of the seven rules, which is expected for a product built before the standard existed. The pattern behind most findings is one thing: **the December rebuild added a new, simpler layer (Today, job page, Review and send, Price book, the native app) on top of the old one and removed nothing.** So most jobs now have two or more homes on screen and two or more owners in the code, and the old and new paths do not leave the records in the same state.

Three findings are not about design and should not wait for the blueprint. They are in section 1.

Paths below are from the repository root; `S/` means `survey-system/src/`.

## 1. Needs attention now

**Update, 31 December 2026, after the owner said "Fix now":** 1.1 is closed and 1.2 is partly closed, by `survey-system/supabase/migrations/20261231000001_close_anon_read.sql` (applied to the live database). The same anonymous count now returns 0 quotes, 0 sections and 0 payments (was 53, 247, 12), and an anonymous listing of the photo store returns nothing (was returning files). A sent quote page and a published report page were opened afterwards and both load, with the report's 20 photos. Still open: a photo can be opened by anyone who has its exact address, because the report, the emails and the app use permanent public links; making photos private is a build item. 1.3 is untouched. The findings below are kept as found.

These were found while mapping the data. Each was checked against the live system, read-only.

| # | Finding | Evidence | Why it matters |
| --- | --- | --- | --- |
| 1.1 | **Anyone on the internet can read every quote and every payment record.** The database lets a visitor with no sign-in read all rows of `quotations`, `quotation_sections` and `payments`. | Live policies "Public read quotations by share token", "Public read quotation sections" and "Public read payments by token" are `SELECT` for `anon` with `USING (true)`. Confirmed on 31 December by asking the public API, with the public key that ships in every browser, how many rows it would show: 53 of 53 quotes, 247 of 247 sections, 12 of 12 payments. No rows were fetched. | Each quote row holds the customer's name and address, the price and the private link token. With the token anyone can open the customer's quote page and accept or decline it in their name. The policy name says "by share token"; the rule does not check one. The customer pages themselves read with the server key, so they do not need this rule. |
| 1.2 | **Photos of customers' homes are public.** Both storage areas are public. | `storage.buckets.public = true` for `survey-photos` (152 photos) and `company-assets` (logo and drawn plans); anon `SELECT` policy on each. | Any photo can be opened by address without signing in. The address contains the survey's id, which is hard to guess but appears in every report page. Already noted for originals in the build report (limitation 5); this is wider. |
| 1.3 | **The database does not enforce roles.** Any signed-in user, including a surveyor, can read and write most tables directly, and a user's own profile row can be updated with no limit on which fields. | Live policies: `USING (true)` for `authenticated` on `enquiries`, `customers`, `surveys`, `payments`, `quotations`, `survey_reports` and others. `user_profiles` policy "Users can update own profile" is `user_id = uid()` with no column restriction, and the only trigger on the table sets `updated_at`. Not tested by writing. | The surveyor limits are in the pages and routes only. `docs/PROJECT_STATE.md` already lists this as deferred ("must fix before team growth"); the own-profile rule means the role field itself is not protected. |

Also still open from the build report: rotate the platform email key that was printed during the December run.

## 2. Screens that serve no journey (rule 4.1)

25 of the 85 rows in `docs/blueprint/SCREENS.md` serve no step of any journey the product supports today.

| Screen | What it is | Evidence |
| --- | --- | --- |
| W02 Overview, W01s surveyor Dashboard | The old home page, kept as a second home and as the surveyor's web home | `S/app/overview/page.tsx:1-5`; `S/app/page.tsx:41-42` (comment "fall back to the old home", line 13) |
| W16 Materials | Read-only price list, in every role's menu | `S/components/layout.tsx:46`; `S/app/materials/page.tsx:60` |
| W24 Workload | Read-only table, menu only | `S/components/layout.tsx:45` |
| W19 All rates, W20 All materials, W21 Costing templates, O12 | The three older price screens, now under "Advanced" | `S/app/admin/page.tsx:98-104` |
| W26 Settings | A second menu to pages the Admin menu already lists | `S/app/settings/page.tsx:15-47`; `S/app/admin/page.tsx:58-59` |
| W35 Forgot password, W36 New password | The reset email is never sent, so neither works | `S/app/forgot-password/page.tsx:25`; `AGENTS.md` (Gotchas, Supabase Auth SMTP) |
| W39 Payment page | Cannot take a payment, and nothing sends its link | `S/app/pay/[token]/client.tsx:4-13`; `S/app/api/payments/send-link/route.ts` has no caller |
| W29 to W33 Training | Five pages describing the old screens, in a product whose stated goal is no training | `S/app/training/`; `docs/audits/2026-12-30-zero-training-build-report.md` limitation 9 |
| W13 Installer info | A form no journey reads | `S/app/survey/[projectId]/installer-info/page.tsx` |
| W25 Setup, W27 Company, W28 Notifications, M09 Account | Set-up screens. They work; no set-up journey has ever been written down | `S/app/admin/setup/page.tsx`, `S/app/settings/` |
| E09 and three more | Six email templates and three routes that nothing calls | Templates `surveyCompletedEmail`, `quotationAcceptedThankYouEmail`, `onMyWayEmail` at `S/lib/email-templates.ts:892`, `:934`, `:988`; branches at `S/app/api/bookings/notify/route.ts:200`, `:217`; routes `S/app/api/payments/send-link/route.ts`, `S/app/api/report/[reportId]/route.ts`, `S/app/api/pay/[token]/route.ts` |

No screen exists because of a database table alone, but the admin pages come close: All rates, All materials and Costing templates are each one table with an edit form.

## 3. Jobs with more than one home (rule 4.2)

| Job | Where it can be done | Evidence |
| --- | --- | --- |
| Send the customer their documents | Four places, three routes: Review and send, the job drawer, the quotation page, the report editor | `S/components/review/useReview.ts:143`; `S/components/EnquiryDrawer.tsx:1607`; `S/app/survey/[projectId]/quotation/[quotationId]/page.tsx:242`; `S/app/survey/[projectId]/report/page.tsx:446` |
| Look at one job | Three views: job page, job drawer, survey hub. Contact details can be edited only in the drawer; the job page's "Edit details" is a link to it | `S/components/job/JobView.tsx:57-103`; `S/components/EnquiryDrawer.tsx:2212`; `S/app/surveys/[surveyId]/page.tsx:544-759`; `S/lib/job-page-rules.ts:119` |
| Change a price | Four editing screens. The labour rate and a material's cost can each be changed on two of them | `S/components/prices/PriceBook.tsx:62-63`; `S/app/admin/rates/page.tsx:151`; `S/app/admin/materials/page.tsx:140`; `S/app/admin/costing/page.tsx:470` |
| Mark a payment paid | Four places, two different code paths | `S/components/today/useToday.ts:197`; `S/components/job/JobScreen.tsx:123`; `S/app/calendar/page.tsx:471`; `S/components/EnquiryDrawer.tsx:1546` |
| Book a survey | The drawer and the survey hub; rescheduling is a third place, in the calendar. The calendar itself cannot create a booking | `S/components/EnquiryDrawer.tsx:1464`; `S/app/surveys/[surveyId]/page.tsx:269`; `S/app/calendar/page.tsx:414` |
| Land on a home page | `/` is Today for office and the old dashboard for surveyors; `/overview` is the old dashboard again. Two menu items point at `/` under different names | `S/app/page.tsx:31-42`; `S/components/layout.tsx:39-40`, `:44` |
| Record a survey | The app and the web wizard. Kept on purpose as a fallback; the wizard has almost no checks and the app blocks submit until complete | `S/app/survey/[projectId]/wizard/page.tsx:205-232`; `mobile/components/stages/Check.tsx:133` |
| Download the Contractor Foreman estimate | Costing page and handover page | `S/app/survey/[projectId]/costing/page.tsx:984-991`; `S/app/survey/[projectId]/handover/page.tsx:484-495` |

**Screens with more than one main action.** The December screens and every app screen show one. The older ones do not: the report editor shows a status button, "Send to customer", "Publish report" twice and "Save" (`S/app/survey/[projectId]/report/page.tsx:610-639`, `:876-885`, `:986-1000`, `:1296`); the quotation page two (`:470-479`, `:837-840`); the survey hub two (`S/app/surveys/[surveyId]/page.tsx:490-499`, `:763-769`); availability two; the job drawer about a dozen depending on tab (`S/components/EnquiryDrawer.tsx:2225-3526`).

**Jobs on a surface where they do not belong.**

- A surveyor finishing the web wizard is offered "View costing", and the costing page has no role check, so margins and cost prices are open to surveyors (`S/app/survey/[projectId]/wizard/page.tsx:505-508`; `S/app/survey/[projectId]/costing/page.tsx:706`). The report editor and quotation page are the same (`:549`, `:397`).
- Materials shows every unit cost to every role (`S/app/materials/page.tsx:177`).
- Office staff and surveyors are shown links to Company and Notifications, which then say "Admin access required" (`S/app/admin/page.tsx:58-59`; `S/app/settings/page.tsx:47`; `S/app/settings/company/page.tsx:286`).
- The admin layout lets surveyors into Availability "for their own availability"; the page then blocks them (`S/app/admin/layout.tsx:6-13`; `S/app/admin/availability/page.tsx:201-216`).
- The bell opens the older survey pages, never the job page (`S/lib/notifications-server.ts:104-358`).

## 4. Jobs with more than one owner in the code (rule 4.3)

The full register is `docs/blueprint/OWNERS.md`: 21 jobs have one owner, 21 do not. The ones below are those where the split already shows in live data or could cost money or trust.

| Job | Owners today | What it has already caused |
| --- | --- | --- |
| Change a job's stage | Eight write sites in six files. `updateEnquiryStatus` is commented "single point of truth" (`S/lib/supabase-data.ts:795`) and checks nothing; five routes write the column directly (`S/app/api/today/mark-sent/route.ts:50`, `S/app/api/cron/release-unpaid-bookings/route.ts:100`, `S/app/api/surveys/[id]/approve-and-send/route.ts:303`, `S/app/api/q/[token]/respond/route.ts:483`, `S/app/api/payments/[paymentId]/mark-paid/route.ts:111`). The board and drawer allow any stage to any stage | Live: 11 quotes sent and 9 reports sent, yet no job is at Sent; 4 quotes accepted, yet no job is Won and no won date is set. Stages are New 2, Booked 11, Surveyed 25, Lost 1. Today and the pipeline therefore show a different picture from what customers have actually received |
| Send documents | Three routes. Only `approve-and-send` moves the job to Sent (`:303`); the quotation and report routes do not touch the job | The same: jobs sent from the older pages stay at Surveyed. "Mark all as sent" on Today exists to repair this by hand |
| Stamp a job as won | Four writers in three files; two set the date without the stage | No job has ever reached Won in the data |
| Mark a payment paid | Server route refuses unless pending (`S/app/api/payments/[paymentId]/mark-paid/route.ts:63`); the browser path used by the drawer does not check (`S/lib/payment-data.ts:224-233`) and has different follow-on steps | Two sets of rules for one action; the drawer's path relies on the button being hidden, not on a check |
| Change a booking's status | Seven writers; the table of allowed moves is used by two (`S/lib/calendar-types.ts:14-40`; `S/lib/calendar-data.ts:580`, `:626`) | 23 bookings still read Scheduled on surveys that are finished; nothing closes them |
| Change a quote's status | Six writers in five files; "expired" and "superseded" have no writer | 11 quotes are past their date and still read Sent or Viewed; 38 old drafts never retire |
| Change a report's status | Six writers. The editor requires Finalised before Published (`S/lib/report-publish.ts:65`); Review and send publishes from Generated (`S/app/api/jobs/[id]/approve-report/route.ts:36-47`) | Two sets of rules for the same record |
| Decide a job's next action | Three deciders: the job page (`S/lib/job-page-rules.ts:128-175`), Today (`S/components/today/actions.ts:26-50`), the drawer (`S/components/EnquiryDrawer.tsx:2212-2445`) | The same job can be told three different next steps |
| Decide who may call a route | `getCaller` for the newer routes (`S/lib/office-db.ts:18-33`); about twenty older routes repeat the check inline; eight check sign-in only, including `generate-report`, `polish-observation`, `transcribe`, `bookings/notify` (which emails customers) and `quotation-pdf` | A surveyor can call a route that emails a customer or returns any quote PDF |
| Call the AI | Three callers, each with its own request code and the model name written in it (`S/lib/report-narrative.ts:144`, `S/app/api/polish-observation/route.ts:129`, `S/lib/mobile-assistant.ts:66`). The report caller has no time limit | A model change means three edits; one caller can hang |
| Work out totals, VAT and deposit | `S/lib/costing-summary.ts`, with part repeated on the costing page (`S/app/survey/[projectId]/costing/page.tsx:437-438`) | Parity guards the shared file, not the page's copy |
| Keep contact details the same | Four copies (customer, job, survey, booking); one one-way sync with one caller (`S/lib/supabase-data.ts:309-411`, called at `S/components/EnquiryDrawer.tsx:1326`) | Live: customer and job disagree on 1 email, 3 phones and 6 postcodes |
| Know a survey is submitted | Four signals written in two places (`S/lib/survey-wizard-data.ts:149-159`; `S/lib/mobile-surveys.ts:583-585`) | Two live surveys are Draft and submitted at once |
| Tell staff | Four writers, one of them from the browser (`S/lib/calendar-data.ts:939-990`) | None seen yet |
| Read whether an email was sent | `sendEmail` never throws; three callers ignore its answer (`S/lib/booking-confirmation-email.ts:55-64`; `S/app/api/q/[token]/respond/route.ts:558`, `:605`) | A failed booking confirmation is reported to the office as sent |

Jobs that are owned properly today and should be kept as they are: sending email (one caller of the provider), the duplicate-send guard, the pricing engine and mapping (guarded by parity), the app-to-pricing translation, the customer quote view, operative costs, the Today rules, document drafting, and the app's access check.

## 5. Raw values (rule 4.6)

- **About 600 colour values are written directly in web files, outside the tokens.** Largest: `S/lib/email-templates.ts` 99, `S/app/q/[token]/page.tsx` 73, `S/app/q/[token]/client.tsx` 66, `S/components/review/QuotationPaper.tsx` 31, `S/components/report/CondensationCausesSection.tsx` 27, `S/lib/quotation-pdf-renderer.tsx` 24. The customer documents account for most: they are pinned to a fixed look by design, but that look has no tokens of its own.
- **Stage colours are written three times** as raw values (`S/app/enquiries/page.tsx:64-74`; `S/components/dashboard/DashboardHome.tsx:64-71`; `S/components/EnquiryDrawer.tsx:80-90`).
- **64 inline style blocks** and 17 inline `rgba()` values in web components.
- **There are two token sets that share only the brand blue and the typeface** (`S/app/globals.css` with `survey-system/tailwind.config.ts`; `mobile/theme/`). The colour for each kind of problem is different in the web app, the native app and the drawn plan (`S/app/enquiries/page.tsx:92-95`; `mobile/theme/colors.ts` tone table; `S/lib/survey-core/plan.ts:14-17`). On the web, timber and woodworm are both amber.
- The native app is clean: three raw colours, all in `mobile/lib/app.tsx`.

## 6. Copied components (rule 4.6)

- **Buttons:** the shared button is used 60 times; 361 buttons are hand-made (`S/components/ui/button.tsx`).
- **Fields:** the shared input is used 7 times; there are 270 raw inputs, 45 raw selects and 28 raw text areas.
- **Overlays:** there is no shared modal. Sixteen files each build their own, among them `S/app/enquiries/page.tsx`, `S/app/calendar/page.tsx`, `S/app/admin/team/page.tsx`, `S/components/EnquiryDrawer.tsx`, `S/components/today/MarkPaidDialog.tsx`, `S/app/q/[token]/client.tsx`.
- **Mark paid form:** three separate builds (`S/components/today/MarkPaidDialog.tsx`; `S/app/calendar/page.tsx:1321-1361`; `S/components/EnquiryDrawer.tsx:2286-2306`).
- **Status labels:** four label lists for a quote's status and four for a report's, with different words for the same state ("Not sent", "Draft", "Quote: Draft"; "Opened", "Viewed") (`S/components/job/JobSections.tsx:14-23`; `S/app/survey/[projectId]/quotation/[quotationId]/page.tsx:91-102`; `S/app/surveys/[surveyId]/page.tsx:62-68`; `S/components/dashboard/DashboardHome.tsx:48-54`).
- **Very large files that mix screen, data and rules:** job drawer 3,629 lines, report editor 2,094, pipeline 2,001, calendar 1,514, costing templates 1,209. The December screens are 15-line pages over small parts.

## 7. Screens with no approved picture, and where the look came from (rules 4.4, 4.5, 4.7)

- **No screen has an owner-approved mock-up.** None of the 85. No design direction was ever shown as a choice of two or three.
- **There is no reference board chosen with the owner.** The native app's look was drawn from 17 Dribbble shots that the build picked itself (`docs/specs/zero-training-design.md` section 2). They are concept shots, not shipped products. The web app has no recorded references at all.
- **The owner has never chosen the feel words** the brief requires. The only statement on record is the quality bar of 29 December ("modern, stylish, functional, intuitive").
- **The owner has never been asked about imagery.** No screen carries a picture except the customer report (survey photos, plans, four woodworm images) and the logo.
- **Three images have no recorded source:** the treatment equipment photos in `survey-system/public/images/woodworm/` (`fogging-application.jpg`, `protective-clothing.jpg`, `spray-equipment.jpg`). They appear in a customer document as if they show this company's work. The beetle photo is licensed and credited.
- **The December design choices were never confirmed.** D8 to D18 were made by the build "for confirmation at build review" because the owner declined a decision interview (`docs/specs/zero-training.md` line 4 and lines 172 to 184). No confirmation is recorded.

## 8. Things in the data and the interfaces that lead nowhere

These are what the blueprint-current gate (G5) would fail.

- **12 tables are unused** (0 rows, no code): `survey_caf1`, `survey_condensation_report`, `survey_condensation_rooms`, `survey_costing_lines`, `survey_customer_summary`, `survey_damp_report`, `survey_damp_wall_readings`, `survey_images`, `survey_overheads`, `survey_timber_report`, `survey_timber_rooms`, `survey_woodworm_report` (`survey-system/supabase/migrations/00000000000000_initial_schema.sql:405-574`). `photos` is empty with uncalled code.
- **States that nothing sets:** job stage has 16 allowed values and 9 in use; survey status `in_progress`, `pending_review`, `archived`; quote `expired`, `superseded`; payment `refunded`, `failed`; report `draft`; three unused completion columns on the survey.
- **Survey types "structural" and "comprehensive" are still offered** when creating a job (`S/components/EnquiryDrawer.tsx:129-130`) and cannot be priced, surveyed in the app or reported. Two live jobs are "comprehensive".
- **Three routes and several email templates have no caller** (section 2).
- **`capture_source` is only ever "native"**; "web" is documented and never written (`S/lib/mobile-surveys.ts:391-399`).

## 9. Faults found in passing

Not blueprint rules, but the owner should know.

- **A forgotten password cannot be reset by the user.** The reset email is never sent (`AGENTS.md`, Gotchas).
- **New staff get a temporary password shown on the admin's screen**; nothing is emailed (`S/app/api/admin/team/route.ts:148`).
- **A new job number is a row count plus one.** Deleting any survey but the newest breaks job creation (`S/lib/supabase-data.ts:1339-1345`).
- **The web wizard accepts an incomplete survey.** Steps 3 and 4 always pass; one carries a `TODO` (`S/app/survey/[projectId]/wizard/page.tsx:205-232`).
- **Seven older screens show nothing when loading fails** (dashboard, surveys list, calendar, materials, team, availability, workload); the surveys list then reads "No projects found" (`S/app/surveys/page.tsx:74-75`).
- **The customer report shows one "invalid" page for four different problems** (`S/app/report/[reportId]/page.tsx:527-571`).
- **The fee-expiry job cancels a booking without telling the customer or the office** (`S/app/api/cron/release-unpaid-bookings/route.ts:34-113`).
- **No customer email is sent when a survey is booked**, only when the fee is marked paid; the booking-confirmation template exists and nothing calls it (`S/app/api/bookings/notify/route.ts:200`).
- **The on-hold email can be sent twice**; nothing guards it (`S/app/api/enquiries/[id]/notify-on-hold/route.ts:125`).
- **Staff reading of acceptance records is likely broken at the database:** its rule compares the wrong id (`user_profiles.id = uid()`; every other rule uses `user_id`). Not tested.

## 10. What was not checked

- The live app was not opened in a browser and no screen was captured today; pictures on the canvas are the December build's own captures of test jobs.
- Row rules were read from the live catalogue; the three in section 1.3 were not tested by writing.
- The scripts under `survey-system/scripts/` that write to the live database were listed, not read.
- The training guides' text was not compared with the screens.
- The native app's on-device storage was not inspected.
- Whether rescheduling a booking updates the survey's own date.

## 11. What comes next

Step 3 of the standard is the owner's: say, in his own words, what this product should become. What stays, moves or goes is his decision and is recorded in `docs/blueprint/DECISIONS.md`. The findings point to the decisions that will shape the target:

1. **Old layer or new layer.** For each job with two homes (section 3), which one is the home and does the other go? Chiefly: the job drawer and survey hub against the job page; the three older send buttons against Review and send; the three older price screens against the Price book; Overview against Today.
2. **Web wizard.** Keep it as a fallback, or is the app the only way to survey?
3. **What surveyors see on the web**, if anything, once they work in the app.
4. **Payments.** Does the customer payment page stay until a provider is chosen, and when does staged payment replace "deposit"?
5. **Training pages** in a product meant to need none.
6. **One look or two.** The web app and the native app are two designs today. One product look, or deliberately two?
7. **Feel words and imagery**, which have never been asked.

Nothing in the target is drafted, and no screen is drawn, until those are answered. Section 1 can be fixed independently of all of it.
