# TyneTees_Damp — Screens

**Status:** APPROVED 2027-01-01

The list of screens: 58 approved by the owner on 31 December 2026 (D20) and five added by him on 1 January 2027 (O15 to O18, P02; D53), 63 rows. M05b was added on 2 January 2027 by D56 and is a draft. O19 Unlock Operations was added on 2 January 2027 by D75 and is a draft. Every row serves a journey step. Since 1 January 2027 every row also lists its doors (blueprint standard v1.6); the doors of a screen are confirmed when its journey is walked on the canvas, and so far that is J1 and J4. A row's own Status says whether its picture is approved.

## Office web app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W01 | Today | Office web app | Lists the jobs that need something, with New job, job search and the bell at the top (owner picked option B, D50); each button opens the job page at that action | Open the next job's action | J1: 1; J4: 1; J6: 1, 2, 3; J7: 2 | New job → O02; Search → O05; Bell → O09; A job's card → W04; Book survey → O03; Mark fee paid → O06; Review and send → W05; Pipeline → W03; Calendar → W15; Settings → W17 | Task list | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-TodayB | APPROVED 2027-01-01 |
| W03 | Pipeline | Office web app | Shows every job by stage | Open a job | J10: 1 | A job's card → W04; Today → W01 | Board | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PipeA | APPROVED 2027-01-01 |
| W04 | Job page | Office web app | One job from first call to handover: its details, history, documents and its one next action. Draft documents are listed but are not links: Review and send is the one way forward (D51). No stage is set by hand here except on hold and lost, and there is no preferred-date box (D66). The moment at Booked, showing how the fee was paid and its reference, is approved (D67, picture `J1JobBookedRef`); the moments at New and at Awaiting payment, without Priority, are approved (D69, pictures `J1JobNewB`, `J1JobAwaitB`); the moments before and after a reminder are approved (D69); the moments once the customer has accepted and at Handed over are approved (D71, pictures `J7JobAcc`, `J7JobOver`); the moment at Won is approved with the heading "Next: Prepare handover pack for Contractor Foreman" (D73), and its door to add the Contractor Foreman reference later (D72) waits for approval. By D77 the moment at Won comes twice: first "Next: Review Operations" with Open Operations (picture `J7JobWonC`), then, once Operations is approved, the handover heading with a Work instruction row to view and print (picture `J7JobWonD`); both wait for approval | The next action for its stage | J1: 2, 3, 5; J6: 2, 3; J7: 2, 3, 4, 6; J10: 1, 2 | Book survey → O03; Mark fee paid → O06; Review and send → W05; Send reminder → E03; Mark deposit paid → O06; Add reference → O08; Handover pack → W12; Open Operations → W14; Operations → W14; Work instruction, View and print → P01; On hold or lost → O07; Edit details → O18; Quotation, once sent → W38; Survey report, once sent → W40; Pipeline → W03 | Record page | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-JobC | APPROVED 2027-01-01 |
| O02 | New job | Office web app | Takes the customer, site and problem | Create job | J1: 1, 2 | Create job → W04; Cancel → back | Form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1NewJob | APPROVED 2027-01-02 (D67), with Priority removed: picture `J1NewJob2` on the hub J1 page is as approved; the first moment is re-drawn without Priority to match |
| O03 | Book survey | Office web app | Surveyor, time, fee or no fee | Confirm booking | J1: 3 | Confirm booking → W04; Confirm booking sends → E04; Cancel → back | Stepped form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-BookB | APPROVED 2027-01-01 |
| O06 | Mark paid | Office web app | Records how a payment was made (Bank transfer, Card over the phone, Cash, Cheque) and an optional reference (D58) | Mark paid | J1: 5; J7: 2 | Mark paid → W04; Mark paid on a survey fee sends → E04; Mark paid on the deposit → O08; Cancel → back | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1MarkPaid | APPROVED 2027-01-02 (D67): picture `J1MarkPaidRef` on the hub canvas, J1 page; for the deposit, picture `J7MarkDep` (D71) |
| O07 | On hold or lost | Office web app | Asks for the reason | Confirm | J10: 1, 2 | Confirm → W04; Confirm on hold sends → E07; Cancel → back | Dialog | none yet | DRAFT |
| O08 | Contractor Foreman reference | Office web app | Asks for the reference when the deposit is recorded, and again whenever the office presses Add reference on the job page (D72) | Save, or skip | J7: 2 | Save → W04; Skip for now → W04 | Dialog | https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs (page "J7 Win the job and hand it over": picture `J7CfRef`) | APPROVED 2027-01-02 (D72) |
| W05 | Review and send | Office web app | Shows the draft quote and report side by side and sends both | Send to customer | J4: 1, 2, 5 | Send to customer → E01; Open full costing → W09; Open report editor → W11; Back to the job → W04; View the job → W04; Back to Today → W01; Send again → O16 | Document review | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4Rev1 (part-way), #artboard-J4Rev0 (blocked), #artboard-J4Rev2 (sent), #artboard-J4RevAsb (blocked by an unpriced asbestos test, drawn after approval) | APPROVED 2027-01-01 (redrawn with the platform's real names, approved again the same day, D52) |
| W09 | Costing | Office web app | The full costing for one survey: lines, quantities, labour, materials, markup, totals. The office can add its own priced line, for example scaffolding or a different skip, before the quote is sent (D45). Where an asbestos test was asked for, the office types its price for this job in a box that starts empty (D51, D52) | Back to review | J4: 3 | Back to review → W05; Add a priced line → O15 | Document editor | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4CostA (as it opens), #artboard-J4CostEnd (end state) | APPROVED 2027-01-01 (option A, D52) |
| W11 | Report editor | Office web app | Edits the report's wording, photos and sections in place, laid out as the customer reads it (D51). Photos are shown but cannot be added or removed here, as today (D53). The sketch plan is always drawn from the app's room plans; there is no upload (D55). No Reviewed, Finalised or Published steps and no unpublish: Review and send does it (D66). The writing assistant rewrites the executive summary only (D66) | Back to review | J4: 4 | Back to review → W05; Regenerate → O17; Customer Preview → W40 | Document editor | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4RepB (one section open), #artboard-J4RepSketch (sketch plan, empty), #artboard-PlanA and #artboard-PlanB (sketch plan by floor: two options, not picked) | APPROVED 2027-01-01 (option B, D52) |
| W15 | Calendar | Office web app | Diary of bookings by surveyor | Open a booking | J11: 1 | A booking → O04; Today → W01 | Calendar | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-CalB | APPROVED 2027-01-01 |
| O04 | Booking | Office web app | One booking: move it, cancel it or mark a no-show. No "mark completed" and no confirming without a payment (D66) | Save the new time | J11: 1, 2 | Save the new time → W15; Save or cancel sends → E06; Close → back | Dialog | none yet | DRAFT |
| W12 | Handover pack | Office web app | Downloads the pack for Contractor Foreman, including the access, health and safety and additional information (D59) | Download all (one zip file, D74) | J7: 4, 5, 6, 7 | Download all → outside: one zip file for Contractor Foreman (D74); Each download → outside: files for Contractor Foreman; Copy Link, View Quote → W38; Copy Link, Open Report → W40; Mark as handed over → W04; Back → W04 | Record page | https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs (page "J7 Win the job and hand it over": pictures `J7Hand0`, `J7Hand1`; with Download all `J7Hand0B`; after an unlock `J7Hand2`) | APPROVED 2027-01-02 (D71, D74) as drawn before and after; Download all and the notice after an unlock approved (D78) |
| W14 | Operations | Office web app | Site notes for the installers and the access, health and safety and additional information the surveyor recorded (D59), operative assignments, pay, travel, materials to buy with quantities | Approve Operations (D77) | J7: 3, 7 | Approve Operations → W04; Print work instruction → P01; Unlock, once handed over → O19; Back → W04 | Record page | https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs (page "J7 Win the job and hand it over": pictures `J7OpsApp`, locked `J7OpsLock`) | DRAFT: the locked moment is approved (D78); the page with Approve Operations waits |
| O05 | Job search | Office web app | Finds a job by name, postcode or number | Open the job | J4: 1; J10: 1 | A result → W04; Close → back | Search | none yet | DRAFT |
| O09 | Notification bell | Office web app | Lists what has happened; opens that job's page | Open the job | J2: 10; J5: 2, 3, 4 | A notification → W04; Close → back | List | none yet | DRAFT |
| O15 | Add a priced line | Office web app | Takes what the line is and its price (D45) | Add line | J4: 3 | Add line → W09; Cancel → back | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4AddLine | APPROVED 2027-01-01 (D54) |
| O16 | Send again | Office web app | Asks for RESEND to be typed before a second send | Send again | J4: 5 | Send again → E01; Cancel → back | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4Resend | APPROVED 2027-01-01 (D54) |
| O17 | Regenerate report | Office web app | Confirms rebuilding the report from the latest survey | Regenerate | J4: 4 | Regenerate → W11; Cancel → back | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4Regen | APPROVED 2027-01-01 (D54) |
| O18 | Edit job details | Office web app | Changes the customer's name, phone, email or the site address. Until the survey has started, also the survey type, source and reported problem (D62) | Save | J1: 2 | Save → W04; Cancel → back | Dialog | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4EditDetails | APPROVED 2027-01-01 (D54); checked against the web register 2027-01-01: the platform also lets the office change County, which the picture leaves out. A corrected picture is owed as its own option |
| O19 | Unlock Operations | Office web app | Warns that the handover pack must be made again and the latest files uploaded to Contractor Foreman before Operations is opened for changes (D75) | Unlock | J7: 7 | Unlock → W14; Cancel → W14 | Dialog | https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs (page "J7 Win the job and hand it over": picture `J7Unlock`) | APPROVED 2027-01-02 (D78) |

