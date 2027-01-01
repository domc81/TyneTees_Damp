# TyneTees_Damp — Surfaces

**Status:** APPROVED 2027-01-01

The twelve surfaces and their belongs-here tests were approved by the owner on 31 December 2026 (D1 to D13); the as-is version, with fourteen, is in git at commit `babef16`. On 1 January 2027 the file was reshaped to blueprint standard v1.6 and the owner approved the three parts and what passes between them, adding that the app shows up to 7 days of surveys ahead (D53). The lists under "What each surface holds" restate the approved surfaces, journeys and decisions thing by thing; no surface was added, removed or reworded.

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

## What each surface holds

In the target nothing the office can do today is removed; only the duplicate screens for the same task go (D8). The owner asked for this to be stated outright (31 December 2026).

### Native surveyor app
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| See today's surveys and every survey assigned to me | stays |
| See my surveys for up to 7 days ahead, to plan the week | new (D53) |
| Record the property, the outside, each room, the works for each room and for the whole property | stays |
| Draw a room's plan, with its shape, doors, windows, fireplaces and readings | stays; room shapes and plan features are new (D37 to D40) |
| Take photos, draw on them and caption them | stays |
| See the works that will be quoted and what is missing, then submit | stays |
| Sign in, unlock with fingerprint or face, sign out | stays |

### Surveyor web home
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Look back at a survey I did | new (D3) |
| Read the report that went to the customer | new (D3) |
| Fill in a survey in the web wizard | goes (D2, D13) |

### Office web app
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Take a call and create the job | stays |
| Book the survey (surveyor, time, fee or no fee) | stays |
| Move or cancel a booking on the calendar | stays |
| Mark the survey fee paid | stays |
| See what needs doing next on Today and the pipeline | stays |
| Put a job on hold or mark it lost | stays |
| See the full costing for a survey (every line, quantity, labour, materials, markup) | stays |
| Adjust a section's price or leave it out | stays |
| Travel, VAT and totals. Prices always match the workbooks | stays |
| Work from the draft quote and draft report written on submit | stays |
| Edit the report's wording, photos and sections | stays |
| Preview both as the customer sees them | stays |
| Send once and resend on purpose | stays |
| See that the customer opened and answered | stays |
| Chase or extend an unanswered quote | stays |
| Mark the deposit paid | stays |
| Download the handover pack for Contractor Foreman | stays |
| Assign operatives with their pay and travel | stays |
| See the materials to buy, with quantities | stays |
| Print the work instruction | stays |
| Mark as handed over | stays |
| Add a priced line of the office's own to a costing | new (D45) |
| Set the price of an asbestos test on a job | new (D51) |
| Keep office notes on a job | stays (D57) |
| Search and filter jobs, customers and surveys, on the pipeline and in job search | stays (D57) |
| Tick "Added to Contractor Foreman" against each handover file | stays (D57) |
| Terms and conditions, attached to quotes and reports | stays (D57); set in Company settings, not on a single quote (D61) |
| Change one quote's valid-for days, note to the customer or terms | goes (D61) |
| Change a job's survey type, source and reported problem, until the survey has started | stays (D62) |
| Type a payment reference when marking paid, and see it on the job | stays; showing it is new (D58) |
| See the access, health and safety and additional information the surveyor recorded, before planning a job | stays, in Operations (D18, D59) |
| Log a call on a job | goes (D57): "it can go for now" |
| Record an estimated value on a job | goes (D57) |
| Set a priority on a job | goes (D57) |
| Set a follow-up date by hand | goes (D57): only of use if the platform sets it itself |
| Assign a job to a member of staff | goes (D60): the surveyor is picked when the survey is booked |
| Read the training pages | goes (D5) |
| Send the customer a link to pay the survey fee | goes (D9) |

### Admin pages
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Change prices, rates and materials, and see the effect on five example jobs | stays, in one Price book (D8) |
| Add, change or remove staff and their roles | stays |
| Set a surveyor's working hours and absences | stays |
| Change company details, addresses and document wording | stays |
| Change how email is sent and which events notify staff | stays |
| See the workload table | goes (D17) |

### Customer quote page
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Read the price and the payment stages | stays |
| Accept with a signature, or decline with a reason | stays |

### Customer report page
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Read what was found and what is proposed | stays |

### Customer payment page
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Pay the survey fee from a link | goes (D9) |

### Email to the customer
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Receive the booking, the payment-received confirmation, the day-before reminder, a change or cancellation, an on-hold notice, the report and quote, a quote reminder, and the confirmation of my answer | stays. The booking email never states a fee (D50) |
| Receive a link to pay the survey fee | goes (D9) |

### Staff notification bell
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| See what has happened on a job and open that job | stays |

### Printed work instruction
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Read the scope, site notes, materials and pay for a job, with the access, health and safety and additional information the surveyor recorded | stays; the site notes and that information are new here (D18, D59) |

### Contractor Foreman hand-off
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Take a won job's files into Contractor Foreman | stays, until the delivery module replaces it |

### Native app interface
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Nothing: a person never meets it. The app fetches its surveys and sends a finished one | stays |

### Timed jobs
| What a person can do here | Stays, moves, goes or new |
| --- | --- |
| Nothing: a person never meets them. The day-before reminder, quote reminders (off until the owner switches them on) and the release of unpaid provisional bookings | stays; the release of unpaid bookings is to be decided with the payment page gone (sweep, 1 January 2027) |

## What goes, and why

| Surface today | Decision |
| --- | --- |
| Surveyor web wizard | Goes with the rebuild. Surveys happen in the app only (D2, D13) |
| Training pages | Go. "They go against the core ethos of why and how we build" (D5) |
| Customer payment page | Goes. Payments come back with the delivery module (D9) |

There is no public website, no customer account, no operative login, no text messaging and no push notifications.
