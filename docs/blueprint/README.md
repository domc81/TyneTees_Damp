# TyneTees_Damp — Blueprint

**Adopted:** no

**Canvas:** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs

**Canvas tool:** Claude Whiteboard (one page per blueprint file)

Standard: `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`

**As-is commit:** babef16

## Where this stands

Last updated 2 January 2027 for standard v1.10 (live read, RULES.md, shared register scripts; see the v1.10 section below, which overrides anything older on this page). Before that: rewritten 1 January 2027 (night), after the capture register was extended to the web platform at the owner's instruction, before any more screens are drawn. Decisions stand at D63 (2 January 2027: sketch plan B; what stays and goes of the office's unlisted abilities; Mark paid reference; installer information all stays; Extend quote). A fresh session can carry on from this section alone; the files it names hold the detail.

### The job

The owner asked: "Map this project to the blueprint standard. As-is and findings first, change nothing." This is an existing project (standard section 6.2). Steps 1 to 5 are done. The work is in **step 6: draw every target screen, journey by journey, for the owner's approval on the canvas.** No application code is written before adoption; none has been changed by this work.

### Read first, every session

1. `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`. The owner edits it while this project runs through it (v1.10 on 2 January 2027). Check `git -C /home/dominic/app-dc81 log -1 -- docs/BLUEPRINT_STANDARD.md`; if it has moved, read its changelog and reshape these files before anything else.
2. `DECISIONS.md`, D48 to D55: how the owner wants screens reviewed, and everything decided while drawing.
3. Run `python3 /home/dominic/app-dc81/scripts/blueprint-check.py validate /home/dominic/TyneTees_Damp`. It passes at the commit that wrote this section; it must pass before every commit.

### How the owner reviews (his rules, D48 and D49)

- He approves **journeys, not single screens**. One canvas page per journey, its screens in use order, left to right.
- Under each picture, its **doors**: every button or link that leaves it and the screen it leads to. A door with no drawn screen is a red "EMPTY" box.
- A screen that changes is drawn **empty, part-way and at its end state**, each labelled.
- **Never invent an input, label, section name or message.** Pictures use the platform's own words, read from the code, and real rows from the capture register. Before calling anything NEW, search the code for an existing one. Where wording is new, say so under the picture.
- A pick is the option exactly as drawn. A suggested change is drawn as its own labelled option.
- **Only the word "approved" (or yes to "do you approve this?") counts.** "I prefer", "looks good" are picks or comments.
- Look at every picture at the size he will see it before sending the link. The agent cannot open the live canvas as he sees it; say so each time.
- Ask him in his business's words, never in the standard's terms (part, surface, door, row).
- People, addresses and money in pictures are made up. Running example: Mrs A. Hartley, 14 Linden Terrace, Gosforth, damp, TT-2026-0148, £4,860.00 including VAT.

### Done and approved

- As-is and findings: commit `babef16`.
- Target BRIEF, SURFACES (three parts: Survey app, Web platform, What the customer gets; D53), JOURNEYS (J1 to J13), the SCREENS list (63 rows, each with its doors), LOOK and tokens (direction C).
- **J4 Review and send: every picture approved** (D52, D54). Canvas page "J4 Review and send".
- Single pictures approved before the journey rule: see each row's Status in `SCREENS.md` (W01, W03, W04, O03, W05, W09, W11, W15, W18, W38, W40, O15 to O18, P02, M01, M03, M05, M05a, M04e).

### Drawn and waiting for the owner's "approved"

- **J1 Take a call and book a survey** (canvas page "J1 ..."): New job, Mark paid, the job page at its three moments, the booking email, the payment-received email, the day-before reminder. Today and Book survey on that page are approved.
- **J6 Chase an unanswered quote** (canvas page "J6 Chase an unanswered quote (for your review, steps 5 to 7 redrawn)", p26): Today with three quote cards, the job page before and after a reminder, the reminder email; then, redrawn 2 January for D63, Today with a run-out quote, the job page with Extend quote, and the job page after extending. New wording the owner must check: the card sentence "Quote ran out on Sunday." and the history line "Quote extended to 3 March by Claire." (today extending leaves no history line). Pictures: `J6TodayOut`, `J6Job3x`, `J6Job4`, made by `gen_j6b.py`; they are on the hub only, not yet on the mock-up canvas.
- **J1, three pictures added 2 January 2027 for D57 and D58** (same page, under steps 2, 6 and 7; made by `gen_j1d.py` and `gen_j1e.py`, on the hub only): New job with the address box unticked and no Priority (`J1NewJob2`), Mark paid with the reference box (`J1MarkPaidRef`), the job page showing how the fee was paid and the reference, without Priority (`J1JobBookedRef`). New wording for him to check: "£95.00, paid 4 January by bank transfer. Reference: DUNN 52 GRANGE". Job page moments 1 and 2 still show Priority; they wait for decision lines 7 and 8, which sit on the job page.
- **App journey J2** (canvas page "App: one survey in order"): Property, Outside, Rooms, Works, Whole property and Sent are drawn but draft. It has not been re-laid as a journey page with doors and moments.