## Surveyor web home

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H01 | My surveys | Surveyor web home | A surveyor's own surveys, newest first, each with its stage | Open a survey | J3: 1 | A survey → H02 | List | none yet | DRAFT |
| H02 | Survey (read-only) | Surveyor web home | What the surveyor recorded: property, outside, rooms, plans, readings, photos, works. No prices | Open the report | J3: 2 | Open the report → H03; My surveys → H01 | Record page | none yet | DRAFT |
| H03 | Report (as sent) | Surveyor web home | The report as the customer sees it | None | J3: 3 | Back → back | Customer document | none yet | DRAFT |

## Native surveyor app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M01 | Today | Native surveyor app | Today's surveys, next one first | Start survey | J2: 1, 2 | Start survey → M03; All surveys → M02; Account → M09 | Today card | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-DirAppC | APPROVED 2027-01-01 |
| M02 | All surveys | Native surveyor app | Every survey assigned to me, including up to 7 days ahead so the week can be planned (D53) | Open a survey | J2: 1 | A survey → M03; Back → back | List | none yet | DRAFT |
| M03 | Survey home | Native surveyor app | The five stages and how far along each is | Start or continue the next stage | J2: 2 | Property → M04a; Outside → M04b; Rooms → M04c; Whole property → M04d; Check and submit → M04e; Back → M01 | Checklist | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-HomeC1 | APPROVED 2027-01-01 |
| M04a | Property | Native surveyor app | Property facts and the front photo (required, D24) | Next: Outside | J2: 3 | Next: Outside → M04b; A photo → M07; Back → M03 | Stage form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Prop | DRAFT |
| M04b | Outside | Native surveyor app | Outside defects, photos, urgency | Next: Rooms | J2: 4 | Next: Rooms → M04c; A photo → M07; Back → M03 | Stage form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Outside | DRAFT |
| M04c | Rooms | Native surveyor app | The list of rooms | Add a room, or Next | J2: 5 | Add a room → M05; A room → M05; Place the rooms → M05b; Next → M04d; Back → M03 | List | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Rooms | DRAFT |
| M05 | Room | Native surveyor app | One room: size, plan, affected walls, readings, findings, photos | Next: Works | J2: 5, 6 | Plan, full screen → M05a; Next: Works → M06; A photo → M07; Back → M04c | Plan and form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-RoomC | APPROVED 2027-01-01 |
| M05a | Room plan, full screen | Native surveyor app | The room's plan on its own screen: pick a room shape (rectangle, or one with an alcove or bay), add doors, windows, fireplaces and readings, mark affected walls. Reference only: nothing drawn here changes the price (D38) | Done | J2: 5, 6 | Done → M05 | Plan and form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PlanFull | APPROVED 2027-01-01 |
| M05b | Place the rooms | Native surveyor app | For each floor, the surveyor puts the rooms where they sit beside each other, so the report can draw a true map of the floor (D56). Reference only: nothing placed here changes the price. New: not in the app today | Done | J2: 5 | Done → M04c | Plan and form | none yet | DRAFT |
| M06 | Works | Native surveyor app | The treatments for one room | Done with this room | J2: 7 | Done with this room → M04c | Switch cards | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Works | DRAFT |
| M04d | Whole property | Native surveyor app | Property-wide works, each with its own figures, and travel. Floor protection carries a free-text note for the installers that is never priced (D45) | Next: Check and submit | J2: 8 | Next: Check and submit → M04e; Back → M03 | Switch cards | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Whole | DRAFT |
| M04e | Check and submit | Native surveyor app | The works that will be quoted and what is missing | Submit survey | J2: 9, 10 | Submit survey → M08; Something missing → M03 | Check list | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-CheckA | APPROVED 2027-01-01 |
| M07 | Photo | Native surveyor app | One photo: draw on it, caption it, choose who sees it | Draw on this photo | J2: 4, 6 | Done → back | Photo viewer | none yet | DRAFT |
| M08 | Sent | Native surveyor app | What was sent to the office | Back to today | J2: 10 | Back to today → M01 | Confirmation | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-Sent | DRAFT |
| M09 | Account | Native surveyor app | Profile, what is waiting to send, unlock setting, sign out | Sign out | J2: 10 | Sign out → M10; Close → back | Settings sheet | none yet | DRAFT |
| M10 | Sign in | Native surveyor app | Email and password, with "Forgot password" | Sign in | J9: 3; J13: 1 (entry: opening the app when signed out) | Sign in → M01; Forgot password → W35 | Sign-in | none yet | DRAFT |
| M11 | Lock | Native surveyor app | Fingerprint or face unlock | Unlock | J2: 1 (entry: opening the app when signed in) | Unlock → M01 | Lock | none yet | DRAFT |

