# TyneTees_Damp — Data

**Status:** AS-IS 2026-12-31

Read from the live database and the code at commit `d37cf56`. 50 tables; the ones a person would recognise are below, then the rest in one table. Counts are live rows on 31 December 2026. "Who or what may move it" lists what the code does today, including where nothing checks the move.

## Job (table `enquiries`, 39 rows)

**What it is:** one customer enquiry from first call to handover; called a "Job" on screen.  **Relates to:** one customer; one assigned staff member; has surveys, activity, notifications, sent messages.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| New | Logged, nothing booked | Awaiting payment, Booked, On hold, Lost | Office (Convert and Book); any stage by dragging on the board |
| Awaiting payment | Slot held, survey fee not paid | Booked; back to New | Office (Mark paid); the timed job when the fee expires |
| Booked | Survey in the diary | Surveyed | Surveyor submitting, from the app or the wizard |
| Surveyed | Survey submitted, documents drafted | Sent | Office (Review and send; "Mark all as sent") |
| Sent | Quote and report with the customer | Won, Lost | Customer answering the quote; office |
| Won | Customer accepted | Handed over | Office (Mark as handed over) |
| Handed over | Passed to Contractor Foreman | none | n/a |
| On hold | Waiting, with a reason | any | Office |
| Lost | Declined or abandoned, with a reason | none by the product | Customer declining; office |

Nothing checks a manual move: the board and the drawer allow any stage to any stage. Eight places in six files write the stage. The database allows 16 stage values; the code uses 9; live data holds 4 (New 2, Booked 11, Surveyed 25, Lost 1). No live job is Sent, Won or Handed over, although 11 quotes have been sent and 4 accepted.

**Holds personal or sensitive data:** yes: customer name, email, phone, site address, the reported problem and free-text notes.

## Customer (table `customers`, 36 rows)

**What it is:** the person or company a job belongs to.  **Relates to:** jobs, surveys, sent messages.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| (none) | A customer has no states | n/a | n/a |

The same name, phone, email and address are also copied onto the job, the survey and the booking. One function copies edits outward from the job (`propagateEnquiryContactDetails` in `survey-system/src/lib/supabase-data.ts`), called from one place. Live data: customer and job disagree on 1 email, 3 phones and 6 postcodes.

**Holds personal or sensitive data:** yes: name, email, phones, postal address, notes.

## Survey (table `surveys`, 37 rows; rooms in `survey_rooms`, 49 rows)

**What it is:** what the surveyor recorded at one property, with its rooms, photos and readings.  **Relates to:** one job, one customer, one surveyor; has rooms, bookings, quotes, one report.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Draft | Created at booking; may be part-filled | Completed | Surveyor submitting |
| Completed | Submitted | none | n/a |

