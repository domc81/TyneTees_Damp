# TyneTees_Damp — Blueprint

**Adopted:** no

**Canvas:** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs

**Canvas tool:** Claude Whiteboard (one page per blueprint file)

Standard: `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`

**As-is commit:** babef16

## Where this stands

Rewritten 1 January 2027 (late evening), after decision D55. The owner stopped the session here. A fresh session can carry on from this section alone; the files it names hold the detail.

### The job

The owner asked: "Map this project to the blueprint standard. As-is and findings first, change nothing." This is an existing project (standard section 6.2). Steps 1 to 5 are done. The work is in **step 6: draw every target screen, journey by journey, for the owner's approval on the canvas.** No application code is written before adoption; none has been changed by this work.

### Read first, every session

1. `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`. The owner edits it while this project runs through it (v1.7 on 1 January 2027). Check `git -C /home/dominic/app-dc81 log -1 -- docs/BLUEPRINT_STANDARD.md`; if it has moved, read its changelog and reshape these files before anything else.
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
- **J6 Chase an unanswered quote** (canvas page "J6 ..."): Today with three quote cards, the job page before and after a reminder, the reminder email, the job page once the quote has run out.
- **App journey J2** (canvas page "App: one survey in order"): Property, Outside, Rooms, Works, Whole property and Sent are drawn but draft. It has not been re-laid as a journey page with doors and moments.

### Waiting on the owner (ask these first)

1. **Sketch plan by floor: option A or B?** (bottom of step 5 on the J4 page; D55.) A is one row per floor with rooms side by side, nothing new to capture. B is a true map of each floor and needs a NEW step in the app where the surveyor places the rooms; that app screen is not drawn. He asked for "a 2D map of the property", which is B, but has not picked.
2. **Should a quote that has passed its date show "Extend quote"**, on the job page and on Today? (J6 page, step 5.) Today the platform offers it only in the five days before the date, and nothing after. Recommended: yes.
3. **"Approved" for J6** steps 1 to 4, and for the J1 pictures listed above.

### Owed by the agent once he answers

- After question 1: redraw the approved J4 pictures that still mention the sketch upload (the report editor at the sketch plan, "No sketch plan uploaded" in the editor's check list, "Report: sketch plan" on Review and send). If B: draw the app's place-the-rooms screen and add it to the SCREENS list and the register as NEW.
- After question 2, if yes: redraw J6 step 5 with "Extend quote" and amend journey J6 (its red box on the canvas).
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

- **Hub canvas (what the owner opens):** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs, a Claude Whiteboard, slug `342457ef-8a94-47d1-aef2-f038efdbe21c`. Pages are in its document `board/pages` (p1 to p26; J1 is p23, "Questions for others" p24, J4 p25, J6 p26, capture register p22, target Surfaces p11). Elements are documents `elements/e<n>`; the next free number is e958. Pictures are PNGs uploaded as assets and placed as image elements; existing documents need their current version to be changed.
- **Mock-up canvas (editable sources):** https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf, a Claude Design canvas, slug `375fce29-ac87-42a9-8a53-3bebecb1404e`. Each board is a `project/<Name>.dc.html` file listed in `project/canvas.json`; the `SCREENS.md` Mock-up column links to them. The Python scripts that generated them lived in a session scratchpad and may be gone: read a board's file from the canvas to start from it.
- **Making a picture:** write the board's HTML in the approved look (`LOOK.md`, `tokens.json`), render it to PNG with Playwright over the shared Steel browser (static HTML only, never the live app), look at the PNG, then add the board to the mock-up canvas and the PNG to the hub.
- **Capture register:** `cd survey-system && npx tsx scripts/blueprint/capture-register.ts` rewrites the register in `DATA.md` and `capture-register.json` (373 rows, 9 NEW, 6 NOT TESTED). Inputs decided but not built go in `NEW_FROM_DECISIONS` in that script.
- **Inventory:** `python3 /home/dominic/app-dc81/scripts/blueprint-scan.py /home/dominic/TyneTees_Damp --write`.
- **Parity, if a test job is touched:** the three commands in `AGENTS.md`; 15 of 15 must pass, and again with `--via-capture`.
- Commit to `main` only, with conventional messages; record each owner answer in `DECISIONS.md` in his words, in the same turn as every file it changes.

| File | Status |
| --- | --- |
| BRIEF.md | APPROVED 2026-12-31 |
| SURFACES.md | APPROVED 2027-01-01 (parts approved, D53) |
| JOURNEYS.md | APPROVED 2026-12-31 |
| SCREENS.md | APPROVED 2027-01-01 (the list of 63; each row's picture has its own status) |
| LOOK.md | APPROVED 2027-01-01 |
| DATA.md | AS-IS 2026-12-31 |
| INTERFACES.md | AS-IS 2026-12-31 |
| OWNERS.md | AS-IS 2026-12-31 |
| DECISIONS.md | AS-IS 2026-12-31 |
| tokens.json | APPROVED 2027-01-01 |
