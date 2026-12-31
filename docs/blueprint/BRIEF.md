# TyneTees_Damp — Brief

**Status:** AS-IS 2026-12-31

This file describes the product as it stands today, taken from the code and the project's own documents. It is not the target. Nothing here has been put to the owner for approval.

## What this is

A platform for one damp proofing contractor, Tyne Tees Damp Proofing, that carries a job from the first phone call to the handover of won work. The office logs the job and books a survey; a surveyor records the property on site; the platform prices the work from the contractor's four Excel costing workbooks, writes a draft quotation and a draft survey report, and the office reviews and sends both to the customer, who reads them and accepts or declines on a link. Won work is exported by hand into Contractor Foreman, which still runs the job itself. (Source: `AGENTS.md` lines 1 to 3; `docs/specs/zero-training.md` "Problem" and "Goal".)

It is live at https://ttdp.dc81.io with a native surveyor app for Android and iPhone. The rebuilt screens went live on 30 December 2026 and have not yet been used by the client (`docs/PROJECT_STATE.md` line 5). No job has been created by the client since 20 July 2026 (`docs/specs/zero-training.md` line 11).

## Who it is for

| Kind of user | Who they are | What they want | Where they are |
| --- | --- | --- | --- |
| Surveyor | A trained damp and timber surveyor | Record a property once, without re-typing or arithmetic, and hand it to the office | On site, in a customer's home, phone in one hand, often no signal |
| Office | Office staff who book surveys and send documents | Know what needs doing next on each job and send the right documents once | At a desk, all day, many jobs open |
| Admin | The business owner (Steven) and the developer | Change prices, people and company details without a developer; see workload | At a desk, occasionally |
| Customer | A homeowner, landlord or agent | Understand what is wrong, what it costs, and say yes or no | At home on a phone, arriving from an email link, no account |
| Operative | A subcontractor who does the work | Know the scope, the materials and what they are paid | On site, from a printed sheet; has no login |

Roles in the code are `admin`, `office` and `surveyor` (`AGENTS.md` line 9). Customers and operatives have no account.

## What success looks like

Stated by the owner on 29 December 2026 (`docs/specs/zero-training.md` lines 13 to 23):

- A trained surveyor can run the app, and any computer-literate person can run the office, with no onboarding, training days or manual.
- All complexity is worked out behind the scenes; the person is asked only what only they can know.
- Every price equals the contractor's workbook to the penny. The parity suite (15 of 15 scenarios) is the release gate for any costing change (`AGENTS.md` "How to work locally").
- Nothing reaches a customer unless the office presses send, and nothing is sent twice.

Not yet proven: use by a real surveyor on a real phone, and use by the client's office (`docs/audits/2026-12-30-zero-training-build-report.md` "Not proven").

## How it should feel

The owner has not chosen feel words for this product. The only recorded statement is the quality bar of 29 December 2026: "modern, stylish, functional, intuitive, using the latest and best available platform features" (`docs/specs/zero-training.md` line 23, D7). The visual character in the code was chosen by the build, not the owner: see `LOOK.md`.

## What it is not

Taken from recorded decisions:

- Not a replacement for the surveyor's judgement: the app never makes the diagnosis or chooses the remedy (D1).
- Not tied to any brand of meter, laser or camera (D2).
- Not a public website: customers arrive only by email link (`docs/UX_AUDIT_MAP.md` line 7).
- Not a payment system: no payment provider is connected; survey fees and deposits are marked paid by hand (`docs/PROJECT_STATE.md` "Payment provider integration").
- Not yet the system that runs the work: Contractor Foreman still does, and its replacement is parked (`docs/PROJECT_STATE.md` "CF replacement").
- Not a login for operatives (`docs/PROJECT_STATE.md` "Review phases still open").
