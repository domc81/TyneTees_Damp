# Tyne Tees Surveys (mobile)

Offline-first app for damp surveyors: today's bookings, survey home with five stages, capture, send to the office. Expo SDK 57, expo-router, TypeScript strict. A standalone npm project inside the web app's repository. Spec and build contract: `../docs/specs/zero-training*.md`.

Property, Outside and Rooms capture answers, photos and voice notes. Works turns findings into priced items, and Check & submit sends the survey.

## Layout

| Path | Holds |
|---|---|
| `app/` | Routes: `index` (Today), `surveys`, `survey/[id]`, `survey/[id]/[stage]`, `account`, `sign-in`, `lock`. Guards in `_layout.tsx` |
| `components/ui/` | Design system primitives |
| `components/capture/` | Shared capture fields, photos, mark-up, voice notes |
| `components/stages/`, `components/room/` | Stage screens; the room plan, walls and findings |
| `components/`, `components/survey/` | Screen pieces; job, name and address helpers in `survey/job.ts` |
| `theme/` | Colours, type, spacing, motion, and the Inter typeface (`fonts.ts`, files in `assets/fonts/`). No literal colours or sizes elsewhere |
| `lib/` | Session, lock, SQLite repository, sync, React hooks (`app.tsx`) |
| `__tests__/` | Jest and React Native Testing Library |

`sign-in` is reachable when signed out, or as a modal when the session has expired (saved data stays usable). While locked, every other route is removed from the navigator; unlocking returns to the previous screen.

## Shared code

`@core` is `../survey-system/src/lib/survey-core`. The alias is declared three times and all three must agree: `tsconfig.json`, `metro.config.js`, `jest.config.js`. Metro also watches `../survey-system/src/types`. Packages imported from shared files resolve from `mobile/node_modules`, never the web app's.

## Checks

```sh
npx tsc --noEmit
npm run lint
npm test
npx expo export --platform android --output-dir <tmp dir>   # and --platform ios
```

In screen tests, `expo-router/testing-library` installs its own Reanimated mock, so `useReducedMotion` is patched back in `screens.test.tsx`.

## Shipping

Ship by update unless native code changed. A build is only needed for a new native module, native fields in `app.json`, or an SDK upgrade.

| Installed build | Channel | Runtime version |
|---|---|---|
| Android APK `f57d2085-8723-4c71-ae10-b6affb25b694` | `preview` | `b6624dce87470e9df9bf1143f42181d235ff793f` |
| iOS TestFlight `5bf5e1e7-3cb5-4436-892f-79ccead6a7a2` | `production` | `aca57cc0857d7b5bc60d04245c4bc4254a7476e2` |

Update this table whenever a build replaces one of these.

`EXPO_TOKEN` is in `~/.credentials/.expo-eas`. Load it without printing it:

```sh
export EXPO_TOKEN="$(grep '^EXPO_TOKEN=' ~/.credentials/.expo-eas | cut -d= -f2-)"
```

### Updates

Publish every update to both channels, for both platforms:

```sh
npx eas-cli update --channel preview --environment preview --message "<what changed>" --non-interactive
npx eas-cli update --channel production --environment production --message "<what changed>" --non-interactive
```

The output must show the runtime versions in the table. If it does not, phones ignore the update without any error. `runtimeVersion` uses the `fingerprint` policy: a hash of everything native, which also includes `eas.json`, `mobile/.gitignore` and the `scripts` in `package.json`. To check before publishing:

```sh
npx expo-updates runtimeversion:resolve --platform ios      # and android
```

`fingerprint.config.js` keeps signing and store settings in `eas.json` out of that hash. An app picks up an update on the second launch after it is published.

### Android build

```sh
eas build -p android --profile preview --non-interactive
```

### iOS build and TestFlight

Signing files are in `~/.credentials/ttdp-ios/`. The App Store Connect record (`6853875356`), the internal TestFlight group and its testers already exist.

```sh
scripts/ios-credentials.sh                                   # writes credentials.json (ignored by git)
eas build -p ios --profile production --non-interactive
rm credentials.json
eas submit -p ios --profile production --id <build id> --non-interactive
```

Apple takes a few minutes to process the build before testers see it. `eas build -p ios --profile preview` makes a simulator build only.

## Debugging

- `eas build:view <build id>` shows a build's status, logs and artefact.
- For a device without hardware, use the cloud simulator (Expo MCP `simulator_start` and its automation tools).
- The account screen shows the app version and the running update id.

**Sync.** SQLite on the phone is what the screens read. Saving a survey writes the capture and an outbox row in one transaction, and never waits for the network. Sync sends the outbox first (each write carries an idempotency key and `If-Match`), then pulls the job list and downloads today's and tomorrow's surveys. It runs after edits, when the app comes forward, when the connection returns, and periodically while work is pending. A write the server refuses is marked blocked and shows as "needs attention". Sign-out wipes all local data, after warning if anything is unsent.

**Submitting.** Submit is one more outbox row, sent only after the survey's answers, photos and notes. Offline it waits, and Keep editing withdraws it. If the server answers 422, its checks appear on Check & submit. Once sent, the survey is read-only and every route into it opens What was sent.

**Photos and voice notes.** Files live on the phone and each photo or note has its own queue in the outbox (`subject`), so a stuck upload never holds back the answers. Captures go first. A removed photo is deleted from the server only after the undo period. Marking up a photo uploads the untouched picture as `<id>.orig.jpg` and the marked one as `<id>.jpg`. The strokes stay on the phone that drew them. A voice note becomes text in its notes field once it has been sent; if that fails, the recording is kept and can be retried.

**Suggestions.** Talking (`components/talk/`) and the second look go through `lib/talk-service.ts`. What the model proposes stays in the `proposals` table until the surveyor taps Add; core `checkProposals` runs again on the phone first. If the model fails, the words go to the notes. A meter photo (`components/meter/`) is not kept, and its figure is written only after it is confirmed.

Skia (used to flatten mark-up) is native code: builds made before it was added cannot take these updates.

## Database migrations

`MIGRATIONS` in `lib/db.ts` is append only. Installed phones record how many have run (`PRAGMA user_version`), so editing or reordering an entry would never reach them. Add a new entry.
