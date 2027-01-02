# TyneTees_Damp — Surfaces

**Status:** APPROVED 2027-01-01

The twelve surfaces and their belongs-here tests were approved by the owner on 31 December 2026 (D1 to D13); the as-is version, with fourteen, is in git at commit `babef16`. On 1 January 2027 the file was reshaped to blueprint standard v1.6 and the owner approved the three parts and what passes between them, adding that the app shows up to 7 days of surveys ahead (D53). The lists under "What each surface holds" restate the approved surfaces, journeys and decisions thing by thing; no surface was added, removed or reworded. On 2 January 2027 "What each surface holds" was rebuilt by script from the capture register and the inventory (standard v1.8); its 26 lines marked NOT DECIDED are not approved and wait for the owner.

## Parts

| Part | What it is for | Who uses it | What it is deliberately not for |
| --- | --- | --- | --- |
| Survey app | Recording a survey at the property, on a phone | Surveyor | Prices, quotes, customers' answers, office tasks. "A pure surveyor will only use the native survey app" (D12) |
| Web platform | Running a job from the first call to handover: booking, costing, quote and report, sending, and the back-office work after a win. "Back office functions and operations for the web platform" (D12) | Office, admin; a surveyor looking back at their own surveys | Capturing a survey: surveys happen in the app only (D2, D13) |
| What the customer gets | The report, the quote and the emails that carry them, and the customer's answer | Customer | Payment, an account, anything that needs signing in (D9) |

## How the parts connect

| What passes | From | To | When |
| --- | --- | --- | --- |
| The surveyor's surveys for up to the next 7 days, with the customer, address and office notes, "so a surveyor can plan their week" (D53; today and tomorrow only as built) | Web platform | Survey app | Whenever the phone has signal |
| The finished survey: property, outside, rooms, works, photos | Survey app | Web platform | The surveyor presses Submit survey, or as soon as the phone next has signal |
| One email with the report link, the quote link and the quote PDF | Web platform | What the customer gets | The office presses Send to customer |
| Booking, payment-received, reminder, changed, on-hold and answer-confirmed emails | Web platform | What the customer gets | The event happens, or the day before a survey |
| That the customer opened the report or quote, and the answer (accept with signature, or decline with a reason) | What the customer gets | Web platform | The customer opens a page or answers |
| The handover files | Web platform | Outside: Contractor Foreman | The office downloads them after a win and uploads them by hand |
| The work instruction | Web platform | Outside: the operative, on paper | The office prints it |

## Surfaces

| Surface | Part | Who uses it | Setting | Form | How they are known | Belongs-here test |
| --- | --- | --- | --- | --- | --- | --- |
| Native surveyor app | Survey app | Surveyor | At the property, one hand, 30 to 90 minutes a survey, often no signal | Phone app, Android and iPhone | Account, with fingerprint or face unlock | It is something the surveyor does at the property to record it, including seeing the list of works that will be quoted before they submit (D14). No prices, customers' answers or office tasks |
| Surveyor web home | Web platform | Surveyor | At a desk, afterwards | Web pages behind sign-in, read-only | Account, role surveyor | It lets a surveyor look back at a survey they did or the report that went to the customer. Nothing can be changed here, and no quote, price, cost or margin is shown (D3, D10) |
| Office web app | Web platform | Office, admin | Desk, all day, many jobs open | Web pages behind sign-in | Account, role office or admin | It moves one job forward: booking, costing and quantities, quotes, reports, sending, and handover and operations for won work (D12). One screen per task (D8). Full list below |
| Admin pages | Web platform | Admin | Desk, occasional | Web pages behind sign-in | Account, role admin | It changes how the business is set up: prices, people, working hours, company details, how email is sent |
| Customer quote page | What the customer gets | Customer | At home on a phone, minutes, arriving from an email | Web page on a private link | One-off link | The customer reads the price and answers yes or no |
| Customer report page | What the customer gets | Customer | Same | Web page on a private link | One-off link | The customer reads what was found and what is proposed. No measurements |
| Email to the customer | What the customer gets | Customer | Inbox | Email | Email address on the job | It carries a link or confirms something that happened. Never the detail itself |
| Staff notification bell | Web platform | Office, admin, surveyor | Inside the web platform | In-app list | Account | It tells a member of staff that something happened on a job and takes them to that job's one page |
| Printed work instruction | Web platform | Operative | On site, on paper | Printed page | None: handed over by the office | Scope, materials and pay for the person doing the work. Never the customer's price or the company's margin |
| Contractor Foreman hand-off | Web platform | Another system | After a job is won | Files downloaded by the office and uploaded by hand | None | It gets a won job into the system that runs the work, until the delivery module replaces it |
| Native app interface | Web platform | The native app | Whenever the phone has signal | Routes the app talks to | Staff sign-in token | Only what the app needs. The phone never reads the database directly |
| Timed jobs | Web platform | The server | On a clock | Scheduled routes | Shared secret | It does something because of the time, not because a person pressed something |

