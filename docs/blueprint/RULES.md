# TyneTees_Damp — Rules

**Status:** AS-IS 2027-01-02

What a person may enter and press is in the capture register (DATA.md). This file holds what decides the outcome: who may do what, the states each record moves between and what moves it, what is checked before saving, and the numbered rules the business relies on. It describes the platform as it is; it recommends nothing.

How it was made (standard v1.10, section 3.12): the scan lists every fixed list of states, every database access rule, and every file that sets a status, checks who is asking or checks what was entered (`inventory.json`: 30 state lists, 224 access rules, 56 state-setting files, 54 access-checking files, 21 input-checking files). The live read lists what the running database enforces (`live.json`: 175 access rules, 26 checks, 21 triggers, 11 fixed lists). Three readers then read each of those places and wrote the rule in plain words with its file. **Everything here is read, not tested**, unless a row says a live count was checked. Paths are from the repository root unless a section says otherwise; `src/` means `survey-system/src/`.

Three security faults found in this read were reported to the owner on 2 January 2027 and fixed the same day on his written go (D64); each of findings 1 to 3 under "Who can do what" says what was done and what is still open. The tables in that section describe the platform as it was read before the fix, except where a finding says FIXED.

## Who can do what

As-is, read from the code at commit `cd57feb` and from the live database structure on 2027-01-02. Nothing here was tested against live data; every statement is "read, not tested". The three roles are `admin`, `office` and `surveyor` (live list `user_role`).

How access works:

- **The screens do not protect data.** `survey-system/src/middleware.ts:38-40` only refreshes the sign-in and says route protection is "intentionally NOT handled here". Screen guards (`ProtectedRoute.tsx`, `RoleGuard.tsx`) run in the browser and only hide or redirect.
- **Most office screens talk straight to the database** as the signed-in person (`src/lib/supabase-data.ts`), so the real limit is the database access rule. Many rules say "any signed-in person, always allowed".
- **Server routes under `/api`** use a master key that skips the database rules, so the route's own check is the only limit.
- **The phone app's token is the same sign-in token** as the web. Whatever a surveyor could do by calling the data service directly, they can do with the phone's token too.

#### 1. Roles

| Role | What they can do | What they cannot | Where it is enforced |
|---|---|---|---|
| **Admin** | Everything Office can do (next row). | | |
| Admin: price book and admin pages | Change prices, rates, materials, costing lines and sections; see the price change log; run the price preview. | | Database: `is_pricing_admin()` rules on `pricing_config`, `materials_catalog`, `costing_line_templates`, `costing_sections`, `pricing_smoke_baselines`, `pricing_change_log` (active admin only). Screens: `admin/rates/page.tsx:194`, `admin/costing/page.tsx:540`, `admin/materials/page.tsx:220`, `components/prices/PriceBook.tsx:19`. |
| Admin: team | Create people, change role, switch people off. | | Route: `api/admin/team/route.ts:25-44` (`verifyAdmin`, used at :67 and :166). Does not check the admin is still active. Screen: `admin/team/page.tsx:132`. |
| Admin: company settings | Edit company details, logo, locations; notification settings and stored keys; send a test email. | | Routes: `api/settings/company/route.ts:65`, `.../logo/route.ts:27`, `.../locations/route.ts:45`, `api/settings/notifications/route.ts:90` and `:155`, `.../test-email/route.ts:36`. None checks the active flag. Screens: `settings/company/page.tsx:286`, `settings/notifications/page.tsx:308`. |
| Admin: working hours | Set surveyors' regular working hours. | | Database: `surveyor_availability` "Admins can insert/update/delete" (`is_admin()`). |
| Admin: installer info | Edit installer information on a survey. | | Database: `survey_installer_info` rules (`get_user_role()` is admin or surveyor). Screen: `installer-info/page.tsx:337`. |
| Admin: phone app | See every survey in the phone app. | | `lib/mobile-auth.ts:55-57`, `lib/mobile-surveys.ts:137`. |
| **Office** | Jobs board, job page, Today, Overview: full use. | | Screens: `enquiries/layout.tsx:9`, `jobs/layout.tsx:9`, `overview/layout.tsx:9`, `page.tsx:31`. Routes: `getCaller(db, ['admin','office'])` in `lib/office-db.ts:18-33` (checks active), used by `api/jobs/[id]/route.ts:11`, `lib/job-review-route.ts:20`, `api/jobs/[id]/remind/route.ts:14`, `api/today/mark-sent/route.ts:15`, `api/today/state/route.ts:20`. Database: `enquiries`, `customers` open to any signed-in person. |
| Office: calendar | Create, move, cancel and confirm bookings; add time off. | Set regular working hours: the screen offers it (`admin/availability/page.tsx:284`) but the database allows admin only, so the save should fail. Could not tell if the screen shows the failure. | Database: `survey_bookings` and `availability_blocks` "Office and admins can insert/update/delete" (`is_office_or_admin()`). |
| Office: surveys, wizard, costing | Open any survey, fill the wizard, work the costing, set section adjustments. | | Screen: `ProtectedRoute` with no role list. Database: `surveys`, `survey_rooms`, `costing_section_adjustments` open to any signed-in person. |
| Office: quote | Build, send, resend, extend; record payment; send payment link. | | Routes: `api/surveys/[id]/quotation/route.ts:41`, `api/quotations/[id]/send/route.ts:48`, `api/quotations/[id]/extend/route.ts:14`, `api/surveys/[id]/approve-and-send/route.ts:48`, `api/payments/send-link/route.ts:34`, `api/payments/[paymentId]/mark-paid/route.ts:37`, `.../send-confirmation/route.ts:36`. These seven check role but not the active flag. |
| Office: report | Generate, edit, regenerate, publish, send. | | Send: `api/reports/[id]/send/route.ts:51`. Rebuild: `api/surveys/[id]/documents/route.ts:26`. Editing goes straight to `survey_reports` (any signed-in person). |
| Office: handover pack and operative outputs | Full use, including photo zip. | | Screens: `handover/page.tsx:729`, `operations/page.tsx:200` and `:211`. Route: `api/surveys/[id]/photos-zip/route.ts:42`. |
| Office: price book and admin pages | View the admin area and price book, run the price preview (`api/admin/prices/preview/route.ts:20`), setup check (`api/admin/setup/route.ts:11`), on-hold message templates. | Change any price, rate, material or costing line. Team. Company settings. Notification settings. Installer info (view only). | Database `is_pricing_admin()` rules; `admin/layout.tsx:17` lets office in; pages above block the edit. |
| **Surveyor (web)** | Dashboard, own day (`api/today/route.ts:10`, `lib/today.ts:93`), search limited to own jobs (`api/search/route.ts:16`, surveyor id taken from the session). | Jobs board, job page, Overview, admin area. | Screen guards: `enquiries/layout.tsx:9`, `jobs/layout.tsx:9`, `overview/layout.tsx:9`, `admin/layout.tsx:17`. The `/api/jobs/*` and `/api/today/*` write routes refuse a surveyor. **But screen only for the data itself: NOT ENFORCED below the screen.** A signed-in surveyor calling the data service directly can read, add, change and delete every row of `enquiries`, `customers`, `payments`, `quotations`, `quotation_sections`. |
| Surveyor: surveys and wizard | Surveys list shows **all** surveys, not just their own (`lib/supabase-data.ts:1297-1312` has no filter). Can open any survey and fill the wizard. | | Nothing limits a surveyor to their own surveys on the web. Database: `surveys`, `survey_rooms` open to any signed-in person. |
| Surveyor: calendar | Sees own schedule; can update own bookings. | Create or delete bookings; edit others' bookings. | Database: `survey_bookings` "Surveyors can update own bookings". Seeing only their own is **screen only** (`calendar/page.tsx:194`): the database lets any signed-in person read all bookings. |
| Surveyor: costing, quote, report | The costing page, quote page and report editor have no role check (`costing/page.tsx:706`, `quotation/[quotationId]/page.tsx:397`, `report/page.tsx:549`); a surveyor who types the address gets in. Can preview the customer report (`report/[reportId]/page.tsx:134`). Can download any quote PDF (`api/quotation-pdf/[quotationId]/route.ts:51`, sign-in only). | Send a quote or report (routes refuse; `canSend` at `quotation/[quotationId]/page.tsx:155`). | Sending: enforced by route. Everything else **screen only or not guarded at all: NOT ENFORCED below the screen.** Directly, a surveyor can edit or delete any quote, report, payment or costing adjustment. |
| Surveyor: handover pack, operative outputs | | Open them. | **Screen only** (`handover/page.tsx:729`, `operations/page.tsx:200`): `survey_subcontractor_costs` (internal contractor pay and costs) is readable and writable by any signed-in person. The photo zip route is enforced. |
| Surveyor: price book | Read all prices and rates (database allows any signed-in person to read). | Change prices. | Enforced by database (`is_pricing_admin()`). |
| Surveyor: company settings, team | Read company details (`api/settings/company/route.ts:45`). | Edit company, team, notification settings through the app. | Routes enforce admin. **But** database rule `company_profile: Authenticated users can update company profile` lets any signed-in person change company details directly. Team: see Finding 2. |
| Surveyor: installer info | Edit. | | Database rule, as Admin row. |
| **Surveyor in the phone app** | List own surveys, open one, save capture, add, change and remove photos, submit, use the assistant, meter reading and dictation. | Touch a survey not assigned to them (403). Anything else: the phone has no other routes. | `lib/mobile-auth.ts:28-53` (token valid, profile exists and is active), `:55-57` (admin or assigned surveyor), `lib/mobile-surveys.ts:137` and `:149-162`. Any active role may use it: an office person sees only surveys assigned to them. `api/mobile/transcribe` and `api/mobile/me` need only an active profile. The same token still works directly on the database, as for the web surveyor. |
| **Customer holding a link** | Quote `/q/<token>`: view, download PDF, accept with signature or decline once, while status is sent or viewed and not expired. Payment `/pay/<token>`: view what is owed. Report `/report/<id>?token=`: view the report and photos. | Anything without the token. Respond twice, respond to a draft or expired quote. | `api/q/[token]/respond/route.ts:110-178`, `q/[token]/page.tsx:228-233`, `pay/[token]/page.tsx:39`, `report/[reportId]/page.tsx:555`, `api/report/[reportId]/route.ts:128`, `api/report/[reportId]/view/route.ts:64`. All use the master key and filter by token. The quote page does not check status before showing, so a draft quote's link would show it; the token is not guessable. The report routes do not check that the report is published; could not tell whether a token exists before publishing. |
| **Timed job** | Call three routes: booking reminders, quote chasers, release unpaid bookings. | Anything else. Nothing at all if the secret is not set (fails closed). | `lib/cron-auth.ts:19-27`, used at `api/cron/booking-reminders/route.ts:81`, `quote-chasers/route.ts:15`, `release-unpaid-bookings/route.ts:25`. They are called by three scheduled tasks in Coolify at 09:00, 10:00 and 16:00 daily (read through the Coolify API, 2 January 2027). |
| **Signed-out visitor** | See login, forgot password, update password. Post an error report (`api/client-error/route.ts:61`, limited per address). Open any photo or logo whose address they know (file stores are public). Add rows to `quotation_views` and `report_views` directly. | Read any table. List files in the stores (closed by migration `20261231000001`). | Database rules: no read rule for the signed-out role on any table. **See Finding 1: a visitor can probably make themselves a signed-in account.** |

#### 2. Database access rules by table

All 50 tables have rules switched on. None has rules off. "Any signed-in" includes a surveyor and includes a person who has been switched off (see Finding 3). The master key (service role) can do everything everywhere and is left out.