### Waiting on the owner (ask these first)

1. Sketch plan: answered, B (D56).
2. Extend quote: answered, yes (D63).
3. **"Approved" for J6** steps 1 to 4, and for the J1 pictures listed above.

4. **The three security faults** (v1.10 section below): his written go, or not, to fix each before adoption.
5. **The 12 lines on canvas page p27** ("For your decision"), answered by number; then the other 3; and "agreed" or changes on the 8 smaller ones.
6. **Where the surveyor fills in the access, health and safety and additional information** (D59): in the app, as an optional part of the survey (recommended, since surveyors capture in the app only), or on a web page as today. Everything else D57 left open is answered (D58 to D62).

### Standard v1.10 (2 January 2027): live read, rules, shared scripts

The owner's instruction, in seven steps, all done except the owner's answers:

- **Scan** re-run (`inventory.json`): it now reads every API (62), message (35) and model call (6), and the role checks, state lists and input checks.
- **Live read:** `live-sources.json` names where the running platform is; `blueprint-live.py --write` wrote `live.json` (50 tables, 175 access rules, 21 triggers, 11 fixed lists, 26 checks, 18 kinds of logged message, 2 file stores, 2 running services, 2 sites; never a row's contents or a setting's value). Every live table, timed job and file store is cited in `DATA.md`, `INTERFACES.md` or `RULES.md`. It could not read root's schedule, outside services' settings, page views or devices.
- **INTERFACES.md** has three script-written blocks (every API, Messages, Agents) from `api.mjs`, `messages.mjs` and `agents.mjs`, each followed by a "Read by hand" note for what the script could not see.
- **RULES.md** (new, AS-IS): who can do what, states and moves for eight records, every check before saving, 85 numbered rules, and findings. Read, not tested. On the canvas: page p28, a grid of roles against abilities and six state pictures (made by `gen.py`, see Tools).
- **Surface lists:** `surface-holds.py` is replaced by the shared `blueprint-holds.py` with `holds-map.json`. 97 lines, 837 of 837 register rows placed. 23 lines NOT DECIDED: 15 for the owner (12 shown first on p27), 8 the agent's call unless he objects (shown once on p27). Two were settled by existing decisions (light or dark stays, D6; print the quote stays).
- **Register:** the web inputs and every press are now read by the shared engine (`app-dc81/scripts/blueprint-register/register.mjs`) from `register-map.json` and `action-means.json` (both in this folder). The project keeps one script, `survey-system/scripts/blueprint/app-rows.ts`, which writes the app's priced rows to `register-merge.json`. 837 rows (663 inputs and figures, 162 presses, 12 NEW); all 836 earlier rows reproduced, plus one press the old script missed (marking a wall as affected by a problem). `web-register.ts`, `action-register.ts`, `app-files.ts` and `surface-holds.py` are deleted.
- **validate** passes.

**Standard v1.11 (2 January 2027):** `FAULTS.md` added (F1 to F10); scan, live read and the API, message and agent lists re-run under it; validate passes. The live read's new security lines are each in a `FAULTS.md` row.

**Security faults: fixed 2 January 2027 on the owner's written go (D64), with one step still open.**

