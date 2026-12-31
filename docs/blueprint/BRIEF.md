# TyneTees_Damp — Brief

**Status:** APPROVED 2026-12-31

This is the target: what the product is meant to be, approved by the owner on 31 December 2026. It comes from the owner's decisions of 31 December 2026 (`DECISIONS.md` D1 to D13) and the earlier decisions listed there. The as-is version of this file is in git at commit `babef16`.

## What this is

A survey platform for one damp proofing contractor, Tyne Tees Damp Proofing. It carries a job from the first phone call to the handover of won work, in two parts with different uses:

- **A native app for the surveyor**, used at the property. A pure surveyor uses nothing else to do a survey.
- **A web platform for the back office**: book the survey, review and send the quote and report, see the customer's answer, hand the won job over and prepare the work for the operatives.

The platform prices the work from the contractor's four costing workbooks and writes the draft quote and report itself. The customer reads both on private pages and accepts or declines the quote there.

It is not in production yet (D1). The jobs in it today are tests made to check the prices against the workbooks.

## Who it is for

| Kind of user | Who they are | What they want | Where they are |
| --- | --- | --- | --- |
| Surveyor | A trained damp and timber surveyor | Record a property once, in the app, with no re-typing or sums; later, look back at their own surveys and reports | On site with a phone in one hand, often no signal; afterwards at a desk |
| Office | Office staff who book surveys and send documents | Know what needs doing next on each job and send the right documents once | At a desk, all day, many jobs open |
| Admin | The business owner (Steven) and the developer | Change prices, people and company details without a developer | At a desk, occasionally |
| Customer | A homeowner, landlord or agent | Understand what is wrong and what it costs, and say yes or no | At home on a phone, arriving from an email link, no account |
| Operative | A subcontractor who does the work | Know the scope, the materials and what they are paid | On site, from a printed sheet; has no login |

## What success looks like

- A trained surveyor can run the app, and any computer-literate person can run the office, with no onboarding, training or manual. The product carries no training material (D5).
- All complexity is worked out behind the scenes; the person is asked only what only they can know.
- Every task has one screen. Nobody has to ask where to do something (D8).
- A job's stage always says where the job really is.
- Every price equals the contractor's workbook to the penny.
- Nothing reaches a customer unless the office presses send, and nothing is sent twice.
- A customer's details, quote and photos can be read only by the customer and by staff.

## How it should feel

The owner's words (D7): **clean, technical but simple, stylish.**

Two looks, one for the app and one for the web platform, with a shared theme "so it is unmistakably Tyne Tees Damp Proofing" (D6). Pictures add weight to this; where and how they appear is chosen on the canvas in the look step.

## What it is not

- Not a replacement for the surveyor's judgement: the app never makes the diagnosis or chooses the remedy.
- Not tied to any brand of meter, laser or camera.
- Not a project management and delivery system. That is a later module; Contractor Foreman runs the work until then.
- Not a payment system. There is no customer payment page (D9); the office records the survey fee as paid by hand.
- Not a place to survey on the web. Surveys happen in the app only (D2, D13).
- Not a public website: customers arrive only by email link, and have no account.
- Not a login for operatives.
- Not something that needs a manual.
