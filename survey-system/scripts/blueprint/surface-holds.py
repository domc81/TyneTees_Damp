#!/usr/bin/env python3
"""
"What each surface holds", built from the capture register and the inventory
(blueprint standard v1.8, section 3.2).

  python3 survey-system/scripts/blueprint/surface-holds.py            # write
  python3 survey-system/scripts/blueprint/surface-holds.py --check    # report only

Read-only on the product: it reads docs/blueprint/capture-register.json and
docs/blueprint/inventory.json, and writes the "What each surface holds" section
of docs/blueprint/SURFACES.md and docs/blueprint/surface-holds.json.

Each line of a list names the register rows and the inventory items it stands
for. The script stops when a register row, a screen, a timed job or a send is
claimed by no line, and when a line claims nothing (unless it is marked new).
A line with found=True was on no list before the register was read (2 January
2027); those are the ones the owner is shown.
"""
import json
import re
import sys
from pathlib import Path

BP = Path(__file__).resolve().parents[3] / 'docs' / 'blueprint'
START, END = '<!-- surface-holds:start -->', '<!-- surface-holds:end -->'
ND = 'NOT DECIDED'


def A(text, verdict, rows=(), inv=(), found=False, why=''):
    return {'text': text, 'verdict': verdict, 'rows': list(rows), 'inv': list(inv), 'found': found, 'why': why}