- Done and live: migration `survey-system/supabase/migrations/20270102000001_lock_staff_access.sql` (only an active member of staff gets anything from any table or file store; a person cannot change their own role; the role helpers need an active profile); the three switched-off accounts' sign-ins blocked.
- Done and live (commit `df2eac1`, deployed 2 January 2027; built by the coding agent, migration and routes each reviewed by a separate agent, see `FAULTS.md`): 23 server routes test for an active staff profile (`isActiveStaff()` in `lib/office-db.ts` for the eight that used to need only a sign-in); switching a person off in Team blocks their sign-in.
- **Still open: sign-up is closed in Coolify's settings but not in the running sign-in service.** `DISABLE_SIGNUP=true`, `ENABLE_PHONE_SIGNUP=false`, `ENABLE_PHONE_AUTOCONFIRM=false` are saved on the TTDP Supabase service. Coolify's restart of that service failed while pulling the `minio/mc` image and left every container untouched (still up since 23 December 2026). A restart pulls images for all 14 containers of the production database stack, so it was not forced. Until it restarts, a stranger can still create an account; that account now reads nothing and is refused by every route. Check with: `curl -s -H "apikey: <anon key>" https://api.ttdp.dc81.io/auth/v1/settings` (`disable_signup` must read true).
- One account has no staff profile (an `example.com` address created 25 December 2026, never signed in). Left in place; it can do nothing.

The faults as reported:

1. The sign-in service accepts new sign-ups from anyone (sign-up open, phone sign-up on, phone numbers confirmed automatically), and most tables allow any signed-in account to read, change and delete. No account holds a phone number today; 1 of 11 accounts has no staff profile.
2. Any member of staff can change their own role to admin (the rule on staff profiles lets a person change every column of their own row).
3. Switching a person off signs them out of the screens only; their sign-in still works on the data, and most role checks ignore the "active" flag.

Also open, lower: a surveyor's limits on the web are in the screens only; five routes need only a sign-in and email a customer, raise staff notices or spend money with the writing and speech services (`/api/bookings/notify`, `/api/notifications/trigger`, `/api/generate-report`, `/api/polish-observation`, `/api/transcribe`); any signed-in person can download any quote PDF and change company details; survey photos open to anyone holding the address. Detail: `RULES.md`, "Who can do what", findings 1 to 16.

**Differences between the repository and the running platform (every DIFF line of the live read; findings, nothing changed):**

1. Seventeen live tables hold nothing: `client_errors`, `job_task_state`, `photos`, `quote_reminders`, `survey_caf1`, `survey_condensation_report`, `survey_condensation_rooms`, `survey_costing_lines`, `survey_customer_summary`, `survey_damp_report`, `survey_damp_wall_readings`, `survey_documents`, `survey_images`, `survey_overheads`, `survey_timber_report`, `survey_timber_rooms`, `survey_woodworm_report`. Thirteen are the unused tables from the first design. Four belong to features built in December: snooze on Today, quote reminders, automatic drafting and the customer-page error report have never run on the live platform. Drafting is switched on, yet no survey has been submitted since it was built.
2. Settings the code reads that no running container carries: `MOBILE_API_BASE` (a test script only), `NEXT_PUBLIC_SITE_URL` (links in emails fall back to a fixed address in six files) and `RESEND_API_KEY` (the email key is held in `platform_settings` instead and set from Email and notifications).
3. Named settings that are not set: `GOTRUE_SMTP_HOST` and `GOTRUE_SMTP_USER` (so the forgot-password email is never sent), `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`.
4. Three timed jobs that no schedule the live read can see calls: booking reminders, quote chasers, release unpaid bookings. Read by hand from Coolify: all three are scheduled tasks there, enabled, daily at 16:00, 10:00 and 09:00.

**Other things the live read and the readers showed:**

- No email has gone to a customer since 20 July 2026 (49 in the log in all). Booking confirmations stopped on 13 April 2026: today the only caller of the booking email is the calendar's cancel button.
- Three emails are written and never sent (survey completed, thank you for accepting, on my way); one is called and never arrives (payment received, reported earlier).
- Nothing ever marks a quote expired: all 11 sent or viewed quotes are past their date. Nothing marks a booking completed when its survey is submitted: 24 still read Scheduled. Three of four accepted quotes sit on jobs still at Surveyed.
- The executive-summary prompt exists in two copies in `report-generator.ts`.
- Three routes the API reader marks "no recognised caller check" were read by hand: two compare the customer's link token, one is open by design and rate limited. Thirteen routes had parts the reader did not follow; each is accounted for in `INTERFACES.md`.

