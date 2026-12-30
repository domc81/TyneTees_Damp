# Zero-training rebuild — design spec

**Status:** BUILT, live 2026-12-30 (S1 to S9). Quote reminders are off until the owner switches them on. Deviations: `platform_settings` already existed with a text `value`; plans are stored in `company-assets`, not `survey-photos`; "Not needed" on Today hides a card until the job changes stage; reminder windows are day 3 to 6 and 7 to 10. Full list of judgement calls: `docs/audits/2026-12-30-zero-training-build-report.md`.
**Decision basis:** Dominic's review response of 2026-12-29 (D1–D7, verbatim-derived). He explicitly declined a decision interview: *"I do not want to make any [decisions] other than your goal is to meet the criteria I set"* — every remaining design choice is delegated to the planner and recorded under **Defaulted decisions** for confirmation at build review.
**Evidence:** `docs/audits/2026-12-29-zero-training-platform-review.md`.
**Extends:** the survey wizard data model (`survey-wizard.types.ts`), the costing pipeline, the offline PWA wizard (kept as fallback).
**Never touches:** the pricing engine, `survey-mapping.ts` quantity semantics, pricing tables, the parity oracle/cellmaps, public tokenised pages' token gates, the duplicate-send guard.

## Problem

The first field trials stopped in July 2026 because the app was hard to use (Dominic, 2026-12-29). Evidence: ~185 of ~240 live wizard fields are costing-workbook quantities; a wall length can be typed in six places; nothing is validated; the office crosses eight pages per job with one source of "what next"; no stall detection. No lead has been created since 2026-07-20.

**Goal (Dominic):** a trained surveyor can run the app, and any computer-literate person the office, *without onboarding, training days or a manual*; all complexity deterministic and behind the scenes with an intelligence layer on top; modern, stylish, intuitive UI using current platform capabilities.

## Frozen decisions (Dominic, 2026-12-29)

- **D1 — Users are trained surveyors.** "Zero training" means zero *software* training. The app never replaces the surveyor's diagnosis or choice of remedy; it removes re-typing, arithmetic and hunting.
- **D2 — No equipment lock-in.** Nothing may depend on a specific brand or model of meter, laser, thermal camera or phone sensor. Device-agnostic capture only (camera, microphone, touch). Brand-specific integrations are out of scope.
- **D3 — Rules come from what exists.** Quantity rules are sourced from the platform's mapping/pricing engine and Steven's workbooks. No new multipliers are invented. (Consequence, D9.)
- **D4 — Native app covers every survey type Steven offers:** damp, condensation, timber, woodworm — at first release, not damp-first.
- **D5 — Fix the office defects first.** Done 2026-12-29, commit d478378.
- **D6 — Office direction approved** ("sounds good"): a decision list as home, automatic quote/report on survey completion, one Review & send, automatic chasing.
- **D7 — Quality bar:** modern, stylish, functional, intuitive, using the latest and best available platform features.

## Architecture

```
NATIVE APP (Expo)          capture v2: geometry + findings + work items + photos + voice
      │  sync (Bearer JWT → /api/mobile/*)
SURVEY-CORE (shared TS)    work-item catalogue · derive() · toLegacy()/fromLegacy() · checks · plan SVG
      │  writes the SAME legacy shapes the web wizard writes
EXISTING PIPELINE          survey_data + survey_rooms.room_data → mapping → pricing engine → report/quote
```

`survey-core` lives at `survey-system/src/lib/survey-core/` (inside the Docker build context) and is **pure**: no imports outside its own folder and `src/types/survey-wizard.types.ts`. The mobile app consumes it through Metro `watchFolders` + a `@core/*` alias. One implementation, two consumers.

### Capture v2 (stored in `surveys.capture_data` JSONB)

