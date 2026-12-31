# AGENTS.md — working on jpc-meet

Read this before changing anything. It is written for coding agents and humans alike.

## Non-negotiables

1. **There is no such thing as a flaky test.** Every test in CI must pass every time.
   `retries` is 0 in `playwright.config.ts` and must stay 0. If a test fails intermittently,
   the test or the app has a bug: fix the root cause (await the right signal, remove the
   race, make the fake deterministic). Never add retries, sleeps, `test.skip`, or
   "known flaky" lists.
2. **CI never talks to AWS.** Unit tests and e2e run against the in-browser fake backend
   (`VITE_FAKE_BACKEND=1`). Do not add tests that need `amplify_outputs.json`, Chime, or
   the network. Production code paths that touch Chime/Amplify live only under
   `src/sdk/chime/` and are unit-tested with mocks.
3. **State is explicit.** Anything with more than one mode is a reducer with a typed
   state union and typed events, in its own file, with the diagram in a doc comment
   (see `src/features/*/…Machine.ts`). Do not reintroduce boolean soup
   (`isLoading && !error && id`).
4. **Gates must stay green locally before you push:** `npm run check`
   (lint, typecheck, unit coverage ≥ 90 %, CRAP ≤ 15, build, e2e on 3 viewports).
   The husky pre-commit runs lint-staged + unit tests + build.
5. **No `any`.** Strict TypeScript; eslint fails on `any`. Prefer `unknown` + narrowing.
6. Keep files small and single-purpose (UI in components, logic in hooks/reducers).
   Colocate tests (`Foo.tsx` ↔ `Foo.test.tsx`).

## Map of the code

| Area             | Path                                       | Notes                                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SDK contract     | `src/sdk/contract.ts`                      | The only meeting surface the UI may use.                                                                                                                                                                                |
| Real SDK         | `src/sdk/chime/`                           | Amazon Chime SDK React components + Amplify data/storage.                                                                                                                                                               |
| Fake SDK         | `src/sdk/fake/`                            | Deterministic in-memory meeting: canvas "video", scripted roster, `window.__jpcMeetFake` test controls.                                                                                                                 |
| Session machine  | `src/features/session/`                    | idle → connecting → joined → left (reason). Owns deep links and the URL.                                                                                                                                                |
| Layout machine   | `src/features/layout/`                     | grid/spotlight, tile order, pin, tile size, filmstrip ratio; persists prefs. Spotlight source: user pin > content share > auto (follows the speaker).                                                                   |
| Speaking         | `src/features/speaking/`                   | `speakingMachine` smooths Chime volume flicker (1.5 s hold), picks the active speaker (switch after 1 s quiet, remote over local); `SpeakingProvider` + green tile ring; `useSpotlightFollow` feeds the layout machine. |
| Stage UI         | `src/features/stage/`                      | Tiles, grid fit, spotlight + splitter, drag/keyboard reorder.                                                                                                                                                           |
| Screen share     | `src/features/share/`                      | Derived share status + user-facing notices (denied/unsupported).                                                                                                                                                        |
| Recording        | `src/features/recording/`                  | idle → starting → recording → stopping → ready.                                                                                                                                                                         |
| Panels           | `src/features/panels/`                     | Which side panel is open; unread chat counter.                                                                                                                                                                          |
| Rename           | `src/features/rename/`                     | `RenameProvider` + `RenameTrigger`: any place that shows your name opens the rename dialog.                                                                                                                             |
| Captions & notes | `src/features/notes/`                      | `transcriptMachine` (off/starting/on/stopping + merged partial/final lines), `notesMachine`, `NotesProvider`, captions bar, badge, Notes panel.                                                                         |
| Backend Lambdas  | `amplify/function/`                        | `startTranscription`, `stopTranscription`, `generateNotes` (Bedrock; prompt in `generateNotes/prompt.ts`), `getNotes`.                                                                                                  |
| Chat / names     | `src/hooks/useChat.ts`, `src/context/*`    | Data-channel messaging over the SDK.                                                                                                                                                                                    |
| E2E              | `e2e/features/*.feature`, `e2e/steps/*.ts` | Gherkin via playwright-bdd; `fake` fixture drives the meeting.                                                                                                                                                          |

`@meeting-sdk` is a Vite alias (`vite.config.ts`): prod → `src/sdk/chime`, `VITE_FAKE_BACKEND=1`
and vitest → `src/sdk/fake`. Both export the same names; `export const sdk: MeetingSdk` in
each index is the compile-time proof.

## Fake backend cookbook

- Run it: `npm run dev:fake`, then open `http://localhost:5173/?fake=<scenario>`.
  Scenarios: `solo`, `pair` (default), `crowd`, `share`, `denied`, `joinfail`, `nocaptions`.
  The `?fake=` query survives the URL rewrite to `/<pin>` so reloads keep the scenario.
- Drive it from tests or the console: `window.__jpcMeetFake.addAttendee("Name", true)`,
  `.startRemoteShare(id)`, `.stopRemoteShare()`, `.setDenyShare(true)`,
  `.setConnection("reconnecting" | "failed" | "ended" | …)`, `.endMeeting()`,
  `.receive(topic, json)` to inject a peer data message, `.setTranscribing(true)` to flip
  meeting-wide captions as another participant would, `.speak(attendeeId, text)` to emit a
  partial then a final transcript segment, `.setSpeaking(attendeeId, true|false)` to send one raw
  microphone-activity update (muted attendees only ever report muted), `.state()` to inspect.
- Unit tests: `renderInMeeting(ui)` + `connectFakeMeeting({...})` from `src/test/meeting.tsx`;
  the store is reset before every test (`src/test/setup.ts`).
- Timings are fixed and short (`FAKE_JOIN_DELAY_MS`, `FAKE_CONNECT_DELAY_MS`). Tests wait on
  DOM state, never on time.

## Backend changes

Anything under `amplify/` deploys with `main` via Amplify Hosting, so a broken backend
breaks the site deploy. Before opening the PR: back up `amplify_outputs.json`, run
`npm run sandbox` (deploys your own sandbox stack and rewrites `amplify_outputs.json`),
exercise the change against it with the real-smoke scripts, then restore the prod outputs
(`npm run prod-config`) and `npx ampx sandbox delete`. Newer Anthropic models on Bedrock
reject `temperature`; the Chime transcription service-linked role
(`AWSServiceRoleForAmazonChimeTranscription`) is created once per account by hand, not in CDK.

## Verifying UX changes

Anything user-visible gets verified with real screenshots/recordings, not just assertions:
`npm run test:e2e:record` writes a video, screenshot and trace per scenario under
`test-results/`. Review them (ideally on all three viewports) before opening a PR, and put
before/after screenshots in the PR description.

## Adding a feature (checklist)

1. Model the state first (`fooMachine.ts` + tests on the reducer).
2. Extend `src/sdk/contract.ts` only if the UI truly needs a new SDK capability; implement
   it in **both** `chime/` and `fake/`.
3. Hook (`useFoo.ts`) → component(s) → wire into `App.tsx`.
4. Gherkin scenario in `e2e/features/` using the `fake` fixture; step defs in `e2e/steps/`.
5. `npm run check`; record and eyeball; PR.
