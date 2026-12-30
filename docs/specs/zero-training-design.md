# Zero-training mobile app — design language v2

**Status:** BUILT (S4b to S6), live by update 2026-12-30; section 8 has no failures, with the qualifications listed in the progress file. Scope: `mobile/` (Expo SDK 57, React Native 0.86, Reanimated 4.5).
**Brief from the owner:** "modern, clean, crisp, stylish" — not merely functional.
**Companions:** `zero-training.md` (what the app does), `zero-training-build.md` (build contract). This file only says how it looks, moves and feels. Copy stays as it is: the plain-English wording is a strength and nothing here changes a label.

Evidence used: the current-state screenshots in `/home/dominic/app-dc81/logs/ttdp-mobile/` (`s3-*`, `s4-*`), the code in `mobile/theme/` and `mobile/components/`, and reference screenshots saved to `/home/dominic/app-dc81/logs/ttdp-mobile/design-refs/`.

**Not seen:** there is no screenshot of the Rooms list, the room plan, Findings, the number pad or the wall sheet (`s4-*` stops at the sync sheet, `s4-10`). Everything said about those is read from the code (`components/room/RoomPlan.tsx`, `components/ui/NumberPad.tsx`, `components/room/WallSheet.tsx`) and should be re-checked against a device screenshot before sign-off.

---

## 1. Verdict on the current app

### What is good and stays

| Keep | Evidence |
|---|---|
| Plain-English copy ("All sent to the office", "Saved on this phone · 1 to send", "Start with Property") | every screenshot |
| 56dp primary targets, 48dp minimum, 64dp number keys | `tokens.ts` `size` |
| One pinned primary action at the bottom of working screens | `s3-05`, `s4-02` |
| Large-title pattern with collapsing header | `Screen.tsx` |
| Semantic token structure (`ground / surface / sunken / ink / accent / tone`) and per-variant font-scale caps | `colors.ts`, `tokens.ts` |
| Tabular numerals already defined, reduced-motion already respected | `tokens.ts`, `RoomPlan.tsx` |
| Per-wall issue stripes on the plan, spring-eased plan resize | `RoomPlan.tsx` |
| Haptics routed through one module | `components/ui/haptics.ts` |

### What is generic, screen by screen

| Screen (evidence) | Problem |
|---|---|
| **Sign in** (`s3-01`) | Logo floats in an empty top half with no relationship to the form. Fields are borderless grey slabs (`sunken` on `ground`, about 1.1:1 against the page) so they read as disabled. No brand moment: this is the only screen where the bridge appears and it is a static outline. |
| **Today** (`s3-04`) | The 48pt time is the right idea but "pm" is the same size as the digits, so the eye reads a word, not a number. Seven text styles are stacked in one white card with equal gaps: time, name, two address lines, problem, "Office note" label, note. The bottom 20% of the screen is empty. "All surveys 2 ›" is a plain row. The avatar is the only header content. |
| **Sync pill** (`s3-04`, `s3-05`, `s3-07`, `s3-08`, `s4-02`) | A 44dp-tall grey capsule under every title saying everything is fine. It takes the best slot on every screen, looks like a disabled button, and is visually identical whether synced or waiting (`s4-09` differs only by icon and words). |
| **Survey home** (`s3-05`) | Five identical hollow grey circles on a grey rail: no "you are here", no sense of how much each stage holds. Progress is a 6dp grey bar with "0 of 5 done" in body text. Title wraps the address to two lines of 17pt grey. Nothing on the screen is bigger than anything else below the title. |
| **Stage needs list** (`s3-07`) | Red dots for things that are simply not done yet. Red should mean blocked, not "to do". |
| **All surveys** (`s3-08`) | Job cards are four lines of text with one weight change. A submitted job and a live job differ only by a tick glyph and grey title. Search field is the same borderless grey slab. |
| **Account** (`s3-10`) | Email wraps mid-address. "Sign out" is a full-width pink slab with more visual weight than "Sync now". |
| **Property** (`s4-02`, `s4-09`) | The photo prompt is a flat pale-blue block. Date stepper uses two 56dp grey discs (heaviest things in the card, for the least-used control). Eight weather chips are grey capsules with no icons: three rows of identical shapes. The hero photo is a plain rounded rectangle with a 28dp white status disc in the corner, repeated again on the thumbnail directly below. |
| **Photo source sheet** (`s4-03`) | Fine structurally. Sheet has no visible elevation edge in light mode beyond the scrim, and the handle is the only detail. |
| **Dark theme** (`s3-12`, `s3-13`) | Better than a straight inversion (three surface values exist) but flat: card `#151B24` on ground `#0B0F15` with no border or highlight, so cards blur into the page in low light. Same accent, no shadow, no fourth level for sheets. |
| **Plan, number pad, findings** (code) | Plan: floor is a flat `sunken` rectangle, wall labels are 13pt grey captions, no grid, no dimension lines, no selected state beyond the sheet opening. Number pad: twelve grey slabs; the value is 48pt but the unit is 20pt grey beside a text "Clear" button. Stepper: grey discs again. Issue colours collide with status colours: `woodworm` is the same red as `red`, `timber_decay` the same amber as `amber` (`colors.ts` lines 46-49). |

### First-pass critique: confirmed or overturned

| Claim | Ruling |
|---|---|
| Flat grey page, white cards, one weight of visual interest | **Confirmed.** Every screen is `ground` + `surface` cards + one blue button. |
| Grey circular steppers | **Confirmed** (`s4-02`, `Stepper.tsx`). |
| No depth system | **Confirmed.** One 1px/7% shadow in light, none in dark. |
| No motion language | **Mostly confirmed.** One spring, used by the plan and the sheet; press is a 0.98 scale with no easing; no screen-enter, no value-change, no completion motion. |
| No brand moment | **Confirmed.** |
| Numbers are not hero typography | **Partly overturned.** Today's time is 48pt/600 tabular. Everywhere else (progress count, stepper value, dimensions, counts, dates) numbers are body or caption. |
| Status uses plain pills | **Confirmed**, and worse: the "fine" state is as loud as the "problem" state. |
| Photos are plain rounded rectangles | **Confirmed** (`s4-09`). |
| Dark mode is a straight inversion | **Overturned in part.** It is a designed three-level palette, but with no separation device, so it reads as an inversion. |

---

## 2. References studied

Only things actually viewed. Files are in `design-refs/` under the name given.

