# Zero-training rebuild: build report

**Date:** 30 December 2026. **Run:** 29 December 20:02 UTC to 30 December, sprints S1 to S9 plus S4b.
**Reading copy:** https://claude.ai/artifact/BDT4TLTrBRBHvSt14WWmFk (private).
**Spec:** `docs/specs/zero-training.md`. **Contract:** `docs/specs/zero-training-build.md`. **Evidence log:** `docs/specs/zero-training-progress.md`.

## Verdict

The phone app and the new office screens are built, live and passing every check in the contract. No price changed and no real customer was contacted. What nobody has done yet is use it for real: no one has held a real phone at a real wall with a real meter. Do that with the demo job before you give the app to Steven's team.

## What you asked for

The review of 29 December records your question as:

> how do we make the survey app a simple native app that needs zero training yet has the most advanced surveying capability possible for this client, and make the office/admin side equally self-explanatory, with all complexity deterministic and behind the scenes and an intelligence layer on top?

You left the remaining design choices to the build, as long as it met those criteria. "Zero training" means no software training: the surveyor still makes the diagnosis and chooses the remedy.

## What exists now

**For the surveyor: a native app for Android and iPhone**

- Today's jobs, then five plain stages: Property, Outside, Rooms, Works, Check and submit.
- A room is three measurements. The app draws the plan, and a wall is tapped to mark damp and add readings.
- Works lists every treatment for damp, condensation, timber and woodworm. Quantities the app can work out are filled in or suggested, and a suggestion counts only once it is accepted.
- Talk a room through, photograph the meter, or ask for a second look. Each result is a proposal the surveyor accepts or dismisses.
- Photos can be drawn on. Everything works without signal and sends itself later.
- Submit is blocked, with a link to the gap, if something needed for the price or report is missing.

**For the office: one next step at a time**

- **Today** lists what needs doing and why, with one button for each job.
- When a survey is submitted, a draft quote and a draft report are written automatically. Nothing is sent.
- **Review and send** shows both side by side, with anything missing, and sends them once.
- **Job page** shows one job from first call to handover. **Search** finds it by name, postcode or number.
- **Price book** puts rates and materials in one place and shows what a change does to five example jobs before saving.
- **Quote reminders** are built and switched off.

The pricing engine, its mapping and the workbook comparison were not changed. The old web wizard still works as the fallback.

**Screens.** Screenshots of each stage are on the server in `/home/dominic/app-dc81/logs/ttdp-mobile/`: `s4b-*` the app's design, `s5-*` works and submit, `s6-*` talk and meter, `s7-*` Today and Review, `s8-*` job page, search and Price book. Most are in light and dark.

## What you need to do

Most urgent first.

1. **Rotate the platform Resend email key.** It was printed in this run's session output during S2. It was not written to a file or a commit.
2. **Follow up two accepted quotes: CF-DAMP-2026-0009 and CF-DAMP-2026-0017.** The customers accepted (March and July), but both jobs still sit at "Surveyed".
3. **Try the demo job on a real phone.** TT-2026-0037, "ZZTEST Demo — safe to delete", is booked for 31 December at 10:00. It is assigned to the test surveyor, so sign in with the `UX_TTDP_SURVEYOR_*` login in `~/.credentials/.ux-audit-credentials`. On the iPhone, open the TestFlight app twice first so it picks up the latest version. Speak a room, photograph a meter, turn on airplane mode, then submit. The customer address is a test inbox, so sending its quote is safe.
4. **Decide how surveyors get the Android app** (see the rollout runbook).
5. **Press "Mark all as sent" on Today** for the six old jobs whose quotes went out between March and July. It sends no email.
6. **Review the eight old draft quotes** that no longer match current prices. Review blocks sending them until "Update quote" is pressed.
7. **Ask Steven about wording:** the work names customers see (table below), and whether "inject" should mean the option now labelled "Traditional (physical)".
8. **Optional: create an admin test account.** The admin Price book has never been used in a browser.
9. **Switch on quote reminders** when you are ready (see the runbook).

## Not proven

Everything here was built and tested as far as this server allows. These are the gaps.

**The phone**

- No real phone was used. All device testing was on a cloud Android emulator. Vibration, smoothness, low-memory phones, screen readers and fingerprint or face unlock are untested.
- Nothing was seen running on an iPhone. The iPhone update is published with the right version, but nobody has confirmed a phone received it.
- No real speech through a microphone, regional accents or site noise. A spoken clip was fed into a private copy of the app.
- No real meter through a real camera. All meter images were drawn. The reader got 2 of 3 test images right, in S6 and again today, and was confident about the wrong one. That is why the surveyor must confirm every reading.
- Some screens were not re-checked in dark mode or at large text (listed in the progress file under S4b and S6).
- Jump links after a server rejection, submitting while a photo is still uploading, and an AI failure during a survey were proven in tests only.