# rows: (screen prefix, regex over "group ¦ label ¦ how"), first line to match claims the row
# inv:  inventory ids (screens by path, jobs and sends by id)
SURFACES = [
    ('Native surveyor app', [
        A("See today's surveys and every survey assigned to me", 'stays', inv=['mobile/app/index.tsx', 'mobile/app/surveys.tsx', 'mobile/app/survey/[id]/index.tsx']),
        A('Search my surveys by name, address or number', f'{ND}. Suggested: stays', [('M02', '')], found=True,
          why='A search box on the list of all my surveys. Used by the surveyor to find one job among several days of work. Dropping it costs nothing to build and means scrolling the list.'),
        A('See my surveys for up to 7 days ahead, to plan the week', 'new (D53)'),
        A('Record the property, the outside, each room, the works for each room and for the whole property', 'stays',
          [('M04a', ''), ('M04b', r'^(?!Talk)'), ('M04c', ''), ('M04d', ''), ('M05 Room:', ''), ('M05 Room', r'Add a wall|Not a problem here|Room sheets|One wall ¦|Remove reading|Undo'), ('M06', '')],
          inv=['mobile/app/survey/[id]/[stage].tsx', 'mobile/app/survey/[id]/room/[roomId].tsx', 'mobile/app/survey/[id]/works/[roomId].tsx']),
        A("Draw a room's plan, with its shape, doors, windows, fireplaces and readings", 'stays; room shapes and plan features are new (D37 to D40)', [('M05a', '')]),
        A('Place the rooms beside each other on each floor, for the sketch plan in the report', 'new (D56)', [('M05b', '')]),
        A('Read the damp meter with the camera instead of typing the number, and confirm what it read', f'{ND}. Suggested: stays', [('M05 Room', r'meter camera')], found=True,
          why='On a wall, the surveyor can photograph the meter; the app reads the number and asks "Yes, use 23%". The surveyor always confirms. Dropping it means every reading is typed.'),
        A('Talk a stage through out loud, or dictate a note, and accept or refuse what the app heard', f'{ND}. Suggested: stays', [('M04b', r'^Talk'), ('M05 Room', r'Notes box')], found=True,
          why='"Talk it through" records the surveyor speaking, turns it into suggested entries and shows each one to add or refuse; "Dictate a note" fills a notes box by voice. Nothing is saved until the surveyor accepts it. Dropping it means everything is tapped or typed.'),
        A('Take photos, draw on them and caption them', 'stays', [('M07', '')], inv=['mobile/app/survey/[id]/photo/[photoId].tsx']),
        A('Choose what goes on the report: proposal items, limitations and my own comments', f'{ND}. Suggested: stays', [('M04e Check:', '')], found=True,
          why='On the Check stage the surveyor ticks which standard proposal lines and which limitations (no access to the loft, furniture not moved) go on the customer report, and adds comments. The office can still edit the report. Dropping it moves that work to the office.'),
        A('Ask for a second look at the survey before sending it', f'{ND}. Suggested: stays', [('M04e Check and submit', r'second look')], found=True,
          why='A button on Check that has the survey read through and lists anything that looks missed or odd. It changes nothing by itself. Dropping it removes a safety net, nothing else.'),
        A('See the works that will be quoted and what is missing, then submit', 'stays', [('M04e Check and submit', r'Submit')], inv=['mobile/app/survey/[id]/sent.tsx']),
        A('Take back a submitted survey that has not left the phone yet ("Keep editing")', f'{ND}. Suggested: stays', [('M08', '')], found=True,
          why='After pressing Submit with no signal, the survey waits on the phone. While it waits, "Keep editing" takes it back so the surveyor can change it. Once it has reached the office the app says "It has already gone, so it cannot be changed".'),
        A('Send waiting work now, and see what has not been sent', 'stays', [('M01', ''), ('M09', r'Sync now')]),
        A('Sign in, unlock with fingerprint or face, sign out', 'stays', [('M09', ''), ('M10', ''), ('M11', '')], inv=['mobile/app/account.tsx', 'mobile/app/sign-in.tsx', 'mobile/app/lock.tsx']),
    ]),
    ('Surveyor web home', [
        A('Look back at a survey I did, finding it by search, status or type', 'new (D3); the search and filters exist today on the surveys list', [('H01', r'Surveys list: Projects')], inv=['survey-system/src/app/surveys/page.tsx']),
        A('Read the report that went to the customer', 'new (D3)'),
        A('Fill in a survey in the web wizard, install it to a home screen, download a survey for no signal, send waiting work', 'goes (D2, D13)', [('H01', '')], inv=['survey-system/src/app/survey/[projectId]/wizard/page.tsx', 'sendSeedUrls']),
    ]),
    ('Office web app', [
        A('Sign in, reset a forgotten password, set a new password, sign out', 'stays. The forced change-password page goes (replaced by Set password from an emailed link)', [('W34', ''), ('W35', ''), ('W36', ''), ('O05', r'Sign out')], found=True,
          inv=['survey-system/src/app/login/page.tsx', 'survey-system/src/app/forgot-password/page.tsx', 'survey-system/src/app/update-password/page.tsx', 'survey-system/src/app/change-password/page.tsx'],
          why='Every member of staff does this. It is in the screens list as W34 to W36 and was missing from this list only.'),
        A('Switch the screen between light and dark', f'{ND}. Suggested: stays', [('O05', r'theme')], found=True,
          why='A button at the foot of the side menu. The choice is kept on that computer only. The approved look has both (D6).'),
        A('Take a call and create the job, using an existing customer where there is one', 'stays', [('O02', '')]),
        A('Book the survey (surveyor, time, fee or no fee)', 'stays', [('O03', ''), ('W04', r'Survey hub.*(Appointment|Confirm Booking)|Book Survey')]),
        A('See the calendar, one surveyor or all, and move or cancel a booking', 'stays', [('O04', r'Cancel Booking|Confirm Reschedule|free time slots'), ('W15', r'surveyor')], inv=['survey-system/src/app/calendar/page.tsx']),
        A('Keep a note on a booking', f'{ND}. Suggested: stays', [('O04', r'Add notes|Saving... / Save')], found=True,
          why='In the booking window on the calendar the office can type a note (gate code, ring first). The surveyor sees it in the app under "About this job". It never reaches the customer.'),
        A('Mark a booked survey as completed, or as a no-show, by hand', f'{ND}. Suggested: no-show stays, "completed" goes', [('O04', r'Completed|No Show'), ('W15', r'Mark completed')], found=True,
          why='Two buttons in the booking window. "Completed" was for the web wizard; with the app, submitting the survey completes the booking. "No show" records that the customer was not in, which nothing else records.'),
        A('Confirm a provisional booking without a payment', f'{ND}. Suggested: goes', [('O04', r'Confirm Booking')], found=True,
          why='A booking waiting on its survey fee can be forced to "scheduled" from the calendar with no payment recorded. Booking with "No survey fee" and Mark paid already cover the two honest cases.'),
        A('Mark the survey fee paid', 'stays', [('O06', r'fee|Mark paid|How was it paid|Schedule Booking|Convert'), ('O04', r'Payment Method|Confirm Payment'), ('W04', r'Mark fee paid'), ('W01', r'Mark paid')]),
        A('Type a payment reference when marking paid, and see it on the job', 'stays; showing it is new (D58)', [('O06', r'Reference')]),
        A('See what needs doing next on Today and the pipeline', 'stays', inv=['survey-system/src/app/page.tsx', 'survey-system/src/app/enquiries/page.tsx', 'survey-system/src/app/jobs/[id]/page.tsx']),
        A('Put a card on Today off until tomorrow, 3 days or next week, or say it is not needed', f'{ND}. Suggested: stays', [('W01', r'Snooze|Not needed')], found=True,
          why='Each card on Today has a menu: snooze it, or "Not needed" to clear it. It changes only what Today shows; the job itself is untouched and an Undo appears. Without it Today only clears when the job moves on.'),
        A('Mark older jobs as sent where their quote has already gone out', f'{ND}. Suggested: stays until the older jobs are cleared, then goes', [('W01', r'Mark it as sent')], found=True,
          why='Under "Older" on Today, the platform lists jobs whose quote has already been sent while the job still sits at an earlier stage. One button marks one, or all of them, as Sent so they stop asking for attention. It exists for jobs from before Review and send.'),
        A('Move a job to any stage by hand (menu on the card, dragging the card, or the status buttons in the job)', f'{ND}. Suggested: goes, except on hold and lost', [('W03', r'Move to'), ('W04', r'Status \[')], found=True,
          why='Today the office can set any job to any of the nine stages. Every stage except On hold and Lost is reached by doing the work (booking, paying, submitting, sending, the customer accepting). Moving by hand is how a job ends up "Won" with no deposit or "Sent" with no quote.'),
        A('Put a job on hold or mark it lost, with a reason; the customer can be told it is on hold', 'stays', [('O07', ''), ('W04', r'Put on hold|Mark Lost')]),
        A('Search and filter jobs, customers and surveys, on the pipeline and in job search', 'stays (D57)', [('W03', r'Search|All assignees|All types'), ('O05', '')]),
        A('Keep office notes on a job', 'stays (D57)', [('W04', r'Notes|Enter your note|Save Note')]),
        A("Change a job's customer and address details", 'stays', [('O18', '')]),
        A("Change a job's survey type, source and reported problem, until the survey has started", 'stays (D62)', [('W04', r'Survey Type|Source|Reported Problem|Info tab ¦ \*Save')]),
        A('Record a date the customer would like the survey', f'{ND}. Suggested: goes, if the booking is where the date is set', [('W04', r'Proposed Survey Date')], found=True,
          why='A date box on the job, "Proposed Survey Date". When the survey is booked it is copied onto the survey as its date; the booking then holds the real day and time. Keeping both means two dates that can disagree.'),
        A('See the full costing for a survey (every line, quantity, labour, materials, markup)', 'stays', inv=['survey-system/src/app/survey/[projectId]/costing/page.tsx']),
        A("Adjust a section's price or leave it out", 'stays', [('W09', r'Exclude|Adjustment'), ('W05', r'price drivers')]),
        A('Travel, VAT and totals. Prices always match the workbooks', 'stays'),
        A('Work from the draft quote and draft report written on submit', 'stays', inv=['survey-system/src/app/jobs/[id]/review/page.tsx']),
        A('Write the quote or the report again from the latest survey ("Update quote", "Rebuild report", "Prepare quote and report")', f'{ND}. Suggested: stays', [('W05', r'Update quote|Rebuild report|Prepare quote'), ('W09', r'Generat'), ('W11', r'Rebuild all')], found=True,
          why='If the survey or the prices change after the drafts were written, these buttons write the quote or the report again. A rebuilt report keeps the same customer link. Without them a changed survey never reaches the documents.'),
        A("Edit the report's wording, photos and sections", 'stays', [('W11', r'section co|Saving... / Save|Show all')], inv=['survey-system/src/app/survey/[projectId]/report/page.tsx']),
        A('Have one section of the report written again by the writing assistant', f'{ND}. Suggested: stays, on the executive summary only', [('W11', r'rewrite button')], found=True,
          why='Each written section shows a small rewrite button, but read through the code it only rewrites the executive summary; on any other section it does nothing. The office reads it before anything is sent.'),
        A('Upload a sketch plan file to the report, or remove it', 'goes when the app draws the plan (D56)', [('W11', r'sketch')]),
        A('Step a report through Reviewed, Finalised and Published, and unpublish it', f'{ND}. Suggested: goes; Review and send does it in one step', [('W11', r'Mark as Reviewed|Finalise|Publish|Unpublish')], found=True,
          why='The report editor has four buttons that move a report through stages before the customer link works, and one that takes the link down. Review and send (W05) publishes and sends in one press. "Unpublish" is the only way today to take a report link away from a customer; say if that must stay.'),
        A('Preview both as the customer sees them', 'stays'),
        A('Copy the customer link to a quote or a report, and download the quote as a PDF', f'{ND}. Suggested: stays', [('W05', r'Copy Link|Download PDF'), ('W11', r'Copy Link'), ('W04', r'Copy Customer Link'), ('W12', r'Copy Link')], found=True,
          why='Buttons that copy the customer\'s link so the office can paste it into a text or WhatsApp, and one that downloads the quote as a PDF to attach or print. Neither records that anything was sent.'),
        A('Send once and resend on purpose', 'stays', [('W05', r'Send to customer|Sending'), ('W11', r'Sending'), ('W04', r'Approve & Send'), ('O16', '')]),
        A('See that the customer opened and answered', 'stays'),
        A('Chase or extend an unanswered quote', 'stays; Extend quote once the date has passed is new (D63)', [('W01', r'Send reminder|Extend quote'), ('W04', r'Send reminder|Extend quote')]),
        A('Mark the deposit paid', 'stays', [('O06', r'first payment|Deposit'), ('W04', r'Mark deposit paid')]),
        A('Type the Contractor Foreman project reference on a won job', f'{ND}. Suggested: stays, until the delivery module', [('O08', ''), ('W04', r'Contract')], found=True,
          why='When a job is won the office is asked for the project number they created by hand in Contractor Foreman (Save or Skip), and can edit it later. It ties the platform job to the Contractor Foreman job. It is free text and never checked.'),
        A('Download the handover pack for Contractor Foreman', 'stays', [('W12', r'Download|Copied / Copy'), ('W09', r'Download CSV')], inv=['survey-system/src/app/survey/[projectId]/handover/page.tsx']),
        A('Tick "Added to Contractor Foreman" against each handover file', 'stays (D57)', [('W12', r'Added to')]),
        A('Assign operatives with their pay and travel', 'stays', [('W14', r'Work sections|Recalculate')], inv=['survey-system/src/app/survey/[projectId]/operations/page.tsx']),
        A('See the materials to buy, with quantities', 'stays'),
        A('See the access, health and safety and additional information the surveyor recorded, before planning a job', 'stays, in Operations (D18, D59)'),
        A('Fill in the access, health and safety and additional information (72 questions in 8 groups, photos, "Mark as complete")', 'stays (D59). Where the surveyor fills it in, the app or a web page, is an open question', [('W14', r'Installer info')], inv=['survey-system/src/app/survey/[projectId]/installer-info/page.tsx']),
        A('Print the work instruction', 'stays', [('W14', r'Print')]),
        A('Mark as handed over', 'stays', [('W12', r'handed over'), ('W04', r'handed over')]),
        A("Add a priced line of the office's own to a costing", 'new (D45)', [('W09', r'Office-added')]),
        A('Set the price of an asbestos test on a job', 'new (D51)', [('W09', r'Asbestos')]),
        A('Terms and conditions, attached to quotes and reports', 'stays (D57); set in Company settings, not on a single quote (D61)'),
        A("Change one quote's valid-for days, note to the customer or terms", 'goes (D61)', [('W05', r'Valid for|Notes to customer|Terms|Save Changes')], inv=['survey-system/src/app/survey/[projectId]/quotation/[quotationId]/page.tsx']),
        A('Log a call on a job', 'goes (D57): "it can go for now"', [('W04', r'Call|Additional details')]),
        A('Record an estimated value on a job', 'goes (D57)', [('W04', r'Estimated Value')]),
        A('Set a priority on a job', 'goes (D57)', [('W04', r'Priority')]),
        A('Set or clear a follow-up date by hand', 'goes (D57): only of use if the platform sets it itself', [('W04', r'Follow-up'), ('W03', r'[Ff]ollow-up')]),
        A('Assign a job to a member of staff', 'goes (D60): the surveyor is picked when the survey is booked', [('W04', r'Assigned to')]),
        A('Open the old survey page, the old overview and the all-materials page', 'go (D8): Today and the job page replace them', inv=['survey-system/src/app/surveys/[surveyId]/page.tsx', 'survey-system/src/app/overview/page.tsx', 'survey-system/src/app/materials/page.tsx']),
        A('Read the training pages', 'goes (D5)', inv=['survey-system/src/app/training/page.tsx', 'survey-system/src/app/training/admin/page.tsx', 'survey-system/src/app/training/getting-started/page.tsx', 'survey-system/src/app/training/office-staff/page.tsx', 'survey-system/src/app/training/surveyor/page.tsx']),
        A('Send the customer a link to pay the survey fee', 'goes (D9)'),
    ]),
    ('Admin pages', [
        A('Change prices, rates and materials, and see the effect on five example jobs', 'stays, in one Price book (D8)',
          [('W18', r'^(?!.*(Active \(the switch|Accept as new|Deactivate / Delete|Add Material))'), ('O13', '')],
          inv=['survey-system/src/app/admin/prices/page.tsx', 'survey-system/src/app/admin/rates/page.tsx', 'survey-system/src/app/admin/materials/page.tsx', 'survey-system/src/app/admin/costing/page.tsx', 'survey-system/src/app/admin/page.tsx', 'survey-system/src/app/settings/page.tsx']),
        A('Add a material, or take one out of use', f'{ND}. Suggested: stays', [('W18', r'Deactivate / Delete|Add Material')], found=True,
          why='On the old materials page the admin can add a new material or deactivate one. A deactivated material stops pricing from the catalogue and the line falls back to its last stored price. The new Price book only changes prices today.'),
        A('Switch a single priced line off, so no survey can price it', f'{ND}. Suggested: stays, admin only', [('W18', r'Active \(the switch')], found=True,
          why='Each of the 220 priced lines has an "Active" switch on the old costing-templates page. Off means the work is never priced on any job. It is the only way to retire a line without a developer. It is trigger-audited like every price change.'),
        A('Accept today\'s prices for the five example jobs as the new baseline', f'{ND}. Suggested: stays, admin only', [('W18', r'Accept as new')], found=True,
          why='The price check compares five example jobs with their last accepted prices. After a deliberate price change the admin presses "Accept as new baselines" so the check stops flagging it. Without it the check shows a difference for ever.'),
        A('Add, change or remove staff and their roles, and copy a new person\'s sign-in details to give them', 'stays', [('W22', '')], inv=['survey-system/src/app/admin/team/page.tsx']),
        A("Set a surveyor's working hours and absences", 'stays', [('W23', '')], inv=['survey-system/src/app/admin/availability/page.tsx']),
        A('Change company details, logo, addresses and document wording', 'stays; quote wording is set here (D61)', [('W27', '')], inv=['survey-system/src/app/settings/company/page.tsx']),
        A('Change how email is sent, send a test email, and choose which events notify staff', 'stays', [('W28', '')], inv=['survey-system/src/app/settings/notifications/page.tsx']),
        A('Follow the setup checklist', f'{ND}. Suggested: goes', inv=['survey-system/src/app/admin/setup/page.tsx'], found=True,
          why='A page at Admin, Setup that lists what is set up and what is not (company details, logo, office locations, surveyors and more), with a link to each. It holds nothing of its own. The Admin menu reaches the same pages.'),
        A('See the workload table', 'goes (D17)', inv=['survey-system/src/app/admin/workload/page.tsx']),
    ]),
    ('Customer quote page', [
        A('Read the price and the payment stages', 'stays', inv=['survey-system/src/app/q/[token]/page.tsx']),
        A('Accept with a signature, or decline with a reason', 'stays', [('O14', r'^(?!.*(cooling-off period ¦ I would|Your Rights|Print))')]),
        A('Ask for the work to start inside the 14-day cooling-off period', f'{ND}. Suggested: stays', [('O14', r'Your Rights')], found=True,
          why='A tick box on the quote page under "Your Rights". A customer who signs at home has 14 days to cancel; ticking this asks for work to start sooner and is what allows charging for work done if they then cancel. The answer is stored with the acceptance.'),
        A('Print the quote', f'{ND}. Suggested: stays', [('O14', r'Print')], found=True,
          why='A Print button on the customer\'s quote page. It prints the page as shown.'),
    ]),
    ('Customer report page', [
        A('Read what was found and what is proposed, and enlarge a photo', 'stays', inv=['survey-system/src/app/report/[reportId]/page.tsx']),
    ]),
    ('Customer payment page', [
        A('Pay the survey fee from a link', 'goes (D9)', inv=['survey-system/src/app/pay/[token]/page.tsx']),
    ]),
    ('Email to the customer', [
        A('Receive the booking, the payment-received confirmation, the day-before reminder, a change or cancellation, an on-hold notice, the report and quote, a quote reminder, and the confirmation of my answer',
          'stays. The booking email never states a fee (D50)', inv=['sendBookingConfirmedEmail', 'sendCustomerAcceptanceEmail', 'sendCustomerDeclineEmail', 'sendEmail', 'sendReminder']),
        A('Receive a link to pay the survey fee', 'goes (D9)'),
    ]),
    ('Staff notification bell', [
        A('See what has happened on a job, open that job, and mark all as read', 'stays', [('O09', '')]),
    ]),
    ('Printed work instruction', [
        A('Read the scope, site notes, materials and pay for a job, with the access, health and safety and additional information the surveyor recorded', 'stays; the site notes and that information are new here (D18, D59)'),
    ]),
    ('Contractor Foreman hand-off', [
        A("Take a won job's files into Contractor Foreman", 'stays, until the delivery module replaces it'),
    ]),
    ('Native app interface', [
        A('Nothing: a person never meets it. The app fetches its surveys and sends a finished one', 'stays'),
    ]),
    ('Timed jobs', [
        A('Nothing: a person never meets them. The day-before reminder, quote reminders (off until the owner switches them on) and the release of unpaid provisional bookings',
          'stays; the release of unpaid bookings is to be decided with the payment page gone (sweep, 1 January 2027)',
          inv=['/api/cron/booking-reminders', '/api/cron/quote-chasers', '/api/cron/release-unpaid-bookings']),
    ]),
]