| Table | Who may read | Who may write | Notes |
|---|---|---|---|
| `customers`, `enquiries`, `payments`, `quotations`, `quotation_sections`, `survey_rooms`, `photos` | Any signed-in | **Any signed-in: add, change, delete** | FLAG. One "full access" rule each. |
| `surveys` | Any signed-in | **Any signed-in: add, change, delete** | FLAG. Four overlapping rules; the "full access" one makes the others redundant. |
| `survey_reports`, `report_templates`, `costing_section_adjustments`, `survey_subcontractor_costs` | Any signed-in | **Any signed-in: add, change, delete** | FLAG. Includes internal contractor costs. |
| `survey_costing_lines`, `survey_customer_summary`, `survey_overheads`, `survey_images`, `survey_caf1`, `survey_damp_report`, `survey_damp_wall_readings`, `survey_condensation_report`, `survey_condensation_rooms`, `survey_timber_report`, `survey_timber_rooms`, `survey_woodworm_report` | Any signed-in | **Any signed-in: add, change, delete** | FLAG, but all hold nothing. |
| `quotation_views` | Any signed-in | **Any signed-in: all. Signed-out: add** | FLAG: writable without signing in. |
| `report_views` | Active admin or office | **Anyone, signed in or not: add** | FLAG: writable without signing in. The app's own view route uses the master key, so this rule appears unused. |
| `company_profile` | Any signed-in | **Any signed-in: change**. No add or delete. | FLAG. The route says admin only. |
| `enquiry_activity` | Any signed-in | **Any signed-in: add**. No change or delete. | FLAG (add only). |
| `user_profiles` | Any signed-in (names, emails, phones, roles of all staff) | Admin: add, change, delete. **Each person: change their own row, any column** | FLAG. See Finding 2. "Admins can update any profile" is granted to everyone but its condition needs an admin. |
| `survey_bookings` | Any signed-in | Office or admin: add, change, delete. Surveyor: change own bookings. | Office or admin test ignores the active flag. |
| `availability_blocks`, `on_hold_message_templates` | Any signed-in | Office or admin | |
| `surveyor_availability`, `notification_preferences` | Any signed-in | Admin | |
| `survey_installer_info` | Any signed-in | Admin or surveyor: add, change. Nobody: delete. | Office cannot write. |
| `notifications` | Own only | Office or admin: add. Each person: change own. | |
| `communication_log` | Office or admin | Office or admin: add. No change or delete. | |
| `pricing_config`, `materials_catalog`, `costing_line_templates`, `costing_sections` | Any signed-in | Active admin | Changes logged by trigger. |
| `pricing_smoke_baselines` | Active admin | Active admin | |
| `pricing_change_log` | Active admin | Nobody (trigger only) | |
| `quotation_acceptances` | In practice nobody | Nobody | The read rule compares the profile id with the sign-in id, which are different numbers, so it never matches. Only the master key reads it today, so nothing breaks. |
| `platform_settings`, `client_errors`, `company_locations`, `job_task_state`, `quote_reminders`, `survey_documents` | Nobody | Nobody | Rules on, no rule written: master key only. Reached only through routes. |

No table is readable without signing in.

#### 3. File stores

| Store | Public? | What it holds | Who may write |
|---|---|---|---|
| `survey-photos` | **Yes.** Anyone with a file's address can open it, no sign-in. 152 files. Images only, 10 MB limit. | Survey photos, sketch plans, under `<survey id>/<step>/<photo id>`. Photos of customers' homes. | Any signed-in person may upload and overwrite. Active admin or surveyor may delete. |
| `company-assets` | **Yes.** 7 files. Images only, 5 MB limit. | Company logo and similar. | Any signed-in person may upload and overwrite (the logo route says admin only). Active admin may delete. |

Listing the stores without signing in was closed by migration `20261231000001_close_anon_read.sql`. Addresses contain long random ids, so they cannot be guessed, but anyone who is sent a photo address (in a report, an email, the phone app: `mobile/lib/repo.ts:198`) can open it for ever.

#### 4. Findings

**Real exposures**

1. **A stranger can probably create their own signed-in account and then read and change nearly everything.** The sign-in service is running with sign-up open (`GOTRUE_DISABLE_SIGNUP=false`), phone sign-up on (`ENABLE_PHONE_SIGNUP=true`) and phone numbers confirmed automatically (`GOTRUE_SMS_AUTOCONFIRM=true`). The public key needed to call it ships in the website and the phone app. A stranger who signs up with any phone number and a password would be confirmed at once and count as "signed-in". With that they could read, change and delete all customers, jobs, quotes, payments, surveys and reports, change company details and upload over photos and the logo (every FLAG row in section 2). Email sign-up is also open, but needs a confirmation email the service cannot send, which blocks it by accident. Sureness: the settings and rules are read directly; that the sign-in service hands out a session in this setup is how it normally behaves, not tested. Of 11 accounts, one has no staff profile and one is unconfirmed; I did not look at which. **FIXED IN PART 2 January 2027 (D64):** a signed-in account with no active staff profile now gets nothing from any table or file store (restrictive rule "Active staff only", migration `20270102000001`) and is refused by the routes that used to need only a sign-in. Sign-up itself is set closed in Coolify (`DISABLE_SIGNUP=true`, phone sign-up and phone auto-confirm off) but the running sign-in service still has it open: Coolify's restart of the Supabase service failed while pulling an image, so the setting waits for the next successful restart. Until then a stranger can still create an account; it can read and do nothing.
2. **Any member of staff can make themselves an admin.** Rule `user_profiles: Users can update own profile` only checks the row is theirs, and the signed-in role may change every column, including `role`, `is_active` and `is_surveyor`. No trigger stops it (the only trigger sets the updated time). A surveyor or office person could set their own role to admin by one direct call and then pass every admin check, including prices and team. Sureness: high (rule, column rights and trigger all read), not tested. **FIXED 2 January 2027 (D64):** trigger `protect_user_profile_columns` lets a person who is not an active admin change only their own display name, phone and must-change-password flag; the admin rules on `user_profiles` now need an active admin. Tested in a rolled-back transaction as a surveyor (refused) and as an admin (allowed).
3. **Switching someone off does not lock them out.** `api/admin/team/route.ts:196` only sets `is_active` to false; the sign-in account stays valid. The browser signs them out (`context/AuthContext.tsx:121-125`), but their sign-in still works directly on every "any signed-in" table, and `is_admin()`, `is_office_or_admin()` and `get_user_role()` ignore the active flag (only `is_pricing_admin()` checks it). These routes also skip the flag: `api/admin/team/route.ts:38`, `api/settings/company/route.ts:65`, `.../logo/route.ts:27`, `.../locations/route.ts:45`, `api/settings/notifications/route.ts:53`, `.../test-email/route.ts:36`, `api/payments/send-link/route.ts:34`, `api/payments/[paymentId]/mark-paid/route.ts:37`, `.../send-confirmation/route.ts:36`, `api/quotations/[id]/send/route.ts:48`, `api/reports/[id]/send/route.ts:51`, `api/surveys/[id]/approve-and-send/route.ts:48`, `.../quotation/route.ts:41`, `.../photos-zip/route.ts:42`, `api/enquiries/[id]/notify-on-hold/route.ts:46`. By Finding 2 they could also switch themselves back on. Sureness: high, not tested. **FIXED 2 January 2027 (D64):** `is_admin()`, `is_office_or_admin()` and `get_user_role()` now need an active profile; the restrictive rule gives a switched-off person nothing; the fifteen routes listed here now test the active flag; switching a person off in Team now also blocks their sign-in in the sign-in service (and switching back on lifts it); the three accounts already switched off were blocked. Tested in a rolled-back transaction as a switched-off admin (reads own profile row only, changes nothing). The Team switch-off itself is not tested on the live platform.
4. **A surveyor's limits on the web are screen only.** Directly, a surveyor can read and change every customer, job, payment, quote, report and the internal contractor costs (section 2 FLAG rows). Through the app they already see all surveys (`supabase-data.ts:1297`) and can open costing, quote and report pages by address. Sureness: high.
5. **Survey photos are open to anyone with the address**, with no expiry (section 3). Known and left open in migration `20261231000001` as a separate build item.

**Abilities nothing enforces, or route differs from screen**

6. `POST /api/bookings/notify` (`route.ts:48-67`, `:120`) needs only a sign-in. Any signed-in person, including a surveyor, can make the system email a real customer a booking confirmation, change or cancellation notice for any booking id. No role check, no repeat guard seen.
7. `POST /api/notifications/trigger` (`route.ts:103`) needs only a sign-in: anyone signed in can raise staff notices, including "job created" with a name and email of their choosing (`:191-196`).
8. `POST /api/generate-report` (`:24`), `/api/polish-observation` (`:23`), `/api/transcribe` (`:18`) need only a sign-in, no role or active check. Each spends money with the language or speech service.
9. `POST /api/surveys/[id]/documents` (`:20`) lets any active surveyor start the automatic quote and report drafting for any survey id, not just their own.
10. `GET /api/quotation-pdf/[quotationId]` (`:51`) gives any signed-in person any quote's PDF with prices.
11. Company details: route says admin (`api/settings/company/route.ts:65`), database rule says any signed-in person may change them. Same gap for the logo file (section 3).
12. Working hours: screen lets office edit (`admin/availability/page.tsx:284`), database allows admin only. Office saves should fail. Not tested.
13. Workload page: `admin/layout.tsx:7` opens it to all roles, the menu hides it from surveyors (`components/layout.tsx:45`). A surveyor can open it by address.
14. `isSurveyor` in the app means the "is a surveyor" tick box, not the role (`AuthContext.tsx:170`), so an admin with the box ticked is treated as both. Screens using `isSurveyor` (calendar, installer info, surveys list) and the database using the role can disagree for an office person with the box ticked: the installer info screen lets them edit, the database rule refuses.
15. `quotation_acceptances` read rule can never match (section 2). Harmless today.
16. Script misreads to correct in the register: `GET/POST /api/settings/notifications` is admin only by sign-in (`route.ts:42-53`, `:90`, `:155`), not "a shared secret". `GET /api/mobile/jobs` is any active profile, own surveys unless admin, not "role: admin". `POST /api/client-error` is deliberately open, rate limited.

**Migrations against live**

17. **Live but in no migration: none.** All 175 live rules on the app's tables appear in the migration files.
18. **In migrations but not live (49):**
    - Tables that no longer exist: `base_rates`, `defects`, `markup_config`, `moisture_readings`, `pricing_items`, `project_costing`, `surveyors`, `work_sections` (`00000000000000_initial_schema.sql:887-915`); `customer_details`, `projects`, `surveyors` (`supabase/setup-authentication.sql:23-156`, a loose file outside the migrations folder).
    - Replaced on purpose by the admin-only price rules: the "Authenticated insert/update/delete" rules on `costing_line_templates`, `costing_sections`, `pricing_config` and `materials_catalog: Authenticated users full access` (`initial_schema.sql:892`, `:927-950`).
    - Removed on purpose by `20261231000001_close_anon_read.sql`: `quotations: Public read quotations by share token`, `quotation_sections: Public read quotation sections`, `payments: Public read payments by token`, and the two "Public read access" file rules.
    - The other eight file-store rules are live (checked directly); the live read simply did not cover the file-store area.
19. The migrations never switch sign-up off; that lives in the sign-in service's settings, outside the repository (Finding 1).

**Could not tell**

- Whether the sign-in service really issues a session for a phone sign-up here (Finding 1): not tested by instruction.
- Whether a report's link token exists before the report is published.
- Code more than three calls below a route handler was not followed by the script; I read the caller checks of every route but not every downstream helper.

## States and moves

AS-IS, read from the code and the live database on 2 January 2027. Nothing here is a recommendation. Paths are from the repository root; `src/` means `survey-system/src/`.

Every table below is **read, not tested**: the allowed values were confirmed against the live database checks and lists, and live row counts are quoted where they bear on a move, but no move was exercised.

The database enforces only the list of allowed values for each column. No database rule or trigger restricts which value may follow which; every "from, to" rule lives in application code. The one stage trigger, `update_enquiry_status_changed_at`, only stamps `status_changed_at` when a job's stage changes.

### Job (`enquiries.status`)

The live list allows 16 values. The code uses 9: `new`, `awaiting_payment`, `booked`, `survey_complete` (shown as "Surveyed"), `sent`, `won`, `closed` (shown as "Handed over"), `on_hold`, `lost`. Live rows: Surveyed 25, Booked 11, New 2, Lost 1.

Two different rules apply.

**Manual moves have no rule.** `updateEnquiryStatus()` (src/lib/supabase-data.ts:800) writes whatever stage it is given.