```ts
interface CaptureV2 {
  version: 2
  site: { inspection_date; weather; temperature_c; property_type; construction_type; approx_build_year; flat_floor_number? }
  external: ExternalInspection            // reuses the legacy type unchanged
  rooms: CaptureRoom[]
  property_works: Record<string, WorkItemState>   // whole-property work items
  proposal_items: string[]; limitations: string[]; comments?: string
  travel: { distance_from_office?: number; num_men_travelling?: number }
}
interface CaptureRoom {
  id: string; name: string; floor_level: FloorLevel
  shape: { length_m?: number; width_m?: number; height_m?: number }
  walls: CaptureWall[]                    // 4 generated from shape (Front/Right/Rear/Left), editable, extra walls allowed
  rh_reading?: number
  issues: IssueType[]
  findings: Partial<Record<IssueType, IssueFindings>>   // observation fields only (see catalogue)
  work: Record<string, WorkItemState>     // room-level work items keyed by catalogue id
  notes?: string; raw_notes?: string
}
interface CaptureWall {
  id: string; label: string; length_m: number; height_m?: number
  affected: IssueType[]; has_wallpaper: boolean; radiators: number; sockets: number
  readings: { height_m: number; value: number }[]       // % WME, profile up the wall
}
interface WorkItemState {
  on: boolean
  wall_ids?: string[]                     // for wall-scoped items
  values: Record<string, number | string | boolean>     // keyed by legacy field name
  source: Record<string, 'calculated' | 'suggested' | 'surveyor' | 'ai'>   // provenance per value
}
```

### The work-item catalogue (the "spec engine")

A data table in `survey-core`, one entry per piece of work a surveyor can specify, e.g. *Membrane*, *DPC injection*, *Tanking*, *Floor resin*, *New joists & flooring*, *Strip out*, *Plastering*, *Warmline*, *Passive vents*, *Extraction fans*, *PIV unit*, *Fungal spray*, *Loft fogging*, *Staircase fogging*, *Airbricks*, *Skips*. Each entry declares:

- `id`, `issue` (or `property`), plain-English `label` and one-line `help`;
- `scope`: `walls` | `floor` | `room` | `property`;
- `fields[]`: each bound to **one legacy field name**, with label, unit, and an optional `derive` rule.

**Derive rules are of exactly two kinds:**

1. **`calculated`** — a geometric identity or a formula the mapping/workbook already applies to the same quantity. Applied automatically and kept in step with the geometry until the surveyor overrides it. Examples: wall area = length × height; `membrane_wall_lengths` = lengths of the selected walls; `dpc_wall_length` = Σ selected wall lengths; `floor_area` = length × width; `skirting_length` = wall length (the wizard's existing prefill); tanking sub-coats default to the tanking area (the mapping's existing legacy rule); mould area from the severity band (existing).
2. **`suggested`** — a likely value from geometry that the surveyor must accept with one tap (e.g. strip-out plaster area = treated wall area; resin top-coat area = floor area; fillet length = Σ treated wall lengths). **A suggested value is never costed until accepted.** Unaccepted suggestions are listed on the Check screen.

Anything with neither rule is asked directly, in plain language with its unit, only when its work item is switched on.

**Coverage guarantee:** every non-deprecated field in `DampRoomData`, `CondensationRoomData`, `TimberRoomData`, `WoodwormRoomData`, `CondensationPIV` and `AdditionalWorks` is bound to exactly one catalogue field or one findings field. A test enumerates the types and fails on any unbound or doubly-bound key.

**`toLegacy(capture)`** emits `{ survey_data, rooms[] }` in today's shapes; **`fromLegacy()`** is its inverse for opening existing surveys. `toLegacy(fromLegacy(x))` is identity on every field the mapping reads.

### Checks (deterministic, block submission)

Missing front elevation photo; a room with an issue but no finding recorded; a work item on with a required quantity empty; a wall marked affected with no reading (damp); travel fields empty; unaccepted suggestions (warning, not block); contradictions already encoded in the wizard (active extraction needs ≥ 1 fan). The AI review (D15) adds advisory notes only.