**Candidate edits to the shared scripts, for the owner (not made; they live in app-dc81):** the register engine does not list a `places` file as read, so validate reports it unread; it does not follow a list of choices passed to a project's own control; the live read does not read Coolify's scheduled tasks; the API reader does not recognise a link token compared in code as a caller check, and misreads two role checks (`/api/settings/notifications`, `/api/mobile/jobs`).

**Owed on the canvas (skill, v1.10):** every customer-facing message shown as it reads. The booking, reminder, payment and quote-reminder emails are on their journey pages; the rest go on as each journey is walked.

**When he answers the 12:** one `DECISIONS.md` entry for the batch in his words (from D64), set each verdict in `holds-map.json`, run `blueprint-holds.py --write`, sweep SCREENS and JOURNEYS for whatever a "goes" removes, re-render p11 and p27 (`render2.py`), then show the next batch.

### History: the register gains actions (2 January 2027, standard v1.8, then v1.8.1; the scripts named here were replaced under v1.10)

The owner's instruction after v1.8: re-run the scan, account for the unnamed input files, add every press that changes, sends or chooses to the register, and rebuild "What each surface holds" from the register and the inventory.

- **Scan:** `inventory.json` re-written under v1.8 (150 files that handle a press, 68 that hold inputs). `validate` passes.
- **Inputs:** the app's sign-in (email, password), the survey-list search and the fingerprint switch are now rows (M10, M02, M09). Eight web files the scan lists hold no control of their own; each is named in `web-register.ts` (`WEB_PLACES`) with the file read in its place, and the script stops if one gains a control. `validate` still notes 16 files "named by no register row": those eight, the old all-materials page and the web wizard's files (all go), each listed with its reason in `DATA.md`.
- **Actions:** `survey-system/scripts/blueprint/action-register.ts` reads every press in 103 files (web and app), sorts each into changes / chooses / door / view only, and stops if a file that handles a press is neither mapped to a screen nor listed with a reason, or if a press fits no class. 161 action rows; 42 doors and 257 view-only presses are counted, not rows. `app-files.ts` maps the app's files to screens. It cannot see dragging a job card, dragging a booking, or the drawn signature; those are named in `SURFACES.md`.
- **What each press changes, in plain words (standard v1.8.1):** `survey-system/scripts/blueprint/action-means.json`, one entry per press (174 read on 2 January 2027, each followed through the code to the record it saves, the message it sends or the choice it sets, with the file and line as evidence). Each entry is tied to a piece of its source file: the script stops if that piece has gone, and stops on an entry no press uses. A press with no entry comes out as NOT PROVED with what would prove it. The read moved 13 presses out of the register: 8 only open another window (Book survey, Put on hold, Mark Lost, Mark paid buttons that open the window where the change is made) and are doors; 5 only show something. 11 rows change nothing but give the person something (a copied link, a download, a print). Count before: 174 rows, of which 162 were marked "pressed" and 12 "pressed, a choice".
- **Faults found while reading the presses (reported to the owner 2 January 2027, not fixed: no application code before adoption):** (1) marking a survey fee paid never sends the customer the payment-received email: the step asks the booking for a surveyor name it does not hold (`survey-system/src/lib/booking-confirmation-email.ts:31`), and the email log holds none against 8 paid fees; (2) a customer declining a quote leaves a job at Sent where it is, it does not move to Lost (`survey-system/src/lib/supabase-data.ts:891`, Lost and Sent rank the same in the forward-only rule); (3) Forgot password emails nothing: the live sign-in service has no outgoing mail set up. Also read, for the owner's decisions: "Mark completed" on a booking does not mark the survey complete or move the job; confirming a provisional booking leaves the fee unpaid; rescheduling tells the surveyor and not the customer; the section rewrite button only rewrites the executive summary.
- **Register now:** 836 rows (663 inputs and figures, 161 actions, 12 NEW: the two added are Extend quote on a run-out quote, on Today and on the job page, D63).
- **"What each surface holds":** generated by `survey-system/scripts/blueprint/surface-holds.py` (`--check` to test). All 836 rows, 51 screens, 3 timed jobs and 6 sends sit under one line each; the script stops otherwise. `SURFACES.md` keeps its approved status for the parts and surfaces; the 26 lines marked NOT DECIDED are new and wait for the owner.
- **On the canvas:** page "On no list until now: stays, moves or goes? (for your decision)" (p27), 26 numbered items, each with what it is, who uses it and what each choice costs. Positions checked by script; the agent cannot see the page as laid out. Next free element: e1039.
- **When he answers:** record each in `DECISIONS.md` in his words (from D64), set the verdict in `surface-holds.py` (drop `found=True` wording to the decision), re-run it, and sweep SCREENS and JOURNEYS for whatever a "goes" removes.
- **Canvas in step (2 January 2027):** p22 "Capture register (every input and every press)" shows all 834 rows in 17 table pictures; p11 "Target: Surfaces (three parts approved; 26 lines not decided)" shows the rebuilt "What each surface holds" lists in 4 table pictures, the 26 NOT DECIDED lines shaded. The pictures are made from `capture-register.json` and `SURFACES.md` by a throwaway renderer through the shared browser; after either file changes, render and place them again in the same turn.