**Automatic moves use the forward-only rule**, `shouldAutoTransition()` (src/lib/supabase-data.ts:913), with the order at src/lib/supabase-data.ts:891: new 0, awaiting_payment 1, booked 2, survey_complete 3, sent 4, lost 4, won 5, closed 6. It allows exactly this:
- A job at Lost or Handed over is never moved.
- A job On hold is always moved, to whatever the target is.
- Otherwise the target's number must be higher than the current one. Equal is refused, so Sent to Lost is refused (4 is not higher than 4).
- A stage not in the order (`on_hold` as a target, or any of the seven old values) counts as -1. A job sitting on an old value can be moved to any listed stage; nothing is ever moved to one automatically.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | New | Office saves a new job (src/lib/supabase-data.ts:720) | Screen only: the pipeline pages are limited to admin and office (src/app/enquiries/layout.tsx:9). Database lets any signed-in user write. | Job number given; customer linked or created |
| Any of the 9 | Any other of the 9 except On hold and Lost | Dragging a card to a column on the board, or the phone "move" control, then "Move to <stage>" (src/app/enquiries/page.tsx:1543, 1567, 1666) | Admin, office. Screen only; NOT ENFORCED by route or database (`enquiries` policy is "authenticated: true") | History line "Status changed from X to Y". Entering Won stamps `won_at`; leaving Won for anything but Handed over clears it; leaving On hold clears the hold reason (src/lib/supabase-data.ts:830-846). Moving to Won opens the soft Contractor Foreman reference prompt (src/app/enquiries/page.tsx:1586) |
| Any of the 9 | Any other of the 9 except On hold and Lost | The stage drop-down in the job drawer, then "Move to <stage>" (src/components/EnquiryDrawer.tsx:1160, 1186) | Admin, office. Screen only | Same as the row above |
| Any | On hold | Board drag or drawer drop-down, then the on-hold box with a reason (src/app/enquiries/page.tsx:1508, 1607) | Admin, office. Screen only | Hold reason and note saved; history line. A customer "on hold" email is a separate route (src/app/api/enquiries/[id]/notify-on-hold/route.ts); when it is called was not traced |
| Any | Lost | Board drag or drawer drop-down, then the lost box with a reason (src/app/enquiries/page.tsx:1635) | Admin, office. Screen only | Loss reason saved; history line; `won_at` cleared if set |
| New | Awaiting payment | "Convert & Book" in the drawer with a survey fee (src/components/EnquiryDrawer.tsx:1522-1524) | Admin, office. Screen only | Survey created (Draft), booking created (Provisional), survey-fee payment created (Pending); history line. Only runs if the job is at New |
| New | Booked | "Convert & Book" with "No survey fee" (src/components/EnquiryDrawer.tsx:1523) | Admin, office. Screen only | Survey created, booking created (Scheduled), no payment; surveyor notified; history line |
| Awaiting payment | Booked | Survey fee marked paid in the drawer (src/components/EnquiryDrawer.tsx:1567-1568) | Admin, office. Screen only | History line; booking confirmation email to the customer (src/components/EnquiryDrawer.tsx:1577) |
| Awaiting payment or New | Booked | Survey fee marked paid from the Calendar, Today or the job page, all through one route (src/app/api/payments/[paymentId]/mark-paid/route.ts:113) | Admin, office. Route check (same file, line 30) | Booking confirmation email. **No history line is written on this path** |
| Awaiting payment | New | Timed job, daily at 09:00 (Coolify scheduled task, read 2 January 2027), when the fee's expiry date has passed and the booking is still Provisional (src/app/api/cron/release-unpaid-bookings/route.ts:101) | Timed job; secret checked in the route (line 19) | Payment Cancelled, booking Cancelled, surveyor gets a bell notice. **No history line** |
| New, Awaiting payment, Booked, On hold, or an old value | Surveyed | Surveyor presses "Complete Survey" in the web wizard; the move is queued on the device and sent when online (src/lib/offline/local-data.ts:451, src/lib/offline/sync-engine.ts:442). Forward-only rule | Any signed-in staff member who can open the wizard. NOT ENFORCED beyond sign-in | History line with no user recorded; "survey completed" notice; draft quote and report started if the setting is on |
| Same as above | Surveyed | Surveyor submits from the phone app (src/lib/mobile-surveys.ts:606). Forward-only rule. A repeat submit does not pull an On hold job forward (line 605) | Admin, or the surveyor the survey is assigned to. Route check (src/lib/mobile-auth.ts:50, 55; src/lib/mobile-surveys.ts:160) | Same as above |
| New, Awaiting payment, Booked, Surveyed, On hold, or an old value | Sent | "Review and send" on the job, or "Approve & Send" in the drawer: both call one route, which carries its own copy of the forward-only rule (src/app/api/surveys/[id]/approve-and-send/route.ts:292-304) | Admin, office. Route check (same file, line 48) | Report and quote emailed in one message; report `sent_at` stamped; quote Draft to Sent; history line |
| Surveyed | Sent | "Mark all as sent" on Today, for jobs whose quote already went out and is unanswered (src/app/api/today/mark-sent/route.ts:50; rule in src/lib/today-rules.ts:79) | Admin, office. Route check (line 15) | History line "stage corrected from Today". Sends nothing |
| New, Awaiting payment, Booked, Surveyed, Sent, On hold, or an old value | Won | Customer presses Accept on the quote link (src/app/api/q/[token]/respond/route.ts:301, 470-484). Forward-only rule | Customer with the link. Route checks the link, that the quote is Sent or Viewed, in date and unanswered (lines 127-179) | `won_at` stamped; deposit payment created (Pending); office notified; acceptance email; history line with no user |
| New, Awaiting payment, Booked, Surveyed, On hold, or an old value | Lost | Customer presses Decline on the quote link (src/app/api/q/[token]/respond/route.ts:412). Forward-only rule | Customer with the link. Route check | Office notified; decline email; history line. **Refused when the job is at Sent or Won** (see Findings) |
| Won | Handed over | "Mark as handed over" in the drawer or on the handover pack (src/components/EnquiryDrawer.tsx:3577; src/app/survey/[projectId]/handover/page.tsx:349; both call `markEnquiryClosed`, src/lib/supabase-data.ts:1005) | Drawer: admin, office, screen only. Handover page: no role check found on the page; NOT ENFORCED | History line. Refuses unless the job is at Won, but only logs the refusal to the console (src/lib/supabase-data.ts:1018) |
| Handed over, Lost | any | Automatic moves never leave these. Manual moves can (first three rows) | as those rows | as those rows |
| n/a | `assigned`, `surveyed`, `quoted`, `accepted`, `declined`, `completed`, `handed_over` | Nothing sets this. Left in the live list from the first schema; `handed_over` has a label (src/lib/status-labels.ts:23) and the job page reads old values as their modern equivalents (src/lib/job-page-rules.ts:73-79). No live job holds any of them | n/a | n/a |

Separate from the stage: marking a deposit paid stamps `won_at` and does not move the stage (src/app/api/payments/[paymentId]/mark-paid/route.ts:141; src/components/EnquiryDrawer.tsx:1557).

### Booking (`survey_bookings.status`)

Live check allows `provisional`, `scheduled`, `completed`, `cancelled`, `no_show`; the column default is `scheduled`. Live rows: Scheduled 37, Cancelled 3.

`validateStatusTransition()` (src/lib/calendar-types.ts:23, table at line 14) allows exactly:
- Provisional to Scheduled or Cancelled.
- Scheduled to Completed, No show or Cancelled.
- Completed, No show and Cancelled to nothing.
- A move to the same status is refused.

Only `updateBooking()` and `cancelBooking()` call it (src/lib/calendar-data.ts:580, 626). The other writers filter on "still provisional" instead, which gives the same result for the moves they make.

Who may change a booking is a database rule: office and admin any booking, a surveyor only their own (live policies on `survey_bookings`).

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Provisional | "Convert & Book" with a fee (src/components/EnquiryDrawer.tsx:1501; insert at src/lib/calendar-data.ts:520) | Admin, office. Database rule | Survey-fee payment created; surveyor is not told yet (src/lib/calendar-data.ts:534) |
| (none) | Scheduled | "Convert & Book" with "No survey fee"; also the default when a booking is created with no status | Admin, office. Database rule | Surveyor notified |
| Provisional | Scheduled | Survey fee marked paid: Calendar, Today, job page (src/app/api/payments/[paymentId]/mark-paid/route.ts:92) | Admin, office. Route check | Booking confirmation email to the customer; job to Booked |
| Provisional | Scheduled | Survey fee marked paid in the drawer (src/lib/payment-data.ts:296) | Admin, office. Database rule | Confirmation email sent by the drawer afterwards |
| Provisional | Scheduled | "Confirm Booking" on the calendar (src/app/calendar/page.tsx:1303, through `updateBooking`) | Admin, office. Screen and database rule | Surveyor notified. **The payment stays Pending and the job stays at Awaiting payment** |
| Provisional | Cancelled | Timed job when the fee expires (src/app/api/cron/release-unpaid-bookings/route.ts:75) | Timed job; secret checked | Payment Cancelled; job back to New; surveyor bell notice |
| Provisional or Scheduled | Cancelled | "Cancel booking" on the calendar (src/app/calendar/page.tsx:378; src/lib/calendar-data.ts:633) | Admin, office (button shown to them only). Database rule | Surveyor notified; cancellation email attempted (src/app/calendar/page.tsx:381). Payment and job are not touched |
| Provisional | Cancelled | `cancelPayment()` (src/lib/payment-data.ts:279). Nothing calls this function | n/a | n/a |
| Scheduled | Completed | "Mark Completed" on the calendar (office, src/app/calendar/page.tsx:1389); "Completed" or the tick on the surveyor's schedule (lines 1074, 822) | Office and admin any; surveyor own. Database rule | Surveyor notified of the change. Survey and job are not touched |
| Scheduled | No show | "No Show" on the calendar (src/app/calendar/page.tsx:1407, 1090) | Office and admin any; surveyor own. Database rule | Surveyor notified. Job is not touched |
| Completed, No show, Cancelled | any | Nothing; the code refuses | n/a | n/a |

Nothing moves a booking to Completed when its survey is submitted. Live: 24 bookings are still Scheduled on jobs at Surveyed, 1 on a Lost job, and none is Completed.

### Payment (`payments.status`)

Live check allows `pending`, `paid`, `refunded`, `cancelled`, `failed`. Live rows: Paid 8, Cancelled 3, Pending 1. No money moves through the product; "paid" is recorded by hand.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Pending (survey fee) | "Convert & Book" with a fee (src/lib/payment-data.ts:167) | Admin, office. Screen only; database lets any signed-in user write | Expiry date set from the price book's expiry days |
| (none) | Pending (deposit) | Customer accepts the quote, if it has a deposit amount (src/app/api/q/[token]/respond/route.ts:308) | Customer with the link. Route check | none |
| Pending | Paid | "Mark as Paid" on the calendar, "Mark fee paid" or "Mark deposit paid" on the job page, and Today: one route (src/app/api/payments/[paymentId]/mark-paid/route.ts:71). Refuses unless Pending (line 63) | Admin, office. Route check | Method, who and when stamped. Fee: booking to Scheduled, job to Booked, confirmation email. Deposit: `won_at` stamped on the job |
| **Any** | Paid | Mark paid in the job drawer (src/components/EnquiryDrawer.tsx:1546; src/lib/payment-data.ts:227). Does not check the current status | Admin, office. Screen only; NOT ENFORCED by route or database | Same stamps. Fee: booking to Scheduled if still Provisional, job to Booked if at Awaiting payment, confirmation email. Deposit: `won_at` stamped only if the job is already at Won |
| Pending (survey fee) | Cancelled | Timed job when `expires_at` has passed (src/app/api/cron/release-unpaid-bookings/route.ts:55) | Timed job; secret checked | Booking Cancelled; job back to New |
| Pending | Cancelled | `cancelPayment()` (src/lib/payment-data.ts:267). Nothing calls this function | n/a | n/a |
| n/a | Refunded | Nothing sets this | n/a | n/a |
| n/a | Failed | Nothing sets this | n/a | n/a |
| Paid, Cancelled | any | Nothing, except the drawer row above, which would overwrite either | n/a | n/a |

### Quote (`quotations.status`)