## Data model

```sql
-- migration 20261229000001_capture_v2.sql
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS capture_data jsonb;
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS capture_source text;         -- 'native' | 'web' | null
ALTER TABLE surveys ADD COLUMN IF NOT EXISTS plan_svg_path text;          -- storage path of the generated sketch plan

-- migration 20261229000002_platform_settings.sql
-- Corrected in S2: the table already existed (20260302000007) with its own id and a TEXT value,
-- and it also holds live API keys. The migration only adds updated_by and three rows; parse the text as JSON.
ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES user_profiles(id);
-- rows: quote_chaser_enabled 'false', quote_chaser_days '[3,7]', auto_documents_enabled 'true'

-- migration 20261229000003_job_tasks.sql  (dismiss/snooze state for the Today list)
CREATE TABLE IF NOT EXISTS job_task_state (
  enquiry_id uuid REFERENCES enquiries(id) ON DELETE CASCADE, task_key text,
  snoozed_until timestamptz, dismissed_at timestamptz, updated_by uuid REFERENCES user_profiles(id),
  PRIMARY KEY (enquiry_id, task_key)
);
ALTER TABLE job_task_state ENABLE ROW LEVEL SECURITY;
```

No change to any pricing table. No change to `survey_data` / `room_data` shapes.

## Native app design

**Stack:** Expo SDK 57, React Native 0.86, expo-router, TypeScript, Reanimated 4, Gesture Handler, expo-sqlite (local store), expo-file-system (photos), expo-camera / expo-image-picker, expo-audio, expo-haptics, expo-secure-store, expo-updates (OTA), react-native-svg (plan). iOS and Android from one codebase, phone and tablet. Lives in `mobile/` (standalone npm project, excluded from the web Docker context by location).

**Screens (one job per screen, one primary action):**

