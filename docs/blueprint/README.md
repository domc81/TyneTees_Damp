# TyneTees_Damp — Blueprint

**Adopted:** no

**Canvas:** https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs

**Canvas tool:** Claude Whiteboard (one page per blueprint file)

Standard: `/home/dominic/app-dc81/docs/BLUEPRINT_STANDARD.md`

## Where this stands

Rewritten 2 January 2027, at commit-time of D54. A fresh session starts here.

- **Done and approved:** as-is and findings (commit `babef16`); target BRIEF, SURFACES (three parts, D53), JOURNEYS, the SCREENS list of 63 with doors, LOOK and tokens. Journeys walked on the canvas with every picture approved: J4 Review and send (D52, D54). Single pictures approved earlier: see each row's Status in `SCREENS.md`.
- **In progress:** target screens, journey by journey (standard section 6.2 step 6). J1 is drawn and on the canvas; W01 Today and O03 Book survey are approved, the rest of J1 (New job, Mark paid, the job page at its three moments, the three emails) awaits the word "approved". The app journey J2 is drawn in use order (page "App: one survey in order") with six screens approved and the rest draft.
- **Next step:** J6 (chase an unanswered quote), then J7, J10, J11, the admin journeys J8, J9, J12, J13, the surveyor's web journey J3, the customer's journey J5 (redraw the quote page W38 and the quote PDF P02 with the platform's real section names), then J2 re-laid as a journey page.
- **Waiting on the owner:** whether report section 17, Sketch Plan, is always drawn from the app's room plans with the upload removed (option drawn on the J4 page, D54); "approved" for the J1 pictures.
- **Waiting on someone else:** nothing (Q1 was answered by the owner, D51).
- **After the screens:** target DATA, INTERFACES and OWNERS (still AS-IS); the design system; reconcile the register both ways (8 inputs are asked for in two places, room and whole property: see the checker's notes); adoption is the owner's.
- **Tooling:** `npx tsx survey-system/scripts/blueprint/capture-register.ts` regenerates the register; `python3 /home/dominic/app-dc81/scripts/blueprint-scan.py . --write` regenerates `inventory.json`; `blueprint-check.py validate .` must pass before each commit. Hub canvas: https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs. Mock-up canvas: https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf. No application code has been changed by the blueprint work.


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
