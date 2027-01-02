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

Built by `survey-system/scripts/blueprint/surface-holds.py` from the capture register (836 rows: inputs, worked-out figures and presses) and the inventory (51 screens, 3 timed jobs, 6 sends). Do not edit by hand: change the script and run it. Every register row, screen, timed job and send sits under exactly one line, and the script stops if one sits under none. The last column counts the register rows a line stands for and names their screens; a line with none is a thing a person sees or receives, or is new.

26 lines are marked **NOT DECIDED**: each is something a person can do today that was on no list until the register was read on 2 January 2027. They wait for the owner's stays, moves or goes; the suggestion beside each is the agent's and decides nothing.

### Native surveyor app
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| See today's surveys and every survey assigned to me | stays | screen |
| Search my surveys by name, address or number | **NOT DECIDED. Suggested: stays** | 1 rows: M02 |
| See my surveys for up to 7 days ahead, to plan the week | new (D53) | none |
| Record the property, the outside, each room, the works for each room and for the whole property | stays | 353 rows: M04a, M04b, M04d, M05, M06 |
| Draw a room's plan, with its shape, doors, windows, fireplaces and readings | stays; room shapes and plan features are new (D37 to D40) | 6 rows: M05a |
| Place the rooms beside each other on each floor, for the sketch plan in the report | new (D56) | 1 rows: M05b |
| Read the damp meter with the camera instead of typing the number, and confirm what it read | **NOT DECIDED. Suggested: stays** | 2 rows: M05 |
| Talk a stage through out loud, or dictate a note, and accept or refuse what the app heard | **NOT DECIDED. Suggested: stays** | 10 rows: M04b, M05 |
| Take photos, draw on them and caption them | stays | 11 rows: M07 |
| Choose what goes on the report: proposal items, limitations and my own comments | **NOT DECIDED. Suggested: stays** | 26 rows: M04e |
| Ask for a second look at the survey before sending it | **NOT DECIDED. Suggested: stays** | 1 rows: M04e |
| See the works that will be quoted and what is missing, then submit | stays | 1 rows: M04e |
| Take back a submitted survey that has not left the phone yet ("Keep editing") | **NOT DECIDED. Suggested: stays** | 1 rows: M08 |
| Send waiting work now, and see what has not been sent | stays | 2 rows: M01, M09 |
| Sign in, unlock with fingerprint or face, sign out | stays | 8 rows: M09, M10, M11 |

### Surveyor web home
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Look back at a survey I did, finding it by search, status or type | new (D3); the search and filters exist today on the surveys list | 3 rows: H01 |
| Read the report that went to the customer | new (D3) | none |
| Fill in a survey in the web wizard, install it to a home screen, download a survey for no signal, send waiting work | goes (D2, D13) | 3 rows: H01 |

