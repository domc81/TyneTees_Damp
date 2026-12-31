# TyneTees_Damp — Screens

**Status:** AS-IS 2026-12-31

Every screen that exists at commit `d37cf56`: 40 web pages, 11 native app screens (one of them holding five stages), 14 overlays that carry a whole job, and the 5 steps of the web wizard. This list is evidence of what is there. It is not the list of screens to design: the target list will come from the target journeys.

No screen has an owner-approved mock-up, so the Mock-up column reads "none" throughout. Captures of the screens built in December are in `/home/dominic/app-dc81/logs/ttdp-mobile/`; the older screens have only the training screenshots in `survey-system/public/images/training/`. Journey steps refer to `JOURNEYS.md` (J1 to J10). "none" in that column means no journey step needs the screen today.

## Office web app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W01 | Today `/` (office and admin) | Office web app | Lists the jobs that need something, with one button each | One per card: Book survey, Mark paid, Review and send, Send reminder, Extend quote, Open handover | J1: 1, 3, 6; J4: 1; J6: 1, 2; J7: 2 | Task list | none | AS-IS |
| W01s | Dashboard `/` (surveyor) | Office web app | Shows a surveyor counts and recent surveys | None | none (surveyors work in the app) | Dashboard | none | AS-IS |
| W02 | Overview `/overview` | Office web app | The old home page: pipeline counts, recent projects, activity | New job | none | Dashboard | none | AS-IS |
| W03 | Pipeline `/enquiries` | Office web app | Board of jobs by stage, moved by dragging; hosts the job drawer | New job | J1: 1; J10: 1, 2 | Board | none | AS-IS |
| W04 | Job page `/jobs/[id]` | Office web app | One job from first call to handover, with its one next action | One per stage | J1: 3, 6; J4: 1; J6: 2; J7: 2, 3 | Record page | none | AS-IS |
| W05 | Review and send `/jobs/[id]/review` | Office web app | Shows the draft quote and report side by side and sends both | Send to customer | J4: 1, 2, 4 | Document review | none | AS-IS |
| W06 | Surveys `/surveys` (headed "Projects") | Office web app; Surveyor web wizard | Searchable list of surveys; for surveyors also the offline list | New job (office only) | J3: 1 | List | none | AS-IS |
| W07 | Survey hub `/surveys/[surveyId]` | Office web app; Surveyor web wizard | One survey's details, its booking, and links to every survey page | Two at once: Confirm booking, Start survey | J3: 1 | Hub | none | AS-IS |
| W09 | Costing `/survey/[projectId]/costing` | Office web app | Prices a survey, adjusts sections, creates a quote | Generate quotation | J4: 3 | Editor | none | AS-IS |
| W10 | Quotation `/survey/[projectId]/quotation/[quotationId]` | Office web app | Shows one stored quote; sends it; edits its notes | Two at once: Send to customer, Save changes | J4: 3 | Document editor | none | AS-IS |
| W11 | Report editor `/survey/[projectId]/report` | Office web app | Builds, edits, publishes and sends the report | Several at once: status button, Send to customer, Publish (twice), Save | J4: 3 | Document editor | none | AS-IS |
| W12 | Handover `/survey/[projectId]/handover` | Office web app | Downloads the pack for Contractor Foreman and closes the job | Mark as handed over | J7: 3, 4, 6 | Download list | none | AS-IS |
| W13 | Installer info `/survey/[projectId]/installer-info` | Office web app; Surveyor web wizard | Site notes for the installation team | Mark as complete | none | Form | none | AS-IS |
| W14 | Operations `/survey/[projectId]/operations` | Office web app | Operative pay, assignments, materials to buy, work instruction | Print work instruction | J7: 5 | Record page | none | AS-IS |
| W15 | Calendar `/calendar` | Office web app | Diary of bookings by surveyor. Cannot create a booking | None on the page | J1: 6 | Calendar | none | AS-IS |
| W16 | Materials `/materials` | Office web app | Read-only list of materials and their cost, shown to every role | None | none | List | none | AS-IS |
| W24 | Workload `/admin/workload` | Office web app | Table of each surveyor's workload | None | none | Table | none | AS-IS |
| O01 | Job drawer, view | Office web app | A whole job in a side panel: contact edits, activity, linked records, its own next action | About a dozen, by tab | J1: 3, 6; J4: 4; J10: 1 | Drawer | none | AS-IS |
| O02 | Job drawer, new job | Office web app | Creates a job | Create job | J1: 2 | Drawer form | none | AS-IS |
| O03 | Job drawer, Convert and Book | Office web app | Four steps: review, surveyor, time, confirm | Continue, then Confirm | J1: 3, 4 | Stepped form | none | AS-IS |
| O04 | Booking detail | Office web app | One booking: contact, directions, notes, status changes | Confirm booking, Confirm payment or Confirm reschedule | J1: 6 | Modal | none | AS-IS |
| O05 | Job search | Office web app | Finds a job by name, postcode or number | Open result | J4: 1 | Search palette | none | AS-IS |
| O06 | Mark paid | Office web app | Records how a payment was made | Mark paid | J1: 6; J7: 2 | Modal | none | AS-IS |
| O07 | On hold, lost, move job | Office web app | Asks for the reason when a job leaves the normal path | Confirm | J10: 1, 2 | Modal | none | AS-IS |
| O08 | Contractor Foreman reference | Office web app | Asks for the reference when a job is won | Save (or Skip) | J7: 2 | Modal | none | AS-IS |
| O09 | Notification bell | Staff notification bell | Lists what has happened; opens the survey page concerned | Open item | J2: 10; J5: 2, 3 | Dropdown list | none | AS-IS |

