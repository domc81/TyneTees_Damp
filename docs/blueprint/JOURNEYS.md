# TyneTees_Damp — Journeys

**Status:** APPROVED 2026-12-31

The target journeys, approved by the owner on 31 December 2026 (D16 to D20). They come from the approved BRIEF and SURFACES and his decisions D1 to D15. Each task is done in one place (D8). Five steps that differ from today were put to him as proposals P1 to P5; he accepted all five, and they are listed at the end. The as-is journeys, with their detours, are in git at commit `babef16`.

Three rules hold in every journey: the job's stage moves only as a result of the step shown, never by a separate edit; Today is a list of what needs doing, and each of its buttons opens the job page at that action; nothing reaches a customer unless a step says so.

## J1 Take a call and book a survey

**User:** Office  **Goal:** get a new customer's survey into a surveyor's diary  **Starts when:** a customer phones or emails

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Presses "New job" on Today | Opens a new job page | no |
| 2 | Office web app | Types the customer, site and problem; picks an existing customer if there is one | Creates the job at stage New | no |
| 3 | Office web app | Presses "Book survey" on the job page; picks the surveyor, the time, and fee or no fee | Creates the survey and the booking. With a fee: the slot is held and the job is Awaiting payment. Without: the job is Booked | Survey booked email to the customer straight away (P1). It never states a fee (D50) |
| 4 | Outside the product | Tells the customer about any fee, the amount and when it is due, and takes it through the company's own payment system. No platform email or page does this, and none is to be added (D50) | Nothing | n/a |
| 5 | Office web app | Presses "Mark paid" on the job page | Booking confirmed, job Booked | Payment received, survey confirmed email to the customer (D49) |
| 6 | Email to the customer | Nothing: the day before the survey the product acts on its own | Sends a reminder of the time and the surveyor | Survey reminder email to the customer (D19) |

## J2 Survey a property in the app

**User:** Surveyor  **Goal:** record the property once and hand it to the office  **Starts when:** the surveyor arrives at the property

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Native surveyor app | Opens the app; unlocks | Shows Today with the next survey; the surveys for up to the next 7 days are already on the phone (D53) | no |
| 2 | Native surveyor app | Taps "Start survey" | Opens the survey home: five stages with progress | no |
| 3 | Native surveyor app | Property: taps property type, construction, era; takes the front photo, which is required (D24) | Saves on the phone at every change; the survey cannot be submitted without the front photo | no |
| 4 | Native surveyor app | Outside: taps defects, photographs them, sets the traffic light, may talk it through | Offers what it heard as suggestions to accept or dismiss | Audio to the speech service; text to the AI |
| 5 | Native surveyor app | Rooms: adds a room, enters length, width and height. Once the rooms of a floor are in, places them where they sit beside each other (new, D56) | Draws each room's plan with four walls, and a map of each floor from where the rooms were placed | no |
| 6 | Native surveyor app | Room: taps affected walls, adds meter readings, records findings, takes photos | May read a meter photo and ask the surveyor to confirm the number | Photo to the AI, if used |
| 7 | Native surveyor app | Works: switches on each treatment for the room | Fills in what it can work out; suggests the rest, which counts only once accepted | no |
| 8 | Native surveyor app | Whole property: property-wide works, travel. May fill in the access, health and safety and additional information for the installers; it is never required (D59, D76) | Saves | no |
| 9 | Native surveyor app | Check and submit | Lists the works that will be quoted (no prices) and anything missing, with a link to it; submit is blocked until clear (D14) | no |
| 10 | Native surveyor app | Submits | Sends when there is signal. Job moves to Surveyed, the booking is marked completed, the office is told by the bell, and a draft quote and report are written | Text to the AI writer. Nothing to the customer |

Unchanged from today, except that submitting also closes the booking.

## J3 Look back at a survey

**User:** Surveyor  **Goal:** check what they recorded, or what the customer was sent  **Starts when:** the surveyor signs in on the web

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Surveyor web home | Signs in | Shows My surveys: their own surveys, newest first, each with its stage | no |
| 2 | Surveyor web home | Opens a survey | Shows what they recorded, read-only: property, outside, rooms, plans, readings, photos, works | no |
| 3 | Surveyor web home | Opens its report | Shows the report as the customer sees it, once it has been sent | no |

New (D3, D10). Nothing can be changed here and no quote, price, cost or margin is shown.