| Reference | What we take |
|---|---|
| Dribbble — UITOP, *Offline-First Field Service UX* (`dribbble-shot-27774905`) | Dark theme built from stacked surfaces plus 1px hairline borders, not shadows. List rows as icon tile + two lines + trailing status. Part-done items show a small ring in the row. Photos shown inline in the row as a strip with a "2+" counter. Offline shown as a tinted pill with an icon; a conflict as an amber-bordered card. One filled action, one bordered action beneath. |
| Dribbble — UITOP, *Field Service Mobile UX for Daily Jobs* (`27774890`) | Job header: name at title size with the status chip on the same line; then icon + text meta rows (time, address) instead of stacked grey paragraphs. A change shown as struck-through old time → large accent new time. Primary and secondary side by side at the bottom. |
| Dribbble — UITOP, *Mobile Work Order UX* (`27774942`) | Done row = filled tick disc + struck-through muted label. Plain section headings outside the cards. |
| Dribbble — ThyPixel, *Concept: Field service app* (`28012666`) | The same calm tone as our copy ("Saved on this phone / It will send later") set in a quiet inset card rather than a pill. Soft-filled tick discs for done checklist items. |
| Dribbble — Anton Cherniaev, *Construction Inspection App – Field Workflow* (`27692512`) | Camera capture: corner-bracket viewfinder, one-line instruction under it, round translucent close button, translucent pill for the secondary route. Model for meter-photo capture. |
| Dribbble — Anton Cherniaev, *Construction Inspector App* (`27664474`) | Start/empty state: one large soft-shadowed rounded icon tile, a short title, a one-line hint, two big option tiles. Floating pill segmented control. |
| Dribbble — Jann Aliev, *Renovation tracker — Interactive floor plan* (`27980013`) | Plan drawing rules: rooms in a pale fill with thin dark outlines; status as a fill tint; selected room as a 3px dark outline; a legend of dot chips; measurement table with right-aligned numerals and units. |
| Dribbble — Ryan Wei, *Nook — Room Scan* (`28010478`) | The strongest single reference. Hero stat as the page title ("94% covered"). Numeral + small unit + caption label ("68% Scanned", "24.2 m² Area"). A dimension pill sitting on the wall edge ("5.5 m") with node dots at corners. Instruction pill floating over the canvas. Thick dark wall strokes with room names inside. |
| Dribbble — Lu-lu-loom, *Smart Home App: Floor Plan Control* (`27709412`) | A four-cell summary strip (dot + value + caption). Also a caution: the translucent sheet over the plan makes the text behind and on it visibly harder to read. We do not blur over data. |
| Dribbble — Ronas IT, *Fintech Mobile App* (`27579413`) | Number typography: one centred hero amount with a small raised unit; a keypad of bare numerals with no key backgrounds and generous spacing; three equal quick-action tiles (icon over label); near-white cards on a very light page with almost no shadow. |
| Dribbble — Design Monks, *Fintech App Design* (`27673165`) | Greeting header: small greeting line over a bold name beside the avatar; stat cells with caption over value. |
| Dribbble — Mariya Tereshkova, *Cleaning checklist* (`20906692`) | Toggle tiles where the whole tile inverts when on, so state is readable from arm's length. A "1/8" progress pill in the header. One floating pill action. |
| Dribbble — Darya Liohenkaya, *Momentum* (`27364827`) | Day summary card in the brand colour: "1 of 4 completed" + ring + one encouraging line. Completed row gets a tinted fill and a filled tick. Week strip of date chips. Illustrated bottom sheet with two buttons. |
| Dribbble — strangehelix, *asklepios v2 sleep onboarding* (`25371209`) | Calm form flow: one question per block in 22-24pt, option rows about 56dp with the radio on the right, selected = tinted fill + border + filled tick. Hero metric centred with its label beneath. |
| Dribbble — Keitoto, *Fitness Onboarding* (`27018978`) | Three-dash step indicator under the header. Rejected from the same shot: skeuomorphic dials and LED digits. |
| Dribbble — SHEIKH NAEEM, *Real Estate Mobile App UI* (`27718253`) | Photo-led cards: image fills the top of the card at the card's own radius, overlay chip top-right, floating round back button and an "1 / 12" counter on the hero photo. |
| Dribbble search grids — field service, floor plan, fintech (`dribbble-field-service`, `dribbble-grid-*`) | Thumbnail-level only: used to pick the shots above. |
| Figma Community — search "iOS 26 UI kit" and "mobile app ui kit 2026"; Apple's *iOS and iPadOS 26* kit page (`figma-search-*`, `figma-kit-ios26-a/b`) | **Limited.** Without signing in only the cover and description are visible. The description confirms the direction of travel (glass reserved for controls, larger control sizes and corner radii). No component measurements were taken from it. |
| Mobbin (`mobbin-home`, `mobbin-airbnb`) | **Blocked.** Every app URL redirects to the sign-in page. Nothing viewed; no shipped-app reference (Airbnb, Linear, Things, Revolut, Apple Health, magicplan, CompanyCam) informs this document. |

Caveat on the set: these are Dribbble concepts, not shipped products. They are used for visual craft (type, depth, numerals, plan drawing), not for interaction proof.

---

## 3. Design principles

1. **One focal point per screen.** Exactly one element is the largest and highest-contrast thing: a numeral, a photo, the plan, or a ring. Everything else is at most `heading` size. Exactly one filled primary button is visible at a time.
2. **Numbers are the heroes.** Times, measurements, readings, counts and progress are set in the numeral styles with tabular figures and a small unit. A surveyor reads them at arm's length.
3. **Quiet when fine, loud when not.** Healthy status takes no more than 20dp of height and no background. Colour, fill and size are spent only on things that need a decision.
4. **The thumb does the work.** Every action that advances the job sits in the bottom 40% of the screen. The top 25% is for reading only (back and account are the exceptions).
5. **Depth has one rule.** Light comes from above. A thing that floats has a shadow (light) or a lighter surface plus a top hairline (dark). A thing that is part of the page has neither.
6. **Motion confirms, never decorates.** Every animation answers "did that register?" or "where did that go?". Nothing loops, nothing exceeds 700ms, and all of it collapses to a 120ms fade under reduced motion.
7. **The bridge is earned.** The bridge mark appears at three moments only: launch/sign-in, the Today hero as a watermark, and submission. It is never wallpaper.

---

## 4. Tokens v2

All values are dp/pt. Existing token names are kept where they exist so the change is a value swap; new names are marked **new**.

### 4.1 Neutral scale (tinted, hue 214°, never pure grey)

| Step | Hex | | Step | Hex |
|---|---|---|---|---|
| n0 | `#FFFFFF` | | n500 | `#5F6E83` |
| n25 | `#F7F9FC` | | n600 | `#4A586C` |
| n50 | `#F2F5F9` | | n700 | `#364356` |
| n100 | `#E9EEF4` | | n800 | `#232D3A` |
| n200 | `#D9E0E9` | | n850 | `#1A222D` |
| n300 | `#BFC9D6` | | n900 | `#121821` |
| n400 | `#96A3B5` | | n950 | `#0A0E14` |

### 4.2 Colour roles

| Role | Light | Dark | Use |
|---|---|---|---|
| `ground` (level 0) | `#F2F5F9` | `#0A0E14` | page |
| `surface` (level 1) | `#FFFFFF` | `#121821` | cards, list groups |
| `surface2` **new** (level 2) | `#FFFFFF` + elevation 2 | `#1A222D` | bottom action bar, floating chips, toasts' host |
| `surface3` **new** (level 3) | `#FFFFFF` + elevation 3 | `#232D3A` | sheets, menus, the number pad |
| `sunken` (well) | `#E9EEF4` | `#070A0F` | inputs, plan floor, unselected chips, tracks |
| `ink` | `#0B1524` | `#EEF2F7` | primary text |
| `inkMuted` | `#4A586C` | `#A3AFBF` | secondary text |
| `inkSubtle` **new** | `#5F6E83` | `#8492A6` | captions, placeholders, units. Never on `sunken` (light) or `surface3` (dark): use `inkMuted` there |
| `separator` | `rgba(11,21,36,0.08)` | `rgba(255,255,255,0.08)` | dividers inside a card |
| `hairline` **new** | `rgba(11,21,36,0.06)` | `rgba(255,255,255,0.07)` | 1px card edge |
| `accent` | `#0C8CE9` | `#0C8CE9` | brand blue: non-text fills only (ring, progress, selected wall, icon tints, focus ring) |
| `accentFill` **new** | `#0A72C2` | `#0A72C2` | filled primary button background |
| `accentPressed` | `#085FA3` | `#085FA3` | pressed primary |
| `accentInk` | `#0766AE` | `#6CBDFA` | blue text and icons on neutral surfaces |
| `accentSoft` | `#E5F2FD` | `#0F2E47` | secondary button, selected chip fill |
| `onAccent` | `#FFFFFF` | `#FFFFFF` | |
| `hero.bg` **new** | `#0A2A4A` → `#0E3A63` (top-left to bottom-right) | `#0F3355` → `#0A2540` | Today hero card, sign-in top, submit moment |
| `hero.ink` / `hero.inkMuted` **new** | `#FFFFFF` / `#A9C4DE` | same | text on `hero.bg` |
| `backdrop` | `rgba(8,14,24,0.48)` | `rgba(0,0,0,0.64)` | sheet scrim |