Live check allows `draft`, `sent`, `viewed`, `accepted`, `declined`, `expired`, `superseded`. Live rows: Draft 38, Viewed 7, Sent 4, Accepted 4.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Draft | Office generates a quote from the costing (src/app/api/surveys/[id]/quotation/route.ts:101), or automatic drafting after a survey is submitted (src/lib/auto-documents.ts:131); both insert at src/lib/quotation-create.ts:127 | Route: admin, office (route check). Automatic: runs as the system | New version number; quote number and valid-until date set by the database trigger `set_quotation_defaults`. Earlier versions keep their status |
| Draft | Draft (repriced) | "Update quote" on Review and send (src/app/api/jobs/[id]/update-quote/route.ts), or automatic re-drafting (src/lib/auto-documents.ts:139). Database function `replace_draft_quotation` refuses unless Draft and never sent | Admin, office. Route check, plus the database function's own guard | Totals and lines replaced |
| Draft | Sent | "Send" on the quote page (src/app/api/quotations/[id]/send/route.ts:217) | Admin, office. Route check (line 48) | Quote link emailed; `sent_at` stamped; message logged; office notified. Passes the duplicate-send guard. **The job's stage is not moved** |
| Draft | Sent | "Review and send", or "Approve & Send" in the drawer (src/app/api/surveys/[id]/approve-and-send/route.ts:279) | Admin, office. Route check | One email with report and quote links; report `sent_at` stamped; job to Sent |
| Sent | Viewed | Customer opens the quote link (src/app/api/q/[token]/view/route.ts:67-69) | Anyone with the link; no other check | View row added; view count and first/last viewed stamped; office bell notice on the first view. A Draft quote opened by link records the view and stays Draft |
| Sent or Viewed | Accepted | Customer types their name, ticks the consents and presses Accept (src/app/api/q/[token]/respond/route.ts:286). Refused if already answered, past valid-until, Draft, or any other status (lines 127-179) | Customer with the link. Route check | Acceptance record with signature, network address and device; `accepted_at`; deposit payment Pending; job to Won if the forward-only rule allows; office notified; email |
| Sent or Viewed | Declined | Customer presses Decline (src/app/api/q/[token]/respond/route.ts:400) | Customer with the link. Route check | Decline record; `declined_at`; job to Lost if the rule allows; office notified; email |
| Sent or Viewed | same, later date | "Extend quote" on Today (src/app/api/quotations/[id]/extend/route.ts:47). Moves valid-until; status unchanged | Admin, office. Route check | none |
| n/a | Expired | Nothing sets this. A quote past its date keeps Sent or Viewed and the link refuses an answer by date (src/app/api/q/[token]/respond/route.ts:148). One screen rule reads the value (src/lib/job-review-rules.ts:113). Live: all 11 Sent or Viewed quotes are past their date | n/a | n/a |
| n/a | Superseded | Nothing sets this. A new version leaves older ones as they were. Read in the same place as Expired | n/a | n/a |
| Accepted, Declined | any | Nothing | n/a | n/a |

The legacy function `survey-system/supabase/functions/send-quotation/index.ts` also sets Sent; the project marks that folder as dead code.

### Report (`survey_reports.status`)

Live check allows `draft`, `generated`, `reviewed`, `finalised`, `published`; the column default is `draft`. Live rows: Published 23, Generated 2. Whether a report has been sent is the date `sent_at`, not a state.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Generated | First generation in the report editor (src/app/survey/[projectId]/report/page.tsx:248), or automatic drafting after submit (src/lib/auto-documents.ts:172); insert at src/lib/report-generator.ts:2177 | Editor: any signed-in staff; no role check on the page and the database lets any signed-in user write; NOT ENFORCED. Automatic: the system | Sections built from the survey at that moment |
| Generated | Reviewed | "Mark as Reviewed" in the editor (src/app/survey/[projectId]/report/page.tsx:614; src/lib/report-data.ts:257) | NOT ENFORCED (as above) | Status only. `updateReportStatus` accepts any status from any status; only the buttons shown limit it |
| Reviewed | Finalised | "Finalise Report", then confirm (src/app/survey/[projectId]/report/page.tsx:624, 1117) | NOT ENFORCED | `finalised_at` stamped; sections lock in the editor |
| Finalised | Published | "Publish Report" (src/lib/report-publish.ts:48). Refuses unless Finalised or Published (line 65) | NOT ENFORCED | New link token, `published_at`, office notice. Publishing again issues a new token |
| Generated, Reviewed or Finalised | Published | "Review and send", first step (src/app/api/jobs/[id]/approve-report/route.ts:39). Skips Reviewed and Finalised. Refused while the review has blocking issues (line 12) | Admin, office. Route check (src/lib/job-review-route.ts:20) | `reviewed_by`, `finalised_at`, `published_at` stamped together; an existing link is kept; office notified |
| Published | Finalised | "Unpublish", then confirm (src/lib/report-publish.ts:108). Does not check the current status | NOT ENFORCED | Link token and `published_at` cleared, so a link already emailed stops working |
| Any | Generated | "Regenerate" in the editor (src/app/survey/[projectId]/report/page.tsx:278), or "rebuild report" through the documents route (src/lib/auto-documents.ts:184, refused once the report has been sent); update at src/lib/report-generator.ts:2155 | Editor: NOT ENFORCED. Route: admin, office (src/app/api/surveys/[id]/documents/route.ts:26) | Sections rebuilt in the same row; `reviewed_by` and `finalised_at` cleared; link token and send history kept; manual edits lost. Whether the editor's Regenerate refuses a sent report: could not tell, that function was not read |
| n/a | Draft | Nothing sets this (column default only; every insert writes Generated) | n/a | n/a |

Sending the report (src/app/api/reports/[id]/send/route.ts:102; approve-and-send, line 122) needs Published and a link token, stamps `sent_at`, and changes no status.

### Survey (`surveys.status`)

Live list allows `draft`, `in_progress`, `pending_review`, `completed`, `archived`. Live rows: Completed 24, Draft 13. The phone app holds no survey status of its own: `mobile/lib/sync.ts:278` sets a local "submitted" flag after the server accepts the submit, and `mobile/lib/repo.ts` only queues the submit (line 344).

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Draft | "Convert & Book" creates the survey (src/lib/supabase-data.ts:1441) | Admin, office. Screen only | Project number given (row count plus one) |
| Draft | Completed | "Complete Survey" in the web wizard (src/app/survey/[projectId]/wizard/page.tsx:646, 267), sent when online; the write is at src/lib/survey-wizard-data.ts:157 | Any signed-in staff who can open the wizard; NOT ENFORCED. The wizard is read-only for app surveys | `survey_completed` flag set; job to Surveyed; notice; drafting started |
| Draft | Completed | Submit from the phone app (mobile/lib/sync.ts:265 to src/lib/mobile-surveys.ts:585). Refused if the capture has blocking checks (line 574) or was not saved from the app (line 570) | Admin or the assigned surveyor. Route check | `survey_completed` and the marker inside `survey_data` set; rooms synced; notice; job to Surveyed; drafting started |
| Completed | Draft | Nothing sets this | n/a | n/a |
| n/a | In progress | Nothing sets this | n/a | n/a |
| n/a | Pending review | Nothing sets this | n/a | n/a |
| n/a | Archived | Nothing sets this. The dashboard counts it with Completed (src/components/dashboard/DashboardHome.tsx:160) | n/a | n/a |

"Submitted" is held twice on the row, and the two can disagree. Each wizard save writes `survey_completed` from the wizard's own flag (src/lib/survey-wizard-data.ts:151) but only ever raises the status. Two older functions write `survey_completed` without touching the status (src/lib/supabase-data.ts:1845, 2072); whether anything still calls them was not checked. Live: 2 surveys are Draft with `survey_completed` true.

### Draft documents run (`survey_documents.status`)

Live check allows `running`, `ready`, `failed`. Live rows: 0, so no run has happened on the live system. One row per survey, used as a lock.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none), Ready, Failed, or a Running row older than the stale limit | Running | A survey is submitted and `auto_documents_enabled` is on (src/lib/mobile-surveys.ts:610; web, src/lib/offline/sync-engine.ts:447 to src/app/api/surveys/[id]/documents/route.ts:34); or the office presses try again or rebuild on Review and send (same route, line 26). Claim at src/lib/auto-documents.ts:80-97 | Automatic: any active staff member's submit (route check, line 20). Manual: admin, office (route check, line 26) | `started_at` stamped; error cleared. A second caller gets "running" and does nothing |
| Running | Ready | The draft quote and the report both exist (src/lib/auto-documents.ts:113) | The system | Quote id, report id and input hash recorded |
| Running | Failed | The costing or the report writing threw (src/lib/auto-documents.ts:108) | The system | Plain-words error saved for the screen |
| Ready | Ready (no change) | Asked again with the same survey inputs (src/lib/auto-documents.ts:157) | as above | nothing |

`not_submitted` is an answer the function returns, never stored (src/lib/auto-documents.ts:150). The database would refuse it.

### Message log (`communication_log.status`)

Live check allows `sent`, `failed`, `pending`, `delivered`, `bounced`, `logged`. Live rows: Sent 49. Rows are written once and never updated.

| From | To | What moves it | Who may | What else happens |
| --- | --- | --- | --- | --- |
| (none) | Sent | Any email the platform sends, when the provider accepts it (src/lib/email-service.ts:168) | The system, on behalf of whoever triggered the send | Provider message id saved |
| (none) | Failed | The provider refuses or the send throws (src/lib/email-service.ts:163, 184) | The system | Error text saved |
| n/a | Pending | Nothing sets this | n/a | n/a |
| n/a | Delivered | Nothing sets this (no delivery feedback from the provider is read) | n/a | n/a |
| n/a | Bounced | Nothing sets this | n/a | n/a |
| n/a | Logged | Nothing sets this. AGENTS.md says manual phone, WhatsApp and in-person entries use it, but no code under `src/` inserts one; logged calls go to the job history instead (src/components/EnquiryDrawer.tsx:1401) | n/a | n/a |

### Other records with a state

No other table has a status column. Four hold a state in another form:

| Record | States | What moves it | Who may |
| --- | --- | --- | --- |
| Task snooze (`job_task_state`, 0 rows) | snoozed (a date), dismissed (a date), neither | "Not needed", snooze and restore on Today (src/app/api/today/state/route.ts) | Admin, office. Route check |
| Quote reminder (`quote_reminders`, 0 rows) | claimed (`sent_at` empty), sent | Timed job at 10:00 when `quote_chaser_enabled` is true, or "Send reminder" (src/lib/quote-chaser.ts:144, 199) | Timed job; or admin, office (route check) |
| Notification (`notifications.read`) | unread, read | Staff opening the bell | Not read in this pass |
| Installer notes (`survey_installer_info.completed`) | not complete, complete | Not read in this pass | Not read in this pass |

### Findings on states and moves

**(a) Moves the code allows that make no business sense**

1. The board and the drawer move a job from any stage to any stage, including backwards, with one confirmation. Nothing checks that a payment, survey, quote or acceptance exists. (src/app/enquiries/page.tsx:1543, 1567; src/components/EnquiryDrawer.tsx:1160; src/lib/supabase-data.ts:800)
2. Moving a job to Won by hand stamps the won date used in reporting with no accepted quote; moving it away clears the date. (src/lib/supabase-data.ts:841-845)
3. Moving a job back to New or Awaiting payment by hand leaves its survey, booking and payment as they were.
4. "Confirm Booking" turns a Provisional booking into Scheduled without the fee. The payment stays Pending and the job stays at Awaiting payment. When the fee later expires, the timed job cancels the payment, leaves the now-Scheduled booking alone, and does not move the job, which is left at Awaiting payment with no pending fee. (src/app/calendar/page.tsx:1303; src/app/api/cron/release-unpaid-bookings/route.ts:67-104)
5. Mark paid in the drawer does not check that the payment is Pending, so a Cancelled or already Paid payment can be marked Paid and its stamps overwritten. (src/lib/payment-data.ts:224-234)
6. Cancelling a booking on the calendar leaves its survey-fee payment Pending and the job at Awaiting payment or Booked. (src/lib/calendar-data.ts:609-645)
7. Report status can be set by any signed-in staff member, surveyors included: the report editor has no role check and the database policy is open. `updateReportStatus` accepts any status from any status. (src/lib/report-data.ts:257; live policy "Authenticated update survey_reports")
8. "Unpublish" clears the link token on a report that may already have been emailed, and "Publish Report" again issues a different token, so the emailed link stays dead. (src/lib/report-publish.ts:71, 104-111)
9. Sending a quote from the quote page moves the quote to Sent but not the job, which is why Today has "Mark all as sent". (src/app/api/quotations/[id]/send/route.ts:212-223; src/app/api/today/mark-sent/route.ts:1)