## Surveyor web wizard

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W08 | Wizard shell `/survey/[projectId]/wizard` | Surveyor web wizard | Holds the five steps, saves and submits | Next, then Complete survey | J3: 1, 2, 3 | Wizard | none | AS-IS |
| S1 | Site details | Surveyor web wizard | Property photo, inspection and property details | None of its own | J3: 2 | Wizard step | none | AS-IS |
| S2 | External inspection | Surveyor web wizard | Outside defects with photos and voice notes | None of its own | J3: 2 | Wizard step | none | AS-IS |
| S3 | Room inspection | Surveyor web wizard | Rooms, issues and every costing quantity for each | Add room | J3: 2 | Wizard step | none | AS-IS |
| S4 | Additional works | Surveyor web wizard | Whole-property items in one card | None of its own | J3: 2 | Wizard step | none | AS-IS |
| S5 | Review | Surveyor web wizard | Read-back, plus three inputs found only here | None of its own | J3: 2 | Wizard step | none | AS-IS |

## Native surveyor app

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M01 | Today | Native surveyor app | Today's surveys, next one first | Start survey | J2: 1, 2 | Today card | none | AS-IS |
| M02 | All surveys | Native surveyor app | Every survey assigned to me | Open a survey | J2: 1 | List | none | AS-IS |
| M03 | Survey home | Native surveyor app | The five stages and how far along each is | Start or continue the next stage | J2: 2 | Checklist | none | AS-IS |
| M04a | Property | Native surveyor app | Property facts and the front photo | Next: Outside | J2: 3 | Stage form | none | AS-IS |
| M04b | Outside | Native surveyor app | Outside defects, photos, urgency | Next: Rooms | J2: 4 | Stage form | none | AS-IS |
| M04c | Rooms | Native surveyor app | The list of rooms | Add a room, or Next | J2: 5 | List | none | AS-IS |
| M05 | Room | Native surveyor app | One room: size, plan, affected walls, readings, findings, photos | Next: Works | J2: 5, 6 | Plan and form | none | AS-IS |
| M06 | Works | Native surveyor app | The treatments for one room | Done with this room | J2: 7 | Switch cards | none | AS-IS |
| M04d | Whole property | Native surveyor app | Property-wide works and travel | Next: Check and submit | J2: 8 | Switch cards | none | AS-IS |
| M04e | Check and submit | Native surveyor app | What will be quoted and what is missing | Submit survey | J2: 9, 10 | Check list | none | AS-IS |
| M07 | Photo | Native surveyor app | One photo: draw on it, caption it, choose who sees it | Draw on this photo | J2: 4, 6 | Photo viewer | none | AS-IS |
| M08 | Sent | Native surveyor app | What was sent to the office | Back to today | J2: 10 | Confirmation | none | AS-IS |
| M09 | Account | Native surveyor app | Profile, sync state, unlock setting, sign out | Sign out | none | Settings sheet | none | AS-IS |
| M10 | Sign in | Native surveyor app | Email and password | Sign in | J9: 3 | Sign-in | none | AS-IS |
| M11 | Lock | Native surveyor app | Fingerprint or face unlock | Unlock | J2: 1 | Lock | none | AS-IS |

