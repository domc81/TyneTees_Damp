# Zero-training platform review and solution — 2026-12-29

**Question (Dominic):** how do we make the survey app a simple native app that needs zero training yet has the most advanced surveying capability possible for this client, and make the office/admin side equally self-explanatory, with all complexity deterministic and behind the scenes and an intelligence layer on top?

**Method:** full read of the wizard, mapping, office and admin code; Steven's own demo (`docs/Steven_Feedback.md`), his July technical review and both July UX audits; read-only queries on the live TTDP database; web research on native/hardware options (sources in §7). Nothing was changed on the platform.

---

## 1. The answer in one paragraph

The platform is hard to use because it asks people to do the system's work. The surveyor is asked to fill in the costing workbook's input sheet on a phone (about 185 of 240 live fields are specification quantities, and one wall length can be typed six times). The office is asked to walk one job across eight pages and press buttons whose outcome is already determined. The fix is not a nicer skin or a native wrapper on the same form. It is a new middle layer: a **deterministic specification engine** that turns "what I measured and saw" plus "the remedy I chose" into every workbook quantity, feeding the existing parity-gated pricing engine untouched. With that layer in place the surveyor app becomes *measure once → record findings → confirm the proposed remedy*, the office becomes *a short list of decisions*, and the intelligence layer has a safe job: propose and check, never calculate.

## 2. What the evidence says

### 2.1 Usage (live DB, read-only, 29 Dec 2026)

| Measure | Value |
|---|---|
| Last lead created | 20 Jul 2026 (0 in the five months since) |
| Last survey created | 20 Jul 2026 (one survey edited 6 Oct) |
| Last staff session refresh | 23 Dec 2026 (someone still opens it) |
| Surveys total | 36 (24 damp, 5 woodworm, 4 condensation, 1 timber, 2 "comprehensive") |
| Rooms per survey | 1.7 average, 5 max |
| Quotations | 53: 38 draft, 4 sent, 7 viewed, 4 accepted |
| Leads past "Survey Complete" | 0 of 38 (three have accepted quotations but still sit at Survey Complete) |

The platform is not the client's system of record. The workbooks and Contractor Foreman still are. **Before any build, find out from Steven why use stopped in July.** Everything below assumes the answer is some mix of "too much to enter on site" and "I don't yet trust it over my workbook", which is what his review and this audit both point to, but that is an inference.

### 2.2 Surveyor side

- **The wizard is the workbook's input sheet.** ~240 live fields; ~185 feed costing; roughly 75-80% of issue-level inputs require the surveyor to have already chosen the remedy and quantified it (`membrane_wall_lengths[]`, `fillet_joint_length`, `overtape_length`, `dubbing_out_area`, `bower_beams_count`, five separate difficulty-hours fields…). Code comments cite workbook row numbers.
- **Nothing is measured once.** There is no room L×W×H. Wall length is entered in `walls[].length`, `membrane_wall_lengths[]`, `dpc_wall_length`, `fillet_joint_length`, overtape and skirting. Floor area is entered in up to eight fields.
- **The system asks for things it already knows.** Distance from office (it has both addresses), inspection date, weather, humidity twice.
- **Most quantity fields are bare labels** ("Flitch Plates", "Sarkvent Count", "Dubbing Out Coat") with no help, image or example.
- **Nothing is checked.** No issue field is required, step 4 validation is `return true // TODO`, Complete Survey is never blocked. Toggling an issue tile off silently deletes that block's data.
- **Capture aids are thin where it matters.** Voice works on four free-text boxes only. One moisture reading per wall. No photo markup. No sketch plan in the wizard (the office uploads one later, yet the report says "as indicated on the attached sketch plan").
- **Steven's own demo shows the model he wants.** Per area: evidence ticks, a reading, likely cause, urgency, photos; then proposal ticks. No quantities anywhere on the surveyor's screen.

### 2.3 Office side

