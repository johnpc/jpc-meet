# meet.jpc.io

Dead-simple, zero-auth video conferencing. Live at [https://meet.jpc.io](https://meet.jpc.io).

- Start a meeting, share the link or PIN; nobody signs up.
- Screen sharing with a presenter banner, pause/resume, and clear errors when the browser
  blocks the picker. Shared screens take the spotlight automatically and hand it back when done.
- Arrange the call your way: grid or spotlight, pin anyone (double-click or the pin button),
  drag tiles or use the arrow buttons/keys to reorder, pick tile size (Fit / S / M / L), and
  drag the splitter to resize the filmstrip. Preferences persist.
- Chat with reactions, a people panel with invite link, recording to S3, and honest lifecycle
  screens (left / ended / connection lost / reconnecting).
- Rename yourself mid-call by clicking your name on your tile or in the People panel; the
  change propagates to everyone live.

## Develop

```bash
git clone git@github.com:johnpc/jpc-meet.git && cd jpc-meet
npm install

# Real backend (needs amplify_outputs.json; see "Deploy")
npx ampx sandbox      # once, deploys the Amplify backend to your account
npm run dev

# No AWS at all: deterministic in-browser fake backend
npm run dev:fake      # then open http://localhost:5173/?fake=crowd
```

Fake scenarios: `solo`, `pair` (default), `crowd`, `share`, `denied` (screen-share picker
blocked), `joinfail`. From the console, `window.__jpcMeetFake` adds people, starts a remote
share, ends the meeting, etc. See [AGENTS.md](AGENTS.md).

## Test

```bash
npm run check            # everything CI runs, in order
npm run test             # unit (vitest, jsdom, fake SDK)
npm run test:coverage    # 90 % thresholds
npm run test:crap        # CRAP score ≤ 15 per function
npm run test:e2e         # Playwright + Gherkin, desktop / tablet / phone
npm run test:e2e:record  # same, with video + screenshot + trace per scenario
```

**Rules of the test suite**

- **There is no such thing as a flaky test.** CI runs with zero retries. If a test does not
  pass reliably it is broken and gets fixed, never retried or skipped.
- CI never touches AWS: all tests run against the fake backend, so forks and PRs need no
  credentials and no `amplify_outputs.json`.

## Architecture in one minute

```
UI (React) ──▶ @meeting-sdk (src/sdk/contract.ts)
                 ├── src/sdk/chime   Amazon Chime SDK + Amplify (production)
                 └── src/sdk/fake    in-memory meeting, canvas video (CI, tests, demos)

Explicit state machines (reducers with typed events):
  session   idle → connecting → joined → left(reason)        src/features/session
  layout    grid | spotlight, order, pin, size, splitter     src/features/layout
  share     idle | starting | local(paused) | remote + notice src/features/share
  recording idle → starting → recording → stopping → ready   src/features/recording
  panels    none | chat | people, unread count               src/features/panels
```

## Deploy

Deploy this application to your own AWS account in one click:

[![amplifybutton](https://oneclick.amplifyapp.com/button.svg)](https://console.aws.amazon.com/amplify/home#/deploy?repo=https://github.com/johnpc/jpc-meet)

`main` auto-deploys to meet.jpc.io via Amplify Hosting. `npm run prod-config` pulls the
production `amplify_outputs.json` for local development against the real backend.