<!-- surface-holds:start -->
## What each surface holds

In the target nothing the office can do today is removed; only the duplicate screens for the same task go (D8). The owner asked for this to be stated outright (31 December 2026).

Built by `blueprint-holds.py` from the capture register (837 rows) and the scans (51 screens, 3 timed jobs, 6 sends, 0 receives). Do not edit by hand: change `holds-map.json` and run the script. Every register row, screen, timed job, send and receive sits under exactly one line, and the script stops if one sits under none.

### Native surveyor app
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| See today's surveys and every survey assigned to me | stays | the scan |
| Search my surveys by name, address or number | **NOT DECIDED (no. 16). Suggested: stays** | 1 rows: M02 |
| See my surveys for up to 7 days ahead, to plan the week | new (D53) | none: new |
| Record the property, the outside, each room, the works for each room and for the whole property | stays | 354 rows: M04a, M04b, M04d, M05, M06 |
| Draw a room's plan, with its shape, doors, windows, fireplaces and readings | stays; room shapes and plan features are new (D37 to D40) | 6 rows: M05a |
| Place the rooms beside each other on each floor, for the sketch plan in the report | new (D56) | 1 rows: M05b |
| Read the damp meter with the camera instead of typing the number, and confirm what it read | **NOT DECIDED (no. 1). Suggested: stays** | 2 rows: M05 |
| Talk a stage through out loud, or dictate a note, and accept or refuse what the app heard | **NOT DECIDED (no. 2). Suggested: stays** | 10 rows: M04b, M05 |
| Take photos, draw on them and caption them | stays | 11 rows: M07 |
| Choose what goes on the report: proposal items, limitations and my own comments | **NOT DECIDED (no. 3). Suggested: stays** | 26 rows: M04e |
| Ask for a second look at the survey before sending it | **NOT DECIDED (no. 4). Suggested: stays** | 1 rows: M04e |
| See the works that will be quoted and what is missing, then submit | stays | 1 rows: M04e |
| Take back a submitted survey that has not left the phone yet ("Keep editing") | **NOT DECIDED (no. 17). Suggested: stays** | 1 rows: M08 |
| Send waiting work now, and see what has not been sent | stays | 2 rows: M01, M09 |
| Sign in, unlock with fingerprint or face, sign out | stays | 8 rows: M09, M10, M11 |

### Surveyor web home
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Look back at a survey I did, finding it by search, status or type | new (D3); the search and filters exist today on the surveys list | 3 rows: H01 |
| Read the report that went to the customer | new (D3) | none: new |
| Fill in a survey in the web wizard, install it to a home screen, download a survey for no signal, send waiting work | goes (D2, D13) | 3 rows: H01 |

