# TyneTees_Damp — Look

**Status:** APPROVED 2027-01-01

The target look, drawn from the owner's choices on 1 January 2027 (D21 to D28). How the product looks today is recorded in this file at commit `babef16`. Nothing here is built.

Two looks, one theme (D6): the office web platform and the surveyor's app share colours, type, pictures and wording, and are laid out differently. The app does not copy the web (D25). Feel: clean, technical but simple, stylish (D7).

## Reference board

Canvas page "References: your picks" and Mobbin collection `09418eeb-73f0-4cc0-a7c9-ffcbf567dff2`. Twelve real shipped screens, one per kind of screen, picked by the owner (D22). Layout and feel only; nothing is copied.

| Row | Kind of screen | Pick | What is liked |
| --- | --- | --- | --- |
| 1 | Home: what needs doing today | Jobber (web) | Counts by stage across the top, then a to-do list and today's appointments |
| 2 | Pipeline | Bonsai | Roomy cards with a few labelled facts and a coloured line per stage |
| 3 | One job page | Apollo | Facts on the left, what is coming up and what happened on the right, actions top right |
| 4 | Calendar and booking | Wix | Booking as a centred window: customer, date, time, tell the customer, Book |
| 5 | Review and send | Stripe | Send options on the left, the document itself on the right, one send button |
| 6 | Settings | Outseta | Each setting on its own line: what it means on the left, the value on the right |
| 7 | Customer quote | PayPal | The document on the left, the total and one Accept button fixed on the right |
| 8 | Customer report | Obvious | Numbered sections with a contents list down the side |
| 9 | App: today's surveys | Jobber (iPhone) | A greeting, a picture of where today's visit is, then the visit as a card |
| 10 | App: capturing a room | Lime | Tap what is wrong as large chips, with a labelled picture and photos beneath |
| 11 | App: progress through the survey | Vestiaire Collective | Sections with green ticks, steps left, submit locked until done |
| 12 | App: check and submit | Turo | Parts grouped into cards with Edit beside each |

## Image set

The owner's decisions, in his words:

- Open or generated images: "we can use free open images or generated ones, for the platform and app that is fine. The rule I set was more for a public facing website for a bricks and mortar business as it is trust building." (D21)
- Atmosphere pictures on the web platform: "Yes" (D23).
- Property photo on job rows and the job page: "Yes but it means we will have to make the outside photo of the property a mandatory on the survey." (D24)
- The app: "We can use images to bring the app to life on certain areas that justify but not everywhere. It should not copy the web platform." (D25)
- Customer quote and report: no atmosphere photograph. "B had images and I felt it detracted from the actual documents and I preferred the simplicity of that. It also allows the images of the report to do their job visually" (D34).
- Kind of picture: "I like a mix of the G1 and G2 and think both styles could earn their place in the correct section or area" (D27).

Where each kind goes:

| Kind | What it is | Where it appears |
| --- | --- | --- |
| Property photo | The surveyor's own front-of-property photograph, required on every survey (D24) | Job cards on Today and the pipeline, the job page, Review and send, the customer quote and report |
| Terrace photograph (G1 style) | A generated photograph of a red-brick north-east terrace in morning light, under a navy wash | Behind the greeting on the web Today screen and the app Today screen, and sign-in. Not on the customer's quote or report (D34): those stay plain so the document and the survey photos do the work |
| Line drawing (G2 style) | A generated surveyor's line drawing, pale lines on navy | A job that has no front photo yet, empty screens, and the working pages that are about measuring and pricing (costing, price book, work instruction) |
| Survey photos and drawn plans | Real photographs and plans from the survey | The report, the job page, the app |

Image treatment: every atmosphere picture is cool in the shadows and warm in the brick, with no people, no cars and no readable text. A navy wash (`ink`, 90% falling to 0%) runs from the side the words sit on, so text is always on navy. Line drawings are pale blue-white lines on `ink`, flat, with no text or numbers.

Sources of the images used so far:

| Image | Source |
| --- | --- |
| G1 terrace photograph | Generated with Higgsfield (model nano_banana_3), job `6629e214-e5d9-4938-b3b9-58f0a4c480a3`, 1 January 2027. Prompt: a quiet street of red-brick Victorian terraced houses in the north east of England on a clear early morning, no people, no cars, no text, cool navy shadows |
| G2 line drawing | Generated with Higgsfield (model nano_banana_3), job `ccb97efd-a757-407a-875c-2d2273a2807e`, 1 January 2027. Prompt: technical architectural line illustration of a row of Victorian terraced houses in elevation, fine white and pale blue lines on deep navy, no text, no people |
| Stand-in property photos in the mock-ups | Pexels library, free licence: photos 11935240 (Boys in Bristol Photography), 3639507 (Lina Kivaka), 39725712 (Ben Prater), 5389185 (John Nail). Mock-ups only; the product shows the surveyor's real photo |
| Stand-in survey photos in the report mock-up (damp wall, meter reading, window mould, outside wall) | Generated with Higgsfield (model nano_banana_3), 1 January 2027, jobs `672d8449-cce1-45e2-83b0-411f957a773c`, `2aee4e4e-209d-4c85-91c5-5177a82e4c90`, `f71446ea-f1eb-42e8-904d-99e27171ea01`, `643e6f35-fcc6-48d5-8ce0-6cf8eaa54c8c`. Mock-ups only; the product shows the surveyor's real photos |
| Company logo (bridge mark) | Uploaded by the company; unchanged |

Not used: the G3 brick close-up and the Pexels band photograph shown in the comparison.

## Tokens

`tokens.json`. One set for web and app. Rules:

- `action` (blue) is only for things that can be pressed. `brick` is only for small labels: the stage name and times. It is never a button.
- Text on a photograph always sits on the navy wash, in white.
- Traffic-light and status colours keep their present meanings and are carried over unchanged when the screens that use them are drawn.

## Components

None of these is built; the third column is where each will live.

| Component | Purpose | Variants | Where it lives in code |
| --- | --- | --- | --- |
| Photo header | Greeting or title over a picture with the navy wash | web band; app top | to be built |
| Job card | One job: picture, stage, address, who and what, why it needs you, one action | with photo; with line drawing (no photo yet) | to be built |
| Stage counts | How many jobs sit at each stage | one card of six | to be built |
| Side panel | A short list that must stay in view beside the main column | one | to be built |
| Primary button | The one action | web; app (taller) | to be built |
| Side menu | Moving between Today, Pipeline, Calendar, Settings | one, navy | to be built |
| Next survey card | The app's next survey, office note and Start survey | one | to be built |
| Tab bar | The app's three tabs | one | to be built |

More are added as each kind of screen is drawn.

## Patterns

| Pattern | Used by forms | Approved direction | Mock-up |
| --- | --- | --- | --- |
| Task list (home) | W01 Today, H01 My surveys | C, Brick and daylight, with surveys in a side column (D28) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-DirWebC |
| Today card (app) | M01 Today | C, Brick and daylight (D28) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-DirAppC |
| Board | W03 Pipeline | Columns of photo cards, one per stage (D30) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PipeA |
| Record page | W04 Job page, H02, W12, W14 | Plain header, next action in a card on top, three columns with the photo in the details card (D30, D31) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-JobC |
| Calendar and booking | W15, O03, O04 | Week by surveyor; booking window shows every free slot at once (D32). O04 not yet drawn | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-CalB |
| Document review | W05 Review and send, W09, W11 | Checks and Send across the top, quote and report side by side (D32). W09 and W11 drawn 1 January 2027 (owner picked costing A and report editor B, D51) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-RevB |
| Settings form | W17, W18, W22, W23, W27, W28 | One long page, a setting per line, the effect of changes in a side panel (D33). Only W18 drawn | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-PbA |
| Small window | O02, O06, O07, O08, O05, O09, O10, O13 | not yet drawn | none |
| Sign-in | W34, W35, W36, app sign-in | not yet drawn | none |
| Customer document | W38, O14, W40, H03, emails, P01 | Plain navy bar, no atmosphere photograph; quote with total and Accept fixed on the right; report with contents down the side, that survey's front photo on top and survey photos in the sections (D33 to D35). O14, emails, P01 not yet drawn | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-ReportA |
| App survey screens | M02 to M11 | Plain header, no picture; survey home with the next stage as a card; room on one screen with a full-screen plan; check and submit as parts with Edit (D37, D38). M03, M04a to M04e, M05, M05a, M06, M08 drawn; floor area is worked out, never typed (D41); room shape is chosen before plan features are added (D42) | https://claude.ai/artifact/7qbX3Au9QPxzePFgiuGoDf#artboard-HomeC1 |
| Empty, loading and error states | Every screen | not yet drawn | none |

## Voice

- The pipeline object is a "job". Stage names are New, Awaiting payment, Booked, Surveyed, Sent, Won, Handed over, On hold, Lost, and nothing else.
- A button says what it does in one to three words, verb first: Review and send, Mark paid, Book survey, Start survey.
- Every job on Today says in one plain sentence why it needs someone.
- No "deposit": payment is first, second and final stage (J5).
- The customer never sees measurements or internal prices per line; moisture is shown as % WME.
- Errors say what happened and what to do next, in the user's words, with no codes.
- Times are 24-hour; dates are written out (Friday 1 January).