**(b) Moves the business needs that the code refuses or never makes**

1. A customer declining a quote leaves the job at Sent: Lost and Sent share the number 4 and the rule needs "higher". Decline only moves the job when it is at Surveyed or earlier, or On hold. (src/lib/supabase-data.ts:896-899, 922; src/app/api/q/[token]/respond/route.ts:470)
2. Nothing marks a booking Completed when its survey is submitted. (src/lib/mobile-surveys.ts:566-613 and src/lib/survey-wizard-data.ts:148-165 write no booking)
3. Nothing marks a quote Expired; 11 live quotes are past their date and read Sent or Viewed. (no writer; reader at src/lib/job-review-rules.ts:113)
4. Nothing marks an older quote version Superseded when a new one is made. (src/lib/quotation-create.ts:108-127)
5. A deposit marked paid never moves the job's stage; it only stamps `won_at`. The drawer stamps it only if the job is already at Won; the route stamps it whatever the stage. (src/components/EnquiryDrawer.tsx:1557; src/app/api/payments/[paymentId]/mark-paid/route.ts:139-142)
6. No refund or failed payment can be recorded. (no writer of `refunded` or `failed`)
7. A customer accepting should leave the job at Won, and the code does move it. Live data disagrees: 3 of the 4 Accepted quotes sit on jobs at Surveyed and 1 on a Lost job. Could not tell why; the rule would have allowed all of them from Surveyed. The move is fired without waiting and its failure is only logged. (src/app/api/q/[token]/respond/route.ts:301-302)
8. Two paths move the job with no history line: the mark-paid route (to Booked) and the timed release (back to New). (src/app/api/payments/[paymentId]/mark-paid/route.ts:111-115; src/app/api/cron/release-unpaid-bookings/route.ts:99-103)
9. "Mark as handed over" fails silently when the job is not at Won: the function logs to the console and returns, and the drawer then shows "Job handed over". (src/lib/supabase-data.ts:1018-1020; src/components/EnquiryDrawer.tsx:3577-3579)

**(c) Values the database allows that nothing sets, and values the code sets that the database would refuse**