### Office web app
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Sign in, reset a forgotten password, set a new password, sign out | stays. The forced change-password page goes (replaced by Set password from an emailed link) | 12 rows: O05, W34, W35, W36 |
| Switch the screen between light and dark | stays (D6: two looks, one shared theme) | 1 rows: O05 |
| Take a call and create the job, using an existing customer where there is one | stays | 21 rows: O02 |
| Book the survey (surveyor, time, fee or no fee) | stays | 8 rows: O03, W04 |
| See the calendar, one surveyor or all, and move or cancel a booking | stays | 3 rows: O04 |
| Keep a note on a booking | **NOT DECIDED (no. 18). Suggested: stays** | 2 rows: O04 |
| Mark a booked survey as completed, or as a no-show, by hand | **NOT DECIDED (no. 5). Suggested: no-show stays, "completed" goes** | 4 rows: O04, W15 |
| Confirm a provisional booking without a payment | **NOT DECIDED (no. 6). Suggested: goes** | 1 rows: O04 |
| Type a payment reference when marking paid, and see it on the job | stays; showing it is new (D58) | 3 rows: O06 |
| Mark the survey fee paid | stays | 8 rows: O04, O06 |
| See what needs doing next on Today and the pipeline | stays | the scan |
| Put a card on Today off until tomorrow, 3 days or next week, or say it is not needed | **NOT DECIDED (no. 19). Suggested: stays** | 2 rows: W01 |
| Mark older jobs as sent where their quote has already gone out | **NOT DECIDED (no. 20). Suggested: stays until the older jobs are cleared, then goes** | 1 rows: W01 |
| Move a job to any stage by hand (menu on the card, dragging the card, or the status buttons in the job) | **NOT DECIDED (no. 7). Suggested: goes, except on hold and lost** | 3 rows: W03, W04 |
| Put a job on hold or mark it lost, with a reason; the customer can be told it is on hold | stays | 5 rows: O07 |
| Search and filter jobs, customers and surveys, on the pipeline and in job search | stays (D57) | 5 rows: O05, W03 |
| Keep office notes on a job | stays (D57) | 4 rows: W04 |
| Change a job's customer and address details | stays | 8 rows: O18 |
| Change a job's survey type, source and reported problem, until the survey has started | stays (D62) | 4 rows: W04 |
| Record a date the customer would like the survey | **NOT DECIDED (no. 8). Suggested: goes, if the booking is where the date is set** | 1 rows: W04 |
| See the full costing for a survey (every line, quantity, labour, materials, markup) | stays | the scan |
| Adjust a section's price or leave it out | stays | 5 rows: W05, W09 |
| Travel, VAT and totals. Prices always match the workbooks | stays | none: new |
| Work from the draft quote and draft report written on submit | stays | the scan |
| Write the quote or the report again from the latest survey ("Update quote", "Rebuild report", "Prepare quote and report") | **NOT DECIDED (no. 9). Suggested: stays** | 8 rows: W05, W09, W11 |
| Edit the report's wording, photos and sections | stays | 3 rows: W11 |
| Have one section of the report written again by the writing assistant | **NOT DECIDED (no. 10). Suggested: stays, on the executive summary only** | 1 rows: W11 |
| Upload a sketch plan file to the report, or remove it | goes when the app draws the plan (D56) | 3 rows: W11 |
| Step a report through Reviewed, Finalised and Published, and unpublish it | **NOT DECIDED (no. 11). Suggested: goes; Review and send does it in one step** | 5 rows: W11 |
| Preview both as the customer sees them | stays | none: new |
| Copy the customer link to a quote or a report, and download the quote as a PDF | **NOT DECIDED (no. 12). Suggested: stays** | 5 rows: W04, W05, W11, W12 |
| Send once and resend on purpose | stays | 7 rows: O16, W04, W05, W11 |
| See that the customer opened and answered | stays | none: new |
| Chase or extend an unanswered quote | stays; Extend quote once the date has passed is new (D63) | 5 rows: W01, W04 |
| Mark the deposit paid | stays | 1 rows: O06 |
| Type the Contractor Foreman project reference on a won job | **NOT DECIDED (no. 21). Suggested: stays, until the delivery module** | 3 rows: O08, W04 |
| Download the handover pack for Contractor Foreman | stays | 6 rows: W09, W12 |
| Tick "Added to Contractor Foreman" against each handover file | stays (D57) | 4 rows: W12 |
| Assign operatives with their pay and travel | stays | 3 rows: W14 |
| See the materials to buy, with quantities | stays | none: new |
| See the access, health and safety and additional information the surveyor recorded, before planning a job | stays, in Operations (D18, D59) | none: new |
| Fill in the access, health and safety and additional information (72 questions in 8 groups, photos, "Mark as complete") | stays (D59). Where the surveyor fills it in, the app or a web page, is an open question | 75 rows: W14 |
| Print the work instruction | stays | 1 rows: W14 |
| Mark as handed over | stays | 2 rows: W04, W12 |
| Add a priced line of the office's own to a costing | new (D45) | 1 rows: W09 |
| Set the price of an asbestos test on a job | new (D51) | 1 rows: W09 |
| Terms and conditions, attached to quotes and reports | stays (D57); set in Company settings, not on a single quote (D61) | none: new |
| Change one quote's valid-for days, note to the customer or terms | goes (D61) | 4 rows: W05 |
| Log a call on a job | goes (D57): "it can go for now" | 3 rows: W04 |
| Record an estimated value on a job | goes (D57) | 1 rows: W04 |
| Set a priority on a job | goes (D57) | 1 rows: W04 |
| Set or clear a follow-up date by hand | goes (D57): only of use if the platform sets it itself | 4 rows: W03, W04 |
| Assign a job to a member of staff | goes (D60): the surveyor is picked when the survey is booked | 1 rows: W04 |
| Open the old survey page, the old overview and the all-materials page | goes (D8): Today and the job page replace them | the scan |
| Read the training pages | goes (D5) | the scan |
| Send the customer a link to pay the survey fee | goes (D9) | none: new |