1. **Sign in** — email + password (Supabase Auth), biometric unlock thereafter.
2. **Today** — my booked surveys as cards (time, name, address, reported problem, booking notes), Navigate, Start/Continue; sync state; pull to refresh; older/unbooked surveys behind "All surveys". Auto-downloads everything for today and tomorrow.
3. **Survey home** — five stages as a vertical checklist with progress: Property · Outside · Rooms · Whole-property · Check & submit. Any order; resumes where left.
4. **Property** — date/weather/temperature prefilled (date = today; weather/temperature editable chips); property type, construction, era as tap chips; front elevation photo.
5. **Outside** — defect chips (the existing 18) each offering a photo; custom defect; concerns; traffic light; talk button.
6. **Rooms** — add from name chips; **Measure**: length, width, height on a large keypad → plan drawn live (SVG), walls labelled Front/Right/Rear/Left relative to the front elevation; add/remove/resize walls for non-rectangular rooms.
7. **Room → Findings** — tap a wall on the plan to mark it affected and add readings up the wall; issue tiles (Damp, Condensation, Timber, Woodworm) open observation sheets (the catalogue's findings fields as chips/toggles); photos with one-tap visibility and markup; talk button.
8. **Room → Works** — catalogue work items for the room's issues as switch-cards. Switching one on reveals its quantities: calculated values shown filled with a "from your measurements" tag, suggested values shown as ghost values with **Accept**, the rest as large inputs. Wall-scoped items pick walls on the plan.
9. **Whole-property** — property-scope work items (PIV, ducting, airbricks, beads, drains, skips, floor protection) + travel (men, miles).
10. **Check & submit** — plan thumbnails with treatments marked, a plain-English list of what will be quoted, blocking gaps in red with a jump link, warnings in amber, proposal and limitation chips, comments. Submit → "Sent to the office" with sync state.

**Interaction rules:** nothing typed that can be tapped; numeric entry on a custom large keypad with unit shown; no destructive toggles (switching an item off keeps its values, greyed, restorable); undo snackbar instead of confirm dialogs; every screen autosaves on change to SQLite; haptic on commit; sync pill always visible ("Saved on this phone · 3 waiting for signal").

**Visual design:** native, calm, confident. System typography (SF / Roboto) with large titles; brand blue `#0c8ce9` as the single accent on a neutral ground; automatic light/dark following the device; 20 pt card radius, generous spacing, 56 pt minimum primary targets; issue colours carried from the web (damp blue, condensation purple, timber amber, woodworm red); traffic-light urgency as the only other colour language; motion limited to meaningful transitions (shared-element room → plan, spring on sheet open); platform navigation idioms (native stack, bottom sheets, swipe back). Icons: `lucide-react-native` to match the web vocabulary.

**Offline:** SQLite is the source of truth on the device. Every mutation appends to an outbox; sync replays in order with idempotency keys; photos upload to deterministic paths (`{surveyId}/{step}/{photoId}.jpg`, `upsert`) exactly as the PWA does; voice notes queue for transcription. The app never blocks on network.

**Intelligence in the app (all optional, all confirm-first):**
- **Talk-through:** hold-to-talk on any screen; transcript + current room context go to `/api/mobile/extract`; the reply is a list of *proposal cards* (finding, reading, work item, note) the surveyor accepts or dismisses individually. Accepted values carry `source: 'ai'`.
- **Meter photo:** photograph any meter display; `/api/mobile/read-meter` returns the number for confirmation. Brand-agnostic (D2).
- **Review:** on Check, an advisory list of gaps/contradictions from the model, clearly separate from the deterministic checks.

## Office design

- **Today** (replaces the dashboard for admin/office): task cards computed by deterministic rules (table below), each with one primary button and Snooze. Counts strip above; "Everything else is on track" when empty.
- **Auto documents:** when a survey is submitted (native or web), the server costs it, generates the quotation (draft) and generates the report — no clicks.
- **Review & send:** one screen per job: customer-view report preview, quotation total with a "what drove the price" breakdown and per-section adjust, blocking issues, **Send to customer** (the existing guarded combined send). Report approval is one action (reviewed → finalised → published collapsed).
- **Chasers:** fixed-template reminder emails at day 3 and day 7 after send if not accepted/declined — **master toggle OFF until Dominic activates it**.
- **Job page:** one page per job with a stage rail (Lead → Booked → Surveyed → Sent → Won → Handed over), the current stage's action on top, everything else folded below; replaces hopping between drawer, hub, costing, quotation, report, handover, operations (those routes remain reachable).
- **Search:** one global box (⌘K) — customer, address, postcode, job number.
- **One vocabulary:** "Job" for the pipeline object in UI text (supersedes "Lead", see D16); one stage name set everywhere.
- **Admin:** a plain-language **Price book** (labour rate, markups, each material's pack price) as the default pricing surface with a live "effect on the five reference jobs" preview; the 220-template editor moves under Advanced. A **Setup** checklist for first-run configuration.

**Today task rules:**

| Task key | Condition | Primary action |
|---|---|---|
| `book` | status `new` > 1 working day | Book survey |
| `fee` | status `awaiting_payment`, booking within 3 days or fee > 3 days old | Mark paid |
| `review_send` | status `survey_complete` | Review & send |
| `chase_unviewed` | status `sent`, never viewed, ≥ 3 days | Send reminder / Call |
| `chase_viewed` | status `sent`, viewed, no response ≥ 5 days | Call / Send reminder |
| `expiring` | quotation `valid_until` within 5 days | Extend / Call |
| `handover` | status `won`, not closed ≥ 1 day | Open handover |
| `survey_today` | booking today (surveyor view) | Open |

## Defaulted decisions (planner, for confirmation at build review)

- **D8** — Native shell is Expo SDK 57 in `mobile/`, reusing the WMA EAS account and pipeline pattern. Android ships as an EAS internal-distribution APK; iOS as an internal TestFlight build once an App Store Connect app record exists (human pre-flight). Bundle id `uk.co.tyneteesdampproofing.survey`.
- **D9** — The "rules" (D3) are implemented as the work-item catalogue with `calculated` and `suggested` derivations only where the mapping/workbook/wizard already applies the relationship or it is a geometric identity of the same quantity. Suggested values are never costed until accepted. No quantity is ever produced by the model.
- **D10** — Capture v2 is additive: legacy `survey_data`/`room_data` remain the costing source of truth, written by `toLegacy()`. The pricing engine, mapping and parity harness are untouched; parity must stay 15/15 and additionally pass *through* the capture path.
- **D11** — The PWA wizard stays live and unchanged as fallback. A survey edited in the native app is marked `capture_source = 'native'`; the web wizard opens such surveys read-only with a banner (two editors on one survey would diverge).
- **D12** — Rooms are captured as a rectangle (L × W × H) generating four walls, with manual wall add/edit for other shapes. LiDAR/AR measurement is out of scope (D2 and Android parity).
- **D13** — Mobile auth is Supabase Auth; all data access goes through `/api/mobile/*` (Bearer JWT verified server-side, role and assignment checked) — never direct table access from the device. Surveyors see surveys assigned to them; admin sees all.
- **D14** — Distance from office stays a typed input (no third-party geocoding of customer addresses without explicit approval).
- **D15** — LLM use follows house rules: OpenRouter, `anthropic/claude-sonnet-5`, the TTDP key; structured JSON output validated with zod; every result is a proposal requiring a tap. LLM endpoints are advisory and the app is complete without them.
- **D16** — UI term for the pipeline object becomes **"Job"** (supersedes the 2026-07-05 "Lead" freeze, because one object now spans lead to handover). DB names unchanged.
- **D17** — Chaser emails are built and proven on allowlisted recipients with `quote_chaser_enabled = false`; activation is Dominic's.
- **D18** — Auto documents (`auto_documents_enabled = true`) create a **draft** quotation and a **generated** (unpublished) report. Nothing reaches a customer without the office pressing Send.
- **D19** — Legacy pages (drawer, hub, costing, report editor, handover, operations) keep working; the job page links into them rather than re-implementing their internals in this build.
- **D20** — Photo markup is drawn on-device and flattened into the uploaded JPEG; the original is kept as a second object (`…/{photoId}.orig.jpg`).

## Phases

- **P0 Core** — capture model, catalogue, derive, legacy round-trip, checks, plan SVG. *Done when* all 15 parity scenarios pass through the capture path and the coverage test is green.
- **P1 Mobile API** — schema, Bearer auth, jobs, save, photos, submit, plan → report sketch. *Done when* a ZZTEST survey driven purely by API calls appears costed on the live site.
- **P2 App foundation** — project, design system, sign-in, Today, offline store, sync. *Done when* an Android build installs and shows the test surveyor's jobs from live, online and offline.
- **P3 Capture** — Property, Outside, Rooms/plan, Findings, photos + markup.
- **P4 Works & submit** — Works (all four types), Whole-property, Check, Submit. *Done when* a full survey of each type done in the app costs identically to the same data entered through the web wizard.
- **P5 Intelligence** — talk-through, meter photo, review.
- **P6 Office flow** — auto documents, one-step approve, Review & send, Today, chasers (off).
- **P7 Office structure** — job page, vocabulary, search, Price book, Setup.
- **P8 Close-out.**

## Non-goals

- Any change to prices, formulas, templates, pricing config, or oracle cellmaps.
- Brand- or model-specific hardware integration (Bluetooth meters, LiDAR, thermal SDKs).
- Payment provider integration; payment staging wording (review pt 16).
- Contractor Foreman replacement / works management.
- An operative login tier.
- Retiring the PWA wizard.
- Customer-facing page redesign (/q, /pay, /report).
- Geocoded travel distance.
- App Store / Play Store public listing.
