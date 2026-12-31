# TyneTees_Damp — Journeys

**Status:** AS-IS 2026-12-31

The journeys the product supports today, read from the code at commit `d37cf56`. Each is written as it actually runs, including the detours. Nothing here is a target.

## J1 Take a call and book a survey

**User:** Office  **Goal:** get a new customer's survey into a surveyor's diary  **Starts when:** a customer phones or emails

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Presses "New job" on Today, the pipeline, the dashboard or the surveys list | Opens the pipeline page with the job drawer in create mode | no |
| 2 | Office web app | Types the customer, site and problem; picks an existing customer if there is one | Creates the job at stage New | no |
| 3 | Office web app | Presses "Book survey" (Today, job page or drawer) | Opens the drawer's four-step Convert and Book: review, surveyor, time, confirm | no |
| 4 | Office web app | Confirms, with or without a survey fee | Creates the survey and a booking. With a fee: booking is provisional, a payment record is pending, job is Awaiting payment. Without: booking is scheduled, job is Booked | No email to the customer was found at this step |
| 5 | Outside the product | Takes the survey fee through the company's own payment system | Nothing | n/a |
| 6 | Office web app | Presses "Mark paid" (Today, job page, calendar or drawer) | Payment paid, booking scheduled, job Booked | Booking confirmed email to the customer |

**Ends when:** the booking is scheduled and the job is Booked  **Can go wrong:** the fee is not paid in time: a timed job cancels the booking and puts the job back to New, telling the surveyor in the app but not the customer or the office. No free slot: the office sets availability on a separate admin page. The surveyor is not told by email, only by the bell.

## J2 Survey a property in the app

**User:** Surveyor  **Goal:** record the property once and hand it to the office  **Starts when:** the surveyor arrives on site

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Native surveyor app | Opens the app; unlocks | Shows Today with the next survey; today's and tomorrow's surveys are already on the phone | no |
| 2 | Native surveyor app | Taps "Start survey" | Opens the survey home: five stages with progress | no |
| 3 | Native surveyor app | Property: taps property type, construction, era; takes the front photo | Saves on the phone at every change | no |
| 4 | Native surveyor app | Outside: taps defects, photographs them, sets the traffic light, may talk it through | Offers what it heard as suggestions to accept or dismiss | Audio to the speech service; text to the AI |
| 5 | Native surveyor app | Rooms: adds a room, enters length, width and height | Draws the plan with four walls | no |
| 6 | Native surveyor app | Room: taps affected walls, adds meter readings, records findings, takes photos | May read a meter photo and ask the surveyor to confirm the number | Photo to the AI, if used |
| 7 | Native surveyor app | Works: switches on each treatment for the room | Fills in what it can work out; suggests the rest, which counts only once accepted | no |
| 8 | Native surveyor app | Whole property: property-wide works, travel | Saves | no |
| 9 | Native surveyor app | Check and submit | Lists anything missing with a link to it; submit is blocked until clear | no |
| 10 | Native surveyor app | Submits | Sends when there is signal. Job moves to Surveyed, the office is told by the bell, and a draft quote and report are written | Text to the AI writer. Nothing to the customer |

**Ends when:** the app shows "Sent to the office"  **Can go wrong:** no signal: everything waits on the phone and sends later. The AI or speech service is down: "carry on by hand". The server rejects the submit: the app returns to Check with the reason.

## J3 Survey a property in the web wizard (fallback)

**User:** Surveyor  **Goal:** the same as J2  **Starts when:** the app is not available

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Surveyor web wizard | Opens Surveys, then the survey, then "Start survey" | Opens the five-step wizard | no |
| 2 | Surveyor web wizard | Site details, outside, rooms, additional works, review | Saves to the device and syncs. Steps 3 and 4 accept anything; review has no checks | Audio to the speech service; text to the AI for "Polish" |
| 3 | Surveyor web wizard | Presses "Complete survey" | Job moves to Surveyed; draft quote and report are written; the surveyor is offered a link to the costing page | Text to the AI writer |

**Ends when:** the survey is marked complete  **Can go wrong:** a survey started in the app opens read-only here. Offline, only surveys already downloaded can be opened.

## J4 Review and send the quote and report

**User:** Office  **Goal:** get the right price and report to the customer, once  **Starts when:** Today shows a job as ready to send

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Presses "Review and send" on Today or the job page | Shows the draft quote beside the draft report, and anything missing | no |
| 2 | Office web app | Adjusts a section price or leaves a section out, if needed | Rewrites the draft quote | no |
| 3 | Office web app | May open the full costing page or the report editor to change more | Older, separate pages; each has its own send button | no |
| 4 | Office web app | Presses "Send to customer" | Publishes the report, marks both sent, moves the job to Sent; refuses a second send unless RESEND is typed | One email to the customer with both links and the quote PDF |

