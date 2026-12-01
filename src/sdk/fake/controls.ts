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
}

declare global {
  interface Window {
    __jpcMeetFake?: FakeControls;
  }
}

export function createFakeControls(store: FakeMeetingStore, scenario: ScenarioName): FakeControls {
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
  };
}

export function installFakeControls(store: FakeMeetingStore, scenario: ScenarioName): FakeControls {
  const controls = createFakeControls(store, scenario);
  window.__jpcMeetFake = controls;
  return controls;
}
