# TyneTees_Damp — Screens

**Status:** APPROVED 2026-12-31

The target list of screens, approved as a list by the owner on 31 December 2026 (D20), taken from the target journeys in `JOURNEYS.md` (J1 to J13). Every screen here serves a journey step; a screen that exists today and serves none is not on the list. 58 rows, down from 85. No screen has been drawn: pictures come after the look step, and each row stays DRAFT until the owner approves its mock-up. IDs are kept where a screen survives; new screens have new IDs. The as-is list is in git at commit `babef16`.

## Office web app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W01 | Today | Office web app | Lists the jobs that need something, with New job, job search and the bell at the top (owner picked option B, D50); each button opens the job page at that action | Open the next job's action | J1: 1; J4: 1; J6: 1, 2; J7: 2 | Task list | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-TodayB | DRAFT |
| W03 | Pipeline | Office web app | Shows every job by stage | Open a job | J10: 1 | Board | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PipeA | APPROVED 2027-01-01 |
| W04 | Job page | Office web app | One job from first call to handover: its details, history, documents and its one next action | The next action for its stage | J1: 2, 3, 5; J7: 2, 6; J10: 1, 2 | Record page | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-JobC | APPROVED 2027-01-01 |
| O02 | New job | Office web app | Takes the customer, site and problem | Create job | J1: 1, 2 | Form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1NewJob | DRAFT |
| O03 | Book survey | Office web app | Surveyor, time, fee or no fee | Confirm booking | J1: 3 | Stepped form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-BookB | APPROVED 2027-01-01 |
| O06 | Mark paid | Office web app | Records how a payment was made | Mark paid | J1: 5; J7: 2 | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1MarkPaid | DRAFT |
| O07 | On hold or lost | Office web app | Asks for the reason | Confirm | J10: 1, 2 | Dialog | none yet | DRAFT |
| O08 | Contractor Foreman reference | Office web app | Asks for the reference when the first payment is recorded | Save, or skip | J7: 2 | Dialog | none yet | DRAFT |
| W05 | Review and send | Office web app | Shows the draft quote and report side by side and sends both | Send to customer | J4: 1, 2, 5 | Document review | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-RevB | APPROVED 2027-01-01 |
| W09 | Costing | Office web app | The full costing for one survey: lines, quantities, labour, materials, markup, totals. The office can add its own priced line, for example scaffolding or a different skip, before the quote is sent (D45) | Back to review | J4: 3 | Document editor | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4CostA and #artboard-J4CostB (two options, not picked) | DRAFT |
| W11 | Report editor | Office web app | Edits the report's wording, photos and sections | Back to review | J4: 4 | Document editor | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4RepA and #artboard-J4RepB (two options, not picked) | DRAFT |
| W15 | Calendar | Office web app | Diary of bookings by surveyor | Open a booking | J11: 1 | Calendar | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-CalB | APPROVED 2027-01-01 |
| O04 | Booking | Office web app | One booking: move it or cancel it | Save the new time | J11: 1, 2 | Dialog | none yet | DRAFT |
| W12 | Handover pack | Office web app | Downloads the pack for Contractor Foreman | Download all | J7: 3, 4 | Record page | none yet | DRAFT |
| W14 | Operations | Office web app | Site notes for the installers, operative assignments, pay, travel, materials to buy with quantities | Print work instruction | J7: 5 | Record page | none yet | DRAFT |
| O05 | Job search | Office web app | Finds a job by name, postcode or number | Open the job | J4: 1; J10: 1 | Search | none yet | DRAFT |
| O09 | Notification bell | Office web app | Lists what has happened; opens that job's page | Open the job | J2: 10; J5: 2, 3, 4 | List | none yet | DRAFT |

## Surveyor web home

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H01 | My surveys | Surveyor web home | A surveyor's own surveys, newest first, each with its stage | Open a survey | J3: 1 | List | none yet | DRAFT |
| H02 | Survey (read-only) | Surveyor web home | What the surveyor recorded: property, outside, rooms, plans, readings, photos, works. No prices | Open the report | J3: 2 | Record page | none yet | DRAFT |
| H03 | Report (as sent) | Surveyor web home | The report as the customer sees it | None | J3: 3 | Customer document | none yet | DRAFT |