**The office**

- No admin has signed in to a browser. The admin Price book was checked as a rendered page, and its Save has never been pressed. The admin's view of all jobs in the phone API was tested in code, not over the web.
- A real Resend failure during a reminder was not tested.
- The old wizard's own Submit button, and its read-only view of an app survey, were not tested in a browser.
- "Mark all as sent" was pressed on test jobs only.
- A genuinely expired sign-in and a failed photo upload to storage were not tested.

## Live check of every feature

Run on the live site on 30 December, before the test data was removed.

| Feature | Result |
|---|---|
| Phone API: sign-in, jobs, save, photos, submit, access rules | 24 of 24 |
| All four survey types priced from the app equal the old route | 4 of 4 to the penny: £18,789.47, £16,539.95, £13,462.24, £13,364.75 |
| Talk, meter and second look | Pass; meter 2 of 3 |
| Automatic draft quote and report | 6 of 6, nothing emailed |
| Review and send | Pass on the second attempt, on a job never emailed before. One email, to the test inbox |
| Today | 8 of 8, compared with a separate database query |
| Quote reminders, switched off | One quote was eligible and nothing was sent |
| Job page and search | Pass; a surveyor cannot see other people's jobs |
| Price book, read and preview | Pass; five example jobs match their baselines, nothing written |
| Public quote, payment and report pages | Pass; a wrong link shows nothing |
| Web wizard for an older survey | Page and script load, signed-in access works, signed-out does not |
| Workbook comparison, both routes | 15 of 15 and 15 of 15 |
| App tests, shared-core and office scripts, lint, build | 371 of 371; 8 of 8; 8 of 8; 18 existing warnings; build passes |

"Page loads" for the wizard means the page, its script and its data were fetched. It was not clicked through today.

### Phone app release state

| | Android | iPhone |
|---|---|---|
| Installed build | `f57d2085-8723-4c71-ae10-b6affb25b694` (version code 4) | TestFlight `5bf5e1e7-3cb5-4436-892f-79ccead6a7a2` (build 2) |
| Update channel | `preview` | `production` |
| Latest update | S6, version matches the build | S6, version matches the build |
| Current code needs a new build? | No | No |

Nothing in the app has changed since that update. Android download: https://expo.dev/artifacts/eas/zvu9H_jvxIq7QY8-asILQU7HMPhmpVKx0AHwSKWzGKs.apk (the link expires on 29 March 2027).

## Evidence by sprint

| Sprint | What proved it |
|---|---|
| S1 Survey core | Every field is bound once. 36 of 36 live surveys convert and back. Parity 15 of 15 through the new capture route |
| S2 Phone API | 23 of 23 live checks on the first run, including other people's surveys refused |
| S3 App foundation | 14 of 14 sign-ins after the crash fix. Offline start and queued saves work |
| S4 Capture | Damp wall, two readings and a marked-up photo followed from the device to the live database |
| S4b Design | 24-item checklist: 20 met, 4 met with a qualification, none failed |
| S5 Works and submit | Four survey types equal to the penny. A survey done by hand in the app matched the workbook at £716.69 |
| S6 Intelligence | Nothing suggested reaches the survey before it is accepted, on the device and in tests |
| S7 Office flow | Two submits at once give one quote. Two sends at once give one email. Reminders proven on a test job |
| S8 Office structure | All nine job stages checked. Price tables identical before and after |
| S9 Close-out | The table above, the purge and the final checks below |

## Defects found and fixed

About 50 are listed in the progress file. These are the ones worth knowing.

**In the product**

- **Sign-in left a dead, blank screen in about 4 of 10 attempts** (S3). Only the device showed it.
- **Voice notes never worked on Android** (S4). The permission prompt put the app in the background, which stopped the recording.
- **The Today card went blank when the phone changed between dark and light** (S4b), which many phones do every day.
- **A camera photo could wait a minute to send** (S4).
- **The meter reader failed every time after a prompt change** (S6).
- **The AI suggested "red, urgent" when nobody had said so** (S6). It now proposes urgency only when it is spoken.
- **Two calendar buttons, Confirm Payment and Reschedule, crashed when pressed** (S8). They were broken before this build.
- **Sign out fell off the screen on a short laptop** (S8).

**In the run's own checking**