## Admin pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W17 | Admin | Admin pages | Menu of the admin pages | Open Price book | J8: 1; J12: 1, 2 | Price book → W18; Team → W22; Availability → W23; Company → W27; Email and notifications → W28; Today → W01 | Menu | none yet | DRAFT |
| W18 | Price book | Admin pages | Every rate, material and priced line that can be changed, with the effect on five example jobs | Save changes | J8: 1, 2, 3 | Save changes → O13; Admin → W17 | Settings form | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PbA | APPROVED 2027-01-01; checked against the web register 2027-01-01: the picture's labels are not the Price book's own, and it leaves out figures the Price book and the three pages that go into it hold today (README, Where this stands). A corrected picture is owed as its own option |
| O13 | Confirm price changes | Admin pages | Lists what will change before saving | Confirm | J8: 3 | Confirm → W18; Cancel → back | Dialog | none yet | DRAFT |
| W22 | Team | Admin pages | Staff accounts and roles | Add a person | J9: 1 | Add a person → O10; A person → O10; Admin → W17 | List | none yet | DRAFT |
| O10 | Add or edit a person | Admin pages | One staff account | Save | J9: 1 | Save → W22; Save on a new person sends → E10; Cancel → back | Dialog | none yet | DRAFT |
| W23 | Availability | Admin pages | A surveyor's weekly hours and absences | Save hours | J9: 2 | Admin → W17 | Settings form | none yet | DRAFT |
| W27 | Company | Admin pages | Logo, contact details, addresses, document wording. The quote wording (terms, deposit note) is set here and nowhere else (D61) | Save | J12: 1, 3 | Admin → W17 | Settings form | none yet | DRAFT |
| W28 | Email and notifications | Admin pages | How email is sent and which events notify staff | Save | J12: 2, 3 | Admin → W17 | Settings form | none yet | DRAFT |