### The register now covers the web (1 January 2027, night)

The owner's instruction: the register had 371 app rows and 2 office rows while the scan showed 44 web files with inputs; extend it to the office web platform, the admin pages and the customer quote page with the same guard, and check the office screens already drawn against it. Done: 295 web rows from 33 files (Office 158, Admin 123, Sign-in 7, Customer 7). Sixteen files are not read, each with its reason in the script and in `DATA.md` (ten are the web wizard, which goes). What each web input feeds is NOT PROVED input by input: the row names the field it is bound to and how its file saves.

**On the canvas:** the web rows are on the hub's capture register page (p22) since 2 January 2027.

**What it showed up (findings; nothing is changed):**

- The scan missed four web files that hold inputs, because they use the platform's own controls and no plain form tag: the Handover pack page, the time-slot picker, the side bar (search box) and the Price book view. The register reads them. A candidate edit to `blueprint-scan.py`, for the owner.
- The scan counts `survey-system/scripts/office/vocabulary.ts` as an input site. It is a checking script, not a screen.
- The app register skips the app's sign-in (email, password) and the survey-list search, so M10 Sign in has no rows. Not asked for in this step; flagged.
- 39 web inputs have no label of their own (the words are only inside the empty box or the first choice), and 9 show no words at all. Only 19 of 295 are marked required on the control; the rest rely on checks at save that the script does not read.
- Choices made by pressing one of several buttons are not form controls, so they are counted (30 places in 12 files) and are not yet rows: priority and stage on the job drawer, yes or no answers, and the like.
- Mark paid exists in five places with three different lists: the Today window (Bank transfer, Card over the phone, Cash, Cheque; no reference), three places in the job drawer (those four plus Online, and a "Reference (optional)" box) and the calendar's booking window (four, no reference).
- The Contractor Foreman reference can be typed in two places (the prompt and the survey page); the follow-up date in three; a new password on two pages.
- The Installer info page (goes, D18) takes 72 inputs: its questions by category, photos with captions, and a notes box. D18 moves "its notes" into Operations; whether the questions move too is not decided.

**Office screens already drawn, checked against the register:**

| Screen | Picture | Result |
| --- | --- | --- |
| O02 New job (draft) | J1NewJob | Every input drawn is real. Not drawn: the five correspondence-address boxes that appear when "Customer address same as site address" is unticked (a second moment). The Survey Type list in the code still offers Structural and Comprehensive (D50 takes them off) |
| O03 Book survey (approved) | BookB | Same three inputs as the code (surveyor, time, fee or no fee), laid out as approved. No gap |
| O06 Mark paid (draft) | J1MarkPaid | Matches the Today window. Leaves out "Reference (optional)" and Online, which the job drawer's version has. Owner's call |
| O18 Edit job details (approved, D54) | J4EditDetails | County is missing. The platform lets the office change it |
| O15 Add a priced line (approved) | J4AddLine | NEW, as registered |
| O16 Send again (approved) | J4Resend | Matches: "Type RESEND to confirm" |
| W04 Job page (approved) | nine pictures | Notes is drawn. Not drawn, and on no approved list: Follow-up Date, Estimated Value, Proposed Survey Date, add a note, log a call (summary, details), priority, who the job is assigned to |
| W05 Review and send (approved) | J4Rev0 to J4RevAsb | "Untick to leave a section out, or change its price" matches. The Quotation page that goes (D8) also edits "Valid for (days)", "Notes to customer" and "Terms & Conditions"; the picture shows "Valid for 30 days" as fixed words and no home for the three |
| W09 Costing (approved) | J4CostA, J4CostEnd | "Adjust section" matches. The Include or Exclude switch on an optional section is not drawn (the example job has none) |
| W11 Report editor (approved) | J4RepB, J4RepPlan, J4RepSketch | Editing a section matches. "Show all sections" is not drawn. The sketch upload goes (D55) |
| W18 Price book (approved) | PbA | Labels are not the platform's ("Labour rate", "Hours in a working day", "Mileage rate", "Materials markup" against "Hourly labour rate", "Vehicle cost per mile", "Material markup"). Not drawn from today's Price book: Labour markup, Wastage allowance, Skip hire, Survey fee, the four deposits. Not drawn from the three pages that go into it (D8): six more rates, the ten fields of add or edit a material, and each priced line's own figures |
| W03 Pipeline (approved) | PipeA | Not drawn: the search box, the two filters (who, survey type), the follow-up date on a card |
| W15 Calendar (approved) | CalB | The calendar itself takes no input. Its booking window (O04, not drawn) has notes, payment method and a new time |
| W38 Quote (approved) | QuoteA | Takes no input itself. O14 Accept or decline (not drawn) has seven: four tick boxes, the typed name, notes, a decline reason |