# Things a person does today that no press and no form control shows, so the
# register cannot hold them. Each is named here so it is on a list.
NOT_IN_REGISTER = [
    ('Office web app', 'Drag a job card to another column on the pipeline', 'see "Move a job to any stage by hand"'),
    ('Office web app', 'Drag a booking to another time on the calendar', 'stays: see "move or cancel a booking"'),
    ('Customer quote page', 'Draw a signature', 'stays: see "Accept with a signature"'),
    ('Native surveyor app', 'Call the customer, or open directions to the address, from "About this job"', 'stays: these are doors out of the app (SCREENS.md)'),
]


def main():
    check = '--check' in sys.argv
    reg = json.loads((BP / 'capture-register.json').read_text())['rows']
    inv = json.loads((BP / 'inventory.json').read_text())['items']
    claimed = {}
    problems = []
    for surface, lines in SURFACES:
        for line in lines:
            line['surface'] = surface
            line['n'] = 0
            line['screens'] = set()
    flat = [l for _, lines in SURFACES for l in lines]
    for i, r in enumerate(reg):
        hay = f"{r.get('group', '')} ¦ {'*' if str(r.get('how', '')).startswith('pressed') else ''}{r.get('label', '')}"
        for line in flat:
            if any(r['screen'].startswith(s) and re.search(p, hay) for s, p in line['rows']):
                claimed[i] = line
                line['n'] += 1
                line['screens'].add(r['screen'].split(':')[0].split(' ')[0])
                break
    unclaimed = [r for i, r in enumerate(reg) if i not in claimed]
    if unclaimed:
        problems.append('Register rows on no list:\n  ' + '\n  '.join(f"{r['screen']} | {r.get('group', '')} | {r['label'][:70]} | {r['how'][:20]}" for r in unclaimed))
    inv_claimed = {x for l in flat for x in l['inv']}
    for it in inv:
        if it['kind'] == 'screen' and it['path'] not in inv_claimed:
            problems.append(f"Screen on no list: {it['path']}")
        if it['kind'] in ('job', 'send') and it['id'] not in inv_claimed:
            problems.append(f"{it['kind']} on no list: {it['id']}")
    known = {it['path'] for it in inv if it['kind'] == 'screen'} | {it['id'] for it in inv if it['kind'] in ('job', 'send')}
    for x in sorted(inv_claimed - known):
        problems.append(f'A list names something the inventory does not hold: {x}')
    for l in flat:
        if l['rows'] and not l['n']:
            problems.append(f"A line claims register rows and matched none: {l['text'][:70]}")
    if problems:
        print('\n'.join(problems))
        sys.exit(1)

    found = [l for l in flat if l['found']]
    md = f"{START}\n## What each surface holds\n\n"
    md += ("In the target nothing the office can do today is removed; only the duplicate screens for the same task go (D8). The owner asked for this to be stated outright (31 December 2026).\n\n"
           f"Built by `survey-system/scripts/blueprint/surface-holds.py` from the capture register ({len(reg)} rows: inputs, worked-out figures and presses) and the inventory "
           f"({sum(1 for i in inv if i['kind'] == 'screen')} screens, {sum(1 for i in inv if i['kind'] == 'job')} timed jobs, {sum(1 for i in inv if i['kind'] == 'send')} sends). Do not edit by hand: change the script and run it. "
           "Every register row, screen, timed job and send sits under exactly one line, and the script stops if one sits under none. "
           "The last column counts the register rows a line stands for and names their screens; a line with none is a thing a person sees or receives, or is new.\n\n"
           f"{len(found)} lines are marked **NOT DECIDED**: each is something a person can do today that was on no list until the register was read on 2 January 2027. "
           "They wait for the owner's stays, moves or goes; the suggestion beside each is the agent's and decides nothing.\n")
    for surface, lines in SURFACES:
        md += f"\n### {surface}\n| What a person can do here | Stays, moves, goes or new | In the register |\n| --- | --- | --- |\n"
        for l in lines:
            ev = f"{l['n']} rows: {', '.join(sorted(l['screens']))}" if l['n'] else ('screen' if l['inv'] else 'none')
            md += f"| {l['text']} | {'**' + l['verdict'] + '**' if l['found'] else l['verdict']} | {ev} |\n"
    md += "\n### Done today with no press or box behind it\n\nThe register reads form controls and presses. These it cannot see; each is named so it is on a list.\n\n| Surface | What a person can do | Where it is decided |\n| --- | --- | --- |\n"
    for s, t, w in NOT_IN_REGISTER:
        md += f"| {s} | {t} | {w} |\n"
    md += f"\n{END}\n"
    out = {'generated_from_rows': len(reg), 'found': [{'surface': l['surface'], 'text': l['text'], 'verdict': l['verdict'], 'why': l['why'], 'rows': l['n'], 'screens': sorted(l['screens'])} for l in found]}
    print(f"lines {len(flat)}; register rows placed {len(claimed)} of {len(reg)}; found on no list before: {len(found)}")
    if check:
        return
    p = BP / 'SURFACES.md'
    text = p.read_text()
    if START in text:
        text = text[:text.index(START)] + md + text[text.index(END) + len(END) + 1:]
    else:
        a, b = text.index('## What each surface holds'), text.index('## What goes, and why')
        text = text[:a] + md + '\n' + text[b:]
    p.write_text(text)
    (BP / 'surface-holds.json').write_text(json.dumps(out, indent=1))


if __name__ == '__main__':
    main()