## Sign-in (every web surface)

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W34 | Sign in | Office web app | Email and password | Sign in | J3: 1; J9: 3 (entry: opening the platform when signed out) | Sign in, office or admin → W01; Sign in, surveyor → H01; Forgot password → W35 | Sign-in | none yet | DRAFT |
| W35 | Forgot password | Office web app | Asks for the email to send a reset link to | Send link | J13: 1 | Send link → E10; Back to sign in → W34 | Sign-in | none yet | DRAFT |
| W36 | Set password | Office web app | Sets a password from an emailed link (new person or reset) | Save password | J9: 3; J13: 2 | Save password → W34 | Sign-in | none yet | DRAFT |

## Customer pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W38 | Quote | Customer quote page | Shows the price and the payment stages, and takes the answer | Accept quotation | J5: 3, 4 | Accept quotation → O14; Decline → O14; View your report → W40 | Customer document | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-QuoteA | APPROVED 2027-01-01 |
| O14 | Accept or decline | Customer quote page | Signature and consents; or a decline reason | Confirm | J5: 4 | Confirm → W38; Confirm sends → E08 | Dialog | none yet | DRAFT |
| W40 | Report | Customer report page | What was found and what is proposed, under that survey's own front-of-property photo (D35). Its sketch plan is drawn from the app's room plans, by floor (D55) | View your quotation | J5: 2 | View your quotation → W38 | Customer document | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-ReportA | APPROVED 2027-01-01 |

