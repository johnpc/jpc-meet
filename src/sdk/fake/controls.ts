import type { FakeMeetingStore, FakeState } from "./store";
import type { ScenarioName } from "./scenario";

/**
 * Test-facing control surface, exposed as `window.__jpcMeetFake`.
 * Playwright steps call these to drive the meeting deterministically.
 */
export interface FakeControls {
  scenario: ScenarioName;
  state: () => FakeState;
  addAttendee: (name: string, video?: boolean) => string;
  removeAttendee: (id: string) => void;
  setAttendeeVideo: (id: string, enabled: boolean) => void;
  setAttendeeMuted: (id: string, muted: boolean) => void;
  startRemoteShare: (attendeeId: string) => void;
  stopRemoteShare: () => void;
  setDenyShare: (deny: boolean) => void;
  setConnection: (status: FakeState["connection"]) => void;
  endMeeting: () => void;
  receive: (topic: string, text: string) => void;
  /** Flip meeting-wide live transcription (as if another participant did it). */
  setTranscribing: (on: boolean) => void;
  /** Have an attendee say something; emits a partial then a final segment. */
  speak: (attendeeId: string, text: string, startMs?: number) => string;
  /** One raw microphone-activity update for an attendee (local id included). */
  setSpeaking: (attendeeId: string, speaking: boolean) => void;
}

declare global {
  interface Window {
    __jpcMeetFake?: FakeControls;
  }
}

export function createFakeControls(
  store: FakeMeetingStore,
  scenario: ScenarioName,
): FakeControls {
  return {
    scenario,
    state: () => store.getSnapshot(),
    addAttendee: (name, video) => store.addAttendee(name, video),
    removeAttendee: (id) => store.removeAttendee(id),
    setAttendeeVideo: (id, enabled) => store.setAttendeeVideo(id, enabled),
    setAttendeeMuted: (id, muted) => store.setAttendeeMuted(id, muted),
    startRemoteShare: (id) => store.startRemoteShare(id),
    stopRemoteShare: () => store.stopRemoteShare(),
    setDenyShare: (deny) => store.setDenyShare(deny),
    setConnection: (status) => store.setConnection(status),
    endMeeting: () => store.endMeeting(),
    receive: (topic, text) => store.receive(topic, text),
    setTranscribing: (on) => store.setTranscribing(on),
    speak: (attendeeId, text, startMs) =>
      store.speak(attendeeId, text, startMs),
    setSpeaking: (attendeeId, speaking) =>
      store.setSpeaking(attendeeId, speaking),
  };
}

export function installFakeControls(
  store: FakeMeetingStore,
  scenario: ScenarioName,
): FakeControls {
  const controls = createFakeControls(store, scenario);
  window.__jpcMeetFake = controls;
  return controls;
}