### Office web app
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Sign in, reset a forgotten password, set a new password, sign out | **stays. The forced change-password page goes (replaced by Set password from an emailed link)** | 12 rows: O05, W34, W35, W36 |
| Switch the screen between light and dark | **NOT DECIDED. Suggested: stays** | 1 rows: O05 |
| Take a call and create the job, using an existing customer where there is one | stays | 21 rows: O02 |
| Book the survey (surveyor, time, fee or no fee) | stays | 8 rows: O03, W04 |
| See the calendar, one surveyor or all, and move or cancel a booking | stays | 3 rows: O04 |
| Keep a note on a booking | **NOT DECIDED. Suggested: stays** | 2 rows: O04 |
| Mark a booked survey as completed, or as a no-show, by hand | **NOT DECIDED. Suggested: no-show stays, "completed" goes** | 4 rows: O04, W15 |
| Confirm a provisional booking without a payment | **NOT DECIDED. Suggested: goes** | 1 rows: O04 |
| Mark the survey fee paid | stays | 9 rows: O04, O06 |
| Type a payment reference when marking paid, and see it on the job | stays; showing it is new (D58) | 1 rows: O06 |
| See what needs doing next on Today and the pipeline | stays | screen |
| Put a card on Today off until tomorrow, 3 days or next week, or say it is not needed | **NOT DECIDED. Suggested: stays** | 2 rows: W01 |
| Mark older jobs as sent where their quote has already gone out | **NOT DECIDED. Suggested: stays until the older jobs are cleared, then goes** | 1 rows: W01 |
| Move a job to any stage by hand (menu on the card, dragging the card, or the status buttons in the job) | **NOT DECIDED. Suggested: goes, except on hold and lost** | 3 rows: W03, W04 |
| Put a job on hold or mark it lost, with a reason; the customer can be told it is on hold | stays | 5 rows: O07 |
| Search and filter jobs, customers and surveys, on the pipeline and in job search | stays (D57) | 5 rows: O05, W03 |
| Keep office notes on a job | stays (D57) | 4 rows: W04 |
| Change a job's customer and address details | stays | 8 rows: O18 |
| Change a job's survey type, source and reported problem, until the survey has started | stays (D62) | 4 rows: W04 |
| Record a date the customer would like the survey | **NOT DECIDED. Suggested: goes, if the booking is where the date is set** | 1 rows: W04 |
| See the full costing for a survey (every line, quantity, labour, materials, markup) | stays | screen |
| Adjust a section's price or leave it out | stays | 5 rows: W05, W09 |
| Travel, VAT and totals. Prices always match the workbooks | stays | none |
| Work from the draft quote and draft report written on submit | stays | screen |
| Write the quote or the report again from the latest survey ("Update quote", "Rebuild report", "Prepare quote and report") | **NOT DECIDED. Suggested: stays** | 8 rows: W05, W09, W11 |
| Edit the report's wording, photos and sections | stays | 3 rows: W11 |
| Have one section of the report written again by the writing assistant | **NOT DECIDED. Suggested: stays, on the executive summary only** | 1 rows: W11 |
| Upload a sketch plan file to the report, or remove it | goes when the app draws the plan (D56) | 3 rows: W11 |
| Step a report through Reviewed, Finalised and Published, and unpublish it | **NOT DECIDED. Suggested: goes; Review and send does it in one step** | 5 rows: W11 |
| Preview both as the customer sees them | stays | none |
| Copy the customer link to a quote or a report, and download the quote as a PDF | **NOT DECIDED. Suggested: stays** | 5 rows: W04, W05, W11, W12 |
| Send once and resend on purpose | stays | 7 rows: O16, W04, W05, W11 |
| See that the customer opened and answered | stays | none |
| Chase or extend an unanswered quote | stays; Extend quote once the date has passed is new (D63) | 5 rows: W01, W04 |
| Mark the deposit paid | stays | 2 rows: O06 |
| Type the Contractor Foreman project reference on a won job | **NOT DECIDED. Suggested: stays, until the delivery module** | 3 rows: O08, W04 |
| Download the handover pack for Contractor Foreman | stays | 6 rows: W09, W12 |
| Tick "Added to Contractor Foreman" against each handover file | stays (D57) | 4 rows: W12 |
| Assign operatives with their pay and travel | stays | 3 rows: W14 |
| See the materials to buy, with quantities | stays | none |
| See the access, health and safety and additional information the surveyor recorded, before planning a job | stays, in Operations (D18, D59) | none |
| Fill in the access, health and safety and additional information (72 questions in 8 groups, photos, "Mark as complete") | stays (D59). Where the surveyor fills it in, the app or a web page, is an open question | 75 rows: W14 |
| Print the work instruction | stays | 1 rows: W14 |
| Mark as handed over | stays | 2 rows: W04, W12 |
| Add a priced line of the office's own to a costing | new (D45) | 1 rows: W09 |
| Set the price of an asbestos test on a job | new (D51) | 1 rows: W09 |
| Terms and conditions, attached to quotes and reports | stays (D57); set in Company settings, not on a single quote (D61) | none |
| Change one quote's valid-for days, note to the customer or terms | goes (D61) | 4 rows: W05 |
| Log a call on a job | goes (D57): "it can go for now" | 3 rows: W04 |
| Record an estimated value on a job | goes (D57) | 1 rows: W04 |
| Set a priority on a job | goes (D57) | 1 rows: W04 |
| Set or clear a follow-up date by hand | goes (D57): only of use if the platform sets it itself | 4 rows: W03, W04 |
| Assign a job to a member of staff | goes (D60): the surveyor is picked when the survey is booked | 1 rows: W04 |
| Open the old survey page, the old overview and the all-materials page | go (D8): Today and the job page replace them | screen |
| Read the training pages | goes (D5) | screen |
| Send the customer a link to pay the survey fee | goes (D9) | none |