## Native surveyor app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M01 | Today | Native surveyor app | Today's surveys, next one first | Start survey | J2: 1, 2 | Today card | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-DirAppC | APPROVED 2027-01-01 |
| M02 | All surveys | Native surveyor app | Every survey assigned to me | Open a survey | J2: 1 | List | none yet | DRAFT |
| M03 | Survey home | Native surveyor app | The five stages and how far along each is | Start or continue the next stage | J2: 2 | Checklist | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-HomeC1 | APPROVED 2027-01-01 |
| M04a | Property | Native surveyor app | Property facts and the front photo (required, D24) | Next: Outside | J2: 3 | Stage form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Prop | DRAFT |
| M04b | Outside | Native surveyor app | Outside defects, photos, urgency | Next: Rooms | J2: 4 | Stage form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Outside | DRAFT |
| M04c | Rooms | Native surveyor app | The list of rooms | Add a room, or Next | J2: 5 | List | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Rooms | DRAFT |
| M05 | Room | Native surveyor app | One room: size, plan, affected walls, readings, findings, photos | Next: Works | J2: 5, 6 | Plan and form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-RoomC | APPROVED 2027-01-01 |
| M05a | Room plan, full screen | Native surveyor app | The room's plan on its own screen: pick a room shape (rectangle, or one with an alcove or bay), add doors, windows, fireplaces and readings, mark affected walls. Reference only: nothing drawn here changes the price (D38) | Done | J2: 5, 6 | Plan and form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PlanFull | APPROVED 2027-01-01 |
| M06 | Works | Native surveyor app | The treatments for one room | Done with this room | J2: 7 | Switch cards | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Works | DRAFT |
| M04d | Whole property | Native surveyor app | Property-wide works, each with its own figures, and travel. Floor protection carries a free-text note for the installers that is never priced (D45) | Next: Check and submit | J2: 8 | Switch cards | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Whole | DRAFT |
| M04e | Check and submit | Native surveyor app | The works that will be quoted and what is missing | Submit survey | J2: 9, 10 | Check list | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-CheckA | APPROVED 2027-01-01 |
| M07 | Photo | Native surveyor app | One photo: draw on it, caption it, choose who sees it | Draw on this photo | J2: 4, 6 | Photo viewer | none yet | DRAFT |
| M08 | Sent | Native surveyor app | What was sent to the office | Back to today | J2: 10 | Confirmation | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Sent | DRAFT |
| M09 | Account | Native surveyor app | Profile, what is waiting to send, unlock setting, sign out | Sign out | J2: 10 | Settings sheet | none yet | DRAFT |
| M10 | Sign in | Native surveyor app | Email and password, with "Forgot password" | Sign in | J9: 3; J13: 1 | Sign-in | none yet | DRAFT |
| M11 | Lock | Native surveyor app | Fingerprint or face unlock | Unlock | J2: 1 | Lock | none yet | DRAFT |

## Admin pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W17 | Admin | Admin pages | Menu of the admin pages | Open Price book | J8: 1; J12: 1, 2 | Menu | none yet | DRAFT |
| W18 | Price book | Admin pages | Every rate, material and priced line that can be changed, with the effect on five example jobs | Save changes | J8: 1, 2, 3 | Settings form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PbA | APPROVED 2027-01-01 |
| O13 | Confirm price changes | Admin pages | Lists what will change before saving | Confirm | J8: 3 | Dialog | none yet | DRAFT |
| W22 | Team | Admin pages | Staff accounts and roles | Add a person | J9: 1 | List | none yet | DRAFT |
| O10 | Add or edit a person | Admin pages | One staff account | Save | J9: 1 | Dialog | none yet | DRAFT |
| W23 | Availability | Admin pages | A surveyor's weekly hours and absences | Save hours | J9: 2 | Settings form | none yet | DRAFT |
| W27 | Company | Admin pages | Logo, contact details, addresses, document wording | Save | J12: 1, 3 | Settings form | none yet | DRAFT |
| W28 | Email and notifications | Admin pages | How email is sent and which events notify staff | Save | J12: 2, 3 | Settings form | none yet | DRAFT |

