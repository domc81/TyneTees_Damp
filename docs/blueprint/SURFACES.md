# TyneTees_Damp — Surfaces

**Status:** AS-IS 2026-12-31

What exists today, read from the code at commit `d37cf56`. The belongs-here tests below are inferred from what each surface holds now; the product has never had written ones, and several jobs sit on more than one surface (see the findings report).

| Surface | Who uses it | Setting | Form | How they are known | Belongs-here test |
| --- | --- | --- | --- | --- | --- |
| Native surveyor app | Surveyor | On site, in a customer's home, one hand, 30 to 90 minutes a survey, often no signal | Phone app, Android and iPhone (`mobile/`, Expo) | Account, with fingerprint or face unlock | Inferred: it records a property during a visit and nothing else |
| Surveyor web wizard | Surveyor | Same as the app; kept as the fallback | Web page that installs to the home screen and works offline (`survey-system/src/app/survey/[projectId]/wizard/page.tsx`) | Account, role surveyor | Inferred: the same job as the app. It is read-only for any survey started in the app |
| Office web app | Office, admin | Desk, all day, many jobs open | Web pages behind sign-in: Today, pipeline, job page, review, survey pages, calendar (`survey-system/src/app/`) | Account, role office or admin | Inferred: anything that moves a job forward or sends something to a customer |
| Admin and settings pages | Admin; office can read some | Desk, occasional | Web pages under `/admin` and `/settings` | Account, role admin for changes | Inferred: anything that changes prices, people, company details or how email is sent |
| Training pages | Any staff | Desk, once | Static web articles under `/training` | Account, any role | Inferred: explains a screen. The guides describe the old screens |
| Customer quote page | Customer | At home on a phone, minutes, arriving from an email | Web page on a private link (`survey-system/src/app/q/[token]/page.tsx`) | One-off link | The customer reads the price and answers yes or no |
| Customer report page | Customer | Same | Web page on a private link (`survey-system/src/app/report/[reportId]/page.tsx`); also the staff preview | One-off link | The customer reads what was found |
| Customer payment page | Customer | Same | Web page on a private link (`survey-system/src/app/pay/[token]/page.tsx`) | One-off link | Tells the customer what is owed. It cannot take a payment, and nothing in the product sends its link |
| Email to the customer | Customer | Inbox | Twelve email templates through Resend (`survey-system/src/lib/email-templates.ts`) | Email address on the job | Carries a link or a confirmation; never the detail itself |
| Staff notification bell | Office, admin, surveyor | Inside the web app | In-app list, updated live (`survey-system/src/components/NotificationBell.tsx`) | Account | Tells staff something happened on a job |
| Printed work instruction | Operative | On site, on paper | Printed page from the operations screen (`survey-system/src/app/survey/[projectId]/operations/page.tsx`) | None: handed over by the office | Scope, materials and pay for the person doing the work; never customer prices |
| Contractor Foreman hand-off | Another system | After a job is won | Files downloaded by the office and uploaded by hand (`survey-system/src/app/survey/[projectId]/handover/page.tsx`) | None | Gets a won job into the system that runs the work |
| Native app interface | The native app | Whenever the phone has signal | Ten routes under `/api/mobile` | Staff sign-in token | Only what the app needs; the phone never reads the database directly |
| Timed jobs | The server | Three times a day | Three routes called by Coolify scheduled tasks | Shared secret | Does something on a clock: release unpaid bookings, remind about quotes, remind about tomorrow's survey |

There is no public website, no customer account, no operative login, no text messaging and no push notifications.