### Admin pages
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Change prices, rates and materials, and see the effect on five example jobs | stays, in one Price book (D8) | 68 rows: O13, W18 |
| Add a material, or take one out of use | **NOT DECIDED. Suggested: stays** | 2 rows: W18 |
| Switch a single priced line off, so no survey can price it | **NOT DECIDED. Suggested: stays, admin only** | 1 rows: W18 |
| Accept today's prices for the five example jobs as the new baseline | **NOT DECIDED. Suggested: stays, admin only** | 1 rows: W18 |
| Add, change or remove staff and their roles, and copy a new person's sign-in details to give them | stays | 18 rows: W22 |
| Set a surveyor's working hours and absences | stays | 13 rows: W23 |
| Change company details, logo, addresses and document wording | stays; quote wording is set here (D61) | 36 rows: W27 |
| Change how email is sent, send a test email, and choose which events notify staff | stays | 8 rows: W28 |
| Follow the setup checklist | **NOT DECIDED. Suggested: goes** | screen |
| See the workload table | goes (D17) | screen |

### Customer quote page
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Read the price and the payment stages | stays | screen |
| Accept with a signature, or decline with a reason | stays | 8 rows: O14 |
| Ask for the work to start inside the 14-day cooling-off period | **NOT DECIDED. Suggested: stays** | 1 rows: O14 |
| Print the quote | **NOT DECIDED. Suggested: stays** | 1 rows: O14 |

### Customer report page
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Read what was found and what is proposed, and enlarge a photo | stays | screen |

### Customer payment page
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Pay the survey fee from a link | goes (D9) | screen |

### Email to the customer
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Receive the booking, the payment-received confirmation, the day-before reminder, a change or cancellation, an on-hold notice, the report and quote, a quote reminder, and the confirmation of my answer | stays. The booking email never states a fee (D50) | screen |
| Receive a link to pay the survey fee | goes (D9) | none |

### Staff notification bell
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| See what has happened on a job, open that job, and mark all as read | stays | 1 rows: O09 |

### Printed work instruction
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Read the scope, site notes, materials and pay for a job, with the access, health and safety and additional information the surveyor recorded | stays; the site notes and that information are new here (D18, D59) | none |

### Contractor Foreman hand-off
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Take a won job's files into Contractor Foreman | stays, until the delivery module replaces it | none |

### Native app interface
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Nothing: a person never meets it. The app fetches its surveys and sends a finished one | stays | none |

### Timed jobs
| What a person can do here | Stays, moves, goes or new | In the register |
| --- | --- | --- |
| Nothing: a person never meets them. The day-before reminder, quote reminders (off until the owner switches them on) and the release of unpaid provisional bookings | stays; the release of unpaid bookings is to be decided with the payment page gone (sweep, 1 January 2027) | screen |

### Done today with no press or box behind it

The register reads form controls and presses. These it cannot see; each is named so it is on a list.

| Surface | What a person can do | Where it is decided |
| --- | --- | --- |
| Office web app | Drag a job card to another column on the pipeline | see "Move a job to any stage by hand" |
| Office web app | Drag a booking to another time on the calendar | stays: see "move or cancel a booking" |
| Customer quote page | Draw a signature | stays: see "Accept with a signature" |
| Native surveyor app | Call the customer, or open directions to the address, from "About this job" | stays: these are doors out of the app (SCREENS.md) |

<!-- surface-holds:end -->

## What goes, and why

| Surface today | Decision |
| --- | --- |
| Surveyor web wizard | Goes with the rebuild. Surveys happen in the app only (D2, D13) |
| Training pages | Go. "They go against the core ethos of why and how we build" (D5) |
| Customer payment page | Goes. Payments come back with the delivery module (D9) |

There is no public website, no customer account, no operative login, no text messaging and no push notifications.