Why `accentFill` differs from `accent`: white on `#0C8CE9` is 3.53:1, which fails AA for an 18dp label (AA large text starts at 18.67px bold). White on `#0A72C2` is 5.0:1. The brand blue stays as the colour of everything that is not text-bearing, so the app still reads as the brand.

Dark separation rule: every `surface`, `surface2` and `surface3` view in dark carries a 1px `hairline` border. That, plus four distinct values (`#0A0E14`, `#121821`, `#1A222D`, `#232D3A`) and the well (`#070A0F`), is what makes the dark theme designed rather than inverted.

### 4.3 Semantic colours

Issue types no longer share values with status. Format: solid / soft / ink.

| Key | Light | Dark | Letter + icon (never colour alone) |
|---|---|---|---|
| `damp` | `#3D5BD9` / `#E8EDFD` / `#2A3FA8` | `#7C93FF` / `#1A2350` / `#B4C0FF` | D, `Droplets` |
| `condensation` | `#0E8F9B` / `#DDF4F5` / `#0A6670` | `#3CC2CD` / `#0D3236` / `#8ADFE6` | C, `CloudFog` |
| `timber_decay` | `#9A5B2E` / `#F6EADF` / `#74401B` | `#D09263` / `#35241A` / `#EBBF9C` | T, `TreePine` |
| `woodworm` | `#B0368C` / `#FAE6F3` / `#862468` | `#E571C0` / `#3A1730` / `#F5A9DC` | W, `Bug` |
| `green` (ok / Advisory) | `#178A4C` / `#E2F4E9` / `#0F6636` | `#34B26F` / `#10301F` / `#78D9A4` | `Check` |
| `amber` (attention / Recommended) | `#C97A06` / `#FDF0D8` / `#855000` | `#E59A2B` / `#36270E` / `#F5C36B` | `TriangleAlert` |
| `red` (blocked / Urgent) | `#D13B3B` / `#FCE8E8` / `#A82424` | `#EF6461` / `#3B1A1C` / `#FF9E9B` | `OctagonAlert` |

Measured: every ink-on-soft pair is ≥ 5.8:1; every solid on its card surface is ≥ 3.3:1 (light) and ≥ 5.6:1 (dark). `condensation` and `amber` solids (3.9:1 and 3.4:1 on white) are for shapes and icons only, never text. Photo mark-up inks (`markupInk`) are stored with strokes and do not change.

Usage: `ink` tone for text, `soft` for fills, `solid` for strokes, dots and icons. "Not done yet" is neutral (`inkSubtle` ring), never red.

### 4.4 Typography

**Strategy: one bundled family, Inter (SIL OFL), loaded at runtime with `expo-font` `useFonts`.** Reason: on Android the app currently renders in Roboto at 700, which is what makes `s3-04` to `s4-09` look like a default template; Inter gives identical metrics on both platforms, a tighter display cut for titles, and flat-topped tabular figures that hold up at 56pt. Files (static, 5): `Inter-Regular` (400), `Inter-Medium` (500), `Inter-SemiBold` (600), `Inter-Bold` (700), `InterDisplay-SemiBold` (600, used at ≥ 28pt). Because Android does not synthesise weights for custom fonts, each variant names its `fontFamily` explicitly and omits `fontWeight`.

The scale below is also valid on the system font: ship the scale first, swap the family second (section 7).

| Variant | Size / line | Weight | Tracking | Family | Use |
|---|---|---|---|---|---|
| `numeralHero` **new** | 56 / 60 | 600 | −1.6 | InterDisplay | one per screen: next job time, keypad value, submit count |
| `numeralDisplay` | 40 / 44 | 600 | −1.0 | InterDisplay | ring centre, room area, reading entry |
| `numeral` | 28 / 32 | 600 | −0.5 | InterDisplay | stepper value, stat cells, keypad keys |
| `numeralSmall` | 17 / 24 | 600 | 0 | Inter | inline dimensions, counts in rows |
| `display` | 32 / 36 | 700 | −0.8 | Inter Bold | large screen title |
| `title` | 24 / 30 | 700 | −0.5 | Inter Bold | sheet titles, customer name on hero |
| `heading` | 20 / 26 | 600 | −0.3 | Inter | section headings, card titles |
| `body` | 17 / 24 | 400 | −0.1 | Inter | default |
| `bodyStrong` | 17 / 24 | 600 | −0.1 | Inter | row titles |
| `label` | 15 / 20 | 500 | 0 | Inter | chips, secondary lines |
| `caption` | 13 / 18 | 500 | +0.1 | Inter | meta, units, helper text |
| `overline` **new** | 12 / 16 | 600 | +0.8, uppercase | Inter | eyebrows above titles, stat captions |
| `button` | 17 / 22 | 600 | −0.1 | Inter | all buttons |

Numeral rules:
- Every numeral style sets `fontVariant: ['tabular-nums']`.
- **Unit style:** a unit (m, m², %, °C, pm) is a separate `Text` on the same baseline at 0.42 × the numeral size (56 → 24, 40 → 17, 28 → 13), weight 500, colour `inkSubtle` (or `hero.inkMuted`), with a 4dp gap (2dp for %). Example: **9:00** pm, **3.45** m, **24** %.
- A numeral is never coloured by status; a status chip sits beside it.
- Existing `fontScale` caps stay; add `numeralHero: 1.15`, `overline: 1.3`.

### 4.5 Spacing and radius

Spacing (4pt base): `xxs 2, xs 4, sm 8, md 12, lg 16, xl 20, xxl 24, xxxl 32`, plus **new** `huge 40`, `giant 56`. (`xl` changes 24 → 20 and `xxl` 36 → 24; grep usages when migrating.)

| Rhythm token | Value | Meaning |
|---|---|---|
| `gap.gutter` | 20 | screen edge |
| `gap.row` | 8 | between sibling controls |
| `gap.group` | 16 | between blocks inside a section |
| `gap.section` | 32 | between sections |
| card padding | 20 | all cards |
| title → first block | 24 | |

Radius: `xs 6` (badges), `sm 10` (keys, small tiles), `md 14` (inputs, thumbnails), `lg 16` (buttons, tiles), `card 24`, `hero 28`, `sheet 32` (top corners only), `pill 999`. Nested rule: inner radius = outer radius − padding, floor 10.

### 4.6 Elevation

One light direction: straight down. Use RN `boxShadow` (already used in `tokens.ts`).

| Level | Light | Dark | Use |
|---|---|---|---|
| `flat` | none | none | things on the page; `sunken` wells |
| `raised` (e1) | `0 1px 2px rgba(11,21,36,0.06)` + 1px `hairline` border | 1px `hairline` border, no shadow | cards, list groups |
| `floating` (e2) **new** | `0 6px 16px rgba(11,21,36,0.10), 0 1px 3px rgba(11,21,36,0.06)` | `surface2` + `hairline`, `0 6px 16px rgba(0,0,0,0.40)` | bottom action bar, hero card, floating pills, toast |
| `overlay` (e3) | `0 -8px 40px rgba(11,21,36,0.18)` | `surface3` + `hairline`, `0 -8px 40px rgba(0,0,0,0.55)` | sheets, menus |

Hairline instead of shadow when: the view is inside another card; the view is a row in a list of more than 8; dark theme `raised`. Never both a shadow and a visible 1px `separator`-strength border on the same view in light.