- **The first workbook comparison through the new route passed but proved nothing** (S1). It copied the original answers straight through. The test was tightened, failed, and then passed honestly after fixes. Those fixes were made without the written diagnosis the method requires.
- **A live email key was printed** (S2) by a query that read a whole settings table.
- **An update was published that no phone could receive** (S4), because a small settings file changed the app's version fingerprint.
- **`eas update` published nothing and said nothing** (S5), because the tool was not installed under that name.
- **The send check failed in this sprint because it can only pass once per job** (S9). The test job had been emailed in S7, so the duplicate-send guard rightly refused. The same checks passed on a job never emailed.

## Known limitations and follow-ups

1. **Deleting a survey can break new job creation.** Project numbers are the number of surveys plus one. If an older survey is deleted, the next job gets a number already in use and fails. This predates the build and was found in this sprint. The demo removal script refuses to run in that case.
2. **Review says "Sent" when a newer draft quote exists** for a job already sent. It is safe, but the wording is wrong.
3. **Room area is length times width, including for L-shaped rooms.** Please confirm that is acceptable.
4. **Changing the phone's text size restarts the app.** Saved work survives. Fixing it needs a new build.
5. **Original photos are in a public storage area,** at an address that can be worked out from the marked-up photo's.
6. **Ten older surveys have lines priced from fields the new app does not offer.** They keep their price, but the app could not create them.
7. **A price suggestion must be accepted for two items the old wizard assumed:** timber floor strip and resin top coat.
8. **Membrane with tanking in one room, or active with passive extraction in one room, cannot be recorded.** The app makes them either-or.
9. **The training guides show the old screens.** Each now says so at the top. They need rewriting.
10. **Old wizard and app edits to the same survey at the same moment** could overwrite a photo entry.
11. **Drawings on a photo stay on the phone that drew them.** Another phone starts from the original.
12. **The live test scripts need new test jobs** before they can be run again (`docs/DEPLOYMENT.md`).

### Work names customers see on quotes

For Steven to choose. A change affects new quotes only.

| Shown now | Suggested |
|---|---|
| Plastering | Replastering and finishing |
| Strip Out | Stripping out |
| Wall Membrane | Wall membrane system |
| Preparatory Work | Preparation |
| Dpc Traditional | Damp proof course (injected) |
| Mould Treatment | Mould treatment |
| Humidistat Fan | Humidity-controlled extractor fan |
| Piv Loft | Whole-house ventilation unit (loft mounted) |
| Piv Wall | Whole-house ventilation unit (wall mounted) |
| Timber Treatments | Timber treatment |
| Floor Resin | Liquid damp proof membrane to floor |
| Floor Joists Decking | Floor joists and boards |
| Asbestos Testing | Asbestos testing |
| Spray Treatments | Spray treatment |
| Dpc Digital | Electronic damp proof course (Mursec) |
| Cementitious Tanking | Waterproof tanking to walls |
| Loft Hatch Enlarge | Enlarge the loft hatch |
| Loft Hatch New | New loft hatch and ladder |
| Aquaban | Water-repellent treatment to outside walls |
| Passive Vent | Passive ventilation unit |
| Dryaire Cvent | Continuous ventilation unit (Dryaire CVent) |
| Drains | Drainage work |
| Joinery Ducting | Boxing in of ducting |
| Project Overheads | Project costs |

"Airbricks" needs no change.

## Choices made for you

Say if you want any of these changed. The full list is in the progress file under each sprint's "Judgement calls".

- If the phone and the server both changed the same answer, the phone wins.
- A submitted survey is read-only in the app. The office can still edit it.
- Surveyors, and office staff using the app, see only jobs assigned to them. Admins see all.
- The app locks after 15 minutes away, if the phone has a passcode.
- Resubmitting a survey reprices its unsent quote. An existing report changes only when someone presses "Rebuild report".
- "Send reminder" on Today works even with automatic reminders off, because a person pressed it. The limit is one a day per quote.
- "Mark paid" on Today emails the customer a booking confirmation, as it always has. The dialog says so.
- Office staff can see the Price book but not change it.
- "Older" on Today means more than 30 days.
- The second look never blocks a submit and is not saved.
- Customer emails still say "enquiry". Everywhere in the office it is now "job".

## Test data and baseline

Six test jobs were removed, with their quotes, reports, photos, plans, notifications and four email records. A copy of the rows is in `/home/dominic/backups/ttdp-zero-training-prepurge-2026-12-30/`; the ten test image files were not copied.

| Table | At start | Now | Difference |
|---|---|---|---|
| Enquiries | 38 | 39 | demo |
| Surveys | 36 | 37 | demo |
| Customers | 35 | 36 | demo |
| Bookings | 39 | 40 | demo |
| Survey rooms | 48 | 48 | none |
| Quotations | 53 | 53 | none |
| Reports | 25 | 25 | none |
| Emails logged | 49 | 49 | none |
| Payments | 12 | 12 | none |