## Emails and paper

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Report and quote email | Email to the customer | Carries the two links and the quote PDF | Read your report | J4: 5; J5: 1 | View Your Survey Report → W40; View Your Quotation → W38; The attached PDF → P02 | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4Email | DRAFT |
| E03 | Quote reminder | Email to the customer | Nudges an unanswered quote | View your quotation | J6: 2 | View your quotation → W38 | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J6Email | APPROVED 2027-01-02 (D69) |
| E04 | Survey booked / booking confirmed | Email to the customer | Two emails (D49): at booking, when the survey is and who is coming, never the fee (D50); at payment, that the payment is received and the survey confirmed | None | J1: 3, 5 | none | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1EmailBooked and #artboard-J1EmailPaid | APPROVED 2027-01-02 (D69) |
| E05 | Survey reminder | Email to the customer | The day before: the time and who is coming | None | J1: 6 (entry: sent by the timed job the day before the survey) | none | Email | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J1EmailReminder | APPROVED 2027-01-02 (D69) |
| E06 | Booking changed or cancelled | Email to the customer | Tells the customer the new time, or that it is cancelled | None | J11: 2 | none | Email | none yet | DRAFT |
| E07 | On hold | Email to the customer | Says why the job is waiting | None | J10: 2 | none | Email | none yet | DRAFT |
| E08 | Quote accepted or declined | Email to the customer | Confirms the answer | None | J5: 4 | none | Email | none yet | DRAFT |
| E10 | Set your password | Office web app | A link for a new person, or a reset | Set password | J9: 1; J13: 1 | Set password → W36 | Email | none yet | DRAFT |

## Printed

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Doors | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P01 | Work instruction | Printed work instruction | Scope, site notes, the access, health and safety and additional information (D59), materials and pay for the operative. No customer price, no margin | None | J7: 3 (entry: printed from Operations, or opened from the job page once Operations is approved, D77) | none | Printed sheet | https://claude.ai/artifact/7SSq3assU45FtjYcDRnUgs (page "J7 Win the job and hand it over": picture `J7Work`) | APPROVED 2027-01-02 (D71) |
| P02 | Quote PDF | Email to the customer | The quotation as a file attached to the email | None | J4: 5; J5: 1 | none | Customer document | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-J4QuotePdf | APPROVED 2027-01-01 (D54); to be redrawn with the real section names when J5 is walked |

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