## J4 Review and send the quote and report

**User:** Office  **Goal:** send the customer the right quote and report, once  **Starts when:** a survey is submitted and the drafts are ready

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Presses "Review and send" on Today or the job page. It is the only way in: the draft quotation and draft report listed on the job page do nothing when clicked (D51) | Shows the draft quote beside the draft report, and anything missing | no |
| 2 | Office web app | Adjusts a section price or leaves a section out, if needed | Rewrites the draft quote | no |
| 3 | Office web app | Opens the full costing, if more is needed, and returns. Where the surveyor asked for an asbestos test, sets its price for this job (D51) | Shows every line, quantity, labour, materials and markup. It has no send button | no |
| 4 | Office web app | Opens the report editor, if more is needed, and returns | Edits wording, photos and sections. It has no send button | no |
| 5 | Office web app | Presses "Send to customer" | Publishes the report, marks both sent, moves the job to Sent; refuses a second send unless RESEND is typed; refuses to send while an asbestos test has no price (D53) | One email to the customer with both links and the quote PDF |

## J5 Customer reads the report and answers the quote

**User:** Customer  **Goal:** understand what is wrong and what it costs, and say yes or no  **Starts when:** the email arrives

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Email to the customer | Opens the email, taps the report link | n/a | n/a |
| 2 | Customer report page | Reads the report | Records the view; tells staff by the bell | no |
| 3 | Customer quote page | Opens the quote, reads the price and the payment stages, may download the PDF | Records the view; tells staff by the bell | no |
| 4 | Customer quote page | Presses "Accept quotation" and signs; or declines with a reason | Records the answer and refuses a second one. Accept: job moves to Won. Decline: job moves to Lost | Confirmation email to the customer; staff told by the bell |

The quote shows payment stages (30%, then 50% of the remainder, then the final 50%) and never the word "deposit": the client's review point 16, decided July 2026.

## J6 Chase an unanswered quote