The demo job also has three activity entries, which were not in the starting count. No other difference was found, and no real activity arrived during the run.

**Demo job ids:** enquiry `bfb1ca0e-bb7e-4c0f-b276-03fa91500ef0`, survey `ccf94dea-2a5d-4e78-aa9d-23efbd9b97ce`, booking `5365e692-fc2d-4e52-aa79-e5d15bd34cec`, customer `9bfa3c25-35d7-4410-a601-fe26fd1da1a4`.

**To remove it,** from `/home/dominic/TyneTees_Damp`:

```
docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres < survey-system/scripts/mobile/remove-demo-job.sql
```

Remove it **before the first new real job is created**. After that the script refuses, for the numbering reason above. It was rehearsed and rolled back: the counts returned to the starting figures. Photos taken on the demo must be deleted separately; the script names the two folders.

## Runbook: quote reminders

**What it does.** Each day at 10:00 UTC it emails customers who have not answered a quote, once from day 3 and once from day 7 after sending. It covers only jobs at "Sent" with a quote still in date and an email address. It never emails anyone who has accepted or declined.

**Day one, on today's data: nobody.** No quote was sent in the last 10 days. Marking the six old jobs as sent does not change that, because their quotes are too old for either window. The first emails go to quotes sent from now on, three days later.

1. **See who would be emailed.** This sends nothing:

```
C=$(docker ps --format '{{.Names}}' | grep es4ws4gosc4g84gkosk4c008)
docker exec $C sh -c 'wget -q -O- --header="Authorization: Bearer $CRON_SECRET" --post-data="" "http://0.0.0.0:3000/api/cron/quote-chasers?dry_run=1"'
```

2. **Switch on.** There is no screen for this:

```
docker exec -i supabase-db-y04kk0wwoswogw0oowcs04gw psql -U supabase_admin -d postgres -c "update platform_settings set value='true' where key='quote_chaser_enabled'"
```

3. **Watch the first week.** Each reminder shows in the communication log as `quote_reminder`. Check the first few reached the right people.
4. **Switch off** at any time: the same command with `value='false'`. It takes effect at the next run.

## Runbook: giving the app to Steven's team

1. Finish the demo job on your own phone first, on both platforms if you can.
2. Surveyors sign in with their existing platform login. They see only jobs assigned to them.
3. **Android:** send the download link above. The phone asks for permission to install from that source. The link expires on 29 March 2027, so for anything longer use a private Play Store track. That needs a Play developer account and a check of one audio permission first.
4. **iPhone:** testers in the current internal TestFlight group must be users on the App Store Connect account. To invite others, create an external group, which needs a short Apple review. A TestFlight build lasts 90 days, so plan a new one before the end of March 2027.
5. Start with one surveyor and one real job. The office should compare the draft quote with what they expected before sending.
6. Later fixes arrive by update. The app picks one up the second time it is opened.

**Retiring the web wizard.** Keep it until every surveyor has completed several real jobs in the app, no unfinished survey remains in the wizard, and the training guides are rewritten. Then make it read-only for all surveys before removing it. It is still needed to view older surveys.

## Candidate standard lessons

1. **A round-trip test must destroy the original.** If the source document is still available, the test can pass by copying it (S1).
2. **Never `select *` from a settings table.** The facts block should name tables that hold secrets (S2).
3. **For native apps, a device pass is a gate step.** The worst defects of this run (S3, S4, S4b) passed every unit test.
4. **Prove a mobile update by listing it and matching its runtime version.** Exit code 0 and silence are not evidence (S4, S5).
5. **Change theme, text size and network with the screen open,** not only before opening it (S4b).
6. **State whether each harness can be repeated.** A send test that meets a duplicate-send guard passes once per entity, so it needs a fresh one (S9).
7. **Purging can break count-based numbering.** Check how identifiers are generated before deleting rows (S9).
8. **Allow one deliberate demo entity after the purge,** itemised in the baseline and with a rehearsed removal script (S9).
9. **Sign-in accounts for every role belong in pre-flight.** Having no admin test account left the admin half unproven in S2 and S8.

## Final checks

Measured on the live site after the close-out commit `871322a` was deployed. Only this section was edited afterwards, and the same checks were run once more after that edit went live.

| Check | Result |
|---|---|
| Nothing uncommitted, and the server copy equals GitHub | Yes |
| Live site | Sign-in page 200, home 200, phone API refuses a caller with no sign-in (401), no errors in the log since the deploy |
| Quote reminders | Off |
| Price change log | 2 entries, the same as at the start |
| Emails during the run | 4, all to `delivered@resend.dev`; those rows were then removed with the test jobs |
| Workbook comparison | 15 of 15 |