- **One job, eight pages:** pipeline drawer → costing → quotation → report → back to drawer → handover → survey hub → operations. The hub has no link back to the lead and no stage indicator.
- **"What next?" exists in one place only** (the drawer's Next panel), and it is passive text for five of nine stages.
- **Mechanical steps are human clicks.** Convert & Book step 1 is a read-only recap. Report needs Reviewed → Finalise → Publish in sequence with no change between. Quotation generation is a button with a determined outcome.
- **Nothing chases anything.** No alert for a quote sent but unanswered, a fee unpaid, a survey complete but not sent, a won job not handed over. No customer chaser emails. No daily digest. The dashboard's "Attention Needed" is a bare number that is not even a link.
- **Defects found on the way** (all confirmed in code):
  1. Approve & Send needs a quotation but the drawer preflight only checks the report (`EnquiryDrawer.tsx:1111`, route `:129-140`); the route comment promises "generate quotation if needed" and does not.
  2. "Mark Deposit as Paid" renders only when `!enquiry.won_at` (`EnquiryDrawer.tsx:3435`), but acceptance stamps `won_at` (`respond/route.ts:479`), so it is unreachable on the normal path.
  3. Marking the fee paid from the drawer sends no customer email; marking it from the calendar does.
  4. Dashboard activity rows link to `/enquiries?highlight=` which the page never reads.
  5. "Team" shows in the sidebar for roles that are then refused.
  6. `release-unpaid-bookings` cron is still not scheduled (per PROJECT_STATE).
- **Vocabulary drift:** Lead/Enquiry, Survey/Project, Booked/Scheduled, plus three separate status vocabularies (survey, report, quotation) and stale stage names on the dashboard ("Assigned · Surveyed · Quoted").
- **Admin pricing is rigorous but raw.** 220 line templates × 9 formula types is a developer's view. The guard rails (diff-confirm, smoke check, audit log, admin-only RLS) are good and should stay.

### 2.4 What is already right (keep)

- Parity-gated pricing engine, 15/15 against the workbooks. This is the asset the whole solution stands on.
- Offline-first local save with a sync pill; photo visibility tiers; traffic-light urgency; Regenerate-in-place reports; customer preview; duplicate-send guard; single customer view model for quotations.
- A proven Expo SDK 57 / EAS pipeline on this server (WMA `mobile/`: fingerprint-gated OTA, TestFlight, App Store Connect key).

## 3. The solution

### 3.1 Architecture: four layers, one direction

```
CAPTURE            geometry (measured once) + findings + photos + voice
   ↓
SPEC ENGINE (new)  deterministic rules: findings + chosen remedy → workbook quantities
   ↓               every derived number shows its working and can be overridden
PRICING ENGINE     existing mapping + 9 formula types — unchanged, parity-gated
   ↓
DOCUMENTS          report, quotation, material list, work instruction — existing

INTELLIGENCE       sits beside all four: proposes inputs, checks outputs, writes prose.
                   It never writes a quantity or a price that a human has not confirmed.
```

**The spec engine is the centrepiece.** It is a pure TypeScript module whose output is exactly today's `room_data` / `additional_works` shape, so the mapping, engine and parity harness do not change. A remedy is a *recipe*: "Membrane to 1.2 m on walls A and B" expands by rule into membrane wall lengths, fillet length, overtape, plaster strip-out area, plasterboard and skim areas, skirting, radiators off/on, debris bags. The surveyor sees "Membrane, 2 walls, 7.4 m" and can open it to see and adjust each derived number.

Three rules for it, learned from July:

1. **Steven authors the rules; we transcribe them.** No invented multipliers. Where he has no rule, the app asks the question instead of guessing.
2. **Rules are data, tested like parity.** Each recipe has fixture jobs (his real past surveys): given these findings, the derived quantities must equal what he actually entered in the workbook.
3. **Overrides are first-class and logged.** The engine proposes; the surveyor's number wins; the office sees which numbers were overridden.

### 3.2 Surveyor app (native, Expo)

Flow, in the surveyor's words:

1. **Today.** My jobs for today, address, customer note, "Navigate", "Start". Downloaded automatically.
2. **Outside.** Front and rear photo. Tap any defects seen. Talk if you want.
3. **Rooms.** Add a room, walk the walls with the laser measure: length, length, length, height. The app draws the plan. That is the last time a dimension is typed.
4. **Findings.** Tap a wall on the plan → what's wrong (damp / mould / rot / woodworm) → evidence ticks, moisture readings up the wall, photo. Urgency defaults from the readings.
5. **Remedy.** The app proposes the remedy per wall/floor from Steven's rules ("readings fall with height + salts → rising damp → DPC injection + membrane to 1.2 m"). Surveyor accepts, changes, or builds their own from a short list. Quantities appear already worked out.
6. **Check.** One screen: plan with treatments marked, what will be quoted in plain words, anything missing in red ("no photo for Lounge wall B", "dry rot recorded but no masonry treatment"). Submit.

Design rules that make it zero-training:

- One question per screen, big targets, no accordions, nothing typed that can be tapped, nothing asked that the system knows (date, weather, distance, customer).
- Every screen has a primary button that says what happens next.
- Always usable by tapping alone, offline. Voice and AI speed it up; they are never required.
- Never lose anything: no destructive toggles, undo instead of confirm.

Advanced capture, in order of value per effort:

| Capability | What it does | Platforms | Confidence |
|---|---|---|---|
| Auto-drawn plan with findings and treatments pinned | Replaces the hand sketch; becomes the report's sketch plan and the operative's drawing | both | high (pure app logic) |
| Talk-through capture | Surveyor narrates a room; the app proposes findings, readings and photo captions as cards to confirm | both; queues offline | high (Deepgram + Sonnet already wired); ~£0.10–0.50 per survey, estimate |
| Moisture profile per wall | Several readings by height; the pattern itself supports the diagnosis | both | high |
| Meter photo → reading | Photograph the meter display, the reading is read off it | both | medium (needs testing on his meter) |
| Photo markup | Arrow/circle on a photo before saving | both | high |
| Bluetooth meter | Readings arrive without typing | depends on meter | low-medium: no vendor publishes an open SDK; Tramex has partner integrations, Protimeter none found |
| LiDAR room scan (Apple RoomPlan) | Walk the room, walls and openings measured automatically | iPhone/iPad Pro only | medium; accuracy is estimate-grade, community Expo module is thinly maintained |
| Thermal image | Import from FLIR/HIKMICRO app as a photo; FLIR SDK later | both | high for import |

LiDAR is an enhancer, not the foundation: the team is mainly on Android, which has no equivalent. The foundation is "measure once with the laser, type once".

**Why native rather than the current PWA:** reliable on-device storage (SQLite + files rather than IndexedDB and a service worker with seven documented gotchas), full camera control, background upload, Bluetooth, on-device speech, RoomPlan. None of these alone justifies it; together, for a tool used in cellars with no signal, they do. **Why Expo:** the pipeline already exists here. The office stays a web app.

What native does *not* fix: the form. Porting today's 240 fields to React Native would produce the same unusable wizard with better storage.

### 3.3 Office (web)

**One home screen: "Today".** A list of jobs that need a decision from you, each with one button. Generated by deterministic rules from stage + timers; worded and ordered by the intelligence layer.

> **Mrs Patel, 14 Elm Road** — survey finished yesterday, quote £3,910 ready. **Review & send**
> **Benson Street** — quote viewed 3 times, no answer in 6 days. **Send reminder** · Call
> **Mr Hall** — survey fee not marked paid, booking is tomorrow. **Mark paid** · Release slot

**One job page** replacing drawer + hub + costing + quotation + report + handover + operations: a stage rail across the top (Lead → Booked → Surveyed → Sent → Won → Handed over), the current stage open with its one action, everything else folded beneath. One name for the object ("Job") and one status vocabulary everywhere.

**Human decisions only.** The whole office journey becomes:

| Step | Human does | System does |
|---|---|---|
| New lead | Types name, phone, address, problem (or it arrives from the website form) | Matches existing customer, de-dupes |
| Book | Picks a slot (first available pre-selected) | Customer, survey, booking, confirmation email |
| Fee | Ticks "paid" | Confirms booking, emails customer (one path, not two) |
| Review & send | Reads one screen: customer's view of report + quote, price, flagged issues. Presses Send | Costs the job, generates quotation and report the moment the survey lands; blocks on critical gaps; sends one email |
| Chase | Nothing, unless they want to call | Reminder at day 3 and 7; job surfaces in Today |
| Won | Enters CF reference | Marks won, prepares handover pack, material list, work instruction |

**Price review without a costing table.** The Review screen shows the price in the customer's terms plus "what drove it" (three or four plain lines) and a single adjust control per section. The full line table stays one tap away for Steven.

**Admin.** Keep every guard rail; change the face. A "Price book" in plain language (labour rate, markup, each material's pack price) as the daily surface; the 220-template formula editor moves under Advanced. Every change previews its effect on the five reference jobs before saving (the smoke baselines already exist for this). Team, availability and company settings become one "Setup" area with a first-run checklist.

**Find anything.** One search box (customer, address, postcode, job number) on every page.

### 3.4 Intelligence layer: exactly what it may do

| It may | It may not |
|---|---|
| Turn speech and photos into *proposed* findings the surveyor confirms | Write any finding, quantity or price without confirmation |
| Pre-select a remedy when Steven's rules are ambiguous, saying why | Invent a remedy or quantity rule |
| Check a finished survey for gaps and contradictions | Block submission on its own judgement (only deterministic checks block) |
| Write report narrative from confirmed data (as today) | Quote measurements to customers (existing guard stays) |
| Word and order the office's Today list; draft chaser emails for approval | Send anything to a customer unprompted, beyond fixed-template reminders |
| Answer "why is this £3,910?" from the engine's own line breakdown | Compute or estimate a price itself |

Everything it proposes is stored with its source (rule / AI / surveyor) so trust can be audited. It degrades to nothing: with no signal or no credit, both apps still work fully by tapping.

### 3.5 Honest limits

- **Zero software training is achievable. Zero trade knowledge is not, and should not be the goal.** The app can lead a competent surveyor through a survey; it must not let an unqualified person issue a guaranteed damp specification because an app suggested it. The remedy step is always a human decision with a named surveyor.
- **The spec engine is only as good as Steven's rules.** If he cannot or will not articulate them, the fallback is a much shorter "tick the remedy, enter three numbers" form: still far better than today, but not the full vision.
- **A redesign does not by itself restart adoption.** The July review asked for trust first (penny-exact benchmarks). The new capture must reproduce his past jobs before he is asked to use it live.

## 4. Build order

Ranked by value per unit of work. Sizes are relative (S ≈ days, M ≈ 1–2 weeks, L ≈ 3–6 weeks of orchestrated build); they are estimates, not commitments.

| # | Step | Size | Why here |
|---|---|---|---|
| 0 | **Talk to Steven**: why did use stop in July; which meter and laser does he own; what phones does the team carry; will he sit a rules workshop | — | Everything else depends on it |
| 1 | **Fix the six office defects** in §2.3 and schedule the cron | S | Cheap, removes dead ends from any demo |
| 2 | **Rules workshop + spec engine for damp** (24 of 36 surveys). Take 5–8 of his completed workbooks, extract findings → quantities rules, build engine + fixtures | M | The centrepiece; pure TS, no UI risk; proves or kills the idea |
| 3 | **Office "Today" + auto-generate quote and report on survey completion + single Review & send + chasers** | M | Biggest office simplification; independent of the app |
| 4 | **Native surveyor app, damp only**: Today, Outside, Rooms/plan, Findings, Remedy, Check; offline SQLite; sync API; auto sketch plan into the report. Existing PWA wizard stays live as fallback | L | The headline deliverable; sits on step 2 |
| 5 | **Talk-through capture + meter photo reading + photo markup** | M | The "advanced" layer, added once the tap path is proven |
| 6 | **Single job page; one vocabulary; search** | M | Structural tidy once flows are settled |
| 7 | **Condensation, woodworm, timber recipes** | M each | Same pattern, lower volume |
| 8 | **Price book + what-if preview; Setup checklist** | M | Admin polish |
| 9 | **Optional hardware**: LiDAR scan on iOS Pro, Bluetooth meter if a vendor cooperates, FLIR SDK | M each | Only where the client's kit supports it |

Step 2 is the go/no-go gate. If the engine reproduces his past damp jobs from findings alone, the rest is execution. If it cannot, we learn that for the cost of a week or two, before any app is built.

## 5. Decisions needed from Dominic

1. **Direction:** agree the spec-engine approach (findings in, quantities derived) as the basis, subject to Steven's workshop?
2. **Native scope:** surveyor app native (Expo), office stays web — or do you want the office in the native app too? Recommendation: surveyor only.
3. **Android distribution:** direct APK via EAS internal builds for the first devices (no account needed), Play Console private app later. iOS via TestFlight internal as WMA does. Acceptable?
4. **Old wizard:** keep the PWA wizard alive as fallback until the native app covers all four survey types, then retire it?
5. **CF replacement:** the single job page (step 6) is where works management would later attach. Design it with that in mind now, or keep it strictly lead-to-handover?

## 6. Checked and not a problem

- **Pricing accuracy.** Not re-audited here; the parity harness covers it and this proposal does not touch it.
- **Offline save in the current wizard.** Works; the case for native is robustness and capability, not that the PWA loses data today.
- **Survey fee payment link never emailed.** By design (external payment system), confirmed July.
- **LLM cost.** Order of pennies per survey on current routes; not a constraint.

## 7. Sources and caveats

- Code: `survey-system/src` at commit ae81603. Field counts are from a name-match pass, ±5%.
- Live DB: TTDP Supabase, read-only, 29 Dec 2026. Counts include test and historical-import records (22 leads are "Historical Import").
- Client material: `docs/Steven_Feedback.md` (his demo), `docs/DOM_Survey_Report_and_Costing_Platform_Technical_Review.pdf` (via the July response notes), `docs/audits/UX_AUDIT_platform_2026-07-05.md`, `docs/audits/SURVEYOR_ROLE_AUDIT_2026-07-02.md`.
- External research (29 Dec 2026): Apple RoomPlan docs; ARCore depth docs and issue 1772 (no Android room-scan API); Protimeter, Tramex, FLIR, Trotec product pages (no open meter SDK found; "not found" is not "confirmed absent"); caniuse/WebKit on Web Bluetooth and WebXR; Expo DOM components and Capacitor docs; Apple TestFlight and Android distribution docs; Deepgram and OpenRouter list prices.
- Not verified: which meter, laser and phones the team actually uses; Bluetooth laser-measure integration (not researched); RoomPlan accuracy (Apple publishes none); FLIR SDK licence terms; whether either cron route is actually scheduled.