### 4.7 Blur and glass

`expo-blur` is not installed and this spec does not add it.

- **Where translucency is used (no blur needed):** camera and photo-viewer chrome only, as scrims over imagery: `rgba(8,14,24,0.55)` discs and pills with white icons.
- **Where a "frosted" look is wanted** (bottom action bar, collapsed header): an opaque-enough surface, `surface2` at 96% alpha, plus the top hairline. It reads as glass without sampling what is behind it.
- **Never:** behind form fields, numerals, the plan, list rows, sheets with content, or any text below `heading` size. (See the legibility loss in `dribbble-shot-27709412`.)
- If a native build happens for another reason, real blur may be added on iOS only for the two bars, with this 96% surface as the Android and reduced-transparency fallback.

### 4.8 Motion

Reanimated `withSpring` presets (`mass: 1` throughout):

| Preset | Stiffness | Damping | Feel | Use |
|---|---|---|---|---|
| `spring.press` **new** | 420 | 30 | instant, no overshoot | press-in scale |
| `spring.snappy` **new** | 380 | 30 | crisp | chip select, switch thumb, tile invert, segmented thumb |
| `spring.gentle` (replaces current 260/26) | 220 | 26 | settled | sheets, plan resize, layout changes |
| `spring.pop` **new** | 260 | 14 | one visible overshoot | completion tick, ring finishing, stepper value bump |

Durations (ms): `fast 120`, `base 200`, `slow 320`, `count 600`, `ring 700`. Easing for timed moves: `Easing.out(Easing.cubic)`.

| Event | What animates |
|---|---|
| Press in | scale → 0.97 (`spring.press`), background to pressed colour in 80ms. Cards 0.985. Keys: no scale, fill flash only |
| Press out | scale → 1 (`spring.snappy`) |
| Screen enter | direct children of the scroll body rise 12dp and fade in over 280ms, staggered 40ms, first 6 only. The large title does not animate |
| Value change | numeral swap: old digits move up 8dp and fade, new arrive from 8dp below, 180ms; stepper value also scales 1.12 → 1 (`spring.pop`) |
| Progress | ring and bars animate to the new value over `ring` 700ms; the count beside them uses the numeral swap |
| Selection | chip/tile fill cross-fades 120ms; the tick or icon scales 0.6 → 1 (`spring.snappy`) |
| Stage completed | node tick is drawn by stroke-dashoffset over 300ms, node scales 1 → 1.15 → 1 (`spring.pop`), rail segment below fills downward over 320ms |
| Sheet | open `spring.gentle`; close 200ms timed; scrim opacity follows position (already implemented) |
| Toast | rises 16dp + fade, 200ms |
| Submit | see "Submission moment" in section 5 |

Reduced motion: every item above becomes a 120ms opacity change; rings and bars jump to value; no stagger.

Haptic map (extend `haptics.ts`; all JS, `expo-haptics` is installed):

| Name | iOS | Android | Fired by |
|---|---|---|---|
| `tap` | impact Light | `Keyboard_Tap` | buttons, rows, keys, wall tap |
| `select` | selection | `Context_Click` | chips, switches, steppers, segmented, date change |
| `commit` | notification Success | `Confirm` | keypad Done/Next, photo saved, stage completed |
| `warn` **new** | notification Warning | `Reject` | validation message shown, range error on the keypad |
| `error` **new** | notification Error | `Reject` | send failed, sign-in refused |
| `celebrate` **new** | impact Heavy then, 120ms later, notification Success | `Long_Press` then `Confirm` | survey submitted |

No haptic on scroll, on screen enter, or on automatic sync changes.

---

## 5. Component redesigns

### Primitives in `mobile/components/ui/`

**Button** — Problem: flat fill, same blue for fill and brand, no depth, press is an un-eased 0.98. New: height 56 (48 small), radius 16, label `button`, icon 20 at 8dp gap.
- `primary`: `accentFill`, white label, 1px inner top highlight `rgba(255,255,255,0.18)`, shadow `0 4px 12px rgba(10,114,194,0.28)` (light only). Pressed `accentPressed`, shadow removed.
- `secondary`: `accentSoft` fill, `accentInk` label, no shadow.
- `outline` **new**: transparent, 1.5px `n300` (dark `n700`) border, `ink` label. For the second action in a pair.
- `quiet`: no fill, `accentInk`; pressed `sunken`.
- `danger`: no fill, `red.ink` label, 1.5px `red.soft` border. No more full-width pink slab.
- Disabled: `sunken` fill, `inkSubtle` label, no shadow. Loading: spinner replaces content at fixed width (keep the current `collapsable={false}` guard).

**Card** — Problem: one treatment for everything. New: radius 24, padding 20, `raised`. Variants: `plain` (default), `hero` (radius 28, `hero.bg` gradient, `floating`), `inset` (`sunken`, no shadow, radius 16, for helper notes such as "Saved on this phone"), `tone` (soft fill + 1px solid-tone border at 30% alpha). Pressable cards scale 0.985 and darken 4%.

**Chip / ChoiceChip** — Problem: grey capsules, selection shown by a 2px border that shifts weight only slightly (`s4-02`). New: height 44 visual inside a 48 hit area, radius pill, horizontal padding 16, optional 18dp leading icon. Unselected: `surface` fill + 1px `n200` border (dark: `surface2` + `hairline`), `ink` label. Selected: `accentSoft` fill, 1.5px `accent` border, `accentInk` label, and a 16dp `Check` slides in from the left (width animates 0 → 22). Toned chips use the tone's soft/solid/ink. Weather chips get icons (`Sun`, `CloudRain`, `CloudDrizzle`, `Cloud`, `Snowflake`, `ThermometerSnowflake`).

**SwitchCard** — Problem: looks like any other card. New (from the cleaning-checklist tiles): min height 72, radius 16. Off: `surface` + `hairline`, title `bodyStrong`, helper `label`/`inkMuted`. On: whole card `accentSoft` with 1.5px `accent` border and the leading icon tile turns `accent` with a white icon. Switch track 52 × 32, thumb 28 with `0 1px 3px rgba(0,0,0,0.2)`; thumb travels with `spring.snappy`. Revealed child content fades in 200ms under a `separator`.

**TrafficLight** — Keep the three segments. New: height 76, radius 16, gap 8. Unselected: `surface` + `hairline`, icon 24 in the tone's solid, label `label`/`ink`. Selected: tone soft fill, 1.5px solid border, label in tone ink, icon stroke 2.5, plus a 6dp solid dot above the icon. Description line beneath stays.

**ListRow** — New anatomy: min height 64, 16dp horizontal padding, optional 40 × 40 radius-12 icon tile (`sunken` fill, 20dp `inkMuted` icon), title `bodyStrong`, subtitle `label`/`inkMuted`, trailing value in `numeralSmall`, chevron 18dp `n400`. Divider `separator` inset to the text edge (72dp when a tile is present).

**LargeTitle** — Eyebrow becomes `overline` in `accentInk` (e.g. "TT-2026-0037 · TODAY 9:00 PM" already tabular). Title `display`. Subtitle `body`/`inkMuted`, max 2 lines. Gap eyebrow → title 4, title → subtitle 6.

**ProgressBar** — Height 8, track `sunken`, fill `accent`, animated width. Used only in dense rows. The survey home uses the ring instead.

**ProgressRing** **new** — SVG. Sizes 120 (stroke 10) and 44 (stroke 5). Track `sunken` (on hero: `rgba(255,255,255,0.14)`), progress `accent` (on hero: `#FFFFFF`), round caps, starts at 12 o'clock. Large size centre: `numeralDisplay` count ("2") with unit-style "of 5". Complete: stroke turns `green.solid`, centre becomes a drawn tick.

