# meet.jpc.io

Dead-simple, zero-auth video conferencing. Live at [https://meet.jpc.io](https://meet.jpc.io).

- Start a meeting, share the link or PIN; nobody signs up.
- Screen sharing with a presenter banner, pause/resume, and clear errors when the browser
  blocks the picker. Shared screens take the spotlight automatically and hand it back when done.
- Arrange the call your way: grid or spotlight, pin anyone (double-click or the pin button),
  drag tiles or use the arrow buttons/keys to reorder, pick tile size (Fit / S / M / L), and
  drag the splitter to resize the filmstrip. Preferences persist.
- See who is talking: a green ring around the speaker's tile (yours too). In spotlight the big
  tile follows the conversation, switching only once the current speaker has paused, unless
  you pinned someone or a screen is being shared.
- Chat with reactions, a people panel with invite link, recording to S3, and honest lifecycle
  screens (left / ended / connection lost / reconnecting).
- Rename yourself mid-call by clicking your name on your tile or in the People panel; the
  change propagates to everyone live. Clients can also pick their name up front with
  `?name=` (e.g. `https://meet.jpc.io/<pin>?name=3D%20Printer`) so a TV or a bot joins as itself
  instead of a random "Adjective Animal". Add `?muted=1` (or `true`; alias `join_muted=1`) to
  join with the microphone off, for people already in a room whose TV has the mic, or a bot.
- **Live captions and AI notes.** Flip "Live captions & transcript" in the Notes panel and
  everyone sees captions (Amazon Transcribe via Chime) plus a running transcript; a red
  "Live transcription on" badge tells the room. "Generate notes" asks Claude on Amazon Bedrock
  for a summary, key points, decisions, action items and open questions, saved next to the
  meeting's recordings so anyone with the link can open them later.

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
blocked), `joinfail`, `nocaptions` (live captions cannot start). From the console, `window.__jpcMeetFake` adds people, starts a remote
share, ends the meeting, etc. See [AGENTS.md](AGENTS.md).

## Test

```bash
npm run check            # everything CI runs, in order
npm run test             # unit (vitest, jsdom, fake SDK)
npm run test:coverage    # 90 % thresholds
npm run test:crap        # CRAP score ≤ 15 per function
npm run test:e2e         # Playwright + Gherkin, desktop / tablet / phone
npm run test:e2e:record  # same, with video + screenshot + trace per scenario
npm run smoke:real       # manual: two real participants on the Chime backend, screen share
npm run smoke:notes -- <baseUrl> <speech.wav>  # manual: live captions + Bedrock notes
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
  panels    none | chat | people | notes, unread count       src/features/panels
  captions  off → starting → on → stopping (+ transcript)    src/features/notes
  notes     idle → loading → generating → ready | error      src/features/notes
```

Backend (Amplify Gen2, `amplify/`): Chime meetings + media-capture recording, plus
`startTranscription` / `stopTranscription` (Chime live transcription), `generateNotes`
(Bedrock Converse, `us.anthropic.claude-haiku-5-5`) and `getNotes` (S3). Costs are small:
Transcribe about 2.4¢ per meeting-minute, a notes summary a fraction of a cent.

**Privacy:** the app is zero-auth, so anyone with the meeting PIN can read that meeting's
transcript-derived notes. Transcription is opt-in per meeting and announced to every
participant while it is on.

## Deploy

Deploy this application to your own AWS account in one click:

[![amplifybutton](https://oneclick.amplifyapp.com/button.svg)](https://console.aws.amazon.com/amplify/home#/deploy?repo=https://github.com/johnpc/jpc-meet)

`main` auto-deploys to meet.jpc.io via Amplify Hosting. `npm run prod-config` pulls the
production `amplify_outputs.json` for local development against the real backend.