**Ends when:** the job is Sent  **Can go wrong:** something is missing: sending is blocked with the reason. The email fails: the send is released so it can be tried again. The same documents can also be sent, one at a time, from the quotation page and the report editor, or together from the job drawer.

## J5 Customer reads the report and answers the quote

**User:** Customer  **Goal:** understand the problem and the price, and decide  **Starts when:** the email arrives

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Email to the customer | Opens the email, taps the report link | n/a | n/a |
| 2 | Customer report page | Reads the report | Records the view; tells staff by the bell | no |
| 3 | Customer quote page | Opens the quote, reads the price, may download the PDF | Records the view; tells staff by the bell | no |
| 4 | Customer quote page | Presses "Accept quotation", signs by typing or drawing; or declines with a reason | Records the answer and refuses a second one. On accept: creates a deposit record and moves the job to Won if it was at Sent. On decline: moves it to Lost | Confirmation email to the customer |

**Ends when:** the quote is accepted or declined  **Can go wrong:** the link is wrong or the report is unpublished: one "invalid" page for every case. The quote has expired: the page says so and the office must extend it. The job was not at Sent when the customer accepted: the quote is accepted but the job does not move (two live jobs are in this state).

## J6 Chase an unanswered quote

**User:** Office  **Goal:** get an answer  **Starts when:** a sent quote has had no answer for three days

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Sees the job on Today | Shows "Send reminder", or "Extend quote" if it has expired | no |
| 2 | Office web app | Presses it | Sends one reminder a day at most; or moves the expiry date | Reminder email to the customer |

**Ends when:** the customer answers or the office marks the job lost  **Can go wrong:** the automatic daily reminders are built but switched off, so today every reminder is manual.

## J7 Win the job and hand it over

**User:** Office  **Goal:** get a won job to the people who do the work  **Starts when:** the customer accepts

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Outside the product | Takes the deposit in Contractor Foreman | Nothing | n/a |
| 2 | Office web app | Presses "Mark deposit paid" | Stamps the won date; asks for the Contractor Foreman reference (can be skipped) | no |
| 3 | Office web app | Opens the handover pack | Offers the customer file, the estimate file, the photos, the summary, the quote and the report | no |
| 4 | Contractor Foreman hand-off | Downloads the files and uploads them to Contractor Foreman by hand | Nothing | Files leave by hand |
| 5 | Office web app | Opens Operations, assigns sections to operatives, prints the work instruction | Works out pay, travel and the materials to buy | Paper to the operative |
| 6 | Office web app | Presses "Mark as handed over" | Job moves to Handed over | no |

**Ends when:** the job is Handed over  **Can go wrong:** purchase quantities exist for damp jobs only; other types show measurements. The deposit wording and amounts do not match the staged payments the business wants (open since July).

## J8 Change a price

**User:** Admin  **Goal:** keep prices current without a developer  **Starts when:** a supplier price or the labour rate changes

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Admin and settings pages | Opens Admin, then Price book | Shows rates and materials on one page | no |
| 2 | Admin and settings pages | Changes a value | Shows the effect on five example jobs before saving | no |
| 3 | Admin and settings pages | Saves, confirming the list of changes | Writes the change; the database logs who changed what | no |

**Ends when:** the new price is saved  **Can go wrong:** the same values can also be changed on three older pages under "Advanced" (all rates, all materials, costing templates), each with its own save.

## J9 Add a person and set their working hours

**User:** Admin  **Goal:** a new surveyor can sign in and be booked  **Starts when:** someone joins

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Admin and settings pages | Team: adds the person and their role | Creates the account and shows a temporary password on screen | No email; the admin passes the password on by hand |
| 2 | Admin and settings pages | Availability: sets weekly hours and absences | Booking slots follow these hours | no |
| 3 | Office web app or native app | The new person signs in | Forces a password change on the web | no |

**Ends when:** the person can be booked  **Can go wrong:** a forgotten password cannot be reset by the person: the reset email is never sent, so the developer resets it by hand.

## J10 Put a job on hold or mark it lost

**User:** Office  **Goal:** stop chasing a job that has stalled  **Starts when:** the customer asks to wait or goes quiet

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Drags the card on the pipeline, or changes the stage in the drawer | Asks for a reason | no |
| 2 | Office web app | Confirms | Moves the job; for on hold, may tell the customer | On-hold email to the customer, if chosen |

**Ends when:** the job is On hold or Lost  **Can go wrong:** nothing stops the on-hold email being sent twice.
