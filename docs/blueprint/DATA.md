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

Survey types the product can price and report: damp, condensation, timber, woodworm. The type list still offers "structural" and "comprehensive", which lead nowhere; two live jobs are "comprehensive".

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