**Sheet** — Radius 32 top, `surface3`, `overlay` elevation, handle 36 × 5 `n300` at 8dp from the top, title `title` at 20dp inset, content padding 20, max height 90% of the window. Dark: 1px `hairline` top edge. Drag-to-dismiss and spring already exist; change spring to `spring.gentle`.

**NumberPad** — Problem: twelve grey slabs compete with the value. New, top to bottom:
1. Field label `overline`/`inkMuted` ("LENGTH OF THE FRONT WALL").
2. Value row, centred: value in `numeralHero` + unit in unit style. Empty state shows "0" in `n300`. Range/format error: value shakes 6dp twice (160ms), message in `label`/`red.ink` beneath, haptic `warn`.
3. Keys: 4 rows × 3, each 72dp tall, **no fill at rest**; digits in `numeral`; pressed state is a `sunken` radius-10 flash (80ms in, 160ms out). 1px `separator` grid lines are not drawn.
4. Delete key shows `Delete` icon 26dp; long-press clears (replaces the separate "Clear" text button).
5. Footer: primary "Next: {field}" (or "Done"), quiet "Done" beneath when Next exists.
Every digit press uses the numeral swap on the value.

**Stepper** — Problem: two 56dp grey discs dominate. New: one capsule, height 56, radius 16, `sunken` fill, containing [− 56 wide] [value, min width 56, `numeral`] [+ 56 wide]; icons 22dp `ink`; a 1px `separator` between segments. Disabled side at 35% opacity. Value bump on change. Label sits to the left in `body`.

**Date stepper** (in `Property.tsx`) — Same capsule at full width: chevrons at each end, centre shows "Tue 29 Dec" in `bodyStrong` with "Today" in `caption`/`accentInk` beneath. Day changes slide the label 12dp in the direction of travel.

**TextField / NotesField / search** — Problem: borderless grey slab. New: height 56, radius 14, `surface` fill, 1px `n200` border (dark: `sunken` fill + `hairline`), 16dp padding, label above in `label`/`inkMuted` at 8dp gap. Focus: 2px `accent` border and a `0 0 0 4px rgba(12,140,233,0.16)` ring. Error: 2px `red.solid` border + message in `caption`/`red.ink` with `OctagonAlert` 14dp. Search adds a 20dp `Search` icon at 16dp and a clear button.

**SyncPill → SyncStatus** — Problem: loud when fine. New, two forms:
- *Quiet* (`synced`): one line, no background, 20dp tall: 8dp `green.solid` dot + "All sent to the office" in `caption`/`inkSubtle`. Sits directly under the title block. Still tappable (48dp hit slop) to open the sync sheet.
- *Active* (`syncing`, `waiting`, `offline`, `attention`, `signed_out`): pill, height 36, radius pill, padding 12, 16dp icon + `label`. `waiting`/`syncing`/`offline` use `accentSoft` + `accentInk` (syncing icon rotates 1 turn/1.2s; not under reduced motion); `attention`/`signed_out` use `amber.soft` + `amber.ink`. When the pill is active it also pins to the collapsed header as a 28dp icon-only disc so it survives scrolling.
- Changing between forms cross-fades 200ms. Copy is unchanged.

**Toast** — `surface3` inverted is kept. Radius 16, min height 52, `floating` elevation, 16dp padding, leading 20dp icon, action in `button` style text. Sits 12dp above the bottom action bar.

**Skeleton** — Blocks in `sunken`, radius matching what they stand for; replace the opacity pulse with a single 1.2s left-to-right highlight sweep (SVG gradient, 30% white in light, 6% in dark); static under reduced motion. Skeletons mirror the real layout: hero card block, ring disc, five rows.

**EmptyState** — Anatomy: 96 × 96 radius-28 tile (`surface`, `floating`) holding a 40dp `accent` line icon; 20dp gap; `heading` title; `body`/`inkMuted` one-liner, max width 280; optional secondary button. Vertically centred in the free space, offset 40dp upward. One empty state ("No surveys today") uses the bridge mark at 120dp in `n300` instead of the tile.

**Error state** — Same anatomy with the tile icon in `amber.solid`, a plain-English cause, and one primary "Try again". Never a red full-screen.

**BridgeMark** — Add props: `progress` (0-1, stroke-dash draw-in of the arch, then hangers left to right) and `tone` (`accent`, `white`, `muted`). Geometry in `bridgeGeometry.ts` is untouched.

### Recurring patterns

**Today header** **new** — Row 1: greeting block left ("Good morning," `label`/`inkMuted` over first name in `title`), avatar 44dp right. Row 2 (24dp below): date in `overline`/`accentInk` ("TUESDAY 29 DECEMBER"). Row 3: day summary strip, one `surface` `raised` card, radius 20, three equal cells divided by `separator`: value in `numeral` + caption in `overline`/`inkSubtle` — "2 SURVEYS", "1 DONE", "9:00 pm NEXT". Sync status (quiet form) sits under the strip.

**Next-job hero card** — Replaces the white `HeroCard`. `Card` variant `hero`, padding 24, `floating`.
1. Top row: `overline` in `hero.inkMuted` ("NEXT SURVEY") left; issue chip right (e.g. "Damp", tone soft at 100% on the navy).
2. Time: `numeralHero` white, "pm" in unit style `hero.inkMuted`. Beside it, right-aligned, a relative line in `label`/`hero.inkMuted` ("in 40 min" / "now").
3. Name `title` white. Address as one meta row: 16dp `MapPin` + `body`/`hero.inkMuted`, max 2 lines.
4. Reported problem and office note collapse into one `inset`-style block on the navy (`rgba(255,255,255,0.08)`, radius 14, padding 12): problem in `body` white, note in `label`/`hero.inkMuted` prefixed by a 14dp `StickyNote` icon.
5. If started: small ring (44) + "2 of 5 done" in `label` white.
6. Actions: primary "Start survey" (on navy the primary is **white fill, `#0A2A4A` label** so it stays the single brightest thing) flex 1; "Navigate" as a 56 × 56 radius-16 tile, `rgba(255,255,255,0.12)`, white `Navigation` icon, label moved to accessibility only.
7. Watermark: bridge mark, white at 6% opacity, 220dp wide, bottom-right, clipped by the card.

**Job card** (All surveys, later-today list) — `surface`, `raised`, radius 20, padding 16, min height 88. Left: time column 64dp wide — time in `numeralSmall`, "pm" unit style beneath, or day ("Mon 6") for other days. A 1px `separator` vertical rule. Middle: name `bodyStrong`, address `label`/`inkMuted` (1 line), then a chip row: status chip + issue chips (24dp tall, `caption`). Right: 44dp ring when started, a 24dp `green.solid` filled tick when submitted, chevron otherwise. Submitted cards keep full-contrast text; the tick and a "Submitted" chip carry the state (no greying of the name).

**Status chip** — Height 24, radius 6, padding 8, `caption` 600, 12dp icon. `On this phone` = `accentSoft`/`accentInk` + `Smartphone`; `Submitted` = `green.soft`/`green.ink` + `Check`; `Needs attention` = `amber`; `Blocked` = `red`.

**Survey hero header** **new** — Under the back button: `overline` reference + time; `display` customer name (2 lines max, shrink to 28 before wrapping a third); address meta row. Then a `surface` `raised` card, radius 24, padding 20, in one row: ring 120 on the left (count + "of 5"), and on the right `heading` "Next: Property" over `label`/`inkMuted` "Front photo needed" and a `caption` estimate of what is left ("11 things left"). Sync status beneath.