## Admin and settings pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W17 | Admin `/admin` | Admin and settings pages | Menu of admin pages, Price book first | None (links) | J8: 1; J9: 1 | Menu | none | AS-IS |
| W18 | Price book `/admin/prices` | Admin and settings pages | Rates and material prices on one page, with the effect on five example jobs | Save | J8: 1, 2, 3 | Settings form | none | AS-IS |
| W19 | All rates `/admin/rates` | Admin and settings pages | Every rate, in six groups | Save changes | none (same job as W18) | Settings form | none | AS-IS |
| W20 | All materials `/admin/materials` | Admin and settings pages | Add, edit and switch off materials | Add material | none (overlaps W18) | Table with modal | none | AS-IS |
| W21 | Costing templates `/admin/costing` | Admin and settings pages | The 220 priced lines and each section's default adjustment | Save changes | none | Table editor | none | AS-IS |
| W22 | Team `/admin/team` | Admin and settings pages | Staff accounts and roles | Add team member | J9: 1 | Table with modal | none | AS-IS |
| W23 | Availability `/admin/availability` | Admin and settings pages | A surveyor's weekly hours and absences | Two at once: Save hours, Add absence | J9: 2 | Settings form | none | AS-IS |
| W25 | Setup `/admin/setup` | Admin and settings pages | Checklist of what is still to configure | None (links) | none | Checklist | none | AS-IS |
| W26 | Settings `/settings` | Admin and settings pages | A second menu of three links | None (links) | none | Menu | none | AS-IS |
| W27 | Company `/settings/company` | Admin and settings pages | Logo, contact details, addresses, document wording | Save | none | Settings form | none | AS-IS |
| W28 | Notifications `/settings/notifications` | Admin and settings pages | How email is sent and which events notify | Save | none | Settings form | none | AS-IS |
| O10 | Add or edit team member | Admin and settings pages | One staff account | Save | J9: 1 | Modal | none | AS-IS |
| O11 | Absence | Admin and settings pages | One absence block | Save | J9: 2 | Modal | none | AS-IS |
| O12 | Add or edit material | Admin and settings pages | One material | Save | none | Modal | none | AS-IS |
| O13 | Confirm price changes | Admin and settings pages | Lists what will change before saving | Confirm | J8: 3 | Modal | none | AS-IS |

## Sign-in and training

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W34 | Sign in `/login` | Office web app | Email and password | Sign in | J9: 3 | Sign-in | none | AS-IS |
| W35 | Forgot password `/forgot-password` | Office web app | Asks for a reset email, which is never sent | Send reset link | none (does not work) | Sign-in | none | AS-IS |
| W36 | New password `/update-password` | Office web app | Sets a password from a reset link | Save | none (cannot be reached) | Sign-in | none | AS-IS |
| W37 | Change password `/change-password` | Office web app | Forced change at first sign-in | Save | J9: 3 | Sign-in | none | AS-IS |
| W29 | Training `/training` | Training pages | Index of four guides | None (links) | none | Menu | none | AS-IS |
| W30 | Getting started | Training pages | Article | None | none | Article | none | AS-IS |
| W31 | Office staff guide | Training pages | Article | None | none | Article | none | AS-IS |
| W32 | Surveyor guide | Training pages | Article | None | none | Article | none | AS-IS |
| W33 | Admin guide | Training pages | Article | None | none | Article | none | AS-IS |

## Customer pages

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| W38 | Quote `/q/[token]` | Customer quote page | Shows the price and takes the answer | Accept quotation | J5: 3, 4 | Customer document | none | AS-IS |
| O14 | Accept and decline | Customer quote page | Consents and typed-name signature; or a decline note | Accept, or Decline | J5: 4 | Modal | none | AS-IS |
| W40 | Report `/report/[reportId]` | Customer report page | The published report; also the staff preview | None (reading) | J5: 2; J4: 1 | Customer document | none | AS-IS |
| W39 | Payment `/pay/[token]` | Customer payment page | Says what is owed and how to pay. No way to pay | None | none (nothing sends its link) | Customer document | none | AS-IS |

## Scripted exchanges

| ID | Screen | Surface | The one job it does | Main action | Journey steps served | Pattern | Mock-up | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| E01 | Report and quote email | Email to the customer | Carries the two links and the quote PDF | Open links | J4: 4; J5: 1 | Email | none | AS-IS |
| E02 | Quote email / report email (sent alone) | Email to the customer | One document's link | Open link | J4: 3 | Email | none | AS-IS |
| E03 | Quote reminder | Email to the customer | Nudges an unanswered quote | Open quote | J6: 2 | Email | none | AS-IS |
| E04 | Booking confirmed | Email to the customer | Confirms the survey after the fee is marked paid | None | J1: 6 | Email | none | AS-IS |
| E05 | Booking reminder | Email to the customer | The day before the survey | None | none (timed) | Email | none | AS-IS |
| E06 | Booking cancelled | Email to the customer | Tells the customer a booking was cancelled from the calendar | None | none | Email | none | AS-IS |
| E07 | On hold | Email to the customer | Says why the job is waiting | None | J10: 2 | Email | none | AS-IS |
| E08 | Quote accepted / declined | Email to the customer | Confirms the answer | None | J5: 4 | Email | none | AS-IS |
| E09 | Payment link, booking confirmation, booking updated, and three more templates | Email to the customer | Written but never sent: nothing calls them | n/a | none | Email | none | AS-IS |
| P01 | Work instruction | Printed work instruction | Scope, measurements, materials, pay and travel for the operative | n/a (paper) | J7: 5 | Printed sheet | none | AS-IS |

All email wording is in `survey-system/src/lib/email-templates.ts`.