Allowed by the database, set by nothing:
- Job: `assigned`, `surveyed`, `quoted`, `accepted`, `declined`, `completed`, `handed_over` (live list `enquiry_status`; the code's own list is src/types/database.types.ts:12).
- Survey: `in_progress`, `pending_review`, `archived` (src/types/database.types.ts:56).
- Payment: `refunded`, `failed` (src/types/database.types.ts:431).
- Quote: `expired`, `superseded`. The code's own type lists omit both (src/types/database.types.ts:274).
- Report: `draft` (column default only).
- Message log: `pending`, `delivered`, `bounced`, `logged` (src/lib/email-service.ts:60 allows only sent and failed).

Set by the code, refused by the database: none found.
- `not_submitted` (src/lib/auto-documents.ts:150) and `missing` (src/lib/job-review.ts:147) are screen answers, never stored.
- The stage labels and the job page mention `contacted` and `survey_booked` (src/lib/status-labels.ts:20-21; src/lib/job-page-rules.ts:74, 76). Neither is in the live list, so no row can hold them.

**(d) The same move made by more than one piece of code**

1. Payment to Paid: the route (src/app/api/payments/[paymentId]/mark-paid/route.ts:68-79) and the drawer's function (src/lib/payment-data.ts:224-234). They differ on the Pending check, the role check, the history line and when `won_at` is stamped.
2. Booking Provisional to Scheduled: three places (src/app/api/payments/[paymentId]/mark-paid/route.ts:92; src/lib/payment-data.ts:296; src/lib/calendar-data.ts:588 through "Confirm Booking").
3. Booking to Cancelled: three places (src/lib/calendar-data.ts:633; src/app/api/cron/release-unpaid-bookings/route.ts:75; src/lib/payment-data.ts:279, never called).
4. Payment to Cancelled: two places (src/app/api/cron/release-unpaid-bookings/route.ts:55; src/lib/payment-data.ts:267, never called).
5. Job stage writes: `updateEnquiryStatus` is described as the only writer (src/lib/supabase-data.ts:795-797), but five other places write the stage directly:
   - src/app/api/q/[token]/respond/route.ts:483
   - src/app/api/surveys/[id]/approve-and-send/route.ts:304
   - src/app/api/today/mark-sent/route.ts:50
   - src/app/api/payments/[paymentId]/mark-paid/route.ts:113
   - src/app/api/cron/release-unpaid-bookings/route.ts:101
6. The forward-only rule exists twice: the shared function (src/lib/supabase-data.ts:891-923) and a hand copy in approve-and-send (src/app/api/surveys/[id]/approve-and-send/route.ts:293-300).
7. Job to Booked on fee paid: the drawer (src/components/EnquiryDrawer.tsx:1568, from Awaiting payment only, with history) and the route (mark-paid/route.ts:113, from Awaiting payment or New, no history).
8. Job to Sent: approve-and-send (line 304) and Today's mark-sent (line 50).
9. Quote Draft to Sent: the quote send route (src/app/api/quotations/[id]/send/route.ts:217), approve-and-send (line 279), and the dead edge function.
10. Report to Published: the editor's publish (src/lib/report-publish.ts:74-80, needs Finalised, always a new token) and the approve-report route (src/app/api/jobs/[id]/approve-report/route.ts:37-47, from Generated onwards, keeps an existing token).
11. Survey to Completed: the web wizard save (src/lib/survey-wizard-data.ts:157) and the phone submit (src/lib/mobile-surveys.ts:585). Only the phone path runs the blocking checks.
12. Job to Handed over: `markEnquiryClosed` (needs Won) and the board or drawer move (needs nothing).

### State lists that are screen states, not records

| List | Values | What it is | File |
| --- | --- | --- | --- |
| Phase | sent, sending, saved | What the phone's final "check" screen shows after submit | mobile/components/check/Moment.tsx:12 |
| Stage | property, outside, rooms, whole | Which capture stage a failed check sends the surveyor back to | mobile/components/check/target.ts:4 |
| NodeState | todo, current, started, done | How one dot on the phone's timeline is drawn | mobile/components/ui/Timeline.tsx:10 |
| SessionStatus | loading, signed_out, signed_in, expired | The phone's sign-in state | mobile/lib/session.ts:15 |
| StageId | property, outside, rooms, whole, check | The five steps of a phone survey | mobile/lib/stages.ts:4 |
| StageState | todo, started, done | Progress of one phone survey step, worked out from the capture | mobile/lib/stages.ts:5 |
| TalkPhase | idle, recording, thinking, waiting, failed, empty | State of the phone's voice note control | mobile/lib/talk.tsx:18 |
| SyncState | synced, syncing, waiting, offline, attention, signed_out | The phone's sync pill | mobile/components/ui/SyncPill.tsx:8 |
| Photo status (phone) | waiting, uploading, uploaded, failed | Upload progress of one photo on the device | mobile/lib/types.ts:166 |
| Voice status (phone) | waiting, sending, failed, empty | Progress of one voice note on the device | mobile/lib/types.ts:187 |
| FollowUpState | overdue, today, upcoming, none | Colour of the follow-up date on a board card | survey-system/src/app/enquiries/page.tsx:156 |
| BadgeState | none, downloaded, unsynced | Offline badge on a survey card | survey-system/src/components/offline/OfflineReadyBadge.tsx:17 |
| RecordingState | idle, recording, processing, error | The web wizard's voice recorder | survey-system/src/components/wizard/AudioRecorder.tsx:89 |
| ConnState | online, offline | The web wizard's connection monitor | survey-system/src/lib/offline/connectivity.ts:10 |
| Outbox status (web) | pending, failed | One queued offline change in the browser | survey-system/src/lib/offline/db.ts:70 |
| FieldState | calculated, suggested, accepted, changed, answered, empty | Where a works field's value came from. Stored inside the capture, not a column | survey-system/src/lib/survey-core/works.ts:13 |
| DocumentsStatus | ready, running, failed, missing | What Review and send shows for the drafting run; "missing" means no row | survey-system/src/lib/job-review-rules.ts:5 |
| DocumentsState | ready, running, failed, missing | The same four, for Today's task rules | survey-system/src/lib/today-rules.ts:11 |
| Price preview status | working, ready, failed | Live preview on the price book | survey-system/src/components/prices/useLivePreview.ts:7 |
| Photo upload status (web) | uploading, compressing, complete, error | Upload progress in the web wizard | survey-system/src/types/survey-photo.types.ts:83 |
| InfestationStatus | active, historic, uncertain | A survey answer about woodworm, held inside the room data; not a workflow state. The unused table `survey_woodworm_report` has its own column defaulting to `none` | survey-system/src/types/survey-wizard.types.ts:595 |

### Fixed lists the running database holds that are not a record's states

Each is a list of allowed values the database enforces (live read, `live-values`). The states of jobs, surveys and staff roles are in the sections above.

| List | Values | What uses it |
| --- | --- | --- |
| `enquiry_status` | new, awaiting_payment, booked, survey_complete, sent, won, closed, lost, assigned, surveyed, quoted, accepted, declined, on_hold, completed, handed_over | The job's stage (table above). Seven of the sixteen are left from the first design and set by nothing |
| `project_status` | draft, in_progress, pending_review, completed, archived | The survey's status (table above) |
| `user_role` | admin, office, surveyor | Staff roles ("Who can do what") |
| `enquiry_priority` | low, medium, high, urgent | The priority on a job. Goes (D57) |
| `enquiry_activity_type` | status_change, assignment_change, note_added, call_logged, email_sent, survey_created, quotation_generated, quotation_sent, customer_notified, follow_up_set, priority_changed, on_hold_reason_set, created | The kind of each line in a job's history |
| `on_hold_reason` | awaiting_supplier, awaiting_customer_info, scheduling_conflict, specialist_assessment, customer_requested, other | The reason picked when a job is put on hold (R34) |
| `survey_type` | damp, timber, woodworm, condensation, structural, comprehensive, site_preparation | The kind of survey. Structural and comprehensive have no wizard, costing or report behind them; choosing one makes a survey that leads nowhere (`AGENTS.md`, Gotchas) |
| `cost_formula_type` | standard, ceiling_coverage, tiered_disposal, dpc_injection, digital_dpc, bag_and_cart, ancillary_refit, compound_material, fixed_price, per_room_fixed, skip_hire, whole_pack | How each priced line is worked out (price book) |
| `item_type` | MTL, LBR, SUB, OVR, TRA | The kind of cost on a Contractor Foreman export line |
| `uom_type` | m2, lm, each, hours, bags, pairs | The unit of a priced line |
| `defect_severity` | minor, moderate, significant, severe, critical | Held by the database; used by the unused early survey tables only |

The migration files also define each status list as a column check: `survey_reports.status`, `quotations.status`, `survey_bookings.status`, `communication_log.status`, `payments.status` and `survey_documents.status`. Three of those are narrower in the first migration than what is live, because later migrations widened them: `quotations.status` gained expired and superseded, `survey_bookings.status` gained provisional, `communication_log.status` gained logged. The tables above use the live lists.

## Checks before saving

Read, not tested: everything below comes from reading the code and the live database's structure; nothing was run, sent or clicked. File paths are under `survey-system/src/` unless they start with `mobile/` or `docs/`. The root user's schedule could not be read, so the times the three scheduled jobs run come from `docs/ARCHITECTURE.md` lines 266 to 268, not from the server.


| Where | What is checked | What the person is told |
| --- | --- | --- |
| New job form (`components/EnquiryDrawer.tsx:851-866`) | Customer name filled in | "Client name is required", plus "Please fix the highlighted field" or "Please fix the N highlighted fields" |
| New job form (`components/EnquiryDrawer.tsx:854-857`) | Email, if given, looks like an email | "Enter a valid email address, or leave blank" |
| New job form (`components/EnquiryDrawer.tsx:858`) | First line of site address filled in | "Site address is required" |
| New job form (`components/EnquiryDrawer.tsx:859-864`) | Postcode filled in and shaped like a UK postcode | "Postcode is required" or "Enter a valid UK postcode, e.g. NE1 4XD" |
| New job form, on save (`components/EnquiryDrawer.tsx:924-926`) | Anything the database refuses (see the database rows below) | The database's own error text, or "Failed to create job" |
| Job drawer, change stage (`components/EnquiryDrawer.tsx:1160-1198`) | Person confirms the move; no check on direction | Window "Move job?" with "Move "name" from X to Y?"; on failure "Failed to update status" |
| Pipeline board, drag a card (`app/enquiries/page.tsx:1527-1575`) | Person confirms the move; On hold needs a reason picked (`:1092`); no check on direction | On failure: "Failed to move "name" — reverted" |
| Job drawer, Book survey (`components/EnquiryDrawer.tsx:1446-1537`) | A slot is picked; the booking saves | If the booking fails after the survey is made: the error text, e.g. "Failed to create booking: (database text)" |
| Job drawer, Mark as handed over (`lib/supabase-data.ts:1006-1024`, `components/EnquiryDrawer.tsx:3566-3584`) | Job must be at Won | Nothing: fails silently. The drawer still says "Job handed over" |
| Job drawer, mark payment paid (`lib/payment-data.ts:211-248`) | None in the code; the database checks the method | "Failed to mark payment as paid" |
| Mark paid from Today, the job page, the calendar (`app/api/payments/[paymentId]/mark-paid/route.ts:44-65`) | Office or admin; method is one of five; payment exists and is still pending | "Forbidden — admin or office role required", "Invalid payment method", "Payment not found", "Payment is already paid" (or the status it holds) |
| Calendar, change a booking's status (`lib/calendar-types.ts:23-46`, `lib/calendar-data.ts:580`) | Only allowed moves (see R38) | "Booking is already (status)", "Cannot change status — (status) is a terminal status", or "Cannot transition from X to Y. Allowed transitions: ..." |
| Calendar, save or move a booking (`lib/calendar-data.ts:529,595`) | Database rules: end after start; no two live bookings for one surveyor at the same time | "Failed to create booking: (database text)" or "Failed to update booking: (database text)" |
| Availability, time off (`app/admin/availability/page.tsx:894`) | End date on or after start date | "End date must be on or after start date" |
| Review and send, load (`lib/job-review-rules.ts:84-128`) | Blocks sending: no customer email; survey not submitted; documents still being made or failed; quote already answered, run out or replaced; price changed since the quote was made; report still a draft | "There is no email address for this customer.", "The survey has not been submitted yet.", "The quote and report are still being prepared.", "The quote and report have not been prepared yet.", "The customer has already answered this quote.", "This quote has run out.", "This quote has been replaced by another one.", "The price has changed since this quote was made.", "The report is not finished yet." |
| Review and send, warnings only (`lib/job-review-rules.ts:139-157`, `lib/report-validation.ts:15-138`) | Survey changed since the report was written; missing front photo, rear photo, sketch plan, urgency, room photos, outside inspection, a room with a problem, proposal items, access limitations | "The survey has changed since this report was written." and "Worth adding before you send" with the list. Sending is not stopped |
| Review and send, Send (`app/api/jobs/[id]/approve-report/route.ts:12-57`) | No blocking issue; a report exists; report not changed mid-approval | The blocking messages joined together; "There is no report to send yet."; "The report changed while it was being approved. Try again." |
| Review and send, change a section's price (`app/api/jobs/[id]/price/route.ts:8-55`) | Adjustment between -5 and 50; quote still an unsent draft; section still exists; only optional work can be left out | "The adjustment must be between -5 and 50 percent.", "These documents have already been sent, so the quote cannot be changed.", "There is no quote to change yet.", "This quote is no longer a draft, so it cannot be changed.", "That part of the price is no longer there. Reload and try again.", "Only optional work can be left out.", "The change was not saved. Try again." |
| Full costing page, section adjustment box (`app/survey/[projectId]/costing/page.tsx:243-260,413-420`, `lib/pricing-data.ts:445-454`) | Only that it is a number; the database refuses outside -5 to 50 | Nothing: fails silently. The screen keeps showing the figure that was not saved |
| Send report and quote (`app/api/surveys/[id]/approve-and-send/route.ts:95-175`) | Survey exists; customer has an email; report is published; a quote exists; not already sent | "Survey not found", "No customer email found. Update the customer record first.", "Report must be published before sending. Generate and publish the report first.", "Quotation must be generated before sending. Create a quotation first.", "Customer documents have already been sent" |
| Send quote alone, send report alone (`app/api/quotations/[id]/send/route.ts:94-164`, `app/api/reports/[id]/send/route.ts:97-175`) | Same kind of checks; report must be published | "No customer email address found. Please update the customer record before sending.", "Report must be published before sending", "This quotation has already been sent", "This report has already been sent" |
| Send again, three screens (`components/EnquiryDrawer.tsx:2399`, `app/survey/[projectId]/quotation/[quotationId]/page.tsx:502`, `app/survey/[projectId]/report/page.tsx:920`) | The person must type RESEND | The send-again window; the button stays off until RESEND is typed |
| Save a quote from the costing page (`app/api/surveys/[id]/quotation/route.ts:79-96`) | Sections present; total above zero; subtotal plus travel plus VAT equals the total | "Missing required field: sections", "Quotation total must be greater than zero", "Total mismatch: subtotal + PSO + VAT = X, but totalInclVat = Y" |
| Extend quote (`app/api/quotations/[id]/extend/route.ts:16-55`) | It is the newest version; sent and unanswered | "There is a newer version of this quote.", "Only a sent quote with no answer can be extended.", "The customer has just answered this quote." |
| Send reminder (`app/api/jobs/[id]/remind/route.ts:29-38`, `lib/quote-reminder-rules.ts:41-52`) | Quote sent, unanswered, not run out; job at Sent; customer has an email; none already sent today | "This job has no quote to remind about.", "The customer has already answered this quote.", "This quote has not been sent, or the job has moved on.", "This quote has run out. Extend it first.", "There is no email address for this customer.", "A reminder has already gone to this customer today." |
| Today, Mark as sent (`lib/today-rules.ts:79-92`, `app/api/today/mark-sent/route.ts:10`) | 1 to 100 jobs; each at Surveyed with a sent, unanswered quote | Per job: "It has already moved on.", "It has no quote.", "Its quote has not been sent.", "The customer has already said yes.", "The customer has already said no.", "Its quote is no longer open." |
| Today, snooze or dismiss (`app/api/today/state/route.ts:8-45`) | Valid task and choice; job exists | "Invalid request", "Job not found", "That could not be saved" |
| Customer quote page, accept or decline (`app/api/q/[token]/respond/route.ts:103-241`) | Not already answered; not past its date; not a draft; on accept: name of 2 or more letters, three tick boxes, and the terms unchanged since the page loaded | "You accepted this quotation on (date) — no further action is needed. If anything looks wrong, call us.", "You declined this quotation on (date). If you have changed your mind, please call us.", "This quotation expired on (date). Please contact us on (phone) for an updated quote.", "This quotation is not available for review yet.", "This quotation can no longer be responded to.", "Please type your full name to sign the acceptance.", "You must agree to the terms and conditions.", "You must acknowledge the cooling-off period.", "You must acknowledge the special orders clause.", "The terms and conditions have been updated since you loaded this page. Please review the updated terms and try again." |
| Customer report link (`app/api/report/[reportId]/route.ts:103-132`) | The link's code matches the report | "Invalid or expired report link" |
| On hold email (`app/api/enquiries/[id]/notify-on-hold/route.ts:83-114`) | Job has an email, a hold reason, and a message for that reason | "Cannot notify — no email address on this job", "Cannot notify — no hold reason set", "No message template found for reason: (reason)" |
| Team, add or edit a person (`app/api/admin/team/route.ts:69-219`) | Admin only; name, email and role given; role is one of three; email not already used | "Unauthorized — admin access required", "Missing required fields: displayName, email, role", "Invalid role. Must be admin, office, or surveyor", "A user with this email already exists", "No fields to update" |
| Change password (`app/change-password/page.tsx:38`) | At least 8 characters | "Password must be at least 8 characters" |
| Company settings (`app/api/settings/company/route.ts:107-125`, `lib/company-profile.ts:98-118`) | Admin only; at least one known field; logo is png, jpg, svg or webp and 5 MB or less | "Admin access required", "No valid fields provided", "Invalid file type "x". Allowed: png, jpg, svg, webp.", "File too large (N MB). Maximum is 5 MB." |
| Company locations (`app/api/settings/company/locations/route.ts:76-116`) | Admin; label given; type is one of four | "Admin role required", "label is required", "invalid type" |
| Price book preview (`app/api/admin/prices/preview/route.ts:15-46`) | No more than 200 changes at once | "Invalid request" or "The example jobs could not be priced" |
| Job search (`app/api/search/route.ts:14-34`) | Signed in as staff; a surveyor's search is limited to their own jobs by the server | "Invalid request" or "Search did not work" |
| Web wizard, Next button (`app/survey/[projectId]/wizard/page.tsx:209-232`) | Step 1: date, weather, temperature, property type, construction type. Step 2: if defects are switched on, at least one is picked. Step 3: at least one room. Steps 4 and 5: nothing | Nothing in words: the Next button does not move on. Tapping a step name skips the check (`:257-262`) |
| App, save a survey (`lib/mobile-schemas.ts:74-104`, `app/api/mobile/surveys/[id]/route.ts:17-22`, `lib/mobile-surveys.ts:150-160,229,377`) | The capture has the right shape; no room listed twice; survey is assigned to this person; rooms do not belong to another survey; nobody else saved since it was loaded | On the phone (`mobile/lib/sync.ts:83-89`): "The server would not accept this survey: Invalid capture (path: message)", "You are no longer allowed to update this survey.", "This survey no longer exists on the server." A clash with a newer save is merged without a message |
| App, submit a survey (`lib/mobile-surveys.ts:567-575`, `lib/survey-core/checks.ts:49-179`) | At least one room; a front photo; distance from office; number of men; a finding and its required answers for each problem; a moisture reading and a height for each affected wall; each work's required figures | "Add at least one room.", "Take a photo of the front of the property.", "Enter the distance from the office (miles).", "Enter the number of men travelling.", "(Room): record what you found for (problem).", "(Room): add a moisture reading for (wall).", "(Room): enter the height of (wall).", "(Work): enter "(field)".", and the others at those lines |
| App, photos (`app/api/mobile/surveys/[id]/photos/route.ts:29-60`) | JPEG only; 10 MB or less | On the phone (`mobile/lib/media-sync.ts:96-105`): "(the photo) could not be sent: it is too large." or "...the server would not accept it (Only JPEG photos are accepted)." |
| App, voice note to suggestions, meter photo (`lib/mobile-assistant.ts:126-261`) | Note is 1 to 4,000 characters; meter photo is JPEG or PNG and within the size limit | Server words: "Invalid request", "Photo is too large", "The photo must be a JPEG or PNG", "Suggestions are not available just now. Carry on and add the details by hand." What the phone shows for the first three: could not tell |
| Scheduled jobs (`lib/cron-auth.ts:19-27`) | The caller holds the secret | "Unauthorised" (to the scheduler only) |
| Database: section adjustment between -5 and 50 (`costing_section_adjustments_adjustment_pct_check`) | As named | Review and send: "The adjustment must be between -5 and 50 percent." Full costing page: nothing: fails silently |
| Database: booking ends after it starts; no overlap for one surveyor (`survey_bookings_time_order`, `survey_bookings_no_surveyor_overlap`) | As named | "Failed to create booking: (database text)" or "Failed to update booking: (database text)" |
| Database: time off ends on or after it starts; working hours end after they start; weekday 0 to 6 (`availability_blocks_date_order`, `surveyor_availability_time_order`, `surveyor_availability_day_of_week_check`) | As named | Time off: "End date must be on or after start date" before it reaches the database. Working hours: a general error message with the database text |
| Database: customer email shape; customer title from a fixed list (`customers: valid_email`, `customers_title_check`) | As named | The new job form catches a bad email first. Otherwise a general error message |
| Database: payment method, type and status from fixed lists (`payments_payment_method_check`, `payments_payment_type_check`, `payments_status_check`) | As named | "Invalid payment method" from the route; "Failed to mark payment as paid" from the drawer |
| Database: answer to a quote is accepted or declined (`quotation_acceptances_response_check`) | As named | "Invalid response. Must be "accepted" or "declined"." |
| Database: location type from a fixed list; one company profile only (`company_locations_type_check`, `company_profile_is_singleton_check`) | As named | "invalid type"; the single profile cannot be duplicated from any screen |
| Database: message log channel, direction and status; alert type; who an alert email is for (`communication_log_*_check` x3, `notifications_type_check`, `notification_preferences_email_recipient_type_check`) | As named | Nothing: fails silently. The log or alert is not written and the error goes to the server log |
| Database: status lists for bookings, quotes, reports and prepared documents; time-off type; report template type; price log operation; timber room number 1 to 9 (`survey_bookings_status_check`, `quotations_status_check`, `survey_reports_status_check`, `survey_documents_status_check`, `availability_blocks_block_type_check`, `report_templates_survey_type_check`, `pricing_change_log_operation_check`, `survey_timber_rooms_room_number_check`) | As named | Only the code sets these, so a person cannot trip them. If one did fire: a general error message. The timber rooms table is not used |

## Rules

Each is written so the owner can say yes or no to it. "NOT BUILT" means a decision asks for the rule and the code does not have it. Paths in this table are under `survey-system/src/` unless they start with `mobile/`, `docs/` or `parity/`.


| No. | Rule, in plain words | Where it lives | Decision |
| --- | --- | --- | --- |
| R1 | VAT is 20%, charged on the works plus travel. | `lib/costing-summary.ts:303-305`; setting `pricing_config.vat_rate` = 0.2 | as found |
| R2 | The deposit is 30% for damp, timber and woodworm and 50% for condensation. On a mixed job the highest applies. | `lib/costing-summary.ts:307-315`; settings `damp_deposit_pct`, `timber_deposit_pct`, `woodworm_deposit_pct` = 0.3, `condensation_deposit_pct` = 0.5 | as found |
| R3 | The deposit is worked out on the required works only, before VAT. Optional extras and travel are left out; site preparation always counts as required. | `lib/costing-summary.ts:280-285,315` | as found |
| R4 | A section's price can be moved between 5% down and 50% up, no further. | Database check `costing_section_adjustments_adjustment_pct_check`; `app/api/jobs/[id]/price/route.ts:12`; `components/review/PriceDrivers.tsx:10-11` | as found |
| R5 | One section starts with an adjustment already on it: PIV loft at 5% down. | Live `costing_sections.default_adjustment_pct`; `lib/costing-summary.ts:65-99` | as found |
| R6 | Only optional sections can be left off a quote. An optional section counts unless someone switches it off. | `app/api/jobs/[id]/price/route.ts:32-34`; `lib/costing-summary.ts:266` | as found |
| R7 | Days on site = labour hours divided by 6.5 hours a day, divided by the number of men, rounded up. | `lib/travel-overhead.ts:86-93`; setting `productive_hours_per_day` = 6.5 | as found |
| R8 | Travel = days x round trip at 30 mph x men x £30.63 an hour, plus days x round-trip miles x 50p. | `lib/travel-overhead.ts:107-120`; settings `travel_speed_mph`, `hourly_labour_rate`, `vehicle_cost_per_mile` | as found |
| R9 | No travel is charged when the distance is blank or zero. Fewer than one man counts as one. | `lib/travel-overhead.ts:86,96-104` | as found |
| R10 | Labour is £30.63 an hour with 100% added; materials have 10% wastage and 30% added, unless a price line says otherwise. | `lib/pricing-engine.ts:147-172`; settings `hourly_labour_rate`, `default_labour_markup`, `default_wastage_factor`, `default_material_markup` | as found |
| R11 | Where a price line names a product, the materials list price is used first; the figure stored on the line is only a fallback. | `lib/pricing-engine.ts:219-228` (coverage lines). Other line types: as stated in `AGENTS.md`, not opened | Before the blueprint, 2026-07-11 |
| R12 | Only an active admin can change rates, materials, price lines and sections. Everyone signed in can read them. | Database function `is_pricing_admin`; policies "Pricing admins insert/update/delete" on the four pricing tables | Before the blueprint, 2026-07-11 |
| R13 | Every price change is logged with who, when, old and new values. Only admins can read the log; no screen can write to it. | Database function `log_pricing_change`; triggers `trg_audit_pricing_config`, `trg_audit_materials_catalog`, `trg_audit_costing_line_templates`, `trg_audit_costing_sections` | as found |
| R14 | The Excel workbooks are the price master: no pricing change ships unless all 15 comparison jobs match. | `parity/` (not run in this pass); `AGENTS.md` | Before the blueprint, 2026-07-11 |
| R15 | A contractor is paid £28 an hour, materials at cost x 1.1 and 45p a mile. Customer adjustments never change these; skip hire and disposal are never contractor pay. | `lib/contractor-costs.ts:83-95`; settings `contractor_hourly_rate`, `contractor_material_uplift`, `contractor_mileage_rate` | as found |
| R16 | A quote cannot be saved at zero, or if its parts do not add up to its total. | `app/api/surveys/[id]/quotation/route.ts:87-96` | as found |
| R17 | A draft quote can be repriced only while it is an unsent draft. | Database function `replace_draft_quotation`; `lib/job-review-route.ts:33-37` | as found |
| R18 | A quote is valid for 30 days from the day it is made. | `lib/quotation-create.ts:129`; database default `quotations.validity_days` = 30; trigger `set_quotation_defaults` | D61 (no settings box: fixed in code) |
| R19 | Quote numbers are QT-year-4 digits from a running counter. | Trigger `set_quotation_defaults` | as found |
| R20 | A customer cannot accept or decline after the valid-until date. | `app/api/q/[token]/respond/route.ts:145-162` | as found |
| R21 | A quote is marked "expired" when its date passes. | NOT BUILT: nothing sets that status. The date is compared each time a screen loads | as found |
| R22 | Extend quote gives a fresh 30 days from today, changes no price and sends nothing. Only the newest, sent, unanswered quote can be extended. | `app/api/quotations/[id]/extend/route.ts:36-51` | as found |
| R23 | A quote past its date shows "Extend quote" on the job page and on Today. | NOT BUILT: Today offers it only in the 5 days before the date (`lib/today-rules.ts:111-114`); the job page never offers it (`lib/job-page-rules.ts:153-160`) | D63 |
| R24 | To accept, the customer types their name and ticks terms, cooling-off and special orders; the terms shown are stored with the acceptance, with their IP address and device. | `app/api/q/[token]/respond/route.ts:184-269` | as found |
| R25 | If the terms changed after the customer opened the page, the acceptance is refused and they must read them again. | `app/api/q/[token]/respond/route.ts:229-242` | as found |
| R26 | When a customer accepts, the job moves to Won at once, the won date is stamped, and a deposit to collect is created. | `app/api/q/[token]/respond/route.ts:296-314,476-484` | as found |
| R27 | When a customer declines, the job is meant to move to Lost. It does not for a job at Sent: Lost and Sent rank the same in the forward-only rule, so the job stays at Sent (finding). | `app/api/q/[token]/respond/route.ts:409`; `lib/supabase-data.ts:891-923` | as found |
| R28 | Marking the deposit paid sets the won date; it does not move the stage. | `app/api/payments/[paymentId]/mark-paid/route.ts:123-145`; `components/EnquiryDrawer.tsx:1556-1563` | as found |
| R29 | Automatic stage moves only go forward and never touch a Lost or Handed over job. A job on hold can be moved forward. | `lib/supabase-data.ts:888-917`; second copy `app/api/surveys/[id]/approve-and-send/route.ts:292-299` | as found |
| R30 | A person can move a job to any stage, forwards or backwards, after confirming. | `components/EnquiryDrawer.tsx:1160-1198`; `app/enquiries/page.tsx:1527-1575` | as found |
| R31 | Jobs are moved from the job page only; the board no longer drags. | NOT BUILT: the board still drags (`app/enquiries/page.tsx:1527`) | D16 |
| R32 | Moving a job into Won stamps the won date; moving it back out (except on to Handed over) clears it. | `lib/supabase-data.ts:839-846` | as found |
| R33 | Handed over can only be reached from Won. | `lib/supabase-data.ts:1006-1024` | as found |
| R34 | Putting a job on hold needs a reason from a fixed list of six; leaving hold clears it. A reason for Lost is optional. | `app/enquiries/page.tsx:1092,1635-1642`; `lib/supabase-data.ts:831-849` | as found |
| R35 | Booking a survey moves a new job to Awaiting payment, or straight to Booked when "No survey fee" is chosen. | `components/EnquiryDrawer.tsx:1501,1520-1525` | as found |
| R36 | The survey fee is £150 and the customer has 3 days to pay. | `components/EnquiryDrawer.tsx:1507-1510`; settings `survey_fee_amount` = 150, `survey_fee_expiry_days` = 3; `lib/payment-data.ts:159` | as found |
| R37 | Marking the fee paid confirms the booking, moves the job to Booked and emails the customer a confirmation. | `app/api/payments/[paymentId]/mark-paid/route.ts:88-121`; `components/EnquiryDrawer.tsx:1566-1584` | D49 (payment email) |
| R38 | A booking moves only: provisional to scheduled or cancelled; scheduled to completed, no-show or cancelled. The last three cannot be changed. | `lib/calendar-types.ts:14-46` | as found |
| R39 | One surveyor cannot hold two live bookings at the same time. | Database rule `survey_bookings_no_surveyor_overlap` | as found |
| R40 | Slots offered are 90 minutes, inside the surveyor's working hours, outside time off and existing bookings. | `lib/calendar-data.ts:788-793`; `components/calendar/SlotPicker.tsx:151` | as found |
| R41 | If the fee is unpaid when the 3 days run out, the payment and the provisional booking are cancelled and the job goes back to New. The surveyor gets an alert. Checked once a day at 09:00. | `app/api/cron/release-unpaid-bookings/route.ts:33-119` | as found |
| R42 | The office is told when an unpaid fee runs out. | NOT BUILT: only the surveyor is told (`app/api/cron/release-unpaid-bookings/route.ts:108-118`) | D16 |
| R43 | The customer is emailed as soon as a survey is booked. | NOT BUILT: the only caller of the booking email route is the calendar's cancel button (`app/calendar/page.tsx:382`), so booking a survey emails nobody. The live log holds 19 booking confirmations, the latest on 13 April 2026, and none since | D16, D49 |
| R44 | The day before a survey the customer gets a reminder email and the surveyor an alert (16:00 daily). Unpaid provisional bookings are included; no second email the same day. | `app/api/cron/booking-reminders/route.ts:90-218` | D19 |
| R45 | Paid methods offered are bank transfer, card over the phone, cash and cheque. The server also accepts "online". | `components/today/MarkPaidDialog.tsx:8-11`; `app/api/payments/[paymentId]/mark-paid/route.ts:44` | D58 |
| R46 | Mark paid has a reference box and the reference shows on the job page. | NOT BUILT in the Today and job page window, which sends the method only (`components/today/useToday.ts:197`, `components/job/JobScreen.tsx:123`); the drawer has it | D58 |
| R47 | Every survey starts from a job, and a job gets only one survey: booking again returns the existing one. | `lib/supabase-data.ts:1365-1425` | Before the blueprint, 2026-07-05 |
| R48 | A survey's number is TT-year- then the count of all surveys plus one. Deleting any survey but the newest makes the next booking fail. | `lib/supabase-data.ts:1370-1381`; database rule `projects_project_number_key` | as found |
| R49 | A job's number is CF-TYPE-year- then the highest number so far plus one, per type and year; three tries on a clash. | `lib/supabase-data.ts:683-729` | as found |
| R50 | A new job with an email matching an existing customer is linked to that customer. | `lib/supabase-data.ts:672-679` | as found |
| R51 | A survey taken in the app can only be read in the web wizard. | `app/survey/[projectId]/wizard/page.tsx:114,173,189,552-556` | D2, D13 |
| R52 | In the app a surveyor opens only surveys assigned to them; an admin opens any. Office staff cannot. | `lib/mobile-auth.ts:55-57`; `lib/mobile-surveys.ts:160` | as found |
| R53 | A survey cannot be submitted from the app without a front photo, a room, travel details, and findings, readings and heights for each affected wall. | `lib/survey-core/checks.ts:49-108`; `lib/mobile-surveys.ts:572-575` | D24 (front photo) |
| R54 | On the web wizard a survey can be finished without a front photo; Review and send only warns. | `app/survey/[projectId]/wizard/page.tsx:209-232`; `lib/report-validation.ts:31-37` | as found |
| R55 | AI suggestions enter a survey only after a person accepts them, and are marked as AI. | `mobile/lib/talk-service.ts:41,147`; `lib/mobile-schemas.ts:18,26`. The meter confirm step was not opened | as found |
| R56 | Submitting a survey moves the job to Surveyed, alerts office and admin, and drafts a quote and report. Nothing goes to the customer. | `lib/mobile-surveys.ts:578-610`; `lib/auto-documents.ts:144-181,206-221`; setting `platform_settings.auto_documents_enabled` = true | Before the blueprint, 2026-12-30 |
| R57 | A second submit does not pull a job back off hold. | `lib/mobile-surveys.ts:603-607` | as found |
| R58 | Preparing documents that takes over 10 minutes is treated as failed and can be retried. | `lib/auto-documents.ts:29`; `lib/job-review.ts:183-187` | as found |
| R59 | Only Send on Review and send (or the older send buttons) emails a customer their documents, and only office or admin can press it. | `app/api/surveys/[id]/approve-and-send/route.ts:39-54`; `lib/job-review-route.ts:20` | Before the blueprint, 2026-12-30 |
| R60 | Sending needs a published report; pressing Send on Review and send publishes it first. | `app/api/jobs/[id]/approve-report/route.ts:35-47`; `app/api/surveys/[id]/approve-and-send/route.ts:122-127` | as found |
| R61 | Review and send refuses while an asbestos test has no price. | NOT BUILT: no such check in `lib/job-review-rules.ts:77-160` | D53 |
| R62 | The office types the asbestos price on each job, starting empty, on every survey type. | NOT BUILT: not found in the costing or review code | D50, D51, D52 |
| R63 | Documents go to a customer once. Sending again needs RESEND typed, and the email subject ends "(resent)". | `lib/customer-send-guard.ts:23-72`; `app/api/surveys/[id]/approve-and-send/route.ts:148-175,241`; the three screens in section A | as found |
| R64 | Review and send itself cannot send again. | `components/review/useReview.ts:143-147` | as found (D54 approved a send-again window, not built) |
| R65 | Sending moves the job to Sent, marks the quote sent and attaches the quote PDF; if the PDF fails the email still goes with links only. | `app/api/surveys/[id]/approve-and-send/route.ts:192-229,276-319` | as found |
| R66 | Once sent, the quote's price cannot be changed and the report cannot be rebuilt. | `lib/job-review-route.ts:34`; `lib/auto-documents.ts:188-190` | as found |
| R67 | Rebuilding a report keeps the same report, so the customer's link stays the same. | `lib/auto-documents.ts:199`; `lib/report-generator.ts:2214` | as found |
| R68 | The AI-written report text must never quote measurements; moisture readings are allowed. | `lib/report-narrative.ts:84-105`. The page components that hide sizes were not opened | Before the blueprint, 2026-07 |
| R69 | A customer opens a report only with the secret link. Staff, including surveyors, can preview it signed in; previews are not counted as customer views. | `app/report/[reportId]/page.tsx:114-137,553-561,696`; `app/api/report/[reportId]/route.ts:103-132` | as found |
| R70 | The guarantee wording is fixed: 25 years for rising damp, dry rot and woodworm, 7 years for mould. It does not read Company settings. | `lib/report-generator.ts:106`; `lib/handover-pack.ts:137-151` | as found |
| R71 | Automatic quote reminders are switched off. | Setting `platform_settings.quote_chaser_enabled` = false; `lib/quote-chaser.ts:51-57`; `app/api/cron/quote-chasers/route.ts:35` | Before the blueprint, 2026-12-30 |
| R72 | When on, reminders go 3 and 7 days after sending. A missed day is caught up within 3 days (days 3 to 6, and 7 to 10). Checked once a day at 10:00. | Setting `platform_settings.quote_chaser_days` = [3,7]; `lib/quote-reminder-rules.ts:26-32` | as found |
| R73 | No reminder goes if the quote is answered, run out, the job is not at Sent, there is no email, or one already went today. Each step goes once per quote. | `lib/quote-reminder-rules.ts:41-71`; database rule `quote_reminders_quotation_id_reminder_key_key` | as found |
| R74 | The office can send one reminder a day by hand, even while automatic reminders are off. | `app/api/jobs/[id]/remind/route.ts:28-39`; `lib/quote-reminder-rules.ts:55` | as found |
| R75 | Today lists a job when: a new job is unbooked after the same time next working day; a fee is unpaid for over 3 days or the survey is within 3 days; a survey is waiting for review; a sent quote is unopened after 3 days, or opened and unanswered after 5; a quote runs out within 5 days; a won job has no handover after 1 day. | `lib/today-rules.ts:42-53,94-127` | as found |
| R76 | Today tasks over 30 days old drop into "older". Snooze lasts until 07:00 tomorrow, in 3 days, or next Monday. | `lib/today-rules.ts:67-76,141-146` | as found |
| R77 | Staff alerts in the product go to every active office and admin user for: new job, survey created, survey completed, quote generated, sent, viewed, accepted, declined, report published, sent, viewed. | `lib/notifications-server.ts:67-80,88-353` | as found |
| R78 | The surveyor alone is alerted when a booking is made, changed or cancelled, when a survey is assigned, and the day before. No alert for a provisional booking until it is paid. | `lib/calendar-data.ts:533-536,938-992`; `lib/notifications-server.ts:110-119` | as found |
| R79 | Each kind of alert and email can be switched on or off by an admin. An unknown kind counts as on. | Table `notification_preferences`; `lib/notification-preferences.ts:99-118` | as found |
| R80 | The customer's "thank you for accepting" and "sorry you declined" emails are switched off. | Live `notification_preferences`: `quotation_accepted` and `quotation_declined` email = off; `app/api/q/[token]/respond/route.ts:333,427,515-517` | as found |
| R81 | The on-hold email goes to the customer only when the office presses the button. | `app/api/enquiries/[id]/notify-on-hold/route.ts:69-129` | as found |
| R82 | Surveyors cannot open the pipeline or admin pages, except their own availability and workload. | `app/admin/layout.tsx:13-17`; `app/enquiries/layout.tsx:9` | as found |
| R83 | On the web a surveyor sees the survey and report only: no quote, prices or margins. | NOT BUILT as a rule: the database lets any signed-in user read and write quotes, payments, jobs and surveys (policies "Authenticated users full access") | D10 |
| R84 | A new team member gets a temporary password from the admin and must change it at first sign-in (8 characters or more). | `app/api/admin/team/route.ts:98,149`; `app/login/page.tsx:66`; `app/change-password/page.tsx:38` | as found |
| R85 | A new person sets their own password from an emailed link; a forgotten password is reset by email. | NOT BUILT: the forgot-password page exists (`app/forgot-password/page.tsx:25`) but `AGENTS.md` says the sign-in service has no email set up. Not tested | D16 |

### Findings on checks and rules


**Stated one way, built another**

- **Won date.** `AGENTS.md` says the won date is "set when deposit marked paid". The code moves the job to Won and stamps the date when the customer accepts (`app/api/q/[token]/respond/route.ts:296,476-484`). Deposit paid only re-stamps the date (`app/api/payments/[paymentId]/mark-paid/route.ts:139-143`).
- **Forward only.** Only automatic moves are forward only (`lib/supabase-data.ts:901-913`). People can move a job backwards or out of Handed over from the drawer and the board. The daily unpaid-fee job itself moves a job back to New (`app/api/cron/release-unpaid-bookings/route.ts:99-103`).
- **Handed over fails quietly.** If the job is not at Won, `markEnquiryClosed` returns without an error (`lib/supabase-data.ts:1017-1020`) and the drawer shows "Job handed over" (`components/EnquiryDrawer.tsx:3577-3579`).
- **Section adjustment on the full costing page.** No limit is applied; the database refuses an out-of-range figure and only the server log knows (`app/survey/[projectId]/costing/page.tsx:243-260`, `lib/pricing-data.ts:452-454`). The screen keeps pricing with the unsaved figure.
- **Expired quotes.** The database allows "expired" and Review and send has a message for it, but nothing ever sets it. Whether "superseded" is ever set was not checked.
- **Extend quote (D63).** Not offered once the date has passed, on Today or the job page. The reminder refusal says "Extend it first." with no button to do so on the job page.
- **D16.** Not built: the booking email, the board without dragging, telling the office about a lapsed fee, and the emailed set-password link. The forgot-password page exists but the sign-in service is recorded as having no email set up.
- **D50 to D53.** The office-priced asbestos line and the send block are not built.
- **D58.** The server still accepts "online"; the Today and job page Mark paid window has no reference box.
- **D10.** Surveyor limits are in the screens only. The database gives every signed-in user full read and write on jobs, surveys, quotes and payments (live policies "Authenticated users full access"). Only the pricing tables and bookings are restricted by role.
- **Payment link email.** `app/api/payments/send-link/route.ts` exists but no screen calls it. D9 removes the payment page, which still exists at `app/pay/[token]/page.tsx`.
- **Customer answer emails.** The accept and decline emails to the customer are switched off in the live settings, so a customer who accepts gets no email.
- **Day-before reminder.** It also goes for provisional bookings whose fee is unpaid (`app/api/cron/booking-reminders/route.ts:93-94` excludes only cancelled).
- **Customer report link.** The page does not check the report is still "published", only that the link's code matches (`app/report/[reportId]/page.tsx:555`).

**Numbers fixed in the code that an owner might expect to be settings**

- Quote validity, 30 days: `lib/quotation-create.ts:129`.
- Today's thresholds (3, 5, 5, 3, 1 and 30 days): `lib/today-rules.ts:67,104-121`.
- Reminder catch-up window, 3 days: `lib/quote-reminder-rules.ts:28`.
- Slot length, 90 minutes: `lib/calendar-data.ts:792`.
- Guarantee years, 25 and 7: `lib/report-generator.ts:106`, `lib/handover-pack.ts:141-151`.
- Minimum password length, 8: `app/change-password/page.tsx:38`.
- Photo limit 10 MB and logo limit 5 MB: `app/api/mobile/surveys/[id]/photos/route.ts:29`, `lib/company-profile.ts:98`.
- Fallbacks used if a setting is missing: fee £150 and 3 days (`components/EnquiryDrawer.tsx:1508-1509`); labour £30.63, 50p a mile, 6.5 hours, 30 mph, VAT 20% (`lib/costing-summary.ts:256-259,303`).

**The same rule in two places, differently**

- **Mark paid.** The drawer writes straight to the database with no "already paid" check and sets the won date only if the job is at Won (`lib/payment-data.ts:211-248`, `components/EnquiryDrawer.tsx:1556`). The route used by Today, the job page and the calendar refuses a second marking and always sets the won date, with no history entry (`app/api/payments/[paymentId]/mark-paid/route.ts:63-143`).
- **Forward-only order.** Kept as two separate lists (`lib/supabase-data.ts:888-897` and `app/api/surveys/[id]/approve-and-send/route.ts:292-295`).
- **Job totals.** Worked out by two functions in `lib/costing-summary.ts` (`summarizeCosting:109` counts every optional section and defaults men to 1; `buildQuotationTotals:238` honours what was switched off). `AGENTS.md` says the costing page holds a third copy.
- **"Has the quote run out".** The customer's accept route uses the server's clock (`app/api/q/[token]/respond/route.ts:145-150`); Today, reminders and Extend use the London date (`lib/today-rules.ts:111`, `lib/quote-reminder-rules.ts:49`). Around midnight they can disagree.
- **Report readiness.** The older send route needs a published report and nothing else; Review and send also blocks on price changes, answered quotes and draft reports. The drawer's send button skips those checks.
- **Front photo.** Required to submit in the app (`lib/survey-core/checks.ts:56`), only a warning for web wizard surveys (`lib/report-validation.ts:31-37`).

**Could not tell**

- Whether the app lists 7 days of surveys ahead (D53): the server applies no date window; the app's own filter was not opened.
- Whether survey type, source and reported problem lock once a survey starts (D62), and whether floor area can be typed over (D41).
- `AGENTS.md` rules not opened in this pass: material pack rounding, DPC thickness in metres, floor resin quantities, Warmline, contact-detail syncing, offline rules, the single customer quote view. They are left out of the table for that reason.
- The times the three scheduled jobs run, and whether they are scheduled at all.