## Screens the code scan found that no row above names by file (1 January 2027)

Blueprint standard v1.7 runs a script over the code (`inventory.json`) and fails if anything it finds is named nowhere in the blueprint. These thirty files are screens today; each is matched to its target row, or marked as going, with the decision. Nothing here is a new decision.

| File today | Address today | Target row | Stays or goes |
| --- | --- | --- | --- |
| `mobile/app/index.tsx` | / (app) | M01 Today | stays |
| `mobile/app/account.tsx` | /account (app) | M09 Account | stays |
| `mobile/app/lock.tsx` | /lock (app) | M11 Lock | stays |
| `mobile/app/sign-in.tsx` | /sign-in (app) | M10 Sign in | stays |
| `mobile/app/survey/[id]/[stage].tsx` | /survey/[id]/[stage] (app) | M04a Property, M04b Outside, M04c Rooms, M04d Whole property, M04e Check and submit: one file draws all five stages | stays |
| `mobile/app/survey/[id]/sent.tsx` | /survey/[id]/sent (app) | M08 Sent | stays |
| `mobile/app/survey/[id]/works/[roomId].tsx` | /survey/[id]/works/[roomId] (app) | M06 Works | stays |
| `survey-system/src/app/page.tsx` | / | W01 Today | stays |
| `survey-system/src/app/overview/page.tsx` | /overview | none | goes: Today is the office home (D8) |
| `survey-system/src/app/admin/availability/page.tsx` | /admin/availability | W23 Availability | stays |
| `survey-system/src/app/admin/costing/page.tsx` | /admin/costing | W18 Price book | goes into the Price book (D8) |
| `survey-system/src/app/admin/materials/page.tsx` | /admin/materials | W18 Price book | goes into the Price book (D8) |
| `survey-system/src/app/admin/rates/page.tsx` | /admin/rates | W18 Price book | goes into the Price book (D8) |
| `survey-system/src/app/admin/workload/page.tsx` | /admin/workload | none | goes (D17) |
| `survey-system/src/app/materials/page.tsx` | /materials | none | goes: it showed every cost to every role; the Price book covers it for admin |
| `survey-system/src/app/login/page.tsx` | /login | W34 Sign in | stays |
| `survey-system/src/app/forgot-password/page.tsx` | /forgot-password | W35 Forgot password | stays |
| `survey-system/src/app/update-password/page.tsx` | /update-password | W36 Set password | stays |
| `survey-system/src/app/change-password/page.tsx` | /change-password | W36 Set password | goes: replaced by Set password from an emailed link |
| `survey-system/src/app/survey/[projectId]/installer-info/page.tsx` | /survey/[projectId]/installer-info | W14 Operations | goes: its notes move into Operations (D18) |
| `survey-system/src/app/survey/[projectId]/operations/page.tsx` | /survey/[projectId]/operations | W14 Operations | stays |
| `survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx` | /survey/[projectId]/quotation/[quotationId] | W05 Review and send; O16 Send again | goes: the quote is reviewed and sent from Review and send (D8) |
| `survey-system/src/app/survey/[projectId]/report/page.tsx` | /survey/[projectId]/report | W11 Report editor | stays, redrawn (D51) |
| `survey-system/src/app/survey/[projectId]/wizard/page.tsx` | /survey/[projectId]/wizard | none | goes with the rebuild (D2, D13) |
| `survey-system/src/app/surveys/[surveyId]/page.tsx` | /surveys/[surveyId] | W04 Job page for the office; H02 Survey (read-only) for the surveyor | goes: the job page and search cover the survey hub (D8) |
| `survey-system/src/app/training/page.tsx` | /training | none | goes (D5) |
| `survey-system/src/app/training/getting-started/page.tsx` | /training/getting-started | none | goes (D5) |
| `survey-system/src/app/training/office-staff/page.tsx` | /training/office-staff | none | goes (D5) |
| `survey-system/src/app/training/surveyor/page.tsx` | /training/surveyor | none | goes (D5) |
| `survey-system/src/app/training/admin/page.tsx` | /training/admin | none | goes (D5) |
