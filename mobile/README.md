# Tyne Tees Surveys (mobile)

Offline-first app for damp surveyors: today's bookings, survey home with five stages, capture, send to the office. Expo SDK 57, expo-router, TypeScript strict. A standalone npm project inside the web app's repository. Spec and build contract: `../docs/specs/zero-training*.md`.

Stage screens are read-only for now (they list what is outstanding); capture is the next sprint.

## Layout

| Path | Holds |
|---|---|
| `app/` | Routes: `index` (Today), `surveys`, `survey/[id]`, `survey/[id]/[stage]`, `account`, `sign-in`, `lock`. Guards in `_layout.tsx` |
| `components/ui/` | Design system primitives |
| `components/`, `components/survey/` | Screen pieces; job, name and address helpers in `survey/job.ts` |
| `theme/` | Colours, type, spacing. No literal colours or sizes elsewhere |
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

`EXPO_TOKEN` is in `~/.credentials/.expo-eas`. Load it without printing it:

```sh
export EXPO_TOKEN="$(grep '^EXPO_TOKEN=' ~/.credentials/.expo-eas | cut -d= -f2-)"
```

| Change | Command |
|---|---|
| JavaScript only | `eas update --channel preview --platform android` |
| Native (new native module, native fields in `app.json`, SDK upgrade) | `eas build -p android --profile preview --non-interactive` |

`runtimeVersion` uses the `fingerprint` policy, so an update only reaches builds with matching native code.

`eas build -p ios --profile preview` makes a simulator build only. TestFlight needs an App Store Connect record, which does not exist yet.

## Debugging

- `eas build:view <build id>` shows a build's status, logs and artefact.
- For a device without hardware, use the cloud simulator (Expo MCP `simulator_start` and its automation tools).
- The account screen shows the app version and the running update id.

**Sync.** SQLite on the phone is what the screens read. Saving a survey writes the capture and an outbox row in one transaction, and never waits for the network. Sync sends the outbox first (each write carries an idempotency key and `If-Match`), then pulls the job list and downloads today's and tomorrow's surveys. It runs after edits, when the app comes forward, when the connection returns, and periodically while work is pending. A write the server refuses is marked blocked and shows as "needs attention". Sign-out wipes all local data, after warning if anything is unsent.

## Database migrations

`MIGRATIONS` in `lib/db.ts` is append only. Installed phones record how many have run (`PRAGMA user_version`), so editing or reordering an entry would never reach them. Add a new entry.