## Sign-in (every web surface)

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W34 | Sign in | Office web app | Email and password | Sign in | J3: 1; J9: 3 | Sign-in | none yet | DRAFT |
| W35 | Forgot password | Office web app | Asks for the email to send a reset link to | Send link | J13: 1 | Sign-in | none yet | DRAFT |
| W36 | Set password | Office web app | Sets a password from an emailed link (new person or reset) | Save password | J9: 3; J13: 2 | Sign-in | none yet | DRAFT |

## Customer pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W38 | Quote | Customer quote page | Shows the price and the payment stages, and takes the answer | Accept quotation | J5: 3, 4 | Customer document | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-QuoteA | APPROVED 2027-01-01 |
| O14 | Accept or decline | Customer quote page | Signature and consents; or a decline reason | Confirm | J5: 4 | Dialog | none yet | DRAFT |
| W40 | Report | Customer report page | What was found and what is proposed, under that survey's own front-of-property photo (D35) | View your quotation | J5: 2 | Customer document | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-ReportA | APPROVED 2027-01-01 |

## Emails and paper

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Report and quote email | Email to the customer | Carries the two links and the quote PDF | Read your report | J4: 5; J5: 1 | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4Email | DRAFT |
| E03 | Quote reminder | Email to the customer | Nudges an unanswered quote | View your quotation | J6: 2 | Email | none yet | DRAFT |
| E04 | Survey booked / booking confirmed | Email to the customer | Two emails (D49): at booking, when the survey is and who is coming, never the fee (D50); at payment, that the payment is received and the survey confirmed | None | J1: 3, 5 | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1EmailBooked and #artboard-J1EmailPaid | DRAFT |
| E05 | Survey reminder | Email to the customer | The day before: the time and who is coming | None | J1: 6 | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1EmailReminder | DRAFT |
| E06 | Booking changed or cancelled | Email to the customer | Tells the customer the new time, or that it is cancelled | None | J11: 2 | Email | none yet | DRAFT |
| E07 | On hold | Email to the customer | Says why the job is waiting | None | J10: 2 | Email | none yet | DRAFT |
| E08 | Quote accepted or declined | Email to the customer | Confirms the answer | None | J5: 4 | Email | none yet | DRAFT |
| E10 | Set your password | Office web app | A link for a new person, or a reset | Set password | J9: 1; J13: 1 | Email | none yet | DRAFT |

## Printed

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | Work instruction | Printed work instruction | Scope, site notes, materials and pay for the operative. No customer price, no margin | None | J7: 5 | Printed sheet | none yet | DRAFT |

## Screens today that are not in the target

| Screen today | Why it is not carried over |
| --- | --- |
| Job drawer (view, new job, Convert and Book as a drawer) | The job page is the one home for a job (D8). Creating and booking become part of the job page |
| Survey hub; Surveys list for office | The job page and search cover them (D8) |
| Quotation page | The quote is reviewed and sent from Review and send (D8) |
| Overview; surveyor dashboard | Today is the office home; My surveys is the surveyor's (D3, D8) |
| All rates; All materials; Costing templates; add or edit material | The Price book is the one price screen (D8). What only they can do moves into it |
| Settings menu; Setup checklist | The Admin menu is the one menu |
| Web wizard and its five steps | Surveys happen in the app only (D2, D13) |
| Training index and four guides | D5 |
| Customer payment page; payment link email | D9 |
| Workload table | D17 |
| Installer info page | Its notes move into Operations (D18) |
| Materials (read-only list) | Showed every cost to every role; the Price book covers it for admin |
| Change password (forced) | Replaced by Set password from an emailed link, if P2 is accepted |

## Decided on the three open screens (31 December 2026)

| Screen today | Decision |
| --- | --- |
| Workload table | Goes: "Lose the workload table" (D17) |
| Installer info | Its notes move into Operations, visible to the admin team, and carry over to the installers on the work instruction and in the handover pack (D18). The separate page goes |
| Survey reminder email, the day before | Stays: "Day before email for a survey is good" (D19). Row E05 |