**User:** Office  **Goal:** get an answer  **Starts when:** a sent quote has had no answer for some days, or has passed its date

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Sees the job on Today | Shows "Send reminder" (not opened, 3 days after sending), "Call customer" (opened, 5 days with no answer), or "Extend quote" (5 days or fewer before the quote's date, and after the date has passed, D63) | no |
| 2 | Office web app | Presses Send reminder, on Today or on the job page | Sends one reminder a day at most; the job page's button is Call customer for the rest of the day and the history gains a line | Reminder email to the customer |
| 3 | Office web app | Presses Extend quote, on Today or on the job page of a quote that has run out (D63) | Moves the quote's date on by its full validity period, counted from today; the customer's link works again; the history gains a line; nothing is sent | no |

Automatic reminders stay off until the owner switches them on.

## J7 Win the job and hand it over

**User:** Office  **Goal:** get a won job to the people who do the work  **Starts when:** the customer accepts

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Outside the product | Takes the deposit in Contractor Foreman | Nothing | n/a |
| 2 | Office web app | Presses "Mark deposit paid" on the job page | Records it; the job moves to Won; asks for the Contractor Foreman reference, which can be skipped and added later from the job page (D72) | no |
| 3 | Office web app | Presses "Open Operations" on the job page, whose next step at Won reads "Review Operations" (D77), reads the access, health and safety and additional information the surveyor recorded, reads or adds the site notes for the installers, assigns sections to operatives, may print the work instruction, then presses "Approve Operations" (D77) | Works out pay, travel and the materials to buy, with quantities; puts the site notes, and the access, health and safety and additional information, on the work instruction and in the handover pack (D18, D59). Operations can be changed until the job is handed over (D75). Approving returns to the job page, whose next step is now the handover pack; from then the work instruction can be viewed and printed from the job page at any time (D77) | Paper to the operative |
| 4 | Office web app | Opens the handover pack and presses Download all, or downloads single files | Gives one zip file holding the customer file, the estimate file, the photos, the summary and the access, health and safety and additional information (D74); the quote and the report are links | no |
| 5 | Contractor Foreman hand-off | Uploads each file to Contractor Foreman by hand and ticks each one "Added to Contractor Foreman" | Keeps the ticks | Files leave by hand |
| 6 | Office web app | Presses "Mark as handed over" | Job moves to Handed over; Operations locks (D75) | no |
| 7 | Office web app | If something must change afterwards: presses Unlock on Operations and confirms the warning | Warns that the handover pack must be made again and the latest files uploaded to Contractor Foreman, above all the estimate; then opens Operations for changes and shows a notice on the handover pack (D75) | no |

The word is "deposit" throughout (D71).

## J8 Change a price

**User:** Admin  **Goal:** keep prices right without a developer  **Starts when:** a supplier price or a rate changes

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Admin pages | Opens Admin, then Price book | Shows every rate, material and priced line that can be changed, in one place | no |
| 2 | Admin pages | Changes a value | Shows the effect on five example jobs before saving | no |
| 3 | Admin pages | Saves, confirming the list of changes | Writes the change; the database logs who changed what | no |

The Price book becomes the only price screen, so it must reach everything the three older screens can change today (adding a material, a priced line's settings).

## J9 Add a person and set their working hours

**User:** Admin  **Goal:** give a new member of staff access  **Starts when:** someone joins

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Admin pages | Team: adds the person, their email and their role | Creates the account | An email to the person with a link to set their own password (P2) |
| 2 | Admin pages | Availability: sets a surveyor's weekly hours and absences | Booking slots follow these hours | no |
| 3 | Office web app, Surveyor web home or Native surveyor app | The new person sets a password and signs in | Takes them to their own home: Today for office and admin, My surveys for a surveyor | no |

## J10 Put a job on hold or mark it lost

**User:** Office  **Goal:** take a job off the normal path, with the reason  **Starts when:** the customer asks to wait, or goes elsewhere

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Presses "Put on hold" or "Mark lost" on the job page | Asks for a reason | no |
| 2 | Office web app | Confirms | Moves the job; for on hold, may tell the customer | On-hold email to the customer, if chosen |

The pipeline board shows jobs by stage and opens them, but a job is no longer moved by dragging (P3). A job is not moved to a stage by hand at all (D66): each stage follows from what was done (booked, paid, surveyed, sent, accepted). The two moves a person makes are the ones in this journey, on hold and lost.

## J11 Move or cancel a booking

**User:** Office  **Goal:** change a survey's time or free the slot  **Starts when:** the customer or the surveyor cannot make it

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app | Opens the calendar and the booking | Shows the booking with the customer, address and notes | no |
| 2 | Office web app | Picks a new time, or cancels with a reason | Moves or releases the slot; a cancelled booking returns the job to New | Booking changed or cancelled email to the customer |

On the booking the office can also mark a no-show. Marking a booking completed by hand goes: the product sets it when the survey is submitted. Confirming a provisional booking without a payment goes: it is confirmed by Mark fee paid (D66).

When an unpaid survey fee runs out, the product releases the slot itself, returns the job to New, and tells the office by the bell and on Today (P4).

## J12 Set up the business

**User:** Admin  **Goal:** make the documents and emails the company's own  **Starts when:** first use, or a detail changes

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Admin pages | Opens Admin, then Company | Shows logo, contact details, addresses and document wording | no |
| 2 | Admin pages | Opens Admin, then Email and notifications | Shows how email is sent and which events notify staff | no |
| 3 | Admin pages | Saves | Customer documents and emails use the new details from then on | no |

## J13 Get back in after forgetting a password

**User:** Any member of staff  **Goal:** sign in again without asking anyone  **Starts when:** they cannot remember their password

| Step | Surface | What the user does | What the product does | Leaves the product? |
| --- | --- | --- | --- | --- |
| 1 | Office web app, Surveyor web home or Native surveyor app | Presses "Forgot password" and gives their email | Says an email is on its way | A reset email (P5) |
| 2 | Email | Opens the link and sets a new password | Signs them in | no |

## Proposals the owner accepted (31 December 2026)

| # | Journey | Proposal | Today |
| --- | --- | --- | --- |
| P1 | J1 step 3 | Email the customer as soon as a survey is booked | Nothing is sent until the fee is marked paid; a free survey sends nothing |
| P2 | J9 step 1 | A new person gets an email to set their own password | A temporary password is shown on the admin's screen |
| P3 | J10 | Jobs are moved from the job page only; the board no longer drags | Any stage can be dragged to any stage, unchecked |
| P4 | J11 | When an unpaid fee runs out, the office is told | Nobody is told |
| P5 | J13 | Forgotten passwords can be reset by email | The reset email is never sent |

## Not carried over

The web wizard journey (D2, D13). Anything on the customer payment page (D9). The second and third ways of doing each task (D8).
