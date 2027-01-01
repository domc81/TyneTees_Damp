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

Generated by `survey-system/scripts/blueprint/capture-register.ts` on 2027-01-01. Do not edit by hand: run the script. 373 rows, 9 marked NEW.

How to read "Workbook cell": the script changed that one input in the full-coverage test jobs and lists the quantity cells (column F of the COSTING sheet) of every priced line that moved. "NOT TESTED" means no full-coverage job sets that input, so the script could not prove a cell.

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
| 4 Whole property | 6 | Floor protection boards | **NEW** Where the boards go (for the installers) |  | typed, free text | no | none: never priced (D45) | D45 |
| 4 Whole property | 7 | Asbestos tests | **NEW** Asbestos tests priced on every job, timber and woodworm included (the input exists; the price line on those two is new) | tests | typed, count | no | none in the Timber or Woodworm workbook: a recorded exception to the workbook match (D50). Damp F132, Condensation F78 today | D50 |

### M05a Room plan

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Room | 1 | Room shape | **NEW** Room shape: rectangle, L-shape, with alcoves, with a bay |  | chosen | no | none: picture only (D39) | D38, D40 |
| Room | 2 | Room shape | **NEW** Which wall the bay or alcove is on |  | chosen | no | none: picture only (D39) | D40 |
| Room | 3 | Plan features | **NEW** Door, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |
| Room | 4 | Plan features | **NEW** Window, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |
| Room | 5 | Plan features | **NEW** Fireplace, placed on a wall |  | placed on the plan | no | none: reference only (D38) | D37, D38 |

### W09 Costing

| Stage | Order | Work or group | Label the surveyor sees | Unit | How it is entered | Required | Workbook cell | Read from |
|---|---|---|---|---|---|---|---|---|
| Office | 8 | Asbestos Testing | **NEW** Price for this job (the asbestos test, set by the office) | £ | typed by the office | yes, where a test was asked for: starts empty (D52) and Review and send says "The asbestos test has no price yet" until it is typed (D53) | none: a recorded exception to the workbook match on every survey type (D51). Damp F132 and Condensation F78 hold a fixed price today | D51 |
| Office | 9 | Office-added line | **NEW** A priced line the office adds before the quote is sent (what it is, price) | £ | typed by the office | no | none: outside the workbooks (D45) | D45 |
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

Two more items in the scan are not tables of the product: `invites`, defined in `survey-system/supabase/setup-authentication.sql`, does not exist in the database; and an item the scan names `CREATE` is its misreading of `survey-system/supabase/migrations/20260227000001_survey_installer_info.sql`, which creates `survey_installer_info` (Installer notes, above).