### Admin pages
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Change prices, rates and materials, and see the effect on five example jobs | stays, in one Price book (D8) | 68 rows: O13, W18 |
| Add a material, or take one out of use | **NOT DECIDED (no. 13). Suggested: stays** | 2 rows: W18 |
| Switch a single priced line off, so no survey can price it | **NOT DECIDED (no. 14). Suggested: stays, admin only** | 1 rows: W18 |
| Accept today's prices for the five example jobs as the new baseline | **NOT DECIDED (no. 22). Suggested: stays, admin only** | 1 rows: W18 |
| Add, change or remove staff and their roles, and copy a new person's sign-in details to give them | stays | 18 rows: W22 |
| Set a surveyor's working hours and absences | stays | 13 rows: W23 |
| Change company details, logo, addresses and document wording | stays; quote wording is set here (D61) | 36 rows: W27 |
| Change how email is sent, send a test email, and choose which events notify staff | stays | 8 rows: W28 |
| Follow the setup checklist | **NOT DECIDED (no. 23). Suggested: goes** | the scan |
| See the workload table | goes (D17) | the scan |

### Customer quote page
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Read the price and the payment stages | stays | the scan |
| Accept with a signature, or decline with a reason | stays | 8 rows: O14 |
| Ask for the work to start inside the 14-day cooling-off period | **NOT DECIDED (no. 15). Suggested: stays** | 1 rows: O14 |
| Print the quote | stays: printing a page, which every product has | 1 rows: O14 |

### Customer report page
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Read what was found and what is proposed, and enlarge a photo | stays | the scan |

### Customer payment page
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Pay the survey fee from a link | goes (D9) | the scan |

### Email to the customer
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Receive the booking, the payment-received confirmation, the day-before reminder, a change or cancellation, an on-hold notice, the report and quote, a quote reminder, and the confirmation of my answer | stays. The booking email never states a fee (D50) | the scan |
| Receive a link to pay the survey fee | goes (D9) | none: new |

### Staff notification bell
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| See what has happened on a job, open that job, and mark all as read | stays | 1 rows: O09 |

### Printed work instruction
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Read the scope, site notes, materials and pay for a job, with the access, health and safety and additional information the surveyor recorded | stays; the site notes and that information are new here (D18, D59) | none: new |

### Contractor Foreman hand-off
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Take a won job's files into Contractor Foreman | stays, until the delivery module replaces it | none: new |

### Native app interface
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Nothing: a person never meets it. The app fetches its surveys and sends a finished one | stays | none: new |

### Timed jobs
| What a person can do here | Stays, moves, goes or new | Read from |
| --- | --- | --- |
| Nothing: a person never meets them. The day-before reminder, quote reminders (off until the owner switches them on) and the release of unpaid provisional bookings | stays; the release of unpaid bookings is to be decided with the payment page gone (sweep, 1 January 2027) | the scan |

### Done today with no input or press behind it

The scripts read controls and presses. These they cannot see; each is named so it is on a list.

| Surface | What a person can do | Why no script sees it |
| --- | --- | --- |
| Office web app | Drag a job card to another column on the pipeline | see "Move a job to any stage by hand" |
| Office web app | Drag a booking to another time on the calendar | stays: see "move or cancel a booking" |
| Customer quote page | Draw a signature | stays: see "Accept with a signature" |
| Native surveyor app | Call the customer, or open directions to the address, from "About this job" | stays: these are doors out of the app (SCREENS.md) |

### Waiting for the owner

**Needs the owner's decision (15).** Each touches money, what a customer receives, who may do what, or data that would be lost. Asked 12 at a time, one surface after another.