**Things the office can do today that are on no approved list** (`SURFACES.md`, "What each surface holds"), found through their inputs. Each needs the owner's stays, moves or goes: set a follow-up date; record an estimated value; set a priority; assign a job to a person; add a note and log a call; change a job's survey type, source, proposed survey date or reported problem after it is created; change a quote's valid-for days, notes to the customer and terms; search and filter the pipeline; tick "Added to Contractor Foreman" against each handover file.

### Owed by the agent once he answers

- After question 4: add the owner's answers to `SURFACES.md` and `DECISIONS.md`, then draw corrected pictures, each as its own option beside the approved one: O18 with County, W18 from the register's Price book rows, and whichever of W04, W05, W03 and O06 his answers change. O02 needs its unticked moment.
- D56 (plan B), owed now: draw M05b Place the rooms as two or three options; then redraw the approved J4 pictures that still mention the sketch upload (the report editor at the sketch plan, "No sketch plan uploaded" in the editor's check list, "Report: sketch plan" on Review and send).
- D63: redraw J6 step 5 with "Extend quote" (its red box on the canvas), and Today's card for a lapsed quote.
- D58: redraw Mark paid with the reference box, and the job page showing the reference. D62: Edit job details with survey type, source and reported problem, as its own option with County. D59: once question 4 is answered, draw the capture screen; Operations, the work instruction and the handover pack carry the information when J7 is drawn. D60, D57: the job page has no assigned-to, priority, estimated value, follow-up date or call log.
- The approved customer quote page (W38) and the quote PDF (P02) use stand-in section names the agent wrote ("Damp proofing: walls", "Replastering"). Redraw both with the platform's real names when J5 is walked, as their own option.

### Next journeys, in order

J7 Win the job and hand it over (Handover pack W12, Operations W14, Contractor Foreman reference O08, work instruction P01; the Contractor Foreman files are made when the office asks and uploaded by hand, D52). Then J10, J11, the admin journeys J8, J9, J12, J13, the surveyor's web journey J3, the customer's journey J5, and J2 re-laid as a journey page. For each: read the real words from the code first, draw, look at the pictures, put the page on the canvas with doors and red boxes, link the drafts in `SCREENS.md`, validate, commit, then send the owner the link and the questions.

### After the screens

- Target DATA, INTERFACES and OWNERS (still AS-IS), drafted from the approved journeys and the register and shown to the owner once.
- The design system.
- Reconcile the register both ways (rule 4.10). Known now: eight inputs are asked for in two places, in a room and for the whole property (joist extras, floor insulation, electrical packs, extra hours); room figures silently win. Six register rows are NOT TESTED, all the whole-property timber ones; two test jobs are specified in the session notes of D50 and not yet added.
- Adoption is the owner's. Never set `Adopted: yes`.

### Found along the way, not yet acted on (owner knows unless marked)

- Still pointing at things that go: the payment page and its link email and the job that releases unpaid bookings; the web wizard links on the survey and job pages; the Training menu item, pages and guides.
- Twelve unused database tables from the first migration (listed in `DATA.md`).
- "Structural" and "Comprehensive" survey types come off the target list (D50); two live surveys are Comprehensive.
- Asbestos: priced by the office on every job, box starts empty, sending waits for it (D51 to D53). A named exception to the workbook match; the parity check's expected results are amended through that decision when it is built.
- The three booking emails say "damp survey" whatever the survey type.
- Not yet told to the owner: `parity/scenarios/build_full_coverage.py` is out of date (running it drops a hand-added block from two jobs; do not run it, edit the scenario files directly).
- Backlog from the as-is findings, not started: make survey photos private; enforce roles in the database; rotate the platform email key; fold the split-owner jobs.

### Tools and where things are

- **Hub canvas (what the owner opens):** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs, a Claude Whiteboard, slug `342457ef-8a94-47d1-aef2-f038efdbe21c`. Pages are in its document `board/pages` (p1 to p28; rules p28; decisions p27; J1 is p23, "Questions for others" p24, J4 p25, J6 p26, capture register p22, target Surfaces p11). Elements are documents `elements/e<n>`; the next free number is e1039. Pictures are PNGs uploaded as assets and placed as image elements; existing documents need their current version to be changed.
- **Mock-up canvas (editable sources):** https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf, a Claude Design canvas, slug `375fce29-ac87-42a9-8a53-3bebecb1404e`. Each board is a `project/<Name>.dc.html` file listed in `project/canvas.json`; the `SCREENS.md` Mock-up column links to them. The Python scripts that generated them lived in a session scratchpad and may be gone: read a board's file from the canvas to start from it.
- **Making a picture:** write the board's HTML in the approved look (`LOOK.md`, `tokens.json`), render it to PNG with Playwright over the shared Steel browser (static HTML only, never the live app), look at the PNG, then add the board to the mock-up canvas and the PNG to the hub.
- **Capture register (v1.10):** `cd survey-system && npx tsx scripts/blueprint/app-rows.ts`, then from the repository root `node /home/dominic/app-dc81/scripts/blueprint-register/register.mjs . --merge docs/blueprint/register-merge.json --write`. Surface lists: `python3 /home/dominic/app-dc81/scripts/blueprint-holds.py . --write`. API, messages, agents: `node /home/dominic/app-dc81/scripts/blueprint-register/{api,messages,agents}.mjs . --write`. Live read: `python3 /home/dominic/app-dc81/scripts/blueprint-live.py . --write`. Canvas table pictures: `render2.py`; rules pictures: `gen.py` (both in the session scratchpad, rewrite if lost: static HTML to PNG). Next free canvas element: e1063. Older note: `capture-register.ts` rewrote the register in `DATA.md` and `capture-register.json` (836 rows since 2 January 2027, see above; before that 669: 364 from the app, 295 from the web, 10 NEW; 6 NOT TESTED). The web half is `scripts/blueprint/web-register.ts`, which can be run on its own to print what it reads. It stops if a web file holding an input is neither read nor listed with a reason, if the scan lists a web input site it does not know, or if a control's words cannot be read. Inputs decided but not built go in `NEW_FROM_DECISIONS` in that script.
- **Inventory:** `python3 /home/dominic/app-dc81/scripts/blueprint-scan.py /home/dominic/TyneTees_Damp --write`.
- **Parity, if a test job is touched:** the three commands in `AGENTS.md`; 15 of 15 must pass, and again with `--via-capture`.
- Commit to `main` only, with conventional messages; record each owner answer in `DECISIONS.md` in his words, in the same turn as every file it changes.

| File | Status |
| --- | --- |
| BRIEF.md | APPROVED 2026-12-31 |
| SURFACES.md | APPROVED 2027-01-01 (parts approved, D53) |
| JOURNEYS.md | APPROVED 2026-12-31 |
| SCREENS.md | APPROVED 2027-01-01 (the list of 63, plus M05b added by D56, draft; each row's picture has its own status) |
| LOOK.md | APPROVED 2027-01-01 |
| DATA.md | AS-IS 2026-12-31 |
| RULES.md | AS-IS 2027-01-02 |
| INTERFACES.md | AS-IS 2026-12-31 |
| OWNERS.md | AS-IS 2026-12-31 |
| DECISIONS.md | AS-IS 2026-12-31 |
| tokens.json | APPROVED 2027-01-01 |