"Is it submitted" is held four ways (the status, a `survey_completed` flag, a key inside the survey data, and the job's stage); two live surveys disagree with themselves. Three more status values and three completion columns exist that nothing reads or writes. The capture is stored twice for app surveys: the app's own form (`capture_data`) and the older form the pricing reads (`survey_data`, `room_data`), kept in step by `survey-system/src/lib/survey-core/`. About twelve places write `survey_data`, using two unrelated ways of avoiding overwrites.

Survey types the product can price and report: damp, condensation, timber, woodworm. The type list still offers "structural" and "comprehensive", which lead nowhere; two live jobs are "comprehensive". Target (D50): both come off the list; Steven does not offer them.

**Holds personal or sensitive data:** yes: name and address, photos of the inside of a home, voice-note text, notes.

## Booking (table `survey_bookings`, 40 rows)

**What it is:** a slot in a surveyor's diary at a customer's address.  **Relates to:** one survey, one surveyor; may have a survey-fee payment.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Provisional | Held until the survey fee is paid | Scheduled, Cancelled | Office (Mark paid); timed job on expiry |
| Scheduled | Confirmed | Completed, No show, Cancelled | Office or the surveyor, by hand on the calendar |
| Completed | Visit happened | none | n/a |
| No show | Nobody home | none | n/a |
| Cancelled | Released | none | n/a |

This is the only record with a written table of allowed moves (`validateStatusTransition` in `survey-system/src/lib/calendar-types.ts`); two of the seven places that change a booking use it. Nothing marks a booking completed when its survey is submitted: 23 live bookings are still Scheduled on finished surveys.

**Holds personal or sensitive data:** yes: customer name, phone, email, address, notes.

## Payment (table `payments`, 12 rows)

**What it is:** a survey fee or a deposit the office expects, with a private link.  **Relates to:** a booking (fee) or a quote (deposit).

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Pending | Expected | Paid, Cancelled | Office (Mark paid, four screens, two code paths); timed job |
| Paid | Recorded by hand, with the method | none | n/a |
| Cancelled | Fee expired or released | none | n/a |
| Refunded, Failed | Allowed by the database | n/a | Nothing writes them |

No money moves through the product. The two code paths that mark a payment paid differ: one refuses unless the payment is pending, the other does not check.

**Holds personal or sensitive data:** yes: amounts, a note, and the private link token.

## Quote (table `quotations`, 53 rows; lines in `quotation_sections`, 247 rows)

**What it is:** a frozen price for a survey, with its own private link. A survey can have several versions.  **Relates to:** one survey; has sections, views, one acceptance record, reminders, a deposit payment.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Draft | Written, not sent. Rewritten whenever the price changes | Sent | Office sending (three routes) |
| Sent | With the customer | Viewed, Accepted, Declined | Customer opening or answering |
| Viewed | Customer has opened it | Accepted, Declined | Customer |
| Accepted | Signed by the customer | none | n/a |
| Declined | Refused, with a note | none | n/a |
| Expired, Superseded | Allowed by the database | n/a | Nothing writes them: 11 live quotes are past their date and still read Sent or Viewed, and old drafts stay Draft (38 live) |

**Holds personal or sensitive data:** yes: customer name and address, the price, the private link token. The acceptance record (`quotation_acceptances`, 4 rows) also holds the typed signature, the visitor's network address and device.

## Report (table `survey_reports`, 25 rows)

**What it is:** the written survey report for the customer, built from the survey at a moment in time.  **Relates to:** one survey; has views.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Generated | Built, waiting for the office | Reviewed, Finalised, Published | Office (report editor; Review and send) |
| Reviewed | Office has read it | Finalised | Office (report editor) |
| Finalised | Locked | Published; back to Generated on regenerate | Office |
| Published | Has a private link | Finalised (unpublish); Generated (regenerate) | Office |
| Draft | The column default | n/a | Nothing writes it |

The report editor insists on Finalised before Published; Review and send publishes straight from Generated. Whether a report has been sent is a date on the report, not a state.

**Holds personal or sensitive data:** yes: customer name, address, findings, photos, the email it was sent to.

## Staff member (table `user_profiles`, 10 rows)

**What it is:** a person who can sign in, with a role.  **Relates to:** every "who did it" field.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Active | Can sign in | Inactive | Admin (Team) |
| Inactive | Blocked at sign-in | Active | Admin |
| Must change password | Forced to set a new one on the web | cleared | The person |

Roles: admin 5, office 2, surveyor 3.

**Holds personal or sensitive data:** yes: name, email, phone, qualifications.

## Price book (tables `pricing_config` 18, `materials_catalog` 34, `costing_line_templates` 220, `costing_sections` 44)

**What it is:** every rate, material price and priced line the costing uses.  **Relates to:** every price; changes are logged in `pricing_change_log`.

| State | Meaning | Can move to | Who or what may move it |
| --- | --- | --- | --- |
| Active | Used in pricing | Inactive | Admin only (enforced by the database) |
| Inactive | Kept, not used (7 materials) | Active | Admin only |

**Holds personal or sensitive data:** no personal data. Commercially sensitive: cost prices and markups.

## The rest

| Record | Table | Rows | What it is | States | Personal data |
| --- | --- | --- | --- | --- | --- |
| Job history | `enquiry_activity` | 119 | What happened to a job, in order | none | Names in titles |
| Task snooze | `job_task_state` | 0 | "Not needed" and snooze on Today | snoozed, dismissed | no |
| Drafting run | `survey_documents` | 0 | Lock for writing the draft quote and report | running, ready, failed | no |
| Quote reminder | `quote_reminders` | 0 | One row per reminder sent | claimed, sent | no |
| Quote view, report view | `quotation_views`, `report_views` | 47, 121 | Each time a customer opened a link | none | Network address, device |
| Sent message | `communication_log` | 49 | Every email sent | sent, failed, logged | Recipient name, email |
| Notification | `notifications` | 1,230 | Bell items for staff | read, unread | Names in text |
| Notification setting | `notification_preferences` | 19 | Which events notify | on, off | no |
| Working hours, absence | `surveyor_availability`, `availability_blocks` | 34, 1 | When a surveyor can be booked | active | Absence reason |
| Company | `company_profile`, `company_locations` | 1, 12 | Name, addresses, numbers, document wording | active | Business only |
| Settings | `platform_settings` | 9 | Switches, and the email provider's secret key | none | Secret key |
| On-hold wording | `on_hold_message_templates` | 6 | What the customer is told per reason | active | no |
| Installer notes | `survey_installer_info` | 5 | Site notes for the installers | complete | Site notes |
| Operative costs | `survey_subcontractor_costs` | 16 | Pay and assignment per section | none | Operative name as text |
| Section adjustment | `costing_section_adjustments` | 19 | Per-survey price adjustment and inclusion | included | no |
| Example jobs | `pricing_smoke_baselines` | 5 | Last-accepted prices for five test jobs | none | no |
| Report template | `report_templates` | 4 | Section layout per survey type | none | no |
| Customer-page errors | `client_errors` | 0 | Errors seen on customer pages | none | Device |
| Unused | 12 tables from the first schema, and `photos` | 0 | Nothing reads or writes them | n/a | n/a |

Files: two storage areas, both public. `survey-photos` holds 152 photos of customers' homes; `company-assets` holds the logo and the drawn plans.

<!-- capture-register:start -->
## Capture register

Generated by `survey-system/scripts/blueprint/capture-register.ts` on 2027-01-02. Do not edit by hand: run the script. 847 rows, 10 marked NEW: 542 from the surveyor app, 295 from the web (office, admin, sign-in, customer), 10 decided and not built.

How to read "Workbook cell": the script changed that one input in the full-coverage test jobs and lists the quantity cells (column F of the COSTING sheet) of every priced line that moved. "NOT TESTED" means no full-coverage job sets that input, so the script could not prove a cell.

How to read the web screens (IDs starting W, O and H): the script reads every form control in 33 web files. A screen ID is the target screen the input belongs to; "Where it is today" says which page holds it now. "Field in the code" is what the control is bound to and how that file saves; it is NOT PROVED input by input. Labels in [square brackets] are controls with no label of their own. "Required" is only the mark on the control: checks made when saving are not read.

Not read, each for a stated reason: `components/ui/input.tsx` (the control itself); `components/calendar/SurveyorSelect.tsx` (the control itself: the surveyor list; each use of it is read); `components/ui/confirm-dialog.tsx` (the control itself: the type-a-word box of a confirmation; its callers are read); `components/admin/NumberField.tsx` (the control itself); `components/prices/PriceInput.tsx` (the control itself); `app/materials/page.tsx` (search and filter on a read-only list that goes); `components/wizard/AdditionalWorksStep.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `components/wizard/CondensationFields.tsx` (web wizard: goes (D2, D13)); `components/wizard/DampFields.tsx` (web wizard: goes (D2, D13)); `components/wizard/ExternalInspectionStep.tsx` (web wizard: goes (D2, D13)); `components/wizard/PhotoCapture.tsx` (web wizard: goes (D2, D13)); `components/wizard/ReviewStep.tsx` (web wizard: goes (D2, D13)); `components/wizard/RoomInspectionStep.tsx` (web wizard: goes (D2, D13)); `components/wizard/SiteDetailsStep.tsx` (web wizard: goes (D2, D13)); `components/wizard/TimberFields.tsx` (web wizard: goes (D2, D13)); `components/wizard/WoodwormFields.tsx` (web wizard: goes (D2, D13)).

Files the scan lists that hold no form control of their own, and the file read in their place: `survey-system/src/app/admin/prices/page.tsx` (W18 Price book) places `components/prices/PriceBookView.tsx`; `survey-system/src/components/prices/PriceBook.tsx` (W18 Price book) places `components/prices/PriceBookView.tsx`; `survey-system/src/app/jobs/[id]/page.tsx` (W04 Job page) places `components/today/MarkPaidDialog.tsx` and `components/ui/confirm-dialog.tsx`; `survey-system/src/components/job/JobScreen.tsx` (W04 Job page) places `components/today/MarkPaidDialog.tsx` and `components/ui/confirm-dialog.tsx`; `survey-system/src/components/review/ReviewScreen.tsx` (W05 Review and send) places `components/review/PriceDrivers.tsx` and `components/ui/confirm-dialog.tsx`; `survey-system/src/components/today/TodayHome.tsx` (W01 Today) places `components/today/MarkPaidDialog.tsx` and `components/ui/confirm-dialog.tsx`; `survey-system/src/components/today/OlderSection.tsx` (W01 Today) places `components/ui/confirm-dialog.tsx`; `survey-system/src/components/ui/use-confirm.tsx` (every screen that asks "are you sure?") places `components/ui/confirm-dialog.tsx`.

Controls read and left out (12): components/EnquiryDrawer.tsx:311: the edit-in-place controls themselves; each use of them is read further down; components/EnquiryDrawer.tsx:436: the edit-in-place controls themselves; each use of them is read further down; components/EnquiryDrawer.tsx:542: the edit-in-place controls themselves; each use of them is read further down; components/EnquiryDrawer.tsx:600: the edit-in-place controls themselves; each use of them is read further down; app/survey/[projectId]/report/page.tsx:836: shown only, cannot be typed in; app/survey/[projectId]/report/page.tsx:1423: drawn by SketchUpload in the same file; its file chooser is read there; app/survey/[projectId]/installer-info/page.tsx:70: draws each question from the list in types/installer-info.types.ts, which is read instead; app/survey/[projectId]/installer-info/page.tsx:85: draws each question from the list in types/installer-info.types.ts, which is read instead; app/survey/[projectId]/installer-info/page.tsx:101: draws each question from the list in types/installer-info.types.ts, which is read instead; app/survey/[projectId]/installer-info/page.tsx:122: draws each question from the list in types/installer-info.types.ts, which is read instead; app/survey/[projectId]/installer-info/page.tsx:313: drawn by InstallerPhotoUpload.tsx, which is read; app/admin/costing/page.tsx:716: drawn by SectionDefaultAdjInput in the same file; its box is read there.

Actions (rows whose "How it is entered" starts with "pressed"): the script reads every press in 103 files of the web platform and the app and sorts each one. 174 rows are presses that change a record, send something or make a choice; the last column but one names what the press calls in the code. 34 presses only go to another screen: those are doors and are in SCREENS.md, not here. 252 only show, hide, open, close, sort or page something and are not rows. 17 more are drawn once for each item of a list and carry that item's name: the item is an input row already (a work's switch, a defect tile, a wall). A press that first asks "are you sure?" is one row, on the button the person pressed. Where the press is handed to another file the row says NOT PROVED.

Files that handle a press and are not read, each for a stated reason: `survey-system/src/app/error.tsx` (error page: "Try again" only); `survey-system/src/app/not-found.tsx` (page-not-found: a way back only); `survey-system/src/components/PublicErrorFallback.tsx` (error page on a customer link: "Try again" only); `survey-system/src/components/job/Fold.tsx` (the control itself: a section that folds open and shut); `survey-system/src/app/survey/[projectId]/wizard/page.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `survey-system/src/components/wizard/AudioRecorder.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `survey-system/src/components/wizard/SurveyContextHeader.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `survey-system/src/components/wizard/UrgencySelector.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `survey-system/src/components/wizard/WizardStepper.tsx` (web wizard: goes (D2, D13); the app captures the same survey); `survey-system/src/components/training/TableOfContents.tsx` (training pages: go (D5)); `survey-system/src/components/training/TrainingImage.tsx` (training pages: go (D5)); `mobile/components/Avatar.tsx` (the control itself: each screen that uses it is read); `mobile/components/TextField.tsx` (the control itself: each screen that uses it is read); `mobile/components/capture/ChoiceChip.tsx` (the control itself: each screen that uses it is read); `mobile/components/capture/NumberField.tsx` (the control itself: each screen that uses it is read); `mobile/components/room/IssueTile.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/Button.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/Card.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/Chip.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/EmptyState.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/IconButton.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/ListRow.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/NumberPad.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/PressableScale.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/SegmentedControl.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/Sheet.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/StepCapsule.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/SwitchCard.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/SyncPill.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/Toast.tsx` (the control itself: each screen that uses it is read); `mobile/components/ui/TrafficLight.tsx` (the control itself: each screen that uses it is read); `mobile/lib/app.tsx` (the frame around every screen; it draws nothing a person presses to change a survey).

What the script still cannot see: dragging a job card to another column on the board, dragging a booking on the calendar, and the customer's signature drawn on the quote. Each is one thing a person does today with no press behind it.

### M04a Property

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 1 Property | 1 |  | Front of the property |  | photo | yes. The app says: "Take a photo of the front of the property." | none: not a priced figure | mobile/components/stages/Property.tsx:106 |
| 1 Property | 2 | When, and what was it like? | [survey date] Day before / Day after |  | chosen, date | no | none: not a priced figure | mobile/components/stages/Property.tsx:112 |
| 1 Property | 3 | When, and what was it like? | Weather |  | chosen: Dry / Light Rain / Heavy Rain / Overcast / Sunny / Cold / Frost / Snow | no | none: not a priced figure | mobile/components/stages/Property.tsx:113 |
| 1 Property | 4 | When, and what was it like? | Temperature | °C | typed, number | no | none: not a priced figure | mobile/components/stages/Property.tsx:120 |
| 1 Property | 5 | What kind of building? | Property type |  | chosen: Detached House / Semi-Detached House / Terraced House / End Terrace / Flat / Bungalow / Maisonette / Other | no | none: not a priced figure | mobile/components/stages/Property.tsx:135 |
| 1 Property | 6 | What kind of building? | Which floor is the flat on? | floor | typed, number | no | none: not a priced figure | mobile/components/stages/Property.tsx:143 |
| 1 Property | 7 | How is it built? | Construction type |  | chosen: Cavity Brick / Solid Brick / Stone / Timber Frame / Concrete / Mixed Construction / Other | no | none: not a priced figure | mobile/components/stages/Property.tsx:158 |
| 1 Property | 8 | Roughly when? | Build years |  | chosen: Pre-1900 / 1900-1919 / 1920-1939 / 1940-1959 / 1960-1979 / 1980-1999 / 2000+ | no | none: not a priced figure | mobile/components/stages/Property.tsx:168 |
| App | 1 |  | Take a photo of the front of the property |  | pressed | no | changes or sends: onAdd (handed to the screen that uses it; NOT PROVED) | mobile/components/stages/Property.tsx:214 |

### M04b Outside

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 2 Outside | 1 | What did you see? Roof and chimney | Defective pointing to chimney stack |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 2 | What did you see? Roof and chimney | Defective flashings to chimney stack |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 3 | What did you see? Roof and chimney | Defective pointing to ridge tiles |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 4 | What did you see? Roof and chimney | Defective pointing to verge |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 5 | What did you see? Roof and chimney | Defective pointing to hips |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 6 | What did you see? Roof and chimney | Slipped roof slates |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 7 | What did you see? Roof and chimney | Loose roof slates |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 8 | What did you see? Roof and chimney | Missing roof slates |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 9 | What did you see? Gutters | Defective rainwater goods |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 10 | What did you see? Gutters | Blockage/vegetation to rainwater goods |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 11 | What did you see? Walls and openings | Defective pointing to external walls |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 12 | What did you see? Walls and openings | Perished external paintwork |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 13 | What did you see? Walls and openings | Wet rot noted to external joinery timbers |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 14 | What did you see? Walls and openings | Perished external brickwork |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 15 | What did you see? Walls and openings | Defective perimeter joint |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 16 | What did you see? Walls and openings | Cracks/movement to walls |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 17 | What did you see? Walls and openings | Cracks/movement to lintels |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 18 | What did you see? Ground | High external ground levels |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:123 |
| 2 Outside | 19 | What did you see? | Nothing to report |  | chosen | no | none: not a priced figure | mobile/components/stages/Outside.tsx:147 |
| 2 Outside | 20 | What did you see? | [photos, under each defect chosen] |  | photo | no | none: not a priced figure | mobile/components/stages/Outside.tsx:164 |
| 2 Outside | 21 | What did you see? | [photos, under each "Something else" defect] |  | photo | no | none: not a priced figure | mobile/components/stages/Outside.tsx:204 |
| 2 Outside | 22 | Any worries? | Wall ties |  | switch | no | none: not a priced figure | mobile/components/stages/Outside.tsx:216 |
| 2 Outside | 23 | Any worries? | Cracking |  | switch | no | none: not a priced figure | mobile/components/stages/Outside.tsx:224 |
| 2 Outside | 24 | How is the outside overall? | How is the outside overall? |  | chosen: Urgent / Recommended / Advisory | no | none: not a priced figure | mobile/components/stages/Outside.tsx:236 |
| 2 Outside | 25 | Anything to add? | Notes |  | typed or spoken | no | none: not a priced figure | mobile/components/stages/Outside.tsx:241 |
| App | 1 |  | Nothing to report |  | pressed, a choice | no | sets setNothing on the screen; kept when the screen is saved (NOT PROVED) | mobile/components/stages/Outside.tsx:147 |
| App | 2 | Talk it through: what it heard | Not this |  | pressed | no | changes or sends: () => notThis(item.id) | mobile/components/talk/ProposalCard.tsx:96 |
| App | 3 | Talk it through: what it heard | Add |  | pressed | no | changes or sends: () => add([item.id]) | mobile/components/talk/ProposalCard.tsx:112 |
| App | 4 | Talk it through: what it heard | Add all |  | pressed | no | changes or sends: () => add(proposals.map((p) => p.id)) | mobile/components/talk/ProposalSheet.tsx:100 |
| App | 5 | Talk it through (on each capture stage) | Finish talking / Talk it through |  | pressed | no | changes or sends: activate (handed to the screen that uses it; NOT PROVED) | mobile/components/talk/TalkButton.tsx:17 |
| App | 6 | Talk it through (on each capture stage) | Remove |  | pressed | no | changes or sends: Alert.alert, talk.discard | mobile/components/talk/TalkTray.tsx:85 |
| App | 7 | Talk it through (on each capture stage) | Finish |  | pressed | no | changes or sends: finish (handed to the screen that uses it; NOT PROVED) | mobile/components/talk/TalkTray.tsx:111 |

### M04b Outside: something else

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 2 Outside | 1 | Something else | What is it? |  | typed, text | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:100 |
| 2 Outside | 2 |  | Where? |  | chosen: Front elevation / Rear elevation / Left side elevation / Right side elevation / Offshoot / Other / see description | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:109 |
| 2 Outside | 3 |  | How soon? |  | chosen: Immediate (urgent repair needed) / Short term (within 3 months) / Medium term (within 6 months) / Long term (within 12 months) | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:117 |
| 2 Outside | 4 | Something else | What should be done? |  | typed, text | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:124 |
| 2 Outside | 5 | Something else | Notes |  | typed or spoken | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:132 |
| 2 Outside | 6 | Something else | Photos |  | photo | no | none: not a priced figure | mobile/components/capture/CustomDefectSheet.tsx:140 |

### M05 Room: page

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 |  | Room photos |  | photo | no | none: not a priced figure | mobile/app/survey/[id]/room/[roomId].tsx:136 |
| Room | 2 |  | Humidity | % | typed, number | no | none: not a priced figure | mobile/app/survey/[id]/room/[roomId].tsx:143 |
| Room | 3 |  | Notes |  | typed or spoken | no | none: not a priced figure | mobile/app/survey/[id]/room/[roomId].tsx:154 |

### M05 Room: sizes

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 |  | Length | m | typed, number | no | feeds worked-out figures (areas and lengths) | mobile/components/room/Dimensions.tsx:14 |
| Room | 2 |  | Width | m | typed, number | no | feeds worked-out figures (areas and lengths) | mobile/components/room/Dimensions.tsx:15 |
| Room | 3 |  | Height | m | typed, number | no | feeds worked-out figures (areas and lengths) | mobile/components/room/Dimensions.tsx:16 |

### M05 Room: issues

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | What's wrong here? | Damp |  | chosen | once chosen, something must be recorded for it. The app says: "record what you found for damp." | none: not a priced figure | mobile/components/room/Issues.tsx:51 |
| Room | 2 | What's wrong here? | Condensation |  | chosen | once chosen, something must be recorded for it. The app says: "record what you found for damp." | none: not a priced figure | mobile/components/room/Issues.tsx:51 |
| Room | 3 | What's wrong here? | Timber |  | chosen | once chosen, something must be recorded for it. The app says: "record what you found for damp." | none: not a priced figure | mobile/components/room/Issues.tsx:51 |
| Room | 4 | What's wrong here? | Woodworm |  | chosen | once chosen, something must be recorded for it. The app says: "record what you found for damp." | none: not a priced figure | mobile/components/room/Issues.tsx:51 |
| Room | 5 | What's wrong here? | Photos of the problem |  | photo | no | none: not a priced figure | mobile/components/room/Issues.tsx:239 |

### M05 Room: sheets

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 |  | Which floor? |  | chosen: Basement / Ground Floor / First Floor / Second Floor / Third Floor / Loft | no | none: not a priced figure | mobile/components/room/RoomSheets.tsx:57 |
| Room | 2 |  | Which room? |  | chosen: Living Room / Dining Room / Kitchen / Hallway / Landing / Bedroom 1 / Bedroom 2 / Bedroom 3 / Bathroom / Study / Utility Room / Conservatory / Cellar / Basement / Loft / Garage | yes. The app says: "Add at least one room." | none: not a priced figure | mobile/components/room/RoomSheets.tsx:62 |
| Room | 3 |  | Or type a name |  | typed, text | no | none: not a priced figure | mobile/components/room/RoomSheets.tsx:66 |
| Room | 4 |  | Which floor? |  | chosen: Basement / Ground Floor / First Floor / Second Floor / Third Floor / Loft | no | none: not a priced figure | mobile/components/room/RoomSheets.tsx:99 |
| Room | 5 |  | Name |  | typed, text | no | none: not a priced figure | mobile/components/room/RoomSheets.tsx:116 |

### M05 Room: one wall

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | What affects this wall? | Damp |  | chosen | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:146 |
| Room | 2 | What affects this wall? | Condensation |  | chosen | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:146 |
| Room | 3 | What affects this wall? | Timber |  | chosen | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:146 |
| Room | 4 | What affects this wall? | Woodworm |  | chosen | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:146 |
| Room | 5 |  | Meter readings |  | tapped on the wall drawing | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:165 |
| Room | 6 | Meter readings | [height of the reading up the wall] |  | chosen: 0.1 m / 0.3 m / 0.5 m / 1 m / 1.5 m | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:229 |
| Room | 7 | Meter readings | Mark this wall as damp? |  | chosen | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:242 |
| Room | 8 |  | Length | m | typed, number | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:262 |
| Room | 9 |  | Height | m | typed, number | yes, on a damp wall with wallpaper when the room has no height. The app says: "enter the height of Wall 1." | none: not a priced figure | mobile/components/room/WallSheet.tsx:271 |
| Room | 10 |  | Wallpaper on this wall |  | switch | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:281 |
| Room | 11 |  | Radiators |  | typed, count | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:287 |
| Room | 12 |  | Sockets |  | typed, count | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:288 |
| Room | 13 |  | Skirting length | m | typed, number | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:289 |
| Room | 14 | Meter readings | Reading at (the height chosen) m | % WME | typed, number | yes, on every wall marked damp. The app says: "add a moisture reading for Wall 1." | none: not a priced figure | mobile/components/room/WallSheet.tsx:304 |
| Room | 15 |  | Wall name |  | typed, text | no | none: not a priced figure | mobile/components/room/WallSheet.tsx:323 |

### M04d Whole property: travel

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 4 Whole property | 1 |  | How far is it from the office? | miles | typed, number | yes. The app says: "Enter the distance from the office (miles)." | none: not a priced figure | mobile/components/stages/Whole.tsx:101 |
| 4 Whole property | 2 |  | How many people are travelling? |  | typed, count | yes. The app says: "Enter the number of men travelling." | none: not a priced figure | mobile/components/stages/Whole.tsx:120 |

### M04e Check: what goes on the report

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 5 Check | 1 | Proposal items | Injection damp proof course |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 2 | Proposal items | Strip plaster/render |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 3 | Proposal items | Install damp proofing system |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 4 | Proposal items | French drain / lower ground levels |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 5 | Proposal items | PIV unit |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 6 | Proposal items | Extractor / Cvent |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 7 | Proposal items | Mould treatment |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 8 | Proposal items | Improve sub-floor ventilation |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 9 | Proposal items | Timber opening up / investigation |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 10 | Proposal items | Timber repair/treatment |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 11 | Proposal items | Woodworm treatment |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 12 | Proposal items | Client to arrange others |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 13 | Proposal items | Pre-purchase / dry areas — no works proposed |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 14 | Limitations and access restrictions | Furniture |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 15 | Limitations and access restrictions | Floor coverings |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 16 | Limitations and access restrictions | Kitchen units |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 17 | Limitations and access restrictions | Wall linings / plasterboard |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 18 | Limitations and access restrictions | Fitted wardrobes |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 19 | Limitations and access restrictions | Inaccessible sub-floor void |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 20 | Limitations and access restrictions | Loft restrictions |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 21 | Limitations and access restrictions | Cellar restrictions |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 22 | Limitations and access restrictions | Concealed timbers |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 23 | Limitations and access restrictions | Stored items |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 24 | Limitations and access restrictions | High-level areas |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 25 | Limitations and access restrictions | Tenant occupied |  | chosen | no | none: not a priced figure | mobile/components/check/Extras.tsx:34 |
| 5 Check | 26 | Surveyor's additional comments | Comments |  | typed or spoken | no | none: not a priced figure | mobile/components/check/Extras.tsx:71 |

### M07 Photo

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Photo | 1 |  | Caption |  | typed, text | no | none: not a priced figure | mobile/app/survey/[id]/photo/[photoId].tsx:436 |
| Photo | 2 |  | Who sees it? |  | chosen: Customer report / Technicians only / Office only | no | none: not a priced figure | mobile/app/survey/[id]/photo/[photoId].tsx:448 |
| Photo | 3 |  | What does it show? |  | chosen; the list depends on where the photo was taken. site details: Street View / Building Exterior / Property Front / General. external inspection: Building Defect / Roof Defect / Gutter/RWG Defect / Wall Crack / Pointing Defect / DPC Evidence / General. room inspection: Damp Evidence / Timber Damage / Condensation Evidence / Woodworm Evidence / Room Overview / Meter Reading / Dry Reading / No Damp / No Defect Found (Evidence) / General | no | none: not a priced figure | mobile/app/survey/[id]/photo/[photoId].tsx:457 |
| App | 1 |  | [one button each: Arrow / Circle / Pen] |  | pressed, a choice | no | sets setTool on the screen; kept when the screen is saved (NOT PROVED) | mobile/app/survey/[id]/photo/[photoId].tsx:181 |
| App | 2 |  | [pen colour, one button for each colour] |  | pressed, a choice | no | sets setColour on the screen; kept when the screen is saved (NOT PROVED) | mobile/app/survey/[id]/photo/[photoId].tsx:193, app/survey/[id]/photo/[photoId].tsx:370 |
| App | 3 |  | Undo |  | pressed, a choice | no | sets setStrokes on the screen; kept when the screen is saved (NOT PROVED) | mobile/app/survey/[id]/photo/[photoId].tsx:203 |
| App | 4 |  | Clear |  | pressed, a choice | no | sets setStrokes on the screen; kept when the screen is saved (NOT PROVED) | mobile/app/survey/[id]/photo/[photoId].tsx:211 |
| App | 5 |  | Done |  | pressed | no | changes or sends: () => void done() | mobile/app/survey/[id]/photo/[photoId].tsx:227 |
| App | 6 |  | Draw on this photo |  | pressed, a choice | no | sets setStrokes on the screen; kept when the screen is saved (NOT PROVED) | mobile/app/survey/[id]/photo/[photoId].tsx:261 |
| App | 7 |  | Delete photo |  | pressed | no | changes or sends: () => void erase() | mobile/app/survey/[id]/photo/[photoId].tsx:280 |
| App | 8 | Adding a photo | Take a photo |  | pressed | no | changes or sends: addFromCamera, addFromLibrary | mobile/components/capture/usePhotoAdd.tsx:67 |
| App | 9 | Adding a photo | Choose from this phone |  | pressed | no | changes or sends: addFromCamera, addFromLibrary | mobile/components/capture/usePhotoAdd.tsx:68 |

### M02 All surveys

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Search surveys |  | typed, text | no | none: not a priced figure | mobile/app/surveys.tsx:41 |

### M09 Account

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Unlock with fingerprint or face |  | switch | no | none: not a priced figure | mobile/app/account.tsx:97 |
| App | 1 |  | Sync now |  | pressed | no | changes or sends: syncNow | mobile/app/account.tsx:88 |
| App | 2 |  | Sign out |  | pressed | no | changes or sends: signOut, syncNow | mobile/app/account.tsx:107 |
| App | 3 |  | Sign out and delete |  | pressed | no | changes or sends: signOut | mobile/app/account.tsx:116 |

### M10 Sign in

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Email |  | typed, text | no | none: not a priced figure | mobile/app/sign-in.tsx:162 |
| App | 2 |  | Password |  | typed, text | no | none: not a priced figure | mobile/app/sign-in.tsx:176 |
| App | 1 |  | Sign in |  | pressed | no | changes or sends: signIn | mobile/app/sign-in.tsx:200 |
| App | 2 |  | Delete them and sign in |  | pressed | no | changes or sends: signIn | mobile/app/sign-in.tsx:214 |

### M05 Room: Damp findings

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Findings | How urgent is the damp? |  | chosen: Urgent / Recommended / Advisory | no | no priced line moved (description only, or a gate for other figures) | catalogue finding damp.urgency |

### M05 Room: Condensation findings

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Findings | How urgent is the condensation? |  | chosen: Urgent / Recommended / Advisory | no | no priced line moved (description only, or a gate for other figures) | catalogue finding condensation.urgency |
| Room | 2 | Findings | Condensation visible on internal surfaces? |  | chosen: Yes / No | no | no priced line moved (description only, or a gate for other figures) | catalogue finding condensation.condensation_on_windows |
| Room | 3 | Findings | Black mould present? |  | chosen: Yes / No | no | Condensation F74 | catalogue finding condensation.black_mould_present |
| Room | 4 | Findings | How bad is the mould? |  | chosen: Light / Moderate / Severe | no; shown when black_mould_present is true | Condensation F74 | catalogue finding condensation.mould_severity |
| Room | 5 | Findings | Is ventilation adequate? |  | chosen: Yes / No | no | no priced line moved (description only, or a gate for other figures) | catalogue finding condensation.ventilation_adequate |
| Room | 6 | Findings | Humidity reading | % RH | typed, number | no | no priced line moved (description only, or a gate for other figures) | catalogue finding condensation.humidity_reading |

### M05 Room: Timber decay findings

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Findings | How urgent is the timber decay? |  | chosen: Urgent / Recommended / Advisory | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.urgency |
| Room | 2 | Findings | Floor type |  | chosen: Suspended timber / Solid concrete / Chipboard / Floorboards / Other | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.floor_type |
| Room | 3 | Findings | Floor condition |  | chosen: Good / Fair / Poor / Failed | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.floor_condition |
| Room | 4 | Findings | Floor access |  | chosen: Full / Partial / None | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.floor_access |
| Room | 5 | Findings | Was the sub-floor inspected? |  | chosen: Yes / No | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.sub_floor_inspected |
| Room | 6 | Findings | Sub-floor ventilation |  | chosen: Adequate / Inadequate / Blocked / None | no; shown when sub_floor_inspected is true | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.sub_floor_ventilation |
| Room | 7 | Findings | Joist condition |  | chosen: Sound / Minor decay / Moderate decay / Severe decay | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.joist_condition |
| Room | 8 | Findings | Fungal decay observed |  | chosen (several): None / Dry rot / Wet rot / Cellar fungus / White pore fungus | no | no priced line moved (description only, or a gate for other figures) | catalogue finding timber_decay.fungal_findings |

### M05 Room: Woodworm findings

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Findings | How urgent is the woodworm? |  | chosen: Urgent / Recommended / Advisory | no | no priced line moved (description only, or a gate for other figures) | catalogue finding woodworm.urgency |
| Room | 2 | Findings | Species identified |  | chosen: Common furniture beetle / Deathwatch beetle / House longhorn beetle / Powderpost beetle / Unknown | no | no priced line moved (description only, or a gate for other figures) | catalogue finding woodworm.species_identified |
| Room | 3 | Findings | Infestation status |  | chosen: Active / Historic / Uncertain | no | no priced line moved (description only, or a gate for other figures) | catalogue finding woodworm.infestation_status |
| Room | 4 | Findings | Severity |  | chosen: Light / Moderate / Severe | no | no priced line moved (description only, or a gate for other figures) | catalogue finding woodworm.severity |
| Room | 5 | Findings | Any damage to load-bearing timber? |  | chosen: Yes / No | no | no priced line moved (description only, or a gate for other figures) | catalogue finding woodworm.structural_damage |

### M06 Works: Damp

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | DPC (damp proof course) | DPC (damp proof course) (the switch) |  | switch | no | Damp F40, F42 | catalogue damp.dpc |
| Room | 2 | DPC (damp proof course) | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.dpc (scope walls) |
| Room | 3 | DPC (damp proof course) | DPC type |  | chosen: Traditional (physical) / Digital (electro-osmotic) | yes | Damp F40, F42 | catalogue damp.dpc.dpc_type |
| Room | 4 | DPC (damp proof course) | Wall length for DPC | m | worked out (Total length of the selected walls) | yes; shown when dpc_type is not digital | Damp F40 | catalogue damp.dpc.dpc_wall_length |
| Room | 5 | DPC (damp proof course) | Wall thickness | m | typed, number | yes; shown when dpc_type is not digital | Damp F40 | catalogue damp.dpc.dpc_wall_thickness_m |
| Room | 6 | Wall membrane | Wall membrane (the switch) |  | switch | no | priced from the figures below | catalogue damp.membrane |
| Room | 7 | Wall membrane | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.membrane (scope walls) |
| Room | 8 | Wall membrane | Membrane height |  | chosen: 1 m / 1.2 m / 2 m | yes | Damp F44, F45, F49, F50, F51, F56 | catalogue damp.membrane.membrane_height |
| Room | 9 | Wall membrane | Wall lengths needing membrane | m | worked out (Lengths of the selected walls) | yes | Damp F44, F45, F49, F50, F51, F56 | catalogue damp.membrane.membrane_wall_lengths |
| Room | 10 | Wall membrane | Overtape length | m | typed, number | no | Damp F52, F55 | catalogue damp.membrane.overtape_length |
| Room | 11 | Wall membrane | Overtape height | m | typed, number | no | Damp F52, F55 | catalogue damp.membrane.overtape_height |
| Room | 12 | Wall membrane | Extra labour for difficult access (membrane) | hours | typed, number | no | Damp F57 | catalogue damp.membrane.difficulty_hours |
| Room | 13 | Tanking | Tanking (the switch) |  | switch | no | priced from the figures below | catalogue damp.tanking |
| Room | 14 | Tanking | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.tanking (scope walls) |
| Room | 15 | Tanking | Tanking slurry area (2 coats) | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Damp F62 | catalogue damp.tanking.tanking_area |
| Room | 16 | Tanking | Dubbing out coat area | m² | worked out (Same as tanking area) | no | Damp F61 | catalogue damp.tanking.dubbing_out_area |
| Room | 17 | Tanking | Renovating plaster area | m² | worked out (Same as tanking area) | no | Damp F63 | catalogue damp.tanking.renovating_plaster_area |
| Room | 18 | Tanking | Extra labour for difficult access (tanking) | hours | typed, number | no | Damp F65 | catalogue damp.tanking.tanking_difficulty_hours |
| Room | 19 | Wall/floor fillet joint | Wall/floor fillet joint (the switch) |  | no switch: on with the work it goes with | no | priced from the figures below | catalogue damp.wall_floor_joint |
| Room | 20 | Wall/floor fillet joint | Fillet joint length | m | suggested, surveyor confirms (Total length of the treated walls) | no | Damp F53, F64 | catalogue damp.wall_floor_joint.fillet_joint_length |
| Room | 21 | Warmline DC wall insulation | Warmline DC wall insulation (the switch) |  | switch | no | priced from the figures below | catalogue damp.warmline |
| Room | 22 | Warmline DC wall insulation | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.warmline (scope walls) |
| Room | 23 | Warmline DC wall insulation | Wall area to insulate | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Damp F79 | catalogue damp.warmline.warmline_insulation_area |
| Room | 24 | Floor resin membrane | Floor resin membrane (the switch) |  | switch | no | priced from the figures below | catalogue damp.floor_resin |
| Room | 25 | Floor resin membrane | Room floor area | m² | worked out (Room length × width) | no | Damp F70 | catalogue damp.floor_resin.floor_area |
| Room | 26 | Floor resin membrane | Resin top coat area | m² | suggested, surveyor confirms (Same as floor area) | one of this work's figures | Damp F70 | catalogue damp.floor_resin.resin_topcoat_area |
| Room | 27 | Floor resin membrane | Resin primer area | m² | typed, number | one of this work's figures | Damp F69 | catalogue damp.floor_resin.resin_primer_area |
| Room | 28 | Floor resin membrane | Grip grit area | m² | typed, number | one of this work's figures | Damp F72 | catalogue damp.floor_resin.resin_grip_grit_area |
| Room | 29 | Floor resin membrane | Resin fillet joint length | m | typed, number | no | Damp F71 | catalogue damp.floor_resin.floor_resin_fillet_length |
| Room | 30 | Floor resin membrane | Extra labour (resin) | hours | typed, number | no | Damp F73 | catalogue damp.floor_resin.resin_difficulty_hours |
| Room | 31 | New floor joists | New floor joists (the switch) |  | switch | no | priced from the figures below | catalogue damp.joists |
| Room | 32 | New floor joists | Joists (size, number, length) |  | typed, rows of size, number and length | one of this work's figures | Damp F89, F90, F91, F92, F93, F94 | catalogue damp.joists.joist_entries |
| Room | 33 | New floor joists | Treat and endwrap joists | m | typed, number | one of this work's figures | Damp F95 | catalogue damp.joists.endwrap_joists_lm |
| Room | 34 | New floor joists | Wall plate 100×25 | m | typed, number | one of this work's figures | Damp F96 | catalogue damp.joists.wall_plate_lm |
| Room | 35 | New floor joists | Bower beams | pairs | typed, count | one of this work's figures | Damp F97 | catalogue damp.joists.bower_beams_count |
| Room | 36 | New floor joists | Flitch plates | pairs | typed, count | one of this work's figures | Damp F98 | catalogue damp.joists.flitch_plates_count |
| Room | 37 | New floor joists | Extra labour (joists) | hours | typed, number | no | Damp F99 | catalogue damp.joists.joists_difficulty_hours |
| Room | 38 | New flooring | New flooring (the switch) |  | switch | no | priced from the figures below | catalogue damp.flooring |
| Room | 39 | New flooring | Flooring type |  | chosen: Weyrock 18mm / Weyrock 22mm / Standard T&G floorboards / Victorian T&G floorboards / Engineered sheet / Structural engineered (onto joists) | yes | Damp F101, F102, F103, F104, F105, F106 | catalogue damp.flooring.flooring_type |
| Room | 40 | New flooring | Flooring area | m² | suggested, surveyor confirms (Room length × width) | yes | Damp F101, F102, F103, F104, F105, F106 | catalogue damp.flooring.flooring_area |
| Room | 41 | New flooring | Extra labour (flooring) | hours | typed, number | no | Damp F108 | catalogue damp.flooring.decking_difficulty_hours |
| Room | 42 | Suspended floor insulation | Suspended floor insulation (the switch) |  | switch | no | priced from the figures below | catalogue damp.floor_insulation |
| Room | 43 | Suspended floor insulation | Insulation area | m² | suggested, surveyor confirms (Room length × width) | yes | Damp F107 | catalogue damp.floor_insulation.suspended_floor_insulation_area |
| Room | 44 | Strip existing floor | Strip existing floor (the switch) |  | switch | no | Damp F32, F34, F35 | catalogue damp.strip_floor |
| Room | 45 | Strip existing floor | Floor area to strip | m² | suggested, surveyor confirms (Room length × width) | yes | Damp F32, F34, F35 | catalogue damp.strip_floor.strip_floor_area |
| Room | 46 | Scrape sub-floor | Scrape sub-floor (the switch) |  | switch | no | priced from the figures below | catalogue damp.sub_floor |
| Room | 47 | Scrape sub-floor | Sub-floor area | m² | suggested, surveyor confirms (Room length × width) | yes | Damp F33, F34, F35 | catalogue damp.sub_floor.sub_floor_area |
| Room | 48 | Strip out | Strip out (the switch) |  | switch | no | priced from the figures below | catalogue damp.strip_out |
| Room | 49 | Strip out | Plaster/render to remove from walls | m² | suggested, surveyor confirms (Area of the walls being treated) | one of this work's figures | Damp F29, F34, F35 | catalogue damp.strip_out.strip_out_plaster_area |
| Room | 50 | Strip out | Stud walls to remove | m² | typed, number | one of this work's figures | Damp F30, F34, F35 | catalogue damp.strip_out.strip_out_stud_walls_area |
| Room | 51 | Strip out | Plaster/stud to remove from ceilings | m² | typed, number | one of this work's figures | Damp F31, F34, F35 | catalogue damp.strip_out.strip_out_ceilings_area |
| Room | 52 | Build stud wall | Build stud wall (the switch) |  | switch | no | priced from the figures below | catalogue damp.stud_wall |
| Room | 53 | Build stud wall | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.stud_wall (scope walls) |
| Room | 54 | Build stud wall | Stud wall area | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Damp F77 | catalogue damp.stud_wall.stud_wall_area |
| Room | 55 | Plasterboard and skim | Plasterboard and skim (the switch) |  | switch | no | priced from the figures below | catalogue damp.plastering |
| Room | 56 | Plasterboard and skim | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue damp.plastering (scope walls) |
| Room | 57 | Plasterboard and skim | Plasterboard area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Damp F78 | catalogue damp.plastering.plasterboard_area |
| Room | 58 | Plasterboard and skim | Skim area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Damp F80 | catalogue damp.plastering.skim_area |

### M06 Works: Condensation

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Mould treatment | Mould treatment (the switch) |  | switch | no | priced from the figures below | catalogue condensation.mould_treatment |
| Room | 2 | Mould treatment | Mould treatment area | m² | worked out (Estimated from severity: light 3, moderate 6, severe 12) | yes | Condensation F74 | catalogue condensation.mould_treatment.mould_treatment_area |
| Room | 3 | Extract fans (active) | Extract fans (active) (the switch) |  | switch | no | priced from the figures below | catalogue condensation.extraction_fans |
| Room | 4 | Extract fans (active) | Trickle and boost humidistat fans |  | typed, count | yes | Condensation F45 | catalogue condensation.extraction_fans.trickle_boost_fan_count |
| Room | 5 | Extract fans (active) | Electrical packs |  | typed, count | no | Condensation F46 | catalogue condensation.extraction_fans.electrical_pack_count |
| Room | 6 | Extract fans (active) | Core holes for fans |  | typed, count | no | Condensation F48 | catalogue condensation.extraction_fans.core_hole_count_active |
| Room | 7 | Extract fans (active) | Fan grilles |  | typed, count | no | Condensation F47 | catalogue condensation.extraction_fans.fan_grille_count |
| Room | 8 | Passive vents | Passive vents (the switch) |  | switch | no | priced from the figures below | catalogue condensation.passive_vents |
| Room | 9 | Passive vents | Cpass passive vents |  | typed, count | one of this work's figures | Condensation F52 | catalogue condensation.passive_vents.cpass_passive_vent_count |
| Room | 10 | Passive vents | Dryaire CVents |  | typed, count | one of this work's figures | Condensation F57 | catalogue condensation.passive_vents.dryaire_cvent_count |
| Room | 11 | Passive vents | CVent core holes (new openings only) |  | typed, count | no | Condensation F58 | catalogue condensation.passive_vents.cvent_core_hole_count |
| Room | 12 | Passive vents | Core hole needed? |  | chosen: Yes / No | no | Condensation F53 | catalogue condensation.passive_vents.core_hole_required |
| Room | 13 | Passive vents | Number of core holes |  | typed, count | yes; shown when core_hole_required is true | Condensation F53 | catalogue condensation.passive_vents.core_hole_count |

### M06 Works: Timber decay

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Preparatory work | Preparatory work (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.prep |
| Room | 2 | Preparatory work | Radiators to remove and cap |  | suggested, surveyor confirms (Radiators on the affected walls) | one of this work's figures | Timber F21 | catalogue timber_decay.prep.radiator_count |
| Room | 3 | Preparatory work | Socket fronts to remove and isolate |  | suggested, surveyor confirms (Sockets on the affected walls) | one of this work's figures | Timber F22 | catalogue timber_decay.prep.socket_count |
| Room | 4 | Preparatory work | Skirting to remove and set aside | m | suggested, surveyor confirms (Skirting on the affected walls) | one of this work's figures | Timber F23 | catalogue timber_decay.prep.skirting_length |
| Room | 5 | Preparatory work | Wallpaper to strip | m² | suggested, surveyor confirms (Area of the papered affected walls) | one of this work's figures | Timber F24 | catalogue timber_decay.prep.wallpaper_area |
| Room | 6 | Masonry preparation | Masonry preparation (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.masonry_prep |
| Room | 7 | Masonry preparation | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.masonry_prep (scope walls) |
| Room | 8 | Masonry preparation | Grind back mortar courses | m² | typed, number | one of this work's figures | Timber F35 | catalogue timber_decay.masonry_prep.grind_back_mortar_area |
| Room | 9 | Masonry preparation | Wire scrub brickwork faces | m² | typed, number | one of this work's figures | Timber F36 | catalogue timber_decay.masonry_prep.wire_scrub_area |
| Room | 10 | Masonry preparation | Masonry sterilant (Wykabor 20), brush applied | m² | typed, number | one of this work's figures | Timber F105 | catalogue timber_decay.masonry_prep.masonry_sterilant_area |
| Room | 11 | Brunosol/Wykabor treatment | Brunosol/Wykabor treatment (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.brunosol |
| Room | 12 | Brunosol/Wykabor treatment | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.brunosol (scope walls) |
| Room | 13 | Brunosol/Wykabor treatment | Area to treat | m² | typed, number | yes | Timber F42 | catalogue timber_decay.brunosol.brunosol_area |
| Room | 14 | Wall membrane | Wall membrane (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.membrane |
| Room | 15 | Wall membrane | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.membrane (scope walls) |
| Room | 16 | Wall membrane | Membrane height |  | chosen: 1 m / 1.2 m / 2 m | yes | Timber F43, F44, F48, F49, F50, F54 | catalogue timber_decay.membrane.membrane_height |
| Room | 17 | Wall membrane | Wall lengths needing membrane | m | worked out (Lengths of the selected walls) | yes | Timber F43, F44, F48, F49, F50, F54 | catalogue timber_decay.membrane.membrane_wall_lengths |
| Room | 18 | Wall membrane | Overtape length | m | typed, number | no | Timber F51, F53 | catalogue timber_decay.membrane.overtape_length |
| Room | 19 | Wall membrane | Overtape height | m | typed, number | no | Timber F51, F53 | catalogue timber_decay.membrane.overtape_height |
| Room | 20 | Tanking | Tanking (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.tanking |
| Room | 21 | Tanking | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.tanking (scope walls) |
| Room | 22 | Tanking | Tanking slurry area (2 coats) | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Timber F59 | catalogue timber_decay.tanking.tanking_area |
| Room | 23 | Tanking | Dubbing out coat area | m² | worked out (Same as tanking area) | no | Timber F58 | catalogue timber_decay.tanking.dubbing_out_area |
| Room | 24 | Tanking | Renovating plaster area | m² | worked out (Same as tanking area) | no | Timber F60 | catalogue timber_decay.tanking.renovating_plaster_area |
| Room | 25 | Tanking | Wall/floor fillet joint length | m | suggested, surveyor confirms (Total length of the selected walls) | no | Timber F61 | catalogue timber_decay.tanking.fillet_joint_length |
| Room | 26 | Floor resin | Floor resin (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.floor_resin |
| Room | 27 | Floor resin | Resin top coat area | m² | suggested, surveyor confirms (Room length × width) | one of this work's figures | Timber F66 | catalogue timber_decay.floor_resin.resin_topcoat_area |
| Room | 28 | Floor resin | Resin primer area | m² | typed, number | one of this work's figures | Timber F65 | catalogue timber_decay.floor_resin.resin_primer_area |
| Room | 29 | Floor resin | Grip grit area | m² | typed, number | one of this work's figures | Timber F67 | catalogue timber_decay.floor_resin.resin_grip_grit_area |
| Room | 30 | Remove wall plaster | Remove wall plaster (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.wall_plaster_removal |
| Room | 31 | Remove wall plaster | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.wall_plaster_removal (scope walls) |
| Room | 32 | Remove wall plaster | Plaster/render to remove from walls | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Timber F30, F37, F38 | catalogue timber_decay.wall_plaster_removal.wall_plaster_removal_area |
| Room | 33 | Other strip out | Other strip out (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.strip_out |
| Room | 34 | Other strip out | Carpet, tiles and overlays to remove | m² | typed, number | one of this work's figures | Timber F29, F37, F38 | catalogue timber_decay.strip_out.carpet_tiles_area |
| Room | 35 | Other strip out | Stud walls to remove | m² | typed, number | one of this work's figures | Timber F31, F37, F38 | catalogue timber_decay.strip_out.stud_walls_removal_area |
| Room | 36 | Ceiling affected: remove plaster/stud | Ceiling affected: remove plaster/stud (the switch) |  | switch | no | Timber F32, F37, F38 | catalogue timber_decay.ceiling |
| Room | 37 | Ceiling affected: remove plaster/stud | Ceiling area | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F32, F37, F38 | catalogue timber_decay.ceiling.ceiling_area |
| Room | 38 | Strip existing timber floor | Strip existing timber floor (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.strip_floor |
| Room | 39 | Strip existing timber floor | Timber floor to strip | m² | suggested, surveyor confirms (Same as the new flooring area) | yes | Timber F33, F37, F38 | catalogue timber_decay.strip_floor.timber_floor_strip_area |
| Room | 40 | Scrape sub-floor | Scrape sub-floor (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.scrape_subfloor |
| Room | 41 | Scrape sub-floor | Sub-floor area to scrape | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F34, F37, F38 | catalogue timber_decay.scrape_subfloor.scrape_subfloor_area |
| Room | 42 | Clear sub-floor debris | Clear sub-floor debris (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.clear_debris |
| Room | 43 | Clear sub-floor debris | Area to clear | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F104 | catalogue timber_decay.clear_debris.clear_sub_floor_debris_area |
| Room | 44 | Fungicidal spray treatment (sub-floor) | Fungicidal spray treatment (sub-floor) (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.fungal_spray |
| Room | 45 | Fungicidal spray treatment (sub-floor) | Fungal treatment area | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F108 | catalogue timber_decay.fungal_spray.fungal_treatment_area |
| Room | 46 | 40.1 gel injection | 40.1 gel injection (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.gel_injection |
| Room | 47 | 40.1 gel injection | Gel injection area | m² | typed, number | yes | Timber F107 | catalogue timber_decay.gel_injection.paste_treatment_area |
| Room | 48 | Protective treatment to new timbers | Protective treatment to new timbers (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.protective_treatment |
| Room | 49 | Protective treatment to new timbers | New timber area to treat | m² | typed, number | yes | Timber F106 | catalogue timber_decay.protective_treatment.protective_treatment_area |
| Room | 50 | Staircase fogging | Staircase fogging (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.staircase_fogging |
| Room | 51 | Staircase fogging | Open-rear steps |  | typed, count | one of this work's figures | Timber F109 | catalogue timber_decay.staircase_fogging.staircase_open_rear_steps |
| Room | 52 | Staircase fogging | Closed-rear steps (drill and plug) |  | typed, count | one of this work's figures | Timber F110 | catalogue timber_decay.staircase_fogging.staircase_closed_rear_steps |
| Room | 53 | New joists (timber replacement) | New joists (timber replacement) (the switch) |  | switch | no | no priced line moved (description only, or a gate for other figures) | catalogue timber_decay.joists |
| Room | 54 | New joists (timber replacement) | Joists (size, number, length) |  | typed, rows of size, number and length | one of this work's figures | Timber F83, F84, F85, F86, F87, F88 | catalogue timber_decay.joists.joist_entries |
| Room | 55 | New joists (timber replacement) | Treat and endwrap joists | m | typed, number | one of this work's figures | Timber F89 | catalogue timber_decay.joists.endwrap_joists_lm |
| Room | 56 | New joists (timber replacement) | Wall plate 100×25 | m | typed, number | one of this work's figures | Timber F90 | catalogue timber_decay.joists.wall_plate_lm |
| Room | 57 | New joists (timber replacement) | Bower beams | pairs | typed, count | one of this work's figures | Timber F91 | catalogue timber_decay.joists.bower_beams_count |
| Room | 58 | New joists (timber replacement) | Flitch plates | pairs | typed, count | one of this work's figures | Timber F92 | catalogue timber_decay.joists.flitch_plates_count |
| Room | 59 | New flooring | New flooring (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.flooring |
| Room | 60 | New flooring | Flooring type |  | chosen: Weyrock 18mm / Weyrock 22mm / Standard T&G floorboards / Victorian T&G floorboards / Engineered sheet | yes | Timber F94, F95, F96, F97, F98 | catalogue timber_decay.flooring.flooring_type |
| Room | 61 | New flooring | Flooring area | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F33, F37, F38, F94, F95, F96, F97, F98 | catalogue timber_decay.flooring.flooring_area |
| Room | 62 | Suspended FLOOR insulation | Suspended FLOOR insulation (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.floor_insulation |
| Room | 63 | Suspended FLOOR insulation | Suspended FLOOR insulation area | m² | suggested, surveyor confirms (Room length × width) | yes | Timber F99 | catalogue timber_decay.floor_insulation.warmline_insulation_area |
| Room | 64 | Build stud wall | Build stud wall (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.stud_wall |
| Room | 65 | Build stud wall | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.stud_wall (scope walls) |
| Room | 66 | Build stud wall | Stud wall area | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Timber F71 | catalogue timber_decay.stud_wall.stud_wall_area |
| Room | 67 | Plasterboard and skim | Plasterboard and skim (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.plastering |
| Room | 68 | Plasterboard and skim | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.plastering (scope walls) |
| Room | 69 | Plasterboard and skim | Plasterboard area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Timber F72 | catalogue timber_decay.plastering.plasterboard_area |
| Room | 70 | Plasterboard and skim | Skim area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Timber F74 | catalogue timber_decay.plastering.skim_area |
| Room | 71 | Warmline DC WALL insulation | Warmline DC WALL insulation (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.warmline_wall |
| Room | 72 | Warmline DC WALL insulation | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue timber_decay.warmline_wall (scope walls) |
| Room | 73 | Warmline DC WALL insulation | WALL area to insulate | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Timber F73 | catalogue timber_decay.warmline_wall.warmline_wall_area |
| Room | 74 | Extra labour (timber) | Extra labour (timber) (the switch) |  | switch | no | priced from the figures below | catalogue timber_decay.difficulty |
| Room | 75 | Extra labour (timber) | Extra hours | hours | typed, number | yes | Timber F100 | catalogue timber_decay.difficulty.difficulty_hours |

### M06 Works: Woodworm

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Fogging: floor area | Fogging: floor area (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.spray_floor |
| Room | 2 | Fogging: floor area | Floor area to fog | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F75 | catalogue woodworm.spray_floor.spray_floor_area |
| Room | 3 | Fogging: boarded area | Fogging: boarded area (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.spray_boarded |
| Room | 4 | Fogging: boarded area | Boarded area to fog | m² | typed, number | yes | Woodworm F76 | catalogue woodworm.spray_boarded.spray_timber_area |
| Room | 5 | 40.1 gel injection (paste treatment) | 40.1 gel injection (paste treatment) (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.gel_injection |
| Room | 6 | 40.1 gel injection (paste treatment) | Paste treatment area | m² | typed, number | yes | Woodworm F74 | catalogue woodworm.gel_injection.paste_treatment_area |
| Room | 7 | Loft fogging | Loft fogging (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.loft_fogging |
| Room | 8 | Loft fogging | Loft floor area to fog | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F79, F80, F81 | catalogue woodworm.loft_fogging.loft_insulation_area |
| Room | 9 | Loft fogging | Lift the loft insulation first? |  | chosen: Yes / No | no | Woodworm F79 | catalogue woodworm.loft_fogging.include_lifting_loft_insulation |
| Room | 10 | Loft fogging | Insulation area to lift | m² | worked out (Same as the fogged loft area) | no; shown when include_lifting_loft_insulation is true | Woodworm F79 | catalogue woodworm.loft_fogging.lifting_area |
| Room | 11 | Loft fogging | Relay the loft insulation after? |  | chosen: Yes / No | no | Woodworm F81 | catalogue woodworm.loft_fogging.include_relaying_loft_insulation |
| Room | 12 | Loft fogging | Insulation area to relay | m² | worked out (Same as the fogged loft area) | no; shown when include_relaying_loft_insulation is true | Woodworm F81 | catalogue woodworm.loft_fogging.relaying_area |
| Room | 13 | Staircase fogging | Staircase fogging (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.staircase_fogging |
| Room | 14 | Staircase fogging | Open-rear steps |  | typed, count | one of this work's figures | Woodworm F77 | catalogue woodworm.staircase_fogging.staircase_open_rear_steps |
| Room | 15 | Staircase fogging | Closed-rear steps (drill and plug) |  | typed, count | one of this work's figures | Woodworm F78 | catalogue woodworm.staircase_fogging.staircase_closed_rear_steps |
| Room | 16 | Preparatory work | Preparatory work (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.prep |
| Room | 17 | Preparatory work | Radiators to remove and cap |  | suggested, surveyor confirms (Radiators on the affected walls) | one of this work's figures | Woodworm F21 | catalogue woodworm.prep.radiator_count |
| Room | 18 | Preparatory work | Socket fronts to remove and isolate |  | suggested, surveyor confirms (Sockets on the affected walls) | one of this work's figures | Woodworm F22 | catalogue woodworm.prep.socket_count |
| Room | 19 | Preparatory work | Skirting to remove and set aside | m | suggested, surveyor confirms (Skirting on the affected walls) | one of this work's figures | Woodworm F23 | catalogue woodworm.prep.skirting_length |
| Room | 20 | Preparatory work | Wallpaper to strip | m² | suggested, surveyor confirms (Area of the papered affected walls) | one of this work's figures | Woodworm F24 | catalogue woodworm.prep.wallpaper_area |
| Room | 21 | Remove wall plaster | Remove wall plaster (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.wall_plaster_removal |
| Room | 22 | Remove wall plaster | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue woodworm.wall_plaster_removal (scope walls) |
| Room | 23 | Remove wall plaster | Plaster/render to remove from walls | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Woodworm F29, F34, F35 | catalogue woodworm.wall_plaster_removal.wall_plaster_removal_area |
| Room | 24 | Other strip out | Other strip out (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.strip_out |
| Room | 25 | Other strip out | Stud walls to remove | m² | typed, number | one of this work's figures | Woodworm F30, F34, F35 | catalogue woodworm.strip_out.stud_walls_removal_area |
| Room | 26 | Other strip out | Plaster and lath ceilings to remove and de-nail | m² | suggested, surveyor confirms (Room length × width) | one of this work's figures | Woodworm F31, F34, F35 | catalogue woodworm.strip_out.lath_ceilings_area |
| Room | 27 | Strip existing timber floor | Strip existing timber floor (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.strip_floor |
| Room | 28 | Strip existing timber floor | Timber floor to strip | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F32, F34, F35 | catalogue woodworm.strip_floor.timber_floor_strip_area |
| Room | 29 | Scrape sub-floor | Scrape sub-floor (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.scrape_subfloor |
| Room | 30 | Scrape sub-floor | Sub-floor area to scrape | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F33, F34, F35 | catalogue woodworm.scrape_subfloor.scrape_subfloor_area |
| Room | 31 | Clear sub-floor debris | Clear sub-floor debris (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.clear_debris |
| Room | 32 | Clear sub-floor debris | Area to clear | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F72 | catalogue woodworm.clear_debris.clear_sub_floor_debris_area |
| Room | 33 | New joists/timbers | New joists/timbers (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.joists |
| Room | 34 | New joists/timbers | Joists (size, number, length) |  | typed, rows of size, number and length | one of this work's figures | Woodworm F50, F51, F52, F53, F54, F55 | catalogue woodworm.joists.joist_entries |
| Room | 35 | New joists/timbers | Treat and endwrap joists | m | typed, number | one of this work's figures | Woodworm F56 | catalogue woodworm.joists.endwrap_joists_lm |
| Room | 36 | New joists/timbers | Wall plate 100×25 | m | typed, number | one of this work's figures | Woodworm F57 | catalogue woodworm.joists.wall_plate_lm |
| Room | 37 | New joists/timbers | Bower beams | pairs | typed, count | one of this work's figures | Woodworm F58 | catalogue woodworm.joists.bower_beams_count |
| Room | 38 | New joists/timbers | Flitch plates | pairs | typed, count | one of this work's figures | Woodworm F59 | catalogue woodworm.joists.flitch_plates_count |
| Room | 39 | New flooring | New flooring (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.flooring |
| Room | 40 | New flooring | Flooring type |  | chosen: Weyrock 18mm / Weyrock 22mm / Standard T&G floorboards / Victorian T&G floorboards / Engineered sheet / Structural engineered (onto joists) | yes | Woodworm F61, F62, F63, F64, F65, F66 | catalogue woodworm.flooring.flooring_type |
| Room | 41 | New flooring | Flooring area | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F61, F62, F63, F64, F65, F66 | catalogue woodworm.flooring.flooring_area |
| Room | 42 | Suspended floor insulation | Suspended floor insulation (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.floor_insulation |
| Room | 43 | Suspended floor insulation | Insulation area | m² | suggested, surveyor confirms (Room length × width) | yes | Woodworm F67 | catalogue woodworm.floor_insulation.suspended_floor_insulation_area |
| Room | 44 | Protective treatment to new timbers | Protective treatment to new timbers (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.protective_treatment |
| Room | 45 | Protective treatment to new timbers | New timber area to treat | m² | typed, number | yes | Woodworm F73 | catalogue woodworm.protective_treatment.protective_treatment_area |
| Room | 46 | Build stud wall | Build stud wall (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.stud_wall |
| Room | 47 | Build stud wall | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue woodworm.stud_wall (scope walls) |
| Room | 48 | Build stud wall | Stud wall area | m² | suggested, surveyor confirms (Area of the selected walls) | yes | Woodworm F39 | catalogue woodworm.stud_wall.stud_wall_area |
| Room | 49 | Plasterboard and skim | Plasterboard and skim (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.plastering |
| Room | 50 | Plasterboard and skim | Which walls? |  | chosen from the room's walls | yes | feeds the worked-out figures below | catalogue woodworm.plastering (scope walls) |
| Room | 51 | Plasterboard and skim | Plasterboard area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Woodworm F40 | catalogue woodworm.plastering.plasterboard_area |
| Room | 52 | Plasterboard and skim | Skim area | m² | suggested, surveyor confirms (Area of the selected walls) | one of this work's figures | Woodworm F41 | catalogue woodworm.plastering.skim_area |
| Room | 53 | Extra labour (woodworm) | Extra labour (woodworm) (the switch) |  | switch | no | priced from the figures below | catalogue woodworm.difficulty |
| Room | 54 | Extra labour (woodworm) | Extra hours | hours | typed, number | yes | Woodworm F68 | catalogue woodworm.difficulty.difficulty_hours |

### M04d Whole property

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 4 Whole property | 1 | PIV unit (positive input ventilation) | PIV unit (positive input ventilation) (the switch) |  | switch | no; offered on Condensation jobs | Condensation F21, F22, F23, F24, F28, F29, F41, F62, F66, F70 | catalogue property.piv |
| 4 Whole property | 2 | PIV unit (positive input ventilation) | PIV type |  | chosen: Loft, heated / Loft, unheated / Wall mounted | yes | Condensation F21, F22, F23, F28, F29, F41, F62 | catalogue property.piv.piv_type |
| 4 Whole property | 3 | PIV unit (positive input ventilation) | Number of PIV units |  | typed, count | yes | Condensation F21, F22, F28 | catalogue property.piv.piv_unit_count |
| 4 Whole property | 4 | PIV unit (positive input ventilation) | Electrical packs |  | typed, count | no | Condensation F23, F29 | catalogue property.piv.electrical_pack_count |
| 4 Whole property | 5 | PIV unit (positive input ventilation) | Sarkvents |  | typed, count | no; shown when piv_type is loft_heated or loft_unheated | Condensation F24 | catalogue property.piv.sarkvent_count |
| 4 Whole property | 6 | PIV unit (positive input ventilation) | Core holes |  | typed, count | no; shown when piv_type is wall_mounted | Condensation F41 | catalogue property.piv.core_hole_count |
| 4 Whole property | 7 | PIV unit (positive input ventilation) | Use the existing ducting layout? |  | chosen: Yes / No | no; shown when piv_type is wall_mounted | no priced line moved (description only, or a gate for other figures) | catalogue property.piv.ducting_components_as_exists |
| 4 Whole property | 8 | PIV unit (positive input ventilation) | Joinery boxwork to hide ducting | m | typed, number | no; shown when piv_type is wall_mounted | Condensation F62 | catalogue property.piv.joinery_ducting_boxwork_lm |
| 4 Whole property | 9 | New loft hatch and ladder | New loft hatch and ladder (the switch) |  | switch | no; offered on Condensation jobs | Condensation F66 | catalogue property.loft_hatch_new |
| 4 Whole property | 10 | Enlarge existing loft hatch | Enlarge existing loft hatch (the switch) |  | switch | no; offered on Condensation jobs | Condensation F70 | catalogue property.loft_hatch_enlarge |
| 4 Whole property | 11 | PIV ducting components | PIV ducting components (the switch) |  | switch | no; offered on Condensation jobs | priced from the figures below | catalogue property.ducting |
| 4 Whole property | 12 | PIV ducting components | Ducting components (type and number) |  | typed, rows of part and number | yes | Condensation F30, F31, F32, F33, F34, F35, F36, F37, F38, F39, F40 | catalogue property.ducting.ducting_components |
| 4 Whole property | 13 | Joist extras (whole property) | Joist extras (whole property) (the switch) |  | switch | no; offered on Timber decay jobs | priced from the figures below | catalogue property.joist_extras |
| 4 Whole property | 14 | Joist extras (whole property) | Treat and endwrap joists | m | typed, number | one of this work's figures | NOT TESTED: not set in any test job | catalogue property.joist_extras.joist_endwrap_count |
| 4 Whole property | 15 | Joist extras (whole property) | Wall plate 100×25 | m | typed, number | one of this work's figures | NOT TESTED: not set in any test job | catalogue property.joist_extras.wall_plate_count |
| 4 Whole property | 16 | Joist extras (whole property) | Bower beams | pairs | typed, count | one of this work's figures | NOT TESTED: not set in any test job | catalogue property.joist_extras.bower_beam_pairs |
| 4 Whole property | 17 | Joist extras (whole property) | Flitch plates | pairs | typed, count | one of this work's figures | NOT TESTED: not set in any test job | catalogue property.joist_extras.flitch_plate_pairs |
| 4 Whole property | 18 | Suspended FLOOR insulation (whole property) | Suspended FLOOR insulation (whole property) (the switch) |  | switch | no; offered on Timber decay jobs | NOT TESTED: not set in any test job | catalogue property.floor_insulation |
| 4 Whole property | 19 | Suspended FLOOR insulation (whole property) | Suspended FLOOR insulation area | m² | typed, number | yes | NOT TESTED: not set in any test job | catalogue property.floor_insulation.warmline_insulation_area |
| 4 Whole property | 20 | Plastering extras | Plastering extras (the switch) |  | switch | no; offered on Damp, Timber decay, Woodworm jobs | priced from the figures below | catalogue property.plastering_extras |
| 4 Whole property | 21 | Plastering extras | Stop beads |  | typed, count | one of this work's figures | Damp F81; Timber F75; Woodworm F42 | catalogue property.plastering_extras.stop_bead_count |
| 4 Whole property | 22 | Plastering extras | Corner beads (2.4m) |  | typed, count | one of this work's figures | Damp F82; Timber F76; Woodworm F43 | catalogue property.plastering_extras.corner_bead_24_count |
| 4 Whole property | 23 | Plastering extras | Corner beads (3m) |  | typed, count | one of this work's figures | Damp F83; Timber F77; Woodworm F44 | catalogue property.plastering_extras.corner_bead_30_count |
| 4 Whole property | 24 | Plastering extras | Extra plastering labour | hours | typed, number | one of this work's figures | Damp F84; Timber F78; Woodworm F45 | catalogue property.plastering_extras.difficulty_hours_plastering |
| 4 Whole property | 25 | Floor protection boards | Floor protection boards (the switch) |  | switch | no; offered on Damp, Timber decay, Woodworm jobs | priced from the figures below | catalogue property.floor_protection |
| 4 Whole property | 26 | Floor protection boards | Antinox boards |  | typed, count | yes | Damp F25; Timber F25; Woodworm F25 | catalogue property.floor_protection.antinox_board_count |
| 4 Whole property | 27 | Airbricks | Airbricks (the switch) |  | switch | no | priced from the figures below | catalogue property.airbricks |
| 4 Whole property | 28 | Airbricks | Existing airbricks to clean out |  | typed, count | one of this work's figures | Condensation F82; Damp F112; Timber F114; Woodworm F85 | catalogue property.airbricks.airbrick_clean_count |
| 4 Whole property | 29 | Airbricks | Existing airbricks to upgrade |  | typed, count | one of this work's figures | Condensation F83; Damp F113; Timber F115; Woodworm F86 | catalogue property.airbricks.airbrick_upgrade_count |
| 4 Whole property | 30 | Airbricks | New airbricks to install |  | typed, count | one of this work's figures | Condensation F84; Damp F114; Timber F116; Woodworm F87 | catalogue property.airbricks.airbrick_new_count |
| 4 Whole property | 31 | Spray treatment (whole property) | Spray treatment (whole property) (the switch) |  | switch | no; offered on Damp, Timber decay, Woodworm jobs | priced from the figures below | catalogue property.spray_treatment |
| 4 Whole property | 32 | Spray treatment (whole property) | Total treatment area | m² | typed, number | yes | Damp F118 | catalogue property.spray_treatment.spray_treatment_area |
| 4 Whole property | 33 | Extra labour for spraying | Extra labour for spraying (the switch) |  | switch | no; offered on Damp jobs | priced from the figures below | catalogue property.spray_difficulty |
| 4 Whole property | 34 | Extra labour for spraying | Extra hours | hours | typed, number | yes | Damp F119 | catalogue property.spray_difficulty.spray_difficulty_hours |
| 4 Whole property | 35 | Drains | Drains (the switch) |  | switch | no; offered on Damp jobs | priced from the figures below | catalogue property.drains |
| 4 Whole property | 36 | Drains | ACO drain | m | typed, number | one of this work's figures | Damp F123 | catalogue property.drains.aco_drain_length |
| 4 Whole property | 37 | Drains | French drain | m | typed, number | one of this work's figures | Damp F124 | catalogue property.drains.french_drain_length |
| 4 Whole property | 38 | Aquaban system | Aquaban system (the switch) |  | switch | no; offered on Damp jobs | priced from the figures below | catalogue property.aquaban |
| 4 Whole property | 39 | Aquaban system | Aquaban area | m² | typed, number | yes | Damp F128 | catalogue property.aquaban.aquaban_area |
| 4 Whole property | 40 | Asbestos tests | Asbestos tests (the switch) |  | switch | no | priced from the figures below | catalogue property.asbestos_tests |
| 4 Whole property | 41 | Asbestos tests | Number of tests |  | typed, count | yes | Condensation F78; Damp F132 | catalogue property.asbestos_tests.asbestos_test_count |
| 4 Whole property | 42 | Skip hire | Skip hire (the switch) |  | switch | no | priced from the figures below | catalogue property.skips |
| 4 Whole property | 43 | Skip hire | Number of skips |  | typed, count | yes | Condensation F88; Damp F136; Timber F120; Woodworm F91 | catalogue property.skips.skip_count |
| 4 Whole property | 7 | Floor protection boards | **NEW** Where the boards go (for the installers) |  | typed, free text | no | none: never priced (D45) | D45 |
| 4 Whole property | 8 | Asbestos tests | **NEW** Asbestos tests priced on every job, timber and woodworm included (the input exists; the price line on those two is new) | tests | typed, count | no | none in the Timber or Woodworm workbook: a recorded exception to the workbook match (D50). Damp F132, Condensation F78 today | D50 |

### O02 New job

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer: New job | [no label; the empty box reads "Search by name, email, phone or postcode(its name)"] |  | typed, text | no mark on the control (checks made on save are not read) | `customerSearch`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1719 |
| Office | 2 | Job drawer: New job | Client Name |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.client_name`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1759 |
| Office | 3 | Job drawer: New job | Phone |  | typed, phone | no mark on the control (checks made on save are not read) | `createForm.client_phone`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1777 |
| Office | 4 | Job drawer: New job | Email |  | typed, email | no mark on the control (checks made on save are not read) | `createForm.client_email`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1787 |
| Office | 5 | Job drawer: New job | Survey Type |  | chosen: Damp / Condensation / Timber / Woodworm / Structural / Comprehensive | no mark on the control (checks made on save are not read) | `createForm.survey_type`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1805 |
| Office | 6 | Job drawer: New job | Source |  | chosen: — Not set — / Website / Phone / Email / Referral / Repeat Customer | no mark on the control (checks made on save are not read) | `createForm.source`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1817 |
| Office | 7 | Job drawer: New job | Address Line 1 |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.site_address_1`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1832 |
| Office | 8 | Job drawer: New job | Address Line 2 |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.site_address_2`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1848 |
| Office | 9 | Job drawer: New job | City |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.site_city`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1861 |
| Office | 10 | Job drawer: New job | Postcode |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.site_postcode`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1871 |
| Office | 11 | Job drawer: New job | Customer address same as site address |  | tick box | no mark on the control (checks made on save are not read) | `corrSameAsSite`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1891 |
| Office | 12 | Job drawer: New job | Correspondence Address Line 1 |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.corr_address_1`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1908 |
| Office | 13 | Job drawer: New job | Address Line 2 |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.corr_address_2`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1918 |
| Office | 14 | Job drawer: New job | City |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.corr_city`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1929 |
| Office | 15 | Job drawer: New job | County |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.corr_county`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1939 |
| Office | 16 | Job drawer: New job | Postcode |  | typed, text | no mark on the control (checks made on save are not read) | `createForm.corr_postcode`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1949 |
| Office | 17 | Job drawer: New job | Reported Problem |  | typed, free text | no mark on the control (checks made on save are not read) | `createForm.reported_problem`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1966 |
| Office | 18 | Job drawer: New job | Priority |  | chosen: low / medium / high / urgent | no mark on the control (checks made on save are not read) | `createForm.priority`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:1978 |
| Office | 1 | Job drawer: New job | Unlink customer |  | pressed, a choice | no | sets setLinkedCreateCustomer on the screen; kept when the screen is saved (NOT PROVED) | survey-system/src/components/EnquiryDrawer.tsx:1709 |
| Office | 2 | Job drawer: New job | [an existing customer the search found: press to use them] |  | pressed | no | changes or sends: linkExistingCustomer | survey-system/src/components/EnquiryDrawer.tsx:1729 |
| Office | 3 | Job drawer: New job | Creating... / Create job |  | pressed | no | changes or sends: createCustomer, createEnquiry | survey-system/src/components/EnquiryDrawer.tsx:1997 |

### O06 Mark paid

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer: confirm the survey fee | [no label; the first choice reads "Bank Transfer"] |  | chosen: Bank Transfer / Card (Phone) / Cash / Cheque / Online | no mark on the control (checks made on save are not read) | `paymentMethodSelect`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2266 |
| Office | 2 | Job drawer: confirm the survey fee | [no label; the empty box reads "Reference (optional)"] |  | typed, text | no mark on the control (checks made on save are not read) | `paymentRefNote`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2277 |
| Office | 3 | Job drawer, Records tab: survey fee | [no label; the first choice reads "Bank Transfer"] |  | chosen: Bank Transfer / Card (Phone) / Cash / Cheque / Online | no mark on the control (checks made on save are not read) | `paymentMethodSelect`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3352 |
| Office | 4 | Job drawer, Records tab: survey fee | [no label; the empty box reads "Reference (optional)"] |  | typed, text | no mark on the control (checks made on save are not read) | `paymentRefNote`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3363 |
| Office | 5 | Job drawer, Records tab: first payment | [no label; the first choice reads "Bank Transfer"] |  | chosen: Bank Transfer / Card (Phone) / Cash / Cheque / Online | no mark on the control (checks made on save are not read) | `paymentMethodSelect`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3489 |
| Office | 6 | Job drawer, Records tab: first payment | [no label; the empty box reads "Reference (optional)"] |  | typed, text | no mark on the control (checks made on save are not read) | `paymentRefNote`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3500 |
| Office | 1 | Mark paid | How was it paid? |  | chosen, one of: Bank transfer / Card over the phone / Cash / Cheque | no mark on the control (checks made on save are not read) | `value`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/today/MarkPaidDialog.tsx:67 |
| Office | 1 | Job drawer: confirm the survey fee | Saving... / Confirm Paid |  | pressed | no | changes or sends: route /api/payments/…/send-confirmation, markPaymentPaid, markEnquiryWon, updateEnquiryStatus | survey-system/src/components/EnquiryDrawer.tsx:2285, components/EnquiryDrawer.tsx:3371 |
| Office | 2 | Job drawer, Records tab: survey fee | Schedule Booking |  | pressed | no | changes or sends: () => startConvertFlow(survey.id) | survey-system/src/components/EnquiryDrawer.tsx:3406 |
| Office | 3 | Job drawer, Records tab: survey fee | Convert & Book Survey |  | pressed | no | changes or sends: () => startConvertFlow() | survey-system/src/components/EnquiryDrawer.tsx:3419 |
| Office | 4 | Job drawer, Records tab: first payment | Saving... / Confirm Deposit Paid |  | pressed | no | changes or sends: route /api/payments/…/send-confirmation, markPaymentPaid, markEnquiryWon, updateEnquiryStatus | survey-system/src/components/EnquiryDrawer.tsx:3508 |
| Office | 5 | Mark paid | Saving... / Mark paid |  | pressed | no | changes or sends: route /api/jobs/… | survey-system/src/components/today/MarkPaidDialog.tsx:43 |

### O16 Send again

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer: Documents already sent | Type RESEND to confirm |  | typed, the word RESEND | yes: the button stays off until RESEND is typed | no field readable on the control. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2394 |
| Office | 1 | Report editor: Report already sent | Type RESEND to confirm |  | typed, the word RESEND | yes: the button stays off until RESEND is typed | no field readable on the control. This file saves through: tables surveys; routes /api/notifications/trigger, /api/reports/…/send; regenerateReport, regenerateSection, updateReportSection, updateReportSectionPhotos, updateReportStatus (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/report/page.tsx:915 |
| Office | 1 | Quotation page (goes, D8): Quotation already sent | Type RESEND to confirm |  | typed, the word RESEND | yes: the button stays off until RESEND is typed | no field readable on the control. This file saves through: tables quotations; routes /api/quotation-pdf/…, /api/quotations/…/send (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:497 |

### O03 Book survey

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer: Convert & Book | Assign Surveyor |  | chosen, a surveyor | no mark on the control (checks made on save are not read) | `(id, name) => { setFlowSurveyorId(id); setFlowSurveyorName(name) }`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2664 |
| Office | 2 | Job drawer: Convert & Book | [calendar of the chosen surveyor's free time slots] |  | chosen, a free time slot | no mark on the control (checks made on save are not read) | no field readable on the control. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2699 |
| Office | 3 | Job drawer: Convert & Book | No survey fee For free revisits and re-inspections. The booking is confirmed immediately and the job moves straight to Booked — no payment is requested. |  | tick box | no mark on the control (checks made on save are not read) | `flowSkipFee`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2757 |
| Office | 1 | Time-slot picker (booking) | Select Surveyor |  | chosen, a surveyor | no mark on the control (checks made on save are not read) | `handleSurveyorSelect`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/components/calendar/SlotPicker.tsx:357 |
| Office | 1 | Job drawer: Convert & Book | Creating(its name) / Confirm & Book |  | pressed | no | changes or sends: createClient, createSurveyFromEnquiry, updateSurvey, createBooking, createSurveyFeePayment, updateEnquiryStatus | survey-system/src/components/EnquiryDrawer.tsx:2781 |
| Office | 2 | Time-slot picker (booking) | [button with no words: clock icon] |  | pressed | no | changes or sends: onSlotClick (handed to the screen that uses it; NOT PROVED) | survey-system/src/components/calendar/SlotPicker.tsx:522 |

### O18 Edit job details

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer, Info tab, edited in place | Client Name |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.client_name`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2814 |
| Office | 2 | Job drawer, Info tab, edited in place | Email |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.client_email`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2820 |
| Office | 3 | Job drawer, Info tab, edited in place | Phone |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.client_phone`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2829 |
| Office | 4 | Job drawer, Info tab, edited in place | Address Line 1 |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.site_address_1`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2847 |
| Office | 5 | Job drawer, Info tab, edited in place | Address Line 2 |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.site_address_2`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2853 |
| Office | 6 | Job drawer, Info tab, edited in place | City |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.site_city`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2859 |
| Office | 7 | Job drawer, Info tab, edited in place | County |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.site_county`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2865 |
| Office | 8 | Job drawer, Info tab, edited in place | Postcode |  | typed, edited in place | no mark on the control (checks made on save are not read) | `enquiry.site_postcode`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2871 |

### W04 Job page

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Job drawer, Info tab | Survey Type |  | chosen, edited in place: Damp / Condensation / Timber / Woodworm / Structural / Comprehensive | no mark on the control (checks made on save are not read) | `enquiry.survey_type`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2887 |
| Office | 2 | Job drawer, Info tab | Source |  | chosen, edited in place: — Not set — / Website / Phone / Email / Referral / Repeat Customer | no mark on the control (checks made on save are not read) | `enquiry.source`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2893 |
| Office | 3 | Job drawer, Info tab | Proposed Survey Date |  | chosen, date, edited in place | no mark on the control (checks made on save are not read) | `enquiry.proposed_survey_date`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2899 |
| Office | 4 | Job drawer, Info tab | Reported Problem |  | typed, free text, edited in place | no mark on the control (checks made on save are not read) | `enquiry.reported_problem`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2904 |
| Office | 5 | Job drawer, Info tab | Notes |  | typed, free text | no mark on the control (checks made on save are not read) | `editingNotes`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:2985 |
| Office | 6 | Job drawer, Info tab | Estimated Value |  | typed, number | no mark on the control (checks made on save are not read) | `editingValue`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3013 |
| Office | 7 | Job drawer, Info tab | Follow-up Date |  | chosen, date | no mark on the control (checks made on save are not read) | `enquiry.follow_up_date`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3042 |
| Office | 8 | Job drawer, Timeline tab | [no label; the empty box reads "Enter your note..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `noteText`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3130 |
| Office | 9 | Job drawer, Timeline tab | [no label; the empty box reads "Call summary (required)"] |  | typed, text | no mark on the control (checks made on save are not read) | `callSummary`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3160 |
| Office | 10 | Job drawer, Timeline tab | [no label; the empty box reads "Additional details (optional)"] |  | typed, free text | no mark on the control (checks made on save are not read) | `callDetails`. This file saves through: tables enquiries; routes /api/payments/…/send-confirmation, /api/surveys/…/approve-and-send; assignEnquiry, createBooking, createClient, createCustomer, createEnquiry, createSurveyFeePayment, createSurveyFromEnquiry, logEnquiryActivity, markEnquiryClosed, markEnquiryWon, markPaymentPaid, propagateEnquiryContactDetails, setCfExportedAt, updateEnquiry, updateEnquiryStatus, updateSurvey (NOT PROVED per input) | survey-system/src/components/EnquiryDrawer.tsx:3168 |
| Office | 1 | Survey hub (goes, D8): Survey Appointment | [calendar of the surveyor's free time slots] |  | chosen, a free time slot | no mark on the control (checks made on save are not read) | no field readable on the control. This file saves through: createBooking, updateSurvey (NOT PROVED per input) | survey-system/src/app/surveys/[surveyId]/page.tsx:462 |
| Office | 2 | Survey hub (goes, D8): Survey Details | [no label; the empty box reads "Add the Contractor Foreman project ID"] |  | typed, text | no mark on the control (checks made on save are not read) | `cfRef`. This file saves through: createBooking, updateSurvey (NOT PROVED per input) | survey-system/src/app/surveys/[surveyId]/page.tsx:605 |
| Office | 1 | Survey hub (goes, D8) | Booking... / Confirm Booking |  | pressed | no | changes or sends: createBooking, updateSurvey | survey-system/src/app/surveys/[surveyId]/page.tsx:488 |
| Office | 2 | Survey hub (goes, D8) | Copied! / Copy Customer Link |  | pressed | no | changes or sends: handleCopyLink | survey-system/src/app/surveys/[surveyId]/page.tsx:718 |
| Office | 3 | Job drawer | Status [one button each: New / Awaiting payment / Booked / Surveyed / Sent / Won / Handed over / On hold / Lost] |  | pressed | no | changes or sends: updateEnquiryStatus | survey-system/src/components/EnquiryDrawer.tsx:2069 |
| Office | 4 | Job drawer | Priority [one button each: Low / Medium / High / Urgent] |  | pressed | no | changes or sends: updateEnquiry, logEnquiryActivity | survey-system/src/components/EnquiryDrawer.tsx:2111 |
| Office | 5 | Job drawer | Assigned to [one button for each member of staff] |  | pressed | no | changes or sends: assignEnquiry | survey-system/src/components/EnquiryDrawer.tsx:2155 |
| Office | 6 | Job drawer | Book Survey |  | pressed | no | changes or sends: () => startConvertFlow() | survey-system/src/components/EnquiryDrawer.tsx:2224 |
| Office | 7 | Job drawer | Put on hold |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/components/EnquiryDrawer.tsx:2232 |
| Office | 8 | Job drawer | Mark Lost |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/components/EnquiryDrawer.tsx:2238 |
| Office | 9 | Job drawer | Sending... / Approve & Send |  | pressed | no | changes or sends: route /api/surveys/…/approve-and-send, createClient | survey-system/src/components/EnquiryDrawer.tsx:2383 |
| Office | 10 | Job drawer, Info tab | Save Notes |  | pressed | no | changes or sends: updateEnquiry | survey-system/src/components/EnquiryDrawer.tsx:2996 |
| Office | 11 | Job drawer, Info tab | Save |  | pressed | no | changes or sends: updateEnquiry | survey-system/src/components/EnquiryDrawer.tsx:3026 |
| Office | 12 | Job drawer, Timeline tab | Save Note |  | pressed | no | changes or sends: logEnquiryActivity | survey-system/src/components/EnquiryDrawer.tsx:3145 |
| Office | 13 | Job drawer, Timeline tab | Save Call |  | pressed | no | changes or sends: logEnquiryActivity | survey-system/src/components/EnquiryDrawer.tsx:3182 |
| Office | 14 | Job drawer, Records tab | Mark as handed over |  | pressed | no | changes or sends: markEnquiryClosed | survey-system/src/components/EnquiryDrawer.tsx:3568 |
| Office | 15 | The job page's one next action | Mark deposit paid |  | pressed | no | changes or sends: the "paid" action (its code is in the screen that draws the button) | survey-system/src/lib/job-page-rules.ts:134 |
| Office | 16 | The job page's one next action | Mark fee paid |  | pressed | no | changes or sends: the "paid" action (its code is in the screen that draws the button) | survey-system/src/lib/job-page-rules.ts:143 |
| Office | 17 | The job page's one next action | Send reminder |  | pressed | no | changes or sends: the "remind" action (its code is in the screen that draws the button) | survey-system/src/lib/job-page-rules.ts:157 |

### W03 Pipeline

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Pipeline board | [follow-up date, opened from the clock button on a job card] |  | chosen, date | no mark on the control (checks made on save are not read) | `enquiry.follow_up_date`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:552 |
| Office | 2 | Pipeline board | [no label; the first choice reads "Move to…"] |  | chosen: Move to… / a list filled when the page loads (COLUMNS .filter((col) => col.status !== enquiry.st) | no mark on the control (checks made on save are not read) | `(e) => { const val = e.target.value if (val) { onMove(enquiry, val as `. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:787 |
| Office | 3 | Pipeline board | [follow-up date, opened from the clock button on a job card] |  | chosen, date | no mark on the control (checks made on save are not read) | `enquiry.follow_up_date`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:852 |
| Office | 4 | Pipeline board | [no label; the empty box reads "Search by name, address or reference..."] |  | typed, text | no mark on the control (checks made on save are not read) | `searchQuery`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1754 |
| Office | 5 | Pipeline board | [no label; the first choice reads "All assignees"] |  | chosen: All assignees / Unassigned / a list filled when the page loads (assignees) | no mark on the control (checks made on save are not read) | `assignedToFilter`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1764 |
| Office | 6 | Pipeline board | [no label; the first choice reads "All types"] |  | chosen: All types / Damp / Timber / Woodworm / Condensation / Structural / Comprehensive | no mark on the control (checks made on save are not read) | `surveyTypeFilter`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1777 |
| Office | 1 | Pipeline board | Clear follow-up |  | pressed | no | changes or sends: updateEnquiry, logEnquiryActivity | survey-system/src/app/enquiries/page.tsx:563, app/enquiries/page.tsx:863 |
| Office | 2 | Pipeline board | Move to (its name) |  | pressed | no | changes or sends: moveCard, updateEnquiryStatus | survey-system/src/app/enquiries/page.tsx:1228 |

### O07 On hold or lost

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Pipeline board: on hold | Reason |  | chosen: Select a reason... / a list filled when the page loads (templates) | no mark on the control (checks made on save are not read) | `selectedReason`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1043 |
| Office | 2 | Pipeline board: on hold | Additional notes (optional) |  | typed, free text | no mark on the control (checks made on save are not read) | `note`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1062 |
| Office | 3 | Pipeline board: lost | Reason for loss (optional) |  | typed, free text | no mark on the control (checks made on save are not read) | `reason`. This file saves through: routes /api/enquiries/…/notify-on-hold; createClient, logEnquiryActivity, updateEnquiry, updateEnquiryStatus (NOT PROVED per input) | survey-system/src/app/enquiries/page.tsx:1146 |
| Office | 1 | Pipeline board: on hold | Confirm & Notify / Confirm |  | pressed | no | changes or sends: route /api/enquiries/…/notify-on-hold, moveCard, updateEnquiryStatus | survey-system/src/app/enquiries/page.tsx:1088 |
| Office | 2 | Pipeline board: lost | Confirm |  | pressed | no | changes or sends: moveCard, updateEnquiryStatus | survey-system/src/app/enquiries/page.tsx:1160 |

### O04 Booking

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Calendar: the booking window | [no label; the empty box reads "Add notes..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `notesValue`. This file saves through: routes /api/bookings/notify, /api/payments/…/mark-paid; cancelBooking, createClient, updateBooking (NOT PROVED per input) | survey-system/src/app/calendar/page.tsx:1227 |
| Office | 2 | Calendar: the booking window | Payment Method |  | chosen: Bank Transfer / Card (Phone) / Cash / Cheque | no mark on the control (checks made on save are not read) | `paymentMethod`. This file saves through: routes /api/bookings/notify, /api/payments/…/mark-paid; cancelBooking, createClient, updateBooking (NOT PROVED per input) | survey-system/src/app/calendar/page.tsx:1324 |
| Office | 3 | Calendar: the booking window | [calendar of the surveyor's free time slots, to move the booking] |  | chosen, a free time slot | no mark on the control (checks made on save are not read) | no field readable on the control. This file saves through: routes /api/bookings/notify, /api/payments/…/mark-paid; cancelBooking, createClient, updateBooking (NOT PROVED per input) | survey-system/src/app/calendar/page.tsx:1452 |
| Office | 1 | Calendar: the booking window | Completed |  | pressed | no | changes or sends: async () => { if (await ask({ title: 'Mark survey completed?', message: 'This ca | survey-system/src/app/calendar/page.tsx:1067 |
| Office | 2 | Calendar: the booking window | No Show |  | pressed | no | changes or sends: async () => { if (await ask({ title: 'Mark as no show?', message: 'This cannot b | survey-system/src/app/calendar/page.tsx:1083, app/calendar/page.tsx:1400 |
| Office | 3 | Calendar: the booking window | Saving... / Save |  | pressed | no | changes or sends: updateBooking | survey-system/src/app/calendar/page.tsx:1234 |
| Office | 4 | Calendar: the booking window | Confirm Booking |  | pressed | no | changes or sends: async () => { if (await ask({ title: 'Confirm booking?', message: 'The booking w | survey-system/src/app/calendar/page.tsx:1296 |
| Office | 5 | Calendar: the booking window | Processing... / Confirm Payment |  | pressed | no | changes or sends: async () => { if (!(await ask({ title: 'Mark fee as paid?', message: `Mark £${li | survey-system/src/app/calendar/page.tsx:1336 |
| Office | 6 | Calendar: the booking window | Mark Completed |  | pressed | no | changes or sends: async () => { if (await ask({ title: 'Mark booking completed?', message: 'This c | survey-system/src/app/calendar/page.tsx:1382 |
| Office | 7 | Calendar: the booking window | Cancel Booking |  | pressed | no | changes or sends: async () => { if (await ask({ title: 'Cancel this booking?', message: 'This cann | survey-system/src/app/calendar/page.tsx:1418 |
| Office | 8 | Calendar: the booking window | Confirm Reschedule |  | pressed | no | changes or sends: async () => { const newDate = new Date(rescheduleSlot.date + 'T12:00:00').toLoca | survey-system/src/app/calendar/page.tsx:1459 |

### O05 Job search

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Top bar | [search box in the side bar; opens Job search] |  | typed, search | no mark on the control (checks made on save are not read) | no field readable on the control. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/layout.tsx:120 |
| Office | 1 | Job search | Search jobs |  | typed, text | no mark on the control (checks made on save are not read) | `query`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/search/SearchPanel.tsx:47 |
| Office | 1 | Top bar | Light theme / Dark theme |  | pressed, a choice | no | sets light or dark theme, kept on this computer on the screen; kept when the screen is saved (NOT PROVED) | survey-system/src/components/layout.tsx:159 |
| Office | 2 | Top bar | Sign out |  | pressed | no | changes or sends: signOut | survey-system/src/components/layout.tsx:182 |

### W12 Handover pack

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Handover pack: Customer Details CSV | Added to Contractor Foreman |  | tick box | no mark on the control (checks made on save are not read) | `!!tracking.customer_csv_added_to_cf`. This file saves through: tables surveys; routes /api/surveys/…/photos-zip; markEnquiryClosed, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/handover/page.tsx:463 |
| Office | 2 | Handover pack: CF Estimate CSV | Added to Contractor Foreman |  | tick box | no mark on the control (checks made on save are not read) | `!!tracking.cf_estimate_added_to_cf`. This file saves through: tables surveys; routes /api/surveys/…/photos-zip; markEnquiryClosed, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/handover/page.tsx:497 |
| Office | 3 | Handover pack: Survey Photos & Sketches | Added to Contractor Foreman |  | tick box | no mark on the control (checks made on save are not read) | `!!tracking.photos_added_to_cf`. This file saves through: tables surveys; routes /api/surveys/…/photos-zip; markEnquiryClosed, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/handover/page.tsx:533 |
| Office | 4 | Handover pack: Job Summary Notes | Added to Contractor Foreman |  | tick box | no mark on the control (checks made on save are not read) | `!!tracking.summary_added_to_cf`. This file saves through: tables surveys; routes /api/surveys/…/photos-zip; markEnquiryClosed, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/handover/page.tsx:581 |
| Office | 1 | Handover pack | Download CSV |  | pressed | no | changes or sends: table surveys (update), generateCustomerCSV, downloadBlob, updateTracking, createObjectURL, createElement | survey-system/src/app/survey/[projectId]/handover/page.tsx:450 |
| Office | 2 | Handover pack | Download CF Estimate |  | pressed | no | changes or sends: table surveys (update), generateCostingFromSurvey, generateCFCSV, downloadBlob, updateTracking, createObjectURL | survey-system/src/app/survey/[projectId]/handover/page.tsx:484 |
| Office | 3 | Handover pack | Preparing ZIP... / Download Photos ZIP |  | pressed | no | changes or sends: route /api/surveys/…/photos-zip, table surveys (update), createObjectURL, createElement, removeChild, updateTracking | survey-system/src/app/survey/[projectId]/handover/page.tsx:520 |
| Office | 4 | Handover pack | Download |  | pressed | no | changes or sends: table surveys (update), generateJobSummaryText, downloadBlob, updateTracking, createObjectURL, createElement | survey-system/src/app/survey/[projectId]/handover/page.tsx:555 |
| Office | 5 | Handover pack | Copied / Copy |  | pressed | no | changes or sends: generateJobSummaryText | survey-system/src/app/survey/[projectId]/handover/page.tsx:568 |
| Office | 6 | Handover pack | Copy Link |  | pressed | no | changes or sends: async () => { await navigator.clipboard.writeText(quotationUrl) toast.success('Q | survey-system/src/app/survey/[projectId]/handover/page.tsx:606, app/survey/[projectId]/handover/page.tsx:652 |
| Office | 7 | Handover pack | Mark as handed over |  | pressed | no | changes or sends: markEnquiryClosed | survey-system/src/app/survey/[projectId]/handover/page.tsx:695 |

### O08 Contractor Foreman reference

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Contractor Foreman reference prompt: Add CF Project Reference | CF Project Reference |  | typed, text | no mark on the control (checks made on save are not read) | `value`. This file saves through: updateSurvey (NOT PROVED per input) | survey-system/src/components/CfReferencePrompt.tsx:114 |
| Office | 1 | Contractor Foreman reference prompt | Saving(its name) / Save |  | pressed | no | changes or sends: updateSurvey | survey-system/src/components/CfReferencePrompt.tsx:132 |

### W05 Review and send

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Review and send: price drivers | Adjustment to (its name), percent % |  | typed, text | no mark on the control (checks made on save are not read) | `text`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/review/PriceDrivers.tsx:53 |
| Office | 2 | Review and send: price drivers | Include in the quote |  | tick box | no mark on the control (checks made on save are not read) | `included`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/review/PriceDrivers.tsx:70 |
| Office | 1 | Quotation page (goes, D8): Edit Quotation | Valid for (days) |  | typed, number | no mark on the control (checks made on save are not read) | `editValidityDays`. This file saves through: tables quotations; routes /api/quotation-pdf/…, /api/quotations/…/send (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:797 |
| Office | 2 | Quotation page (goes, D8): Edit Quotation | Notes to customer |  | typed, free text | no mark on the control (checks made on save are not read) | `editNotes`. This file saves through: tables quotations; routes /api/quotation-pdf/…, /api/quotations/…/send (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:815 |
| Office | 3 | Quotation page (goes, D8): Edit Quotation | Terms & Conditions |  | typed, free text | no mark on the control (checks made on save are not read) | `editTerms`. This file saves through: tables quotations; routes /api/quotation-pdf/…, /api/quotations/…/send (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:829 |
| Office | 1 | Quotation page (goes, D8) | Copied! / Copy Link |  | pressed | no | changes or sends: handleCopyLink | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:433 |
| Office | 2 | Quotation page (goes, D8) | Sending(its name) / Confirm |  | pressed | no | changes or sends: route /api/quotations/…/send | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:448 |
| Office | 3 | Quotation page (goes, D8) | Generating(its name) / Download PDF |  | pressed | no | changes or sends: route /api/quotation-pdf/…, createObjectURL, createElement, removeChild | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:483 |
| Office | 4 | Quotation page (goes, D8) | Saving(its name) / Saved! / Save Changes |  | pressed | no | changes or sends: table quotations (update) | survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx:837 |
| Office | 5 |  | Sending(its name) / Send to customer |  | pressed | no | changes or sends: review.send | survey-system/src/components/review/DecisionBar.tsx:59 |
| Office | 6 | Review and send: price drivers | Saving(its name) / Save |  | pressed | no | changes or sends: async (change) => { if (await onSave(change)) setOpen(null) } | survey-system/src/components/review/PriceDrivers.tsx:33 |
| Office | 7 | The menu | Rebuild report |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/components/review/ReviewMenu.tsx:73 |
| Office | 8 | The menu | Update quote |  | pressed | no | changes or sends: updateQuote | survey-system/src/components/review/ReviewMenu.tsx:78 |
| Office | 9 |  | Prepare quote and report |  | pressed | no | changes or sends: review.prepare | survey-system/src/components/review/ReviewScreen.tsx:151 |
| Office | 10 | Worth adding before you send | Prepare quote and report |  | pressed | no | changes or sends: the "prepare" action (its code is in the screen that draws the button) | survey-system/src/lib/job-review-rules.ts:105 |
| Office | 11 | Worth adding before you send | Update quote |  | pressed | no | changes or sends: the "update_quote" action (its code is in the screen that draws the button) | survey-system/src/lib/job-review-rules.ts:123 |
| Office | 12 | Worth adding before you send | Rebuild report |  | pressed | no | changes or sends: the "rebuild_report" action (its code is in the screen that draws the button) | survey-system/src/lib/job-review-rules.ts:144 |

### W09 Costing

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Costing | Exclude / Include (its name) |  | switch | no mark on the control (checks made on save are not read) | `isIncluded`. This file saves through: routes /api/surveys/…/quotation; saveSectionAdjustment, saveSectionInclusion, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/costing/page.tsx:151 |
| Office | 2 | Costing | Section Adjustment % |  | typed, text | no mark on the control (checks made on save are not read) | `adjText`. This file saves through: routes /api/surveys/…/quotation; saveSectionAdjustment, saveSectionInclusion, setCfExportedAt (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/costing/page.tsx:243 |
| Office | 1 | Costing | Download CSV for Contractor Foreman |  | pressed | no | changes or sends: generateCFCSV, createObjectURL, createElement, removeChild | survey-system/src/app/survey/[projectId]/costing/page.tsx:984 |
| Office | 2 | Costing | Generating... / Regenerate Quotation / Generate Quotation |  | pressed | no | changes or sends: route /api/surveys/…/quotation | survey-system/src/app/survey/[projectId]/costing/page.tsx:993 |
| Office | 9 | Asbestos Testing | **NEW** Price for this job (the asbestos test, set by the office) | £ | typed by the office | yes, where a test was asked for: starts empty (D52) and Review and send says "The asbestos test has no price yet" until it is typed (D53) | none: a recorded exception to the workbook match on every survey type (D51). Damp F132 and Condensation F78 hold a fixed price today | D51 |
| Office | 10 | Office-added line | **NEW** A priced line the office adds before the quote is sent (what it is, price) | £ | typed by the office | no | none: outside the workbooks (D45) | D45 |

### W11 Report editor

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Report editor: Sections | Show all sections |  | tick box | no mark on the control (checks made on save are not read) | `showAllSections`. This file saves through: tables surveys; routes /api/notifications/trigger, /api/reports/…/send; regenerateReport, regenerateSection, updateReportSection, updateReportSectionPhotos, updateReportStatus (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/report/page.tsx:736 |
| Office | 2 | Report editor | [no label; the empty box reads "Enter section content..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `editContent`. This file saves through: tables surveys; routes /api/notifications/trigger, /api/reports/…/send; regenerateReport, regenerateSection, updateReportSection, updateReportSectionPhotos, updateReportStatus (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/report/page.tsx:1284 |
| Office | 3 | Report editor | [sketch plan file, chosen from the dashed upload box] |  | file (image/jpeg,image/png,image/jpg,application/pdf) | no mark on the control (checks made on save are not read) | `handleFileSelect`. This file saves through: tables surveys; routes /api/notifications/trigger, /api/reports/…/send; regenerateReport, regenerateSection, updateReportSection, updateReportSectionPhotos, updateReportStatus (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/report/page.tsx:2056 |
| Office | 1 | Report editor | Rebuild all sections from the latest survey data |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/app/survey/[projectId]/report/page.tsx:600 |
| Office | 2 | Report editor | Mark as Reviewed |  | pressed | no | changes or sends: applyStatus, updateReportStatus | survey-system/src/app/survey/[projectId]/report/page.tsx:611 |
| Office | 3 | Report editor | Finalise Report |  | pressed | no | changes or sends: applyStatus, updateReportStatus | survey-system/src/app/survey/[projectId]/report/page.tsx:621 |
| Office | 4 | Report editor | Publish Report |  | pressed | no | changes or sends: route /api/notifications/trigger, publishReport | survey-system/src/app/survey/[projectId]/report/page.tsx:631 |
| Office | 5 | Report editor | Unpublish |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/app/survey/[projectId]/report/page.tsx:824 |
| Office | 6 | Report editor | Copied! / Copy Link |  | pressed | no | changes or sends: handleCopyLink | survey-system/src/app/survey/[projectId]/report/page.tsx:843 |
| Office | 7 | Report editor | Sending(its name) / Confirm |  | pressed | no | changes or sends: route /api/reports/…/send | survey-system/src/app/survey/[projectId]/report/page.tsx:891 |
| Office | 8 | Report editor | Publishing... / Publish Report |  | pressed | no | changes or sends: route /api/notifications/trigger, publishReport | survey-system/src/app/survey/[projectId]/report/page.tsx:986 |
| Office | 9 | Report editor | [the rewrite button on a section: writes that section again] |  | pressed | no | changes or sends: regenerateSection | survey-system/src/app/survey/[projectId]/report/page.tsx:1254 |
| Office | 10 | Report editor | Saving... / Save |  | pressed | no | changes or sends: updateReportSection | survey-system/src/app/survey/[projectId]/report/page.tsx:1296 |
| Office | 11 | Report editor | Remove sketch |  | pressed | no | changes or sends: table surveys (update), files in survey-photos (remove), updateReportSectionPhotos | survey-system/src/app/survey/[projectId]/report/page.tsx:2022 |
| Office | 12 | Report editor | Uploading... / Upload another sketch / Upload sketch (JPEG, PNG, or PDF) |  | pressed | no | changes or sends: () => fileInputRef.current?.click() | survey-system/src/app/survey/[projectId]/report/page.tsx:2063 |

### W14 Operations

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Operations: Work sections — pay, hours & assignment | Assigned to |  | typed, text | no mark on the control (checks made on save are not read) | `row?.assigned_to`. This file saves through: updateSubcontractorAssignment (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/operations/page.tsx:315 |
| Office | 2 | Operations: Work sections — pay, hours & assignment | Notes |  | typed, text | no mark on the control (checks made on save are not read) | `row?.notes`. This file saves through: updateSubcontractorAssignment (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/operations/page.tsx:325 |
| Office | 1 | Installer info page (its notes move into Operations, D18) | [no label; the empty box reads "Special instructions for the workmen..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/app/survey/[projectId]/installer-info/page.tsx:640 |
| Office | 2 | Installer info page (its notes move into Operations, D18): General Access | Parking |  | chosen: Driveway / On-Street / Permit Required / Limited / No Parking Nearby | no | `site_info.general_access.parking`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 3 | Installer info page (its notes move into Operations, D18): General Access | Parking Notes |  | typed, text | no; shown when "Parking" is answered yes | `site_info.general_access.parking_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 4 | Installer info page (its notes move into Operations, D18): General Access | Access Method |  | chosen: Key Safe / Owner Present / Letting Agent / Neighbour / Other | no | `site_info.general_access.access_method`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 5 | Installer info page (its notes move into Operations, D18): General Access | Access Notes |  | typed, text | no | `site_info.general_access.access_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 6 | Installer info page (its notes move into Operations, D18): General Access | Property Occupied? |  | chosen: Yes / No | no | `site_info.general_access.property_occupied`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 7 | Installer info page (its notes move into Operations, D18): General Access | Occupant Present During Works? |  | chosen: Yes / No | no | `site_info.general_access.occupant_present_during_works`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 8 | Installer info page (its notes move into Operations, D18): General Access | Pets on Site? |  | chosen: Yes / No | no | `site_info.general_access.pets_on_site`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 9 | Installer info page (its notes move into Operations, D18): General Access | Pet Details |  | typed, text | no; shown when "Pets on Site?" is answered yes | `site_info.general_access.pet_details`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 10 | Installer info page (its notes move into Operations, D18): General Access | Vulnerable Occupants? |  | chosen: Yes / No | no | `site_info.general_access.vulnerable_occupants`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 11 | Installer info page (its notes move into Operations, D18): General Access | Vulnerable Occupant Notes |  | typed, text | no; shown when "Vulnerable Occupants?" is answered yes | `site_info.general_access.vulnerable_occupant_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 12 | Installer info page (its notes move into Operations, D18): General Access | Furniture Removal Needed? |  | chosen: Yes / No | no | `site_info.general_access.furniture_removal_needed`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 13 | Installer info page (its notes move into Operations, D18): General Access | Furniture Notes |  | typed, text | no; shown when "Furniture Removal Needed?" is answered yes | `site_info.general_access.furniture_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 14 | Installer info page (its notes move into Operations, D18): General Access | Floor Coverings to Protect? |  | chosen: Yes / No | no | `site_info.general_access.floor_coverings_to_protect`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 15 | Installer info page (its notes move into Operations, D18): General Access | Floor Covering Details |  | typed, text | no; shown when "Floor Coverings to Protect?" is answered yes | `site_info.general_access.floor_covering_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 16 | Installer info page (its notes move into Operations, D18): Electrical | DB Board Location |  | typed, text | no | `site_info.electrical.db_board_location`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 17 | Installer info page (its notes move into Operations, D18): Electrical | DB Board Type |  | chosen: Consumer Unit / Old Fuse Box / RCBO Board / Unknown | no | `site_info.electrical.db_board_type`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 18 | Installer info page (its notes move into Operations, D18): Electrical | Power Available on Site? |  | chosen: Yes / No / Unknown | no | `site_info.electrical.power_available`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 19 | Installer info page (its notes move into Operations, D18): Electrical | Nearest Socket to Work Areas |  | typed, text | no | `site_info.electrical.nearest_socket_location`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 20 | Installer info page (its notes move into Operations, D18): Electrical | Generator Required? |  | chosen: Yes / No | no | `site_info.electrical.generator_required`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 21 | Installer info page (its notes move into Operations, D18): Electrical | Isolation Required Before Works? |  | chosen: Yes / No | no | `site_info.electrical.isolation_required`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 22 | Installer info page (its notes move into Operations, D18): Electrical | Isolation Notes |  | typed, text | no; shown when "Isolation Required Before Works?" is answered yes | `site_info.electrical.isolation_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 23 | Installer info page (its notes move into Operations, D18): Health & Safety | Asbestos Known or Suspected? |  | chosen: Yes / No / Unknown | no | `site_info.health_and_safety.asbestos_suspected`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 24 | Installer info page (its notes move into Operations, D18): Health & Safety | Asbestos Survey Done? |  | chosen: Yes / No | no; shown when "Asbestos Known or Suspected?" is answered yes | `site_info.health_and_safety.asbestos_survey_done`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 25 | Installer info page (its notes move into Operations, D18): Health & Safety | Asbestos Notes |  | typed, free text | no; shown when "Asbestos Known or Suspected?" is answered yes | `site_info.health_and_safety.asbestos_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 26 | Installer info page (its notes move into Operations, D18): Health & Safety | Lead Paint Suspected? |  | chosen: Yes / No / Unknown | no | `site_info.health_and_safety.lead_paint_suspected`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 27 | Installer info page (its notes move into Operations, D18): Health & Safety | Confined Spaces? |  | chosen: Yes / No | no | `site_info.health_and_safety.confined_spaces`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 28 | Installer info page (its notes move into Operations, D18): Health & Safety | Confined Space Details |  | typed, text | no; shown when "Confined Spaces?" is answered yes | `site_info.health_and_safety.confined_space_details`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 29 | Installer info page (its notes move into Operations, D18): Health & Safety | Working at Height Required? |  | chosen: Yes / No | no | `site_info.health_and_safety.working_at_height`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 30 | Installer info page (its notes move into Operations, D18): Health & Safety | Height Work Details |  | typed, text | no; shown when "Working at Height Required?" is answered yes | `site_info.health_and_safety.height_details`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 31 | Installer info page (its notes move into Operations, D18): Health & Safety | Floor Condition Issues? |  | chosen: Yes / No | no | `site_info.health_and_safety.floor_condition_issues`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 32 | Installer info page (its notes move into Operations, D18): Health & Safety | Floor Condition Notes |  | typed, text | no; shown when "Floor Condition Issues?" is answered yes | `site_info.health_and_safety.floor_condition_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 33 | Installer info page (its notes move into Operations, D18): Health & Safety | Other Hazards |  | typed, free text | no | `site_info.health_and_safety.other_hazards`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 34 | Installer info page (its notes move into Operations, D18): Health & Safety | Additional PPE Requirements |  | typed, text | no | `site_info.health_and_safety.ppe_requirements`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 35 | Installer info page (its notes move into Operations, D18): Loft | Loft Hatch Location |  | typed, text | no | `site_info.loft.loft_hatch_location`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 36 | Installer info page (its notes move into Operations, D18): Loft | Loft Access Type |  | chosen: Pull-Down Ladder / Fixed Ladder / Hatch Only (no ladder) / No Access | no | `site_info.loft.loft_access_type`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 37 | Installer info page (its notes move into Operations, D18): Loft | Loft Boarding |  | chosen: Fully Boarded / Partially Boarded / No Boarding | no | `site_info.loft.loft_boarding`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 38 | Installer info page (its notes move into Operations, D18): Loft | Loft Insulation Present? |  | chosen: Yes / No / Unknown | no | `site_info.loft.loft_insulation_present`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 39 | Installer info page (its notes move into Operations, D18): Loft | Head Height Adequate? |  | chosen: Yes / No | no | `site_info.loft.head_height_adequate`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 40 | Installer info page (its notes move into Operations, D18): Loft | Obstructions |  | chosen (several): Water Tanks / HVAC Equipment / Low Beams / Wiring / Stored Items / Pipework | no | `site_info.loft.obstructions`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 41 | Installer info page (its notes move into Operations, D18): Loft | Loft Notes |  | typed, free text | no | `site_info.loft.loft_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 42 | Installer info page (its notes move into Operations, D18): External Works | Scaffold Required? |  | chosen: Yes / No | no | `site_info.external_works.scaffold_required`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 43 | Installer info page (its notes move into Operations, D18): External Works | Scaffold Type |  | chosen: Full Scaffold / Tower Scaffold / Mobile Tower | no; shown when "Scaffold Required?" is answered yes | `site_info.external_works.scaffold_type`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 44 | Installer info page (its notes move into Operations, D18): External Works | Scaffold Notes |  | typed, text | no; shown when "Scaffold Required?" is answered yes | `site_info.external_works.scaffold_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 45 | Installer info page (its notes move into Operations, D18): External Works | External Wall Access |  | chosen: Clear / Restricted / No Access | no | `site_info.external_works.external_wall_access`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 46 | Installer info page (its notes move into Operations, D18): External Works | Access Restriction Details |  | typed, text | no; shown when "External Wall Access" is answered yes | `site_info.external_works.access_restriction_details`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 47 | Installer info page (its notes move into Operations, D18): External Works | Ground Conditions |  | chosen: Paved / Flagged / Concrete / Grassed / Soil / Gravel / Mixed | no | `site_info.external_works.ground_conditions`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 48 | Installer info page (its notes move into Operations, D18): External Works | Items to Move? |  | chosen: Yes / No | no | `site_info.external_works.items_to_move`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 49 | Installer info page (its notes move into Operations, D18): External Works | Items to Move Details |  | typed, text | no; shown when "Items to Move?" is answered yes | `site_info.external_works.items_to_move_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 50 | Installer info page (its notes move into Operations, D18): External Works | Conservatory / Extension Obstructing? |  | chosen: Yes / No | no | `site_info.external_works.conservatory_obstructing`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 51 | Installer info page (its notes move into Operations, D18): External Works | External Core Hole Drilling? |  | chosen: Yes / No | no | `site_info.external_works.core_hole_drilling_needed`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 52 | Installer info page (its notes move into Operations, D18): External Works | Core Hole Size | mm | typed, number | no; shown when "External Core Hole Drilling?" is answered yes | `site_info.external_works.core_hole_size_mm`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 53 | Installer info page (its notes move into Operations, D18): External Works | External Works Notes |  | typed, free text | no | `site_info.external_works.external_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 54 | Installer info page (its notes move into Operations, D18): Ventilation | PIV Unit Location |  | typed, text | no | `site_info.ventilation.piv_location`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 55 | Installer info page (its notes move into Operations, D18): Ventilation | Electrical Supply Available for PIV? |  | chosen: Yes / No | no | `site_info.ventilation.piv_power_available`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 56 | Installer info page (its notes move into Operations, D18): Ventilation | Extraction Fan Locations |  | typed, free text | no | `site_info.ventilation.fan_locations`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 57 | Installer info page (its notes move into Operations, D18): Ventilation | Core Hole Drilling Needed? |  | chosen: Yes / No | no | `site_info.ventilation.core_hole_drilling_needed`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 58 | Installer info page (its notes move into Operations, D18): Ventilation | Core Hole Size | mm | typed, number | no; shown when "Core Hole Drilling Needed?" is answered yes | `site_info.ventilation.core_hole_size_mm`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 59 | Installer info page (its notes move into Operations, D18): Ventilation | Airbrick Locations |  | typed, free text | no | `site_info.ventilation.airbrick_locations`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 60 | Installer info page (its notes move into Operations, D18): Ventilation | External Vent Positions |  | typed, text | no | `site_info.ventilation.external_vent_positions`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 61 | Installer info page (its notes move into Operations, D18): Ventilation | Ventilation Notes |  | typed, free text | no | `site_info.ventilation.ventilation_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 62 | Installer info page (its notes move into Operations, D18): Groundworks | Dig Required? |  | chosen: Yes / No | no | `site_info.groundworks.dig_required`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 63 | Installer info page (its notes move into Operations, D18): Groundworks | Estimated Dig Depth | mm | typed, number | no; shown when "Dig Required?" is answered yes | `site_info.groundworks.dig_depth_estimated_mm`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 64 | Installer info page (its notes move into Operations, D18): Groundworks | Ground Type |  | chosen: Soil / Clay / Rock / Chalk / Mixed | no | `site_info.groundworks.ground_type`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 65 | Installer info page (its notes move into Operations, D18): Groundworks | Underground Services Known? |  | chosen: Yes / No / Unknown | no | `site_info.groundworks.underground_services_known`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 66 | Installer info page (its notes move into Operations, D18): Groundworks | Service Markings Done? |  | chosen: Yes / No | no; shown when "Underground Services Known?" is answered yes | `site_info.groundworks.service_markings_done`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 67 | Installer info page (its notes move into Operations, D18): Groundworks | Skip Access Available? |  | chosen: Yes / No | no | `site_info.groundworks.skip_access`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 68 | Installer info page (its notes move into Operations, D18): Groundworks | Skip Location Notes |  | typed, text | no; shown when "Skip Access Available?" is answered yes | `site_info.groundworks.skip_location_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 69 | Installer info page (its notes move into Operations, D18): Groundworks | Drainage Tie-In Needed? |  | chosen: Yes / No | no | `site_info.groundworks.drainage_tie_in_needed`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 70 | Installer info page (its notes move into Operations, D18): Groundworks | Groundworks Notes |  | typed, free text | no | `site_info.groundworks.groundworks_notes`. This file saves through: createInstallerInfo, updateInstallerInfo (NOT PROVED per input) | survey-system/src/types/installer-info.types.ts (drawn by app/survey/[projectId]/installer-info/page.tsx) |
| Office | 1 | Installer info page: photos (D18) | [no label; the empty box reads "Add caption..."] |  | typed, text | no mark on the control (checks made on save are not read) | `photo.caption`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/installer-info/InstallerPhotoUpload.tsx:121 |
| Office | 2 | Installer info page: photos (D18) | [photo, taken or chosen, under each group of questions] |  | file (image/*) | no mark on the control (checks made on save are not read) | `handleFileSelected`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/installer-info/InstallerPhotoUpload.tsx:137 |
| Office | 1 | Installer info page (its notes move into Operations, D18) | Marked Complete / Mark as Complete |  | pressed | no | changes or sends: updateInstallerInfo | survey-system/src/app/survey/[projectId]/installer-info/page.tsx:660 |
| Office | 2 | Operations | Recalculate |  | pressed | no | changes or sends: generateCostingFromSurvey, syncSubcontractorRows | survey-system/src/app/survey/[projectId]/operations/page.tsx:237 |
| Office | 3 | Operations | Print work instruction |  | pressed | no | changes or sends: () => window.print() | survey-system/src/app/survey/[projectId]/operations/page.tsx:241 |
| Office | 4 | Installer info page: photos (D18) | Delete photo |  | pressed | no | changes or sends: files in survey-photos (remove) | survey-system/src/components/installer-info/InstallerPhotoUpload.tsx:113 |
| Office | 5 | Installer info page: photos (D18) | Uploading... / Add Photo |  | pressed | no | changes or sends: () => fileInputRef.current?.click() | survey-system/src/components/installer-info/InstallerPhotoUpload.tsx:145 |

### H01 My surveys

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Surveys list: Projects | [no label; the empty box reads "Search projects..."] |  | typed, text | no mark on the control (checks made on save are not read) | `searchQuery`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/app/surveys/page.tsx:151 |
| Office | 2 | Surveys list: Projects | [no label; the first choice reads "All Status"] |  | chosen: All Status / Draft / In Progress / Pending Review / Completed | no mark on the control (checks made on save are not read) | `statusFilter`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/app/surveys/page.tsx:169 |
| Office | 3 | Surveys list: Projects | [no label; the first choice reads "All Types"] |  | chosen: All Types / Damp / Timber / Woodworm / Condensation | no mark on the control (checks made on save are not read) | `typeFilter`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/app/surveys/page.tsx:181 |
| Office | 1 | Surveys list: install hint (goes with the web wizard) | Install TTDP Surveys to your home screen for offline use |  | pressed | no | changes or sends: async () => { try { await deferred.prompt() } finally { setDeferred(null) } } | survey-system/src/components/offline/InstallHint.tsx:43 |
| Office | 2 | Surveys list: offline badge (goes with the web wizard) | Download this survey to work on it without signal |  | pressed | no | changes or sends: downloadSurveyOffline | survey-system/src/components/offline/OfflineReadyBadge.tsx:87 |
| Office | 3 | Surveys list: waiting to send (goes with the web wizard) | Some changes could not be sent. Tap to retry. |  | pressed | no | changes or sends: syncNow | survey-system/src/components/offline/SyncStatusPill.tsx:38 |
| Office | 4 | Surveys list: waiting to send (goes with the web wizard) | Tap to sync now |  | pressed | no | changes or sends: syncNow | survey-system/src/components/offline/SyncStatusPill.tsx:81 |

### W18 Price book

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 | All rates (goes into the Price book, D8): Labour Rates | Base hourly rate |  | typed, number | no mark on the control (checks made on save are not read) | `get('hourly_labour_rate')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:314 |
| Admin | 2 | All rates (goes into the Price book, D8): Labour Rates | Labour markup percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get('default_labour_markup'))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:328 |
| Admin | 3 | All rates (goes into the Price book, D8): Contractor & Travel | Contractor hourly rate |  | typed, number | no mark on the control (checks made on save are not read) | `get('contractor_hourly_rate')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:368 |
| Admin | 4 | All rates (goes into the Price book, D8): Contractor & Travel | Vehicle cost per mile |  | typed, number | no mark on the control (checks made on save are not read) | `get('vehicle_cost_per_mile')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:382 |
| Admin | 5 | All rates (goes into the Price book, D8): Contractor & Travel | Productive hours per day |  | typed, number | no mark on the control (checks made on save are not read) | `get('productive_hours_per_day')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:398 |
| Admin | 6 | All rates (goes into the Price book, D8): Contractor & Travel | Travel speed mph |  | typed, number | no mark on the control (checks made on save are not read) | `get('travel_speed_mph')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:414 |
| Admin | 7 | All rates (goes into the Price book, D8): Contractor & Travel | Contractor mileage rate |  | typed, number | no mark on the control (checks made on save are not read) | `get('contractor_mileage_rate')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:430 |
| Admin | 8 | All rates (goes into the Price book, D8): Contractor & Travel | Contractor material uplift percent |  | typed, number | no mark on the control (checks made on save are not read) | `wastageToPercent(get('contractor_material_uplift') \|\| 1)`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:446 |
| Admin | 9 | All rates (goes into the Price book, D8): Markups & Wastage | Material markup percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get('default_material_markup'))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:475 |
| Admin | 10 | All rates (goes into the Price book, D8): Markups & Wastage | Wastage factor percent |  | typed, number | no mark on the control (checks made on save are not read) | `wastageToPercent(get('default_wastage_factor'))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:490 |
| Admin | 11 | All rates (goes into the Price book, D8): Markups & Wastage | VAT rate percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get('vat_rate'))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:507 |
| Admin | 12 | All rates (goes into the Price book, D8): Fixed Costs | Skip hire cost |  | typed, number | no mark on the control (checks made on save are not read) | `get('skip_hire_8yd_cost')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:534 |
| Admin | 13 | All rates (goes into the Price book, D8): Deposit Percentages | Damp deposit percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get(key))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:570 |
| Admin | 14 | All rates (goes into the Price book, D8): Deposit Percentages | Condensation deposit percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get(key))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:570 |
| Admin | 15 | All rates (goes into the Price book, D8): Deposit Percentages | Timber deposit percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get(key))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:570 |
| Admin | 16 | All rates (goes into the Price book, D8): Deposit Percentages | Woodworm deposit percent |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(get(key))`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:570 |
| Admin | 17 | All rates (goes into the Price book, D8): Survey Fees | Survey fee amount |  | typed, number | no mark on the control (checks made on save are not read) | `get('survey_fee_amount')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:597 |
| Admin | 18 | All rates (goes into the Price book, D8): Survey Fees | Payment expiry days |  | typed, number | no mark on the control (checks made on save are not read) | `get('survey_fee_expiry_days')`. This file saves through: updatePricingConfigBatch (NOT PROVED per input) | survey-system/src/app/admin/rates/page.tsx:613 |
| Admin | 1 | All materials (goes into the Price book, D8): All materials | [no label; the empty box reads "Search by name, supplier or product key..."] |  | typed, text | no mark on the control (checks made on save are not read) | `searchQuery`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:268 |
| Admin | 2 | All materials (goes into the Price book, D8): All materials | [no label; the first choice reads "All Categories"] |  | chosen: All Categories / a list filled when the page loads (categoryOptions) | no mark on the control (checks made on save are not read) | `categoryFilter`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:276 |
| Admin | 3 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Material Name |  | typed, text | yes (marked required on the control) | `formData.name`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:671 |
| Admin | 4 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Category |  | chosen: a list filled when the page loads (categoryOptions) | yes (marked required on the control) | `formData.category`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:682 |
| Admin | 5 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Product Key |  | typed, text | no mark on the control (checks made on save are not read) | `formData.product_key`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:696 |
| Admin | 6 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Unit |  | typed, text | yes (marked required on the control) | `formData.unit`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:708 |
| Admin | 7 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Unit cost |  | typed, number | no mark on the control (checks made on save are not read) | `formData.unit_cost`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:720 |
| Admin | 8 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Coverage (m&sup2;) |  | typed, number | no mark on the control (checks made on save are not read) | `formData.coverage_m2`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:732 |
| Admin | 9 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Unit Size |  | typed, text | no mark on the control (checks made on save are not read) | `formData.unit_size`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:746 |
| Admin | 10 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Supplier |  | typed, text | no mark on the control (checks made on save are not read) | `formData.supplier`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:757 |
| Admin | 11 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Supplier URL |  | typed, web address | no mark on the control (checks made on save are not read) | `formData.supplier_url`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:768 |
| Admin | 12 | All materials (goes into the Price book, D8): Edit Material / Add New Material | Coverage / Notes |  | typed, text | no mark on the control (checks made on save are not read) | `formData.coverage`. This file saves through: createMaterial, deleteMaterial, updateMaterial (NOT PROVED per input) | survey-system/src/app/admin/materials/page.tsx:779 |
| Admin | 1 | Costing templates (goes into the Price book, D8): Costing templates | [no label; the empty box reads "Search templates..."] |  | typed, text | no mark on the control (checks made on save are not read) | `searchQuery`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:646 |
| Admin | 2 | Costing templates (goes into the Price book, D8): Costing templates | [no label; the first choice reads "All formula types"] |  | chosen: All formula types / Standard / Coverage / DPC / Compound / Fixed / Tiered / Bag&Cart / Skip / Whole Pack | no mark on the control (checks made on save are not read) | `filterFormula`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:662 |
| Admin | 3 | Costing templates (goes into the Price book, D8) | Default adj % |  | typed, number | no mark on the control (checks made on save are not read) | `text`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:889 |
| Admin | 4 | Costing templates (goes into the Price book, D8) | Unit cost — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `t.base_unit_cost`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:979 |
| Admin | 5 | Costing templates (goes into the Price book, D8) | Labour hours per unit — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `t.labour_rate_per_unit`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:992 |
| Admin | 6 | Costing templates (goes into the Price book, D8) | Wastage percent — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `wastageToPercent(t.wastage_factor)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1006 |
| Admin | 7 | Costing templates (goes into the Price book, D8) | Material markup percent — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(t.material_markup)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1023 |
| Admin | 8 | Costing templates (goes into the Price book, D8) | Labour markup percent — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `toPercent(t.labour_markup)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1040 |
| Admin | 9 | Costing templates (goes into the Price book, D8) | Coverage rate — (its name) |  | typed, number | no mark on the control (checks made on save are not read) | `t.coverage_rate`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1057 |
| Admin | 10 | Costing templates (goes into the Price book, D8): figures of a "dpc injection" line | Cream Divisor |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 11 | Costing templates (goes into the Price book, D8): figures of a "dpc injection" line | Holes Per Meter |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 12 | Costing templates (goes into the Price book, D8): figures of a "dpc injection" line | Labour Hrs / LM |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 13 | Costing templates (goes into the Price book, D8): figures of a "tiered disposal" line | Bag Threshold |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 14 | Costing templates (goes into the Price book, D8): figures of a "tiered disposal" line | Min Charge (£) |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 15 | Costing templates (goes into the Price book, D8): figures of a "tiered disposal" line | Per Bag Over (£) |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 16 | Costing templates (goes into the Price book, D8): figures of a "bag and cart" line | Hours Per Bag |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 17 | Costing templates (goes into the Price book, D8): figures of a "bag and cart" line | Cost Per Bag (£) |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 18 | Costing templates (goes into the Price book, D8): figures of a "whole pack" line | Pack Size (units) |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 19 | Costing templates (goes into the Price book, D8): figures of a "standard" line | Minimum Quantity |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 20 | Costing templates (goes into the Price book, D8): figures of a "ceiling coverage" line | Labour Block (m²) |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 21 | Costing templates (goes into the Price book, D8): figures of a "ceiling coverage" line | Hours Per Block |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 22 | Costing templates (goes into the Price book, D8): figures of a "ceiling coverage" line | Min Labour Hours |  | typed, number | no mark on the control (checks made on save are not read) | `Number(t.formula_params?.[param.key] ?? 0)`. This file saves through: updateCostingLineTemplateBatch, updateSectionDefaultAdjustment (NOT PROVED per input) | survey-system/src/app/admin/costing/page.tsx:1192 |
| Admin | 1 | Price book | Hourly labour rate | £ | typed, price (5 to 200) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 2 | Price book | Labour markup | % | typed, percent (0 to 500) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 3 | Price book | Material markup | % | typed, percent (0 to 500) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 4 | Price book | Wastage allowance | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 5 | Price book | Vehicle cost per mile | £ | typed, price (0 to 5) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 6 | Price book | Skip hire, 8 yard | £ | typed, price (0 to 2000) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 7 | Price book | VAT | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 8 | Price book | Survey fee | £ | typed, price (0 to 1000) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 9 | Price book | Damp deposit | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 10 | Price book | Condensation deposit | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 11 | Price book | Timber deposit | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 12 | Price book | Woodworm deposit | % | typed, percent (0 to 100) | no mark on the control (checks made on save are not read) | `draft.config[field.key] ?? data.config[field.key]`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/PriceBookView.tsx:45 |
| Admin | 1 | Price book: materials | (its name), price per (its name) |  | typed, price | no mark on the control (checks made on save are not read) | `draft.materials[m.id] ?? m.unit_cost`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/MaterialList.tsx:36 |
| Admin | 2 | Price book: materials: Materials | Search materials |  | typed, search | no mark on the control (checks made on save are not read) | `search`. This file saves nothing itself: the value is handed to the page that uses it (NOT PROVED per input) | survey-system/src/components/prices/MaterialList.tsx:65 |
| Admin | 1 | Costing templates (goes into the Price book, D8) | Active (the switch at the end of each priced line) |  | pressed | no | changes or sends: updateField | survey-system/src/app/admin/costing/page.tsx:1073 |
| Admin | 2 | All materials (goes into the Price book, D8) | Deactivate / Delete |  | pressed | no | changes or sends: deleteMaterial | survey-system/src/app/admin/materials/page.tsx:352 |
| Admin | 3 | All materials (goes into the Price book, D8) | Update Material / Add Material |  | pressed | no | changes or sends: handleSubmit | survey-system/src/app/admin/materials/page.tsx:624 |
| Admin | 4 | Price check against the five example jobs | Checking... / Re-run check / Run check |  | pressed | no | changes or sends: doRun | survey-system/src/components/admin/PricingSmokeCheck.tsx:128 |
| Admin | 5 | Price check against the five example jobs | Accept as new baselines |  | pressed | no | changes or sends: acceptSmokeBaselines | survey-system/src/components/admin/PricingSmokeCheck.tsx:260 |

### W22 Team

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 | Team: Team Management | [no label; the empty box reads "Search by name, email, or phone..."] |  | typed, text | no mark on the control (checks made on save are not read) | `searchQuery`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:195 |
| Admin | 2 | Team: Team Management | [no label; the first choice reads "All Roles"] |  | chosen: All Roles / a list filled when the page loads (roleOptions) | no mark on the control (checks made on save are not read) | `roleFilter`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:203 |
| Admin | 3 | Team: Add Team Member | Display Name |  | typed, text | yes (marked required on the control) | `formData.displayName`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:510 |
| Admin | 4 | Team: Add Team Member | Email |  | typed, email | yes (marked required on the control) | `formData.email`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:522 |
| Admin | 5 | Team: Add Team Member | Phone |  | typed, phone | no mark on the control (checks made on save are not read) | `formData.phone`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:534 |
| Admin | 6 | Team: Add Team Member | Role |  | chosen: a list filled when the page loads (roleOptions) | yes (marked required on the control) | `formData.role`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:545 |
| Admin | 7 | Team: Add Team Member | This user conducts surveys |  | tick box | no mark on the control (checks made on save are not read) | `formData.isSurveyor`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:573 |
| Admin | 8 | Team: Add Team Member | Qualifications |  | typed, free text | no mark on the control (checks made on save are not read) | `formData.qualifications`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:594 |
| Admin | 9 | Team: Edit Team Member | Display Name |  | typed, text | yes (marked required on the control) | `formData.displayName`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:705 |
| Admin | 10 | Team: Edit Team Member | Email |  | shown, cannot be changed (typed, email) | no mark on the control (checks made on save are not read) | `member.email`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:716 |
| Admin | 11 | Team: Edit Team Member | Phone |  | typed, phone | no mark on the control (checks made on save are not read) | `formData.phone`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:727 |
| Admin | 12 | Team: Edit Team Member | Role |  | chosen: a list filled when the page loads (roleOptions) | yes (marked required on the control) | `formData.role`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:738 |
| Admin | 13 | Team: Edit Team Member | This user conducts surveys |  | tick box | no mark on the control (checks made on save are not read) | `formData.isSurveyor`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:765 |
| Admin | 14 | Team: Edit Team Member | Qualifications |  | typed, free text | no mark on the control (checks made on save are not read) | `formData.qualifications`. This file saves through: routes /api/admin/team; createClient (NOT PROVED per input) | survey-system/src/app/admin/team/page.tsx:786 |
| Admin | 1 | Team | Deactivate / Reactivate |  | pressed | no | changes or sends: route /api/admin/team | survey-system/src/app/admin/team/page.tsx:303 |
| Admin | 2 | Team | Copied to clipboard / Copy Credentials |  | pressed | no | changes or sends: copyCredentials | survey-system/src/app/admin/team/page.tsx:462 |
| Admin | 3 | Team | Creating... / Create Team Member |  | pressed | no | changes or sends: route /api/admin/team | survey-system/src/app/admin/team/page.tsx:501 |
| Admin | 4 | Team | Saving... / Save Changes |  | pressed | no | changes or sends: route /api/admin/team | survey-system/src/app/admin/team/page.tsx:696 |

### W23 Availability

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 | Availability: Surveyor Availability | Surveyor |  | chosen: a list filled when the page loads (surveyors) | no mark on the control (checks made on save are not read) | `selectedSurveyorId`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:265 |
| Admin | 2 | Availability: Standard Weekly Hours | [no label; the first choice reads "Select surveyor..."] |  | chosen: Select surveyor... / a list filled when the page loads (otherSurveyors) | no mark on the control (checks made on save are not read) | `copyFromId`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:474 |
| Admin | 3 | Availability: Standard Weekly Hours | Working / Day Off |  | tick box | no mark on the control (checks made on save are not read) | `d.isActive`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:530 |
| Admin | 4 | Availability: Standard Weekly Hours | Start |  | chosen, time | no mark on the control (checks made on save are not read) | `d.startTime`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:554 |
| Admin | 5 | Availability: Standard Weekly Hours | End |  | chosen, time | no mark on the control (checks made on save are not read) | `d.endTime`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:568 |
| Admin | 6 | Availability: Edit Absence Block / Add Absence Block | Start Date |  | chosen, date | yes (marked required on the control) | `formData.startDate`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:948 |
| Admin | 7 | Availability: Edit Absence Block / Add Absence Block | End Date |  | chosen, date | yes (marked required on the control) | `formData.endDate`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:967 |
| Admin | 8 | Availability: Edit Absence Block / Add Absence Block | Absence Type |  | chosen: Annual Leave / Sickness / Training / Other | yes (marked required on the control) | `formData.blockType`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:982 |
| Admin | 9 | Availability: Edit Absence Block / Add Absence Block | Reason (optional) |  | typed, free text | no mark on the control (checks made on save are not read) | `formData.reason`. This file saves through: createAvailabilityBlock, createClient, deleteAvailabilityBlock, setSurveyorAvailability, updateAvailabilityBlock (NOT PROVED per input) | survey-system/src/app/admin/availability/page.tsx:1000 |
| Admin | 1 | Availability | Saving... / Save Hours |  | pressed | no | changes or sends: handleSave | survey-system/src/app/admin/availability/page.tsx:429 |
| Admin | 2 | Availability | Copy |  | pressed | no | changes or sends: handleCopyFrom | survey-system/src/app/admin/availability/page.tsx:486 |
| Admin | 3 | Availability | Delete |  | pressed | no | changes or sends: deleteAvailabilityBlock | survey-system/src/app/admin/availability/page.tsx:846 |
| Admin | 4 | Availability | Saving... / Adding... / Save Changes / Add Absence |  | pressed | no | changes or sends: updateAvailabilityBlock, createAvailabilityBlock | survey-system/src/app/admin/availability/page.tsx:938 |

### W27 Company

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 | Company settings: Company Logo | [company logo file] |  | file (image/png,image/jpeg,image/svg+xml,image/webp) | no mark on the control (checks made on save are not read) | `handleLogoUpload`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:413 |
| Admin | 2 | Company settings: Identity | Company Name |  | typed, text | yes (marked required on the control) | `form.name`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:433 |
| Admin | 3 | Company settings: Identity | Trading Name |  | typed, text | no mark on the control (checks made on save are not read) | `form.trading_name`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:442 |
| Admin | 4 | Company settings: Identity | Company Registration Number |  | typed, text | no mark on the control (checks made on save are not read) | `form.company_registration_number`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:453 |
| Admin | 5 | Company settings: Identity | VAT Number |  | typed, text | no mark on the control (checks made on save are not read) | `form.vat_number`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:462 |
| Admin | 6 | Company settings: Identity | Established Year |  | typed, number | no mark on the control (checks made on save are not read) | `form.established_year`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:471 |
| Admin | 7 | Company settings: Contact Details | Primary Phone |  | typed, phone | no mark on the control (checks made on save are not read) | `form.phone_primary`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:493 |
| Admin | 8 | Company settings: Contact Details | Secondary Phone |  | typed, phone | no mark on the control (checks made on save are not read) | `form.phone_secondary`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:502 |
| Admin | 9 | Company settings: Contact Details | Primary Email |  | typed, email | no mark on the control (checks made on save are not read) | `form.email_primary`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:513 |
| Admin | 10 | Company settings: Contact Details | Secondary Email |  | typed, email | no mark on the control (checks made on save are not read) | `form.email_secondary`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:522 |
| Admin | 11 | Company settings: Contact Details | Website |  | typed, web address | no mark on the control (checks made on save are not read) | `form.website`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:532 |
| Admin | 12 | Company settings: Registered Address | Address Line 1 |  | typed, text | no mark on the control (checks made on save are not read) | `form.registered_address_line1`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:550 |
| Admin | 13 | Company settings: Registered Address | Address Line 2 |  | typed, text | no mark on the control (checks made on save are not read) | `form.registered_address_line2`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:558 |
| Admin | 14 | Company settings: Registered Address | City |  | typed, text | no mark on the control (checks made on save are not read) | `form.registered_address_city`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:567 |
| Admin | 15 | Company settings: Registered Address | County |  | typed, text | no mark on the control (checks made on save are not read) | `form.registered_address_county`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:576 |
| Admin | 16 | Company settings: Registered Address | Postcode |  | typed, text | no mark on the control (checks made on save are not read) | `form.registered_address_postcode`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:585 |
| Admin | 17 | Company settings: Report & Quotation Content | About Us |  | typed, free text | no mark on the control (checks made on save are not read) | `form.about_us_text`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:607 |
| Admin | 18 | Company settings: Report & Quotation Content | Guarantee Years |  | typed, number | no mark on the control (checks made on save are not read) | `form.guarantee_years`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:617 |
| Admin | 19 | Company settings: Report & Quotation Content | Guarantee Scheme Name |  | typed, text | no mark on the control (checks made on save are not read) | `form.guarantee_scheme_name`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:628 |
| Admin | 20 | Company settings: Report & Quotation Content | Terms & Conditions |  | typed, free text | no mark on the control (checks made on save are not read) | `form.terms_and_conditions`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:641 |
| Admin | 21 | Company settings: Report & Quotation Content | Default Deposit Note |  | typed, free text | no mark on the control (checks made on save are not read) | `form.default_deposit_note`. This file saves through: routes /api/settings/company, /api/settings/company/logo (NOT PROVED per input) | survey-system/src/app/settings/company/page.tsx:650 |
| Admin | 1 | Company settings: addresses: Company Locations | [no label; the first choice reads "registered"] |  | chosen: registered / regional_office / service_area / contact_number | no mark on the control (checks made on save are not read) | `newType`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:133 |
| Admin | 2 | Company settings: addresses: Company Locations | [no label; the empty box reads "Label (e.g. South Shields)"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.label`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:178 |
| Admin | 3 | Company settings: addresses: Company Locations | [no label; the empty box reads "Phone number"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.phone`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:187 |
| Admin | 4 | Company settings: addresses: Company Locations | [no label; the empty box reads "Address line 1"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.address_line1`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:229 |
| Admin | 5 | Company settings: addresses: Company Locations | [no label; the empty box reads "Address line 2"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.address_line2`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:237 |
| Admin | 6 | Company settings: addresses: Company Locations | [no label; the empty box reads "City"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.city`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:245 |
| Admin | 7 | Company settings: addresses: Company Locations | [no label; the empty box reads "County"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.county`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:254 |
| Admin | 8 | Company settings: addresses: Company Locations | [no label; the empty box reads "Postcode"] |  | typed, text | no mark on the control (checks made on save are not read) | `loc.postcode`. This file saves through: routes /api/settings/company/locations (NOT PROVED per input) | survey-system/src/components/settings/CompanyLocationsSection.tsx:262 |
| Admin | 1 | Company settings | Uploading... / Upload Logo |  | pressed | no | changes or sends: () => fileInputRef.current?.click() | survey-system/src/app/settings/company/page.tsx:387 |
| Admin | 2 | Company settings | Remove |  | pressed | no | changes or sends: route /api/settings/company | survey-system/src/app/settings/company/page.tsx:400 |
| Admin | 3 | Company settings | Saving... / Save Changes |  | pressed | no | changes or sends: route /api/settings/company | survey-system/src/app/settings/company/page.tsx:674 |
| Admin | 4 | Company settings: addresses | Add |  | pressed | no | changes or sends: route /api/settings/company/locations | survey-system/src/components/settings/CompanyLocationsSection.tsx:142 |
| Admin | 5 | Company settings: addresses | Move up |  | pressed | no | changes or sends: route /api/settings/company/locations | survey-system/src/components/settings/CompanyLocationsSection.tsx:196 |
| Admin | 6 | Company settings: addresses | Move down |  | pressed | no | changes or sends: route /api/settings/company/locations | survey-system/src/components/settings/CompanyLocationsSection.tsx:203 |
| Admin | 7 | Company settings: addresses | Deactivate (hide from customer documents) / Reactivate |  | pressed | no | changes or sends: route /api/settings/company/locations | survey-system/src/components/settings/CompanyLocationsSection.tsx:210 |

### W28 Email and notifications

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 | Email and notifications: Email Configuration | Platform sending address |  | typed, email | no mark on the control (checks made on save are not read) | `platformFromEmail`. This file saves through: routes /api/settings/notifications, /api/settings/notifications/test-email (NOT PROVED per input) | survey-system/src/app/settings/notifications/page.tsx:459 |
| Admin | 2 | Email and notifications: Email Configuration | Resend API key sensitive |  | typed, password | no mark on the control (checks made on save are not read) | `platformApiKey`. This file saves through: routes /api/settings/notifications, /api/settings/notifications/test-email (NOT PROVED per input) | survey-system/src/app/settings/notifications/page.tsx:478 |
| Admin | 3 | Email and notifications: Email Configuration | Resend API key sensitive |  | typed, password | no mark on the control (checks made on save are not read) | `customApiKey`. This file saves through: routes /api/settings/notifications, /api/settings/notifications/test-email (NOT PROVED per input) | survey-system/src/app/settings/notifications/page.tsx:537 |
| Admin | 4 | Email and notifications: Email Configuration | From email address |  | typed, email | no mark on the control (checks made on save are not read) | `customFromEmail`. This file saves through: routes /api/settings/notifications, /api/settings/notifications/test-email (NOT PROVED per input) | survey-system/src/app/settings/notifications/page.tsx:557 |
| Admin | 5 | Email and notifications: Email Configuration | From display name |  | typed, text | no mark on the control (checks made on save are not read) | `customFromName`. This file saves through: routes /api/settings/notifications, /api/settings/notifications/test-email (NOT PROVED per input) | survey-system/src/app/settings/notifications/page.tsx:571 |
| Admin | 1 | Email and notifications | [a switch for each kind of event, one for in-app and one for email] |  | pressed | no | changes or sends: val => togglePref(pref.id, 'in_app_enabled', val) | survey-system/src/app/settings/notifications/page.tsx:95 |
| Admin | 2 | Email and notifications | Sending... / Send test email |  | pressed | no | changes or sends: route /api/settings/notifications/test-email | survey-system/src/app/settings/notifications/page.tsx:503, app/settings/notifications/page.tsx:591 |
| Admin | 3 | Email and notifications | Saving... / Save Settings |  | pressed | no | changes or sends: route /api/settings/notifications | survey-system/src/app/settings/notifications/page.tsx:696 |

### W34 Sign in

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Sign-in | 1 | Sign in: Welcome Back | Email |  | typed, email | yes (marked required on the control) | `email`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/app/login/page.tsx:100 |
| Sign-in | 2 | Sign in: Welcome Back | Password |  | typed, password | yes (marked required on the control) | `password`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/app/login/page.tsx:111 |
| Sign-in | 1 | Sign in | Sign In |  | pressed | no | changes or sends: signInWithPassword, signOut | survey-system/src/app/login/page.tsx:98 |

### W35 Forgot password

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Sign-in | 1 | Forgot password: Reset Password | Email |  | typed, email | yes (marked required on the control) | `email`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/app/forgot-password/page.tsx:67 |
| Sign-in | 1 | Forgot password | Send Reset Link |  | pressed | no | changes or sends: handleResetPassword | survey-system/src/app/forgot-password/page.tsx:65 |

### W36 Set password

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Sign-in | 1 | Set password: Update Password | New Password |  | typed, password | yes (marked required on the control) | `password`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/app/update-password/page.tsx:87 |
| Sign-in | 2 | Set password: Update Password | Confirm Password |  | typed, password | yes (marked required on the control) | `confirmPassword`. This file saves through: createClient (NOT PROVED per input) | survey-system/src/app/update-password/page.tsx:99 |
| Sign-in | 1 | Change password, forced (goes): Set Your Password | New Password |  | typed, password | yes (marked required on the control) | `password`. This file saves through: tables user_profiles; createClient (NOT PROVED per input) | survey-system/src/app/change-password/page.tsx:128 |
| Sign-in | 2 | Change password, forced (goes): Set Your Password | Confirm Password |  | typed, password | yes (marked required on the control) | `confirmPassword`. This file saves through: tables user_profiles; createClient (NOT PROVED per input) | survey-system/src/app/change-password/page.tsx:140 |
| Sign-in | 1 | Change password, forced (goes) | Set Password & Continue |  | pressed | no | changes or sends: table user_profiles (update), updateUser | survey-system/src/app/change-password/page.tsx:126 |
| Sign-in | 2 | Set password | Update Password |  | pressed | no | changes or sends: updateUser | survey-system/src/app/update-password/page.tsx:85 |

### O14 Accept or decline

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Customer | 1 | Customer quote page: Your Rights | I would like the work to start within the cooling-off period (Optional) |  | tick box | no mark on the control (checks made on save are not read) | `waiveCoolingOff`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:509 |
| Customer | 2 | Customer quote page: Consent | I have read and agree to the terms and conditions |  | tick box | no mark on the control (checks made on save are not read) | `consentTerms`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:541 |
| Customer | 3 | Customer quote page: Consent | I understand my right to a 14-day cooling-off period as described above |  | tick box | no mark on the control (checks made on save are not read) | `consentCoolingOff`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:553 |
| Customer | 4 | Customer quote page: Consent | I understand that special-order materials may be non-refundable once ordered |  | tick box | no mark on the control (checks made on save are not read) | `consentSpecialOrders`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:565 |
| Customer | 5 | Customer quote page: Electronic Signature | Please type your full name to sign this acceptance |  | typed, text | no mark on the control (checks made on save are not read) | `signatoryName`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:588 |
| Customer | 6 | Customer quote page: Electronic Signature | [no label; the empty box reads "Optional — any additional notes for our team..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `customerNotes`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:615 |
| Customer | 7 | Customer quote page: Decline Quotation | [no label; the empty box reads "Optional — your feedback is appreciated..."] |  | typed, free text | no mark on the control (checks made on save are not read) | `notes`. This file saves through: routes /api/q/…/respond, /api/q/…/view (NOT PROVED per input) | survey-system/src/app/q/[token]/client.tsx:757 |
| Customer | 1 | Customer quote page | Print |  | pressed | no | changes or sends: () => window.print() | survey-system/src/app/q/[token]/client.tsx:70 |
| Customer | 2 | Customer quote page | Recording your acceptance(its name) / Accept as (its name) / Accept Quotation & Sign |  | pressed | no | changes or sends: route /api/q/…/respond | survey-system/src/app/q/[token]/client.tsx:634 |
| Customer | 3 | Customer quote page | Submitting(its name) / Confirm Decline |  | pressed | no | changes or sends: route /api/q/…/respond | survey-system/src/app/q/[token]/client.tsx:779 |

### W15 Calendar

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Calendar | [one button for each surveyor: show or hide their bookings] |  | pressed | no | changes or sends: () => handleSurveyorToggle(s.id) | survey-system/src/app/calendar/page.tsx:589 |
| Office | 2 | Calendar | Mark completed |  | pressed | no | changes or sends: async (e) => { e.stopPropagation() if (await ask({ title: 'Mark survey completed | survey-system/src/app/calendar/page.tsx:814 |

### O09 Notification bell

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 |  | Marking(its name) / Mark all as read |  | pressed | no | changes or sends: markAllAsRead | survey-system/src/components/NotificationBell.tsx:307 |

### O13 Confirm price changes

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Admin | 1 |  | [the confirm button: "Save N changes"] |  | pressed | no | changes or sends: updateCostingLineTemplateBatch | survey-system/src/components/admin/PricingSaveConfirm.tsx:160 |

### W01 Today

| Part | Order | Where it is today | Label the person sees | Unit | How it is entered | Required | Field in the code, and how the page saves | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 1 | Older jobs | Working... / Mark it as sent / Mark all (its name) as sent |  | pressed | no | changes or sends: asks the person to confirm, then acts | survey-system/src/components/today/OlderSection.tsx:69 |
| Office | 2 | The menu on a job card | [one button each: Snooze until tomorrow / Snooze for 3 days / Snooze until next week] |  | pressed | no | changes or sends: onSnooze (handed to the screen that uses it; NOT PROVED) | survey-system/src/components/today/TaskMenu.tsx:112 |
| Office | 3 | The menu on a job card | Not needed |  | pressed | no | changes or sends: onDismiss (handed to the screen that uses it; NOT PROVED) | survey-system/src/components/today/TaskMenu.tsx:116 |
| Office | 4 | A job card and its menu | Send reminder |  | pressed | no | changes or sends: the "remind" action (its code is in the screen that draws the button) | survey-system/src/components/today/actions.ts:17 |
| Office | 5 | A job card and its menu | Mark paid |  | pressed | no | changes or sends: the "paid" action (its code is in the screen that draws the button) | survey-system/src/components/today/actions.ts:30 |
| Office | 6 | A job card and its menu | Extend quote |  | pressed | no | changes or sends: the "extend" action (its code is in the screen that draws the button) | survey-system/src/components/today/actions.ts:37 |

### M11 Lock

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Unlock |  | pressed | no | changes or sends: scale.set, withSequence, motion.timing, unlock | mobile/app/lock.tsx:44 |

### M05 Room

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 | Notes box (wherever notes are taken) | Dictate a note |  | pressed | no | changes or sends: talk | mobile/components/capture/NotesField.tsx:110, components/capture/NotesField.tsx:185 |
| App | 2 | Notes box (wherever notes are taken) | Remove |  | pressed | no | changes or sends: Alert.alert, discard | mobile/components/capture/NotesField.tsx:115, components/capture/NotesField.tsx:118 |
| App | 3 | Notes box (wherever notes are taken) | Finish |  | pressed | no | changes or sends: stop | mobile/components/capture/NotesField.tsx:166 |
| App | 4 | Notes box (wherever notes are taken) | Cancel recording |  | pressed | no | changes or sends: cancel | mobile/components/capture/NotesField.tsx:175 |
| App | 5 | One wall: meter camera | Take the photograph |  | pressed | no | changes or sends: take | mobile/components/meter/MeterCamera.tsx:241 |
| App | 6 | One wall: meter camera | Yes, use (its name)(its name) |  | pressed | no | changes or sends: onUse (handed to the screen that uses it; NOT PROVED) | mobile/components/meter/MeterCamera.tsx:422 |
| App | 7 | Sizes | Add a wall |  | pressed, a choice | no | sets setExtra on the screen; kept when the screen is saved (NOT PROVED) | mobile/components/room/Dimensions.tsx:126 |
| App | 8 | Issues | Not a problem here |  | pressed | no | changes or sends: edit | mobile/components/room/Issues.tsx:246 |
| App | 9 | Room sheets | [one button for each suggested room name: adds that room] |  | pressed | no | changes or sends: () => void add(name) | mobile/components/room/RoomSheets.tsx:62 |
| App | 10 | Room sheets | Add this room |  | pressed | no | changes or sends: () => void add(typed) | mobile/components/room/RoomSheets.tsx:74 |
| App | 11 | Room sheets | Delete this room |  | pressed | no | changes or sends: save | mobile/components/room/RoomSheets.tsx:107 |
| App | 12 | One wall | Remove reading (its name) |  | pressed, a choice | no | sets setRemoved on the screen; kept when the screen is saved (NOT PROVED) | mobile/components/room/WallSheet.tsx:204 |
| App | 13 | One wall | Undo |  | pressed, a choice | no | sets setRemoved on the screen; kept when the screen is saved (NOT PROVED) | mobile/components/room/WallSheet.tsx:223 |
| App | 14 | One wall | Mark this wall as damp? |  | pressed, a choice | no | sets setWallIssues on the screen; kept when the screen is saved (NOT PROVED) | mobile/components/room/WallSheet.tsx:242 |
| App | 15 | One wall | Remove wall |  | pressed | no | changes or sends: removeThisWall | mobile/components/room/WallSheet.tsx:300 |

### M08 Sent

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Keep editing |  | pressed | no | changes or sends: edit | mobile/components/check/Review.tsx:71 |

### M04e Check and submit

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 | A second look | Look again / Have a look |  | pressed | no | changes or sends: look | mobile/components/check/SecondLook.tsx:95 |
| App | 2 |  | Submit survey |  | pressed | no | changes or sends: send | mobile/components/stages/Check.tsx:133 |

### M05a Room plan, full screen

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Put back the (its name) wall |  | pressed | no | changes or sends: onRestore (handed to the screen that uses it; NOT PROVED) | mobile/components/room/RoomPlan.tsx:553 |

### M01 Today

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 | Waiting to send (shown on several screens) | [the waiting-to-send pill: press to send now] |  | pressed | no | changes or sends: syncNow | mobile/components/survey/SyncStatus.tsx:28 |

### M06 Works

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| App | 1 |  | Remove length (its name) |  | pressed | no | changes or sends: actions.set | mobile/components/works/FieldControl.tsx:198 |
| App | 2 |  | Remove joist (its name) |  | pressed | no | changes or sends: actions.set | mobile/components/works/FieldControl.tsx:247 |
| App | 3 |  | Remove (its name) |  | pressed | no | changes or sends: actions.set | mobile/components/works/FieldControl.tsx:281 |
| App | 4 |  | Accept |  | pressed | no | changes or sends: actions.accept | mobile/components/works/FieldControl.tsx:331 |
| App | 5 |  | Use (its name) |  | pressed | no | changes or sends: actions.useMeasured | mobile/components/works/FieldControl.tsx:351 |
| App | 6 |  | Use the damp wall: (its name) / Use the (its name) damp walls |  | pressed | no | changes or sends: actions.walls | mobile/components/works/WorkBody.tsx:72 |
| App | 7 |  | Accept all |  | pressed | no | changes or sends: actions.accept | mobile/components/works/WorkBody.tsx:104 |

### M05a Room plan

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Room shape | **NEW** Room shape: rectangle, L-shape, with alcoves, with a bay |  | chosen | no | none: picture only (D39) | D38, D40 |
| Room | 2 | Room shape | **NEW** Which wall the bay or alcove is on |  | chosen | no | none: picture only (D39) | D40 |
| Room | 3 | Plan features | **NEW** Door, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |
| Room | 4 | Plan features | **NEW** Window, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |
| Room | 5 | Plan features | **NEW** Fireplace, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |

### M05b Place the rooms

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| 3 Rooms | 6 | Floor map | **NEW** Where each room sits on its floor, beside the others |  | placed on the floor map | not decided | none: picture only. Draws the sketch plan in the report (D56) | D56 |
<!-- capture-register:end -->

## Tables the code scan found that nothing uses (1 January 2027)

Found by the scripted read (`inventory.json`, blueprint standard v1.7) and checked read-only on 1 January 2027: each of these twelve tables was created by the first migration (`survey-system/supabase/migrations/00000000000000_initial_schema.sql`), holds 0 rows, and is read or written by no file in the web platform or the app. Surveys keep this information in `surveys.survey_data` and `survey_rooms.room_data` instead. They are a finding for the backlog (unused tables to remove), not records of the product.

| Table | Rows | Used by |
| --- | --- | --- |
| `survey_costing_lines` | 0 | nothing |
| `survey_damp_report` | 0 | nothing |
| `survey_damp_wall_readings` | 0 | nothing |
| `survey_condensation_report` | 0 | nothing |
| `survey_condensation_rooms` | 0 | nothing |
| `survey_timber_report` | 0 | nothing |
| `survey_timber_rooms` | 0 | nothing |
| `survey_woodworm_report` | 0 | nothing |
| `survey_images` | 0 | nothing |
| `survey_customer_summary` | 0 | nothing |
| `survey_overheads` | 0 | nothing |
| `survey_caf1` | 0 | nothing |