**Stage timeline** (replaces `StageList` visuals; structure unchanged) — Row min height 76. Rail 2dp. Node 32dp:
- `todo`: 2px `n300` ring, the stage number inside in `caption`/`inkSubtle`.
- `current` (first not-done stage): 2px `accent` ring, filled 12dp `accent` centre, and a 44dp `accentSoft` halo behind it. Row background `accentSoft` at 50%, radius 16, inset 8dp from the card edge. This is the "you are here" the screen lacks.
- `started` (not current): 2px `accent` ring with a 270° arc drawn proportionally to things done.
- `done`: filled `green.solid` disc with white tick; title stays `ink`; summary becomes `green.ink` ("3 rooms · 4 findings").
- Rail segment under a done node is `green.solid`; otherwise `n200`.
Right side: a count chip ("2 left", 24dp, `sunken`, `caption`) then the chevron. Red is used only when the submit check has failed that stage: chip becomes `red.soft`/`red.ink` with `OctagonAlert`.

**Needs list** (`Outstanding.tsx`, `s3-07`) — Hollow 10dp `n300` rings instead of red dots; each row becomes tappable and scrolls to its field; done items get a `green.solid` tick and strike-through `inkSubtle` text. Header "What this needs" gains a count chip.

**Photo hero** (front of property) — 4:3, radius 24, `raised`. Bottom 72dp carries a gradient scrim (`rgba(0,0,0,0)` → `rgba(0,0,0,0.55)`) with the caption in `bodyStrong` white bottom-left ("Front of the property") and a photo counter pill bottom-right ("1 / 3", scrim pill, `caption`, tabular). Send status top-right as a 28dp scrim disc: nothing when sent; `Clock` white when waiting; `TriangleAlert` on `amber.solid` when failed. Empty: dashed 1.5px `accent` border (dash 6/6), `accentSoft` fill, 56dp `accent` disc with a white `Camera` 24dp, prompt in `heading`/`accentInk`. The empty hero pulses once on screen enter (scale 1 → 1.02 → 1, 600ms) and never again.

**Photo tile** — 88 × 88 (strip) or (width − gutters − 2 × 8) / 3 square (grid), radius 14, 1px `hairline`. Status badge bottom-right 22dp: scrim disc + 12dp white icon (replaces the 28dp white disc). Marked-up photos get a 22dp badge bottom-left with `PenLine`; voice notes `Mic`. Press: scale 0.96. New photo arrives with scale 0.8 → 1 and opacity (`spring.pop`). "Add photo" tile is first: `accentSoft`, 1.5px dashed `accent`, `Camera` 24dp, no text when at least one photo exists.

**Bottom action bar** — `surface2` at 96% alpha, `floating` elevation inverted (`0 -6px 16px …`), no hairline in light, `hairline` top in dark. Padding 12 top, `max(inset, 12)` bottom, gutter 20. Above it a 24dp gradient fade from transparent to `ground` so content dissolves rather than being cut. One primary, optionally preceded by a 56 × 56 `outline` icon button (back a stage, or the talk-through mic). Label pattern stays "Next: Outside".

**Stage step dashes** **new** — In the header of every stage screen, under the title: five 24 × 4 radius-2 dashes, 4dp gaps; done `green.solid`, current `accent`, rest `n200`. Replaces nothing; gives position inside the flow.

**Section** (`capture/Section.tsx`) — Heading `heading` outside the card, optional right-aligned `caption`/`inkSubtle` hint ("optional", "2 of 3"). One question per card; never two unrelated questions in one card.

**Room plan canvas** (`RoomPlan.tsx`) — The app's signature view; currently the plainest.
- *Canvas card:* `surface`, `raised`, radius 24, no padding; height as now.
- *Paper:* a dot grid over the whole canvas: 1.5dp dots, `n200` (dark `n800`), 16dp pitch, drawn once as an SVG `Pattern`. Dots fade to 0 opacity over the outer 24dp.
- *Floor:* `surface` in light (so the room is brighter than the paper), `n850` in dark, with the grid visible through at 50%.
- *Walls:* 8dp stroke, `ink` (`n100` in dark), square joins at corners (draw corner squares so strokes meet cleanly; no round caps). Open sides: 2dp `n400`, dash 2/6. Ghost (no dimensions yet): 2dp `n300`, dash 8/8, with a centred instruction pill.
- *Affected wall:* stroke in the issue solid; two or more issues as equal parallel stripes (existing logic), 8dp total. Plus a 6dp soft-tone band on the room side of the wall, 20dp deep, fading inward, so affected walls are visible without colour vision via the band's presence and the letter badge.
- *Selected wall:* the wall keeps its colour and gains a 14dp `accent` underlay at 28% opacity, and 10dp `accent` node dots (white 2dp ring) at both ends. Unselected walls drop to 60% opacity while a wall sheet is open.
- *Dimension labels:* pill centred on the wall, outside the room: `surface`, `hairline`, radius pill, height 26, padding 10; value in `numeralSmall` + unit style "m". Side walls rotate the pill 0° (keep text horizontal) and sit outside left/right. Wall name ("Front") moves inside the room edge in `overline`/`inkSubtle`. Values use the numeral swap when edited.
- *Readings:* each moisture reading is a 22dp dot on the inside face at its position: `surface` fill, 2px border in `green/amber/red.solid` by threshold, the value inside in 11pt 600 tabular; the highest on each wall is 28dp. A reading is never shown by colour alone: the number is always inside.
- *Issue badges:* 22dp radius-6 squares with the letter (D/C/T/W), tone soft fill, tone ink text.
- *Centre:* room name `heading`, then area in `numeralDisplay` + unit "m²", then a `caption` ("ceiling 2.4 m").
- *Motion:* resize with `spring.gentle` (existing); on first valid dimensions the walls draw in clockwise by stroke-dashoffset over 480ms; a tapped wall pulses its underlay once.

**Elevation view** (`Elevation.tsx`) — Same paper, stroke and reading-dot rules as the plan; floor line 3dp `ink`; a dashed 1dp `n400` line at 1 m with an `overline` "1 m" label; affected height as a soft-tone fill from the floor with a solid top edge.

