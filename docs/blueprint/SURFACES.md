# TyneTees_Damp — Surfaces

**Status:** APPROVED 2026-12-31

This is the target, approved by the owner on 31 December 2026, from the owner's decisions of 31 December 2026 (`DECISIONS.md` D1 to D13). Twelve surfaces. The as-is version, with fourteen, is in git at commit `babef16`. The belongs-here tests decide which surface any future screen goes on.

| Surface | Who uses it | Setting | Form | How they are known | Belongs-here test |
| --- | --- | --- | --- | --- | --- |
| Native surveyor app | Surveyor | At the property, one hand, 30 to 90 minutes a survey, often no signal | Phone app, Android and iPhone | Account, with fingerprint or face unlock | It is something the surveyor does at the property to record it, including seeing the list of works that will be quoted before they submit (D14). No prices, customers' answers or office tasks |
| Surveyor web home | Surveyor | At a desk, afterwards | Web pages behind sign-in, read-only | Account, role surveyor | It lets a surveyor look back at a survey they did or the report that went to the customer. Nothing can be changed here, and no quote, price, cost or margin is shown (D3, D10) |
| Office web app | Office, admin | Desk, all day, many jobs open | Web pages behind sign-in | Account, role office or admin | It moves one job forward: booking, costing and quantities, quotes, reports, sending, and handover and operations for won work (D12). One screen per task (D8). Full list below |
| Admin pages | Admin | Desk, occasional | Web pages behind sign-in | Account, role admin | It changes how the business is set up: prices, people, working hours, company details, how email is sent |
| Customer quote page | Customer | At home on a phone, minutes, arriving from an email | Web page on a private link | One-off link | The customer reads the price and answers yes or no |
| Customer report page | Customer | Same | Web page on a private link | One-off link | The customer reads what was found and what is proposed. No measurements |
| Email to the customer | Customer | Inbox | Email | Email address on the job | It carries a link or confirms something that happened. Never the detail itself |
| Staff notification bell | Office, admin, surveyor | Inside the web platform | In-app list | Account | It tells a member of staff that something happened on a job and takes them to that job's one page |
| Printed work instruction | Operative | On site, on paper | Printed page | None: handed over by the office | Scope, materials and pay for the person doing the work. Never the customer's price or the company's margin |
| Contractor Foreman hand-off | Another system | After a job is won | Files downloaded by the office and uploaded by hand | None | It gets a won job into the system that runs the work, until the delivery module replaces it |
| Native app interface | The native app | Whenever the phone has signal | Routes the app talks to | Staff sign-in token | Only what the app needs. The phone never reads the database directly |
| Timed jobs | The server | On a clock | Scheduled routes | Shared secret | It does something because of the time, not because a person pressed something |

## What the office web app holds

Nothing the office can do today is removed by the target; only the duplicate screens for the same task go (D8). The owner asked for this to be stated outright (31 December 2026).

| Area | What the office does there |
| --- | --- |
| Jobs and booking | Take a call and create the job; book the survey (surveyor, time, fee or no fee); move or cancel a booking on the calendar; mark the survey fee paid; see what needs doing next on Today and the pipeline; put a job on hold or mark it lost |
| Costing and quantities | See the full costing for a survey (every line, quantity, labour, materials, markup); adjust a section's price or leave it out; travel, VAT and totals. Prices always match the workbooks |
| Quotes and reports | Work from the draft quote and draft report written on submit; edit the report's wording, photos and sections; preview both as the customer sees them; send once and resend on purpose; see that the customer opened and answered; chase or extend an unanswered quote |
| After the win | Mark the deposit paid; download the handover pack for Contractor Foreman; assign operatives with their pay and travel; see the materials to buy, with quantities; print the work instruction; mark as handed over |

## What goes, and why

| Surface today | Decision |
| --- | --- |
| Surveyor web wizard | Goes with the rebuild. Surveys happen in the app only (D2, D13) |
| Training pages | Go. "They go against the core ethos of why and how we build" (D5) |
| Customer payment page | Goes. Payments come back with the delivery module (D9) |

There is no public website, no customer account, no operative login, no text messaging and no push notifications.