| No. | Where | What a person can do today | Suggested | Why, and what each choice costs | What is held |
| --- | --- | --- | --- | --- | --- |
| 1 | Native surveyor app | Read the damp meter with the camera instead of typing the number, and confirm what it read | stays | On a wall, the surveyor can photograph the meter; the app reads the number and asks "Yes, use 23%". The surveyor always confirms. Each reading sends the photo to the AI service and costs a small amount per use. Dropping it means every reading is typed. | not read |
| 2 | Native surveyor app | Talk a stage through out loud, or dictate a note, and accept or refuse what the app heard | stays | "Talk it through" records the surveyor speaking, turns it into suggested entries and shows each one to add or refuse; "Dictate a note" fills a notes box by voice. Nothing is saved until the surveyor accepts it. The recording goes to the speech service and the AI service and costs a small amount per use. Dropping it means everything is tapped or typed. | not read |
| 3 | Native surveyor app | Choose what goes on the report: proposal items, limitations and my own comments | stays | On the Check stage the surveyor ticks which standard proposal lines and which limitations (no access to the loft, furniture not moved) go on the customer report, and adds comments. The office can still edit the report. Dropping it moves that work to the office. | not read |
| 4 | Native surveyor app | Ask for a second look at the survey before sending it | stays | A button on Check that has the AI service read the survey through and list anything that looks missed or odd. It changes nothing by itself and costs a small amount per use. Dropping it removes a safety net, nothing else. | not read |
| 5 | Office web app | Mark a booked survey as completed, or as a no-show, by hand | no-show stays, "completed" goes | Two buttons in the booking window. "Completed" marks only the booking: it does not complete the survey or move the job, and submitting a survey does not mark the booking either (24 bookings for finished surveys still read Scheduled today; none reads Completed). "No show" records that the customer was not in, which nothing else records. Dropping "Completed" loses nothing; dropping "No show" loses that record. | survey_bookings: about 40 rows; last written 2026-12-30 |
| 6 | Office web app | Confirm a provisional booking without a payment | goes | A booking waiting on its survey fee can be forced to "scheduled" from the calendar with no payment recorded. The fee stays unpaid and the job stays at Awaiting payment; when the fee later runs out the job is left stuck there. Booking with "No survey fee" and Mark paid already cover the two honest cases. | survey_bookings: about 40 rows; last written 2026-12-30; payments: holds rows; last written 2026-12-30 |
| 7 | Office web app | Move a job to any stage by hand (menu on the card, dragging the card, or the status buttons in the job) | goes, except on hold and lost | Today the office can set any job to any of the nine stages. Every stage except On hold and Lost is reached by doing the work (booking, paying, submitting, sending, the customer accepting). Moving by hand is how a job ends up "Won" with no deposit or "Sent" with no quote. | enquiries: about 39 rows; last written 2026-12-30; enquiry_activity: about 119 rows; last written 2026-12-29 |
| 8 | Office web app | Record a date the customer would like the survey | goes, if the booking is where the date is set | A date box on the job, "Proposed Survey Date". When the survey is booked it is copied onto the survey as its date; the booking then holds the real day and time. Keeping both means two dates that can disagree. | enquiries: about 39 rows; last written 2026-12-30 |
| 9 | Office web app | Write the quote or the report again from the latest survey ("Update quote", "Rebuild report", "Prepare quote and report") | stays | If the survey or the prices change after the drafts were written, these buttons write the quote or the report again. A rebuilt report keeps the same customer link. Without them a changed survey never reaches the documents. | survey_documents: empty; no date column to tell when it was last written; quotations: about 53 rows; last written 2026-07-20; survey_reports: about 25 rows; last written 2026-07-20 |
| 10 | Office web app | Have one section of the report written again by the writing assistant | stays, on the executive summary only | Each written section shows a small rewrite button, but read through the code it only rewrites the executive summary; on any other section it does nothing. The office reads it before anything is sent. | not read |
| 11 | Office web app | Step a report through Reviewed, Finalised and Published, and unpublish it | goes; Review and send does it in one step | The report editor has four buttons that move a report through stages before the customer link works, and one that takes the link down. Review and send (W05) publishes and sends in one press. "Unpublish" is the only way today to take a report link away from a customer; say if that must stay. | survey_reports: about 25 rows; last written 2026-07-20 |
| 12 | Office web app | Copy the customer link to a quote or a report, and download the quote as a PDF | stays | Buttons that copy the customer's link so the office can paste it into a text or WhatsApp, and one that downloads the quote as a PDF to attach or print. Neither records that anything was sent. | not read |
| 13 | Admin pages | Add a material, or take one out of use | stays | On the old materials page the admin can add a new material or deactivate one. A deactivated material stops pricing from the catalogue and the line falls back to its last stored price. The new Price book only changes prices today. | materials_catalog: holds rows; last written 2026-07-11 |
| 14 | Admin pages | Switch a single priced line off, so no survey can price it | stays, admin only | Each of the 220 priced lines has an "Active" switch on the old costing-templates page. Off means the work is never priced on any job. It is the only way to retire a line without a developer. It is trigger-audited like every price change. | costing_line_templates: holds rows; no date column to tell when it was last written |
| 15 | Customer quote page | Ask for the work to start inside the 14-day cooling-off period | stays | A tick box on the quote page under "Your Rights". A customer who signs at home has 14 days to cancel; ticking this asks for work to start sooner and is what allows charging for work done if they then cancel. The answer is stored with the acceptance. | quotation_acceptances: holds rows; last written 2026-07-05 |