**Wall sheet** (`WallSheet.tsx`) — Title row: wall name `title` + its dimension pill. A mini-plan 64dp in the title row with this wall highlighted. Body order: issue tiles (2 × 2 grid of SwitchCard-style tiles, 72dp, icon + name, inverting to the issue's soft/solid when on), then readings (stepper capsule or keypad), then photos strip. One primary "Done" in the sheet footer.

**Issue tile** — As above; the tile's icon tile uses the issue solid with a white icon when on.

**Findings card** — Left 4dp bar in the issue solid, full card height, inside the card radius. Title `bodyStrong`, location `label`/`inkMuted`, urgency chip (status chip style with the traffic-light icon), photo strip of up to three 56dp tiles with a "+2" tile. Source "ai" items carry a `Sparkles` 14dp badge and the word "Suggested" until accepted.

**Loading** — First load of a screen shows its skeleton for at least 300ms and at most until data; never a centred spinner on a blank page. Button-level work uses the button's own spinner.

**Submission moment** **new** — Full-screen, `hero.bg`. Sequence (total 1.9s, then holds):
1. 0ms: screen fades in 200ms; haptic `celebrate`.
2. 100-900ms: bridge mark (white, 200dp) draws: arch by stroke-dashoffset 500ms, hangers left to right 30ms apart.
3. 700ms: a 96dp ring closes around a tick beneath the mark (`ring` duration, tick drawn last 300ms).
4. 1100ms: "Sent to the office" in `display` white rises 12dp; beneath, in `body`/`hero.inkMuted`, the customer name and three stat cells (rooms, findings, photos) in `numeral` white with `overline` captions, counting up over `count` 600ms.
5. 1500ms: white-fill primary "Back to today" and quiet "View what was sent" fade in.
If offline: identical, but the title is "Saved. It will send when you have signal" and the ring stays `amber.solid` at 100% with a `CloudOff` centre. Reduced motion: final frame, 120ms fade.

**Branded launch and sign-in** **new** — The native splash is unchanged (changing it needs a build). The first JS frame matches it, then: the top 44% of the screen is `hero.bg` with the bridge mark in white (240dp) drawing in over 700ms and the wordmark fading in beneath; the form sits on a `surface` panel that overlaps the hero by 32dp with radius 32 top corners and `overlay` elevation, rising 24dp on enter. Title "Sign in" `display`; helper `body`/`inkMuted`; two fields (new TextField); primary "Sign in" at the bottom of the panel. With the keyboard up the hero compresses to 96dp and the mark scales to 96dp. Wrong password: field shake + `error` haptic + inline message (copy unchanged). The lock screen (`lock.tsx`) reuses the hero with the mark at 120dp and one white-fill button.

---

## 6. Screen-by-screen direction

| Screen | Layout | Focal point | Thumb zone | The crafted detail |
|---|---|---|---|---|
| **Sign in** | Navy hero 44% + overlapping form panel | Bridge mark drawing in | Fields and "Sign in" in the lower 56% | The arch draws itself once, hangers following left to right |
| **Lock** | Full navy, mark, name, one button | Mark | "Unlock" at the bottom | Mark at rest, one soft pulse when biometrics are requested |
| **Today** | Greeting row → date overline → summary strip → hero card → "Later today" job cards → "All surveys" row | The time on the hero card (`numeralHero`) | "Start survey" and Navigate sit at 55-70% of screen height; later jobs below | "in 40 min" counts down live beside the time |
| **Today, nothing booked** | Greeting, strip (zeros), bridge-mark empty state, "All surveys" outline button | Bridge mark in `n300` | The one button | Mark sits on a faint horizon line the width of the screen |
| **All surveys** | Title → search → grouped job cards (Today, Upcoming, Earlier) with sticky `overline` group labels | Search field when empty, first card otherwise | Cards | Time column aligns across cards because numerals are tabular |
| **Survey home** | Hero header → ring card → stage timeline → About this job → pinned "Start with Property" / "Continue: Rooms" | The 120dp ring | Pinned primary; current stage row is within reach on a 6.1in screen | The current stage's halo, and the ring and rail advancing together when you return from a completed stage |
| **Property** | Step dashes → photo hero → "When, and what was it like?" (date capsule, weather chips with icons, temperature) → type → construction → build year | The front photo | Pinned "Next: Outside"; chips and capsule mid-screen | Once the photo is taken, its caption and counter sit on a scrim like a real photograph caption |
| **Outside** | Step dashes → elevation tabs (Front / Left / Rear / Right as a segmented control, 44dp, sliding thumb) → defect tiles → photos per elevation | The selected elevation's photo strip | Defect tiles, pinned "Next: Rooms" | Segmented thumb slides with `spring.snappy`; each tab shows a count dot when it has findings |
| **Rooms list** | Step dashes → room cards (mini-plan 56dp + name + area numeral + issue badges + ring) → "Add a room" dashed tile | The mini-plans | "Add a room" pinned as the primary when there are no rooms; "Next: Whole property" otherwise | Each card's mini-plan is the real geometry with affected walls coloured |
| **Room** | Header (room name, area) → plan canvas (about 45% of height) → wall list / issues beneath → pinned "Done with this room" | The plan | Walls are tappable on the plan and repeated as rows in the lower half, so every wall is reachable by thumb | Dimension pills ride the walls and digits roll as you type |
| **Dimensions entry** | Number pad sheet over a dimmed plan; the wall being measured stays highlighted above the sheet | The `numeralHero` value | The whole pad | "Next: Right wall" walks the room clockwise and the highlight moves with it |
| **Wall sheet** | Title + mini-plan → issue tiles → readings → photos → Done | Issue tiles | Everything; sheet content starts at 40% height | Turning an issue on recolours the wall on the plan behind the scrim in the same frame |
| **Findings** | Step dashes → summary strip (urgent / recommended / advisory counts as stat cells) → finding cards grouped by room → "Add a finding" | The three counts | Cards and the add action | Counts are numerals with the traffic-light icon, not coloured text |
| **Works** | Proposed work items grouped by issue type; each a row with a checkbox tile, name, quantity in `numeralSmall` with unit, and a "why" line linking to the finding | The group currently needing a decision (first with an unconfirmed item) | Rows and their quantity capsules; pinned "Next: Whole property" | Quantity edits use the same numeral swap; accepted items settle with a tick draw |
| **Whole property** | Short question cards, one question each: SwitchCards and choice rows (56dp, radio right, tinted when chosen) | The first unanswered card (others at 100% opacity but only it has the `accent` left bar) | All controls | Answering scrolls the next unanswered card to 30% from the top |
| **Check & submit** | Ring card (things left) → checklist grouped by stage, each line tappable to jump there → summary of what will be sent (rooms, findings, photos, as stat cells) → pinned "Submit survey" | The ring; when zero left it turns green and the button enables | Pinned primary; checklist rows | When the last item clears, the ring closes, turns green and the button's shadow fades in: the screen visibly becomes ready |
| **Submitted** | Submission moment (section 5) | The mark and tick | Two buttons at the bottom | The draw-in |
| **Talk-through tray** | Mic is a 56dp `outline` icon button left of the primary in the bottom bar. Hold: bar expands upward into a 160dp tray (`surface3`, radius 28 top) with a live level meter (24 bars, 3dp wide, `accent`, heights driven by input level) and "Listening… let go to finish". Release: tray becomes a sheet of proposal cards | The level meter while holding; the first proposal card after | Hold target is in the bottom-left corner zone; Accept/Dismiss buttons are at the bottom of each card | Proposal cards arrive staggered 60ms; each has a 4dp tone bar, a `Sparkles` "Suggested" chip, the value in `numeral` if it is a reading, and two 48dp buttons: "Add" (secondary) and "Not this" (quiet). Accepted cards collapse upward with a tick; "Add all" appears when more than two remain |
| **Meter-photo capture** | Full-screen camera. Corner-bracket viewfinder 280 × 140, radius 20, 3dp white brackets 28dp long; outside the frame dimmed `rgba(0,0,0,0.45)`. Instruction pill under the frame: "Fill the frame with the display". Scrim close disc top-left, torch disc top-right. 76dp shutter (white ring 4dp, white disc 60dp) bottom-centre; "Type it instead" scrim pill beneath | The viewfinder | Shutter and the fallback pill | After capture the frame freezes, brackets close inward 8dp, and a result card rises: the read value in `numeralHero` with its unit, "Is this right?", primary "Yes, use 24%" and outline "Change it" (opens the number pad pre-filled). The app never commits a read value without that confirmation |
| **Photo viewer / mark-up** | Photo edge to edge on black; scrim discs for close and more; tool row at the bottom: three ink swatches (36dp, selected has a 3dp white ring), undo, voice note, Done | The photo | Tool row | Selected ink swatch lifts 4dp |
| **Account** | Avatar 72 + name `title` + email `label` (one line, middle-ellipsis) → Sync card (last sync time as `numeralSmall`, secondary "Sync now") → appearance → version `caption` → `danger` "Sign out" as a text-weight button | Name | "Sync now" | Version line shows a `green` dot when the app is on the latest update |
| **Sync sheet** | Sheet: state headline `title` + one line; list of what is waiting (ListRow with icon tile, item, size, per-item status chip); primary "Send now" when online | The headline | Primary | Rows tick off one by one as they send |

---

## 7. Implementation notes

### Over-the-air (JS and assets only) — everything in this spec

| Work | Notes |
|---|---|
| All token changes (colour, type scale, spacing, radius, elevation, motion) | `theme/colors.ts`, `theme/tokens.ts`. `boxShadow` is already in use |
| Inter font | Add the five `.ttf` files under `mobile/assets/fonts/`; load with `useFonts` in `app/_layout.tsx`; keep the splash up until loaded; fall back to the system font on failure. `expo-font` is already a dependency and plugin. **Unverified here:** confirm on a preview channel that the fonts arrive through an update before relying on it; if they do not, embed them in the next build and ship the scale on the system font meanwhile |
| Gradients (hero card, scrims, bottom fade, skeleton sweep) | `react-native-svg` `LinearGradient` (installed) behind the content. `@shopify/react-native-skia` (installed) is available but not required |
| Ring, step dashes, plan paper, tick draw, bridge draw-in, level meter | `react-native-svg` + Reanimated `useAnimatedProps` (pattern already in `RoomPlan.tsx`) |
| Springs, stagger, numeral swap, layout transitions | Reanimated 4.5 (installed) |
| New haptics | `expo-haptics` (installed) |
| Icons | `lucide-react-native` (installed); stroke 2, 2.25 at ≤ 16dp |
| Camera chrome for meter capture | `expo-camera` (installed) |

### New native dependencies

**None recommended. No further native build is required by this spec.**

Deliberately left out: `expo-blur` (real backdrop blur; replaced by the 96% surfaces), `expo-linear-gradient` (covered by SVG), `expo-symbols`, Lottie (celebration is SVG + Reanimated). If a build is ever cut for another reason, the only candidates worth riding along are `expo-blur` (iOS bars only) and embedding the fonts at build time; both are optional polish. Changing the native splash image or app icon would also need a build and is not requested here.

### Suggested order (each step is one OTA update)

1. Tokens v2 + Button/Card/Chip/TextField/SyncStatus (changes every screen at once).
2. Font swap.
3. Today (header, strip, hero card) + survey home (ring, timeline).
4. Plan canvas, number pad, stepper, wall sheet.
5. Photos, sheets, empty/loading/error, motion pass.
6. Sign-in hero, submission moment.

### Performance guards (mid-range Android)

- At most 6 views with `boxShadow` on screen; never on rows inside a list longer than 8 (hairline instead). No shadow on anything that animates size.
- Animate only `transform` and `opacity` on views; SVG props only via `useAnimatedProps`. No animated `height` except the plan (existing) and the talk-through tray.
- Plan dot grid is one `Pattern`, not individual circles. Cap the canvas at the current `MAX_DRAW_HEIGHT`.
- Gradients are static SVGs rendered once; no animated gradient stops.
- Stagger applies to the first 6 children only; lists beyond that appear without it.
- Level meter updates at 20fps maximum.
- No blur anywhere, so there is no blur fallback to maintain. Scrims are plain alpha fills.
- Photo tiles: `expo-image` with `recyclingKey` (existing) and a decoded size no larger than 3× the tile.
- Dev check: with the Android "Profile HWUI rendering" bars on, Today, Survey home and Room stay under the 16ms line while scrolling on the test device.

### Accessibility floor

- **Contrast:** text ≥ 4.5:1 (≥ 3:1 for ≥ 24pt regular or ≥ 18.67px bold); non-text marks ≥ 3:1. Values in 4.2 and 4.3 were computed against their intended surfaces; extend `theme/contrast.ts` and its test to cover every new pair, including `inkSubtle` on `ground` (4.75), white on `accentFill` (5.0), `hero.inkMuted` on both hero stops (6.4 and 8.1).
- **Font scaling:** layouts hold to 1.3× system scale with no clipped or overlapping text; numerals cap as in 4.4; chips wrap; the hero time may drop from 56 to 48 at ≥ 1.15×.
- **Targets:** primary actions 56dp; everything else ≥ 48dp including hit slop (quiet sync line, photo badges, plan walls keep their existing 48dp `DEPTH`).
- **Reduced motion:** honoured everywhere through one `useMotion()` helper that returns the reduced variants; no component reads `useReducedMotion` ad hoc.
- **Colour is never the only signal:** issues carry a letter and icon; urgency carries an icon and word; done carries a tick; readings carry their number; selected carries a tick or border weight; sync states carry an icon and words.
- **Screen readers:** existing labels stay; the ring exposes `progressbar` with "2 of 5 done"; reading dots expose value, wall and position; the submission screen announces its title once.
- **One-handed, dirty hands, poor light:** nothing requires a swipe that has no button equivalent; minimum text 12pt (overline only), body 17pt; dark theme passes the same contrast table.

---

## 8. Acceptance checklist

Each line is checkable from light and dark screenshots of every screen unless marked (motion) or (code).

1. Every screen shows exactly one filled primary button; any second action is `secondary`, `outline` or `quiet`.
2. Every screen has exactly one element at `numeralHero`, `numeralDisplay`, hero-photo or plan scale; nothing else on it exceeds `display` (32pt).
3. Every time, measurement, reading, count and progress figure is set in a numeral style with tabular figures, and its unit is a separate smaller, lighter run on the same baseline.
4. When everything is synced, sync status is a single line no taller than 20dp with no background; a pill appears only when something is waiting, offline or needs attention.
5. No to-do item is marked in red; red appears only on blocked/urgent/failed states and always with an icon and words.
6. The four issue types use four colours that differ from each other and from ok/attention/blocked, and each is always accompanied by its letter or icon.
7. Dark theme shows four distinct surface values (`#0A0E14`, `#121821`, `#1A222D`, `#232D3A`) plus the well, and every raised dark surface has a 1px hairline edge.
8. No pure grey appears: every neutral sampled from a screenshot has a blue-leaning hue (B channel > R channel).
9. Filled primary buttons are `#0A72C2` with white labels; brand `#0C8CE9` appears only on non-text marks (rings, progress, selected states, icons).
10. No input is a borderless grey slab: every text field has a visible 1px border at rest and a 2px accent border plus ring when focused.
11. Survey home shows a progress ring with a numeral centre, and exactly one stage row is marked as current with a halo and tinted row.
12. Completed stages show a green filled tick node and a green rail segment; their titles remain full-contrast.
13. The Today hero card is the navy gradient with the time as the largest text on screen, a white primary button, and the bridge watermark at ≤ 8% opacity.
14. The room plan shows: a dot grid, 8dp walls with square corners, a dimension pill on every measured wall, room area in the centre as a numeral with "m²", and reading dots with their value inside.
15. A selected wall is identifiable in a greyscale screenshot (node dots and underlay), and an affected wall is identifiable in greyscale (inner band and letter badge).
16. Number-pad keys have no resting background; the entered value is `numeralHero` and centred.
17. Steppers and the date control are single capsules; no standalone grey disc buttons remain.
18. Photos: the hero photo carries its caption and counter on a bottom scrim; status badges are ≤ 22dp scrim discs on tiles; no white status disc remains.
19. No backdrop blur is used anywhere, and no translucent layer sits behind form fields, numerals or the plan.
20. The bridge mark appears on exactly three kinds of screen: sign-in/lock, the Today hero (watermark) or empty Today, and the submission screen.
21. (motion) With reduced motion on, no element translates or scales; state changes are fades of ≤ 120ms.
22. (motion) Pressing any button, card or tile gives a visible scale response and a haptic; changing any numeral rolls its digits.
23. (code) `components/` contains no hex colour, no literal font size and no literal spring config: all come from `theme/`.
24. At 1.3× font scale, no text is clipped or overlaps on Today, Survey home, Property, Room and Check & submit.
