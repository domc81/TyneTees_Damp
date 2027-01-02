# TyneTees_Damp — Blueprint

**Adopted:** no

**Canvas:** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs

**Canvas tool:** Claude Whiteboard (one page per blueprint file)

Standard: `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`

**As-is commit:** babef16

## Where this stands

Last updated 2 January 2027 for standard v1.10 (live read, RULES.md, shared register scripts; see the v1.10 section below, which overrides anything older on this page). Before that: rewritten 1 January 2027 (night), after the capture register was extended to the web platform at the owner's instruction, before any more screens are drawn. Decisions stand at D76 (2 January 2027, evening). At D63 (2 January 2027: sketch plan B; what stays and goes of the office's unlisted abilities; Mark paid reference; installer information all stays; Extend quote). A fresh session can carry on from this section alone; the files it names hold the detail.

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

- **J1 Take a call and book a survey** (canvas page p23): approved in full on 2 January 2027 (D67, D69).
- **J7 Win the job and hand it over** (canvas page p29, elements e1063 to e1102; Journeys page box e1103, arrow e1104; next free e1105). Pictures by `gen_j7.py` and `gen_j7b.py` in the mock folder, on the hub only. Approved 2 January 2027 (D71 to D74): job page once accepted, Mark the deposit paid, the Contractor Foreman window, job page at Won with the owner's heading, the work instruction, the handover pack before and after, job page at Handed over. **Waiting for "approved":** the "Add reference" door on the job page (`J7JobWonB`, D72), Operations before the pack (`J7Ops`), Download all (`J7Hand0B`, D74), Operations locked (`J7OpsLock`), the unlock warning (`J7Unlock`) and the notice on the pack after an unlock (`J7Hand2`), all D75. **Open with the owner:** the moment Operations locks (drawn: at "Mark as handed over"; his words could mean when the CF Estimate is ticked as added); whether an unlock clears the ticks and moves the job back to Won; new words for the small line in the Contractor Foreman window. Told to the owner: today the estimate file and Operations are both worked out afresh from the survey and the current prices each time, so a lock has to keep the figures as they were at handover; this goes into target DATA. Not drawn: On hold or lost (O07), Today's card for an accepted quote.
- **J6 Chase an unanswered quote** (canvas page p26): pictures 1 to 4 approved on 2 January 2027 (D69); pictures 5 to 7 (Extend quote) still wait. The page holds: Today with three quote cards, the job page before and after a reminder, the reminder email; then, redrawn 2 January for D63, Today with a run-out quote, the job page with Extend quote, and the job page after extending. New wording the owner must check: the card sentence "Quote ran out on Sunday." and the history line "Quote extended to 3 March by Claire." (today extending leaves no history line). Pictures: `J6TodayOut`, `J6Job3x`, `J6Job4`, made by `gen_j6b.py`; they are on the hub only, not yet on the mock-up canvas.
- The first New job picture was redrawn without Priority to match the approval (`J1NewJobB`).
- **App journey J2** (canvas page "App: one survey in order"): Property, Outside, Rooms, Works, Whole property and Sent are drawn but draft. It has not been re-laid as a journey page with doors and moments.

### Waiting on the owner (ask these first)

1. Sketch plan: answered, B (D56).
2. Extend quote: answered, yes (D63).
3. J1 and J6 pictures 1 to 4: answered, approved (D69). **Still to approve: J6 pictures 5 to 7** (Today with a run-out quote, the job page with Extend quote, the job page after extending).
4. The three security faults: fixed (D64, D65); the failed gate is accepted as it stands and the owner's sign-in works (D70). F4, F7, F8 and F9 in `FAULTS.md` each still need their own go.
5. The things people can do today that were on no list: all answered (D66, D68). No line is undecided.
6. Where the surveyor fills in the access, health and safety and additional information: answered, in the app, optional (D76). Owed: its app screen, drawn when J2 is re-laid, and a row for it in the screen list for his approval; the 72 register rows move from the web page to that screen then.
7. **Confirm dropping "Online" from Mark paid** (there is no online payment, D9).

### Owed by the agent once he answers

- After question 4: add the owner's answers to `SURFACES.md` and `DECISIONS.md`, then draw corrected pictures, each as its own option beside the approved one: O18 with County, W18 from the register's Price book rows, and whichever of W04, W05, W03 and O06 his answers change. O02 needs its unticked moment.
- D56 (plan B), owed now: draw M05b Place the rooms as two or three options; then redraw the approved J4 pictures that still mention the sketch upload (the report editor at the sketch plan, "No sketch plan uploaded" in the editor's check list, "Report: sketch plan" on Review and send).
- D63: redraw J6 step 5 with "Extend quote" (its red box on the canvas), and Today's card for a lapsed quote.
- D58: redraw Mark paid with the reference box, and the job page showing the reference. D62: Edit job details with survey type, source and reported problem, as its own option with County. D59: once question 4 is answered, draw the capture screen; Operations, the work instruction and the handover pack carry the information when J7 is drawn. D60, D57: the job page has no assigned-to, priority, estimated value, follow-up date or call log.
- The approved customer quote page (W38) and the quote PDF (P02) use stand-in section names the agent wrote ("Damp proofing: walls", "Replastering"). Redraw both with the platform's real names when J5 is walked, as their own option.

### Next journeys, in order

J7 is drawn and waits for the owner (above). Next: J10, J11, the admin journeys J8, J9, J12, J13, the surveyor's web journey J3, the customer's journey J5, and J2 re-laid as a journey page. For each: read the real words from the code first, draw, look at the pictures, put the page on the canvas with doors and red boxes, link the drafts in `SCREENS.md`, validate, commit, then send the owner the link and the questions.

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

- **Hub canvas (what the owner opens):** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs, a Claude Whiteboard, slug `342457ef-8a94-47d1-aef2-f038efdbe21c`. Pages are in its document `board/pages` (p1 to p29; J7 is p29; rules p28; decisions p27; J1 is p23, "Questions for others" p24, J4 p25, J6 p26, capture register p22, target Surfaces p11). Elements are documents `elements/e<n>`; the next free number is e1105. Pictures are PNGs uploaded as assets and placed as image elements; existing documents need their current version to be changed.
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