**The agent's call unless the owner objects (8).** None touches money, a customer, access or data. Shown once as a list; silence is not approval, the owner answers "agreed" or names the numbers to change.

| No. | Where | What a person can do today | Suggested | Why, and what each choice costs | What is held |
| --- | --- | --- | --- | --- | --- |
| 16 | Native surveyor app | Search my surveys by name, address or number | stays | A search box on the list of all my surveys. Used by the surveyor to find one job among several days of work. Dropping it costs nothing to build and means scrolling the list. | surveys: about 37 rows; last written 2026-12-30 |
| 17 | Native surveyor app | Take back a submitted survey that has not left the phone yet ("Keep editing") | stays | After pressing Submit with no signal, the survey waits on the phone. While it waits, "Keep editing" takes it back so the surveyor can change it. Once it has reached the office the app says "It has already gone, so it cannot be changed". | not read |
| 18 | Office web app | Keep a note on a booking | stays | In the booking window on the calendar the office can type a note (gate code, ring first). The surveyor sees it in the app under "About this job". It never reaches the customer. | survey_bookings: about 40 rows; last written 2026-12-30 |
| 19 | Office web app | Put a card on Today off until tomorrow, 3 days or next week, or say it is not needed | stays | Each card on Today has a menu: snooze it, or "Not needed" to clear it. It changes only what Today shows; the job itself is untouched and an Undo appears. Without it Today only clears when the job moves on. | job_task_state: empty; no date column to tell when it was last written |
| 20 | Office web app | Mark older jobs as sent where their quote has already gone out | stays until the older jobs are cleared, then goes | Under "Older" on Today, the platform lists jobs whose quote has already been sent while the job still sits at an earlier stage. One button marks one, or all of them, as Sent so they stop asking for attention. It exists for jobs from before Review and send. | enquiries: about 39 rows; last written 2026-12-30 |
| 21 | Office web app | Type the Contractor Foreman project reference on a won job | stays, until the delivery module | When a job is won the office is asked for the project number they created by hand in Contractor Foreman (Save or Skip), and can edit it later. It ties the platform job to the Contractor Foreman job. It is free text and never checked. | surveys: about 37 rows; last written 2026-12-30 |
| 22 | Admin pages | Accept today's prices for the five example jobs as the new baseline | stays, admin only | The price check compares five example jobs with their last accepted prices. After a deliberate price change the admin presses "Accept as new baselines" so the check stops flagging it. Without it the check shows a difference for ever. | pricing_smoke_baselines: holds rows; no date column to tell when it was last written |
| 23 | Admin pages | Follow the setup checklist | goes | A page at Admin, Setup that lists what is set up and what is not (company details, logo, office locations, surveyors and more), with a link to each. It holds nothing of its own. The Admin menu reaches the same pages. | not read |

<!-- surface-holds:end -->
## What goes, and why

| Surface today | Decision |
| --- | --- |
| Surveyor web wizard | Goes with the rebuild. Surveys happen in the app only (D2, D13) |
| Training pages | Go. "They go against the core ethos of why and how we build" (D5) |
| Customer payment page | Goes. Payments come back with the delivery module (D9) |

There is no public website, no customer account, no operative login, no text messaging and no push notifications.
