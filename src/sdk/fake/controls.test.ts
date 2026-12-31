import { describe, it, expect, vi, afterEach } from "vitest";
import { createFakeControls, installFakeControls } from "./controls";
import { FakeMeetingStore } from "./store";

describe("createFakeControls", () => {
  it("exposes the scenario name and a live snapshot of the store", () => {
    const store = new FakeMeetingStore();
    const controls = createFakeControls(store, "crowd");
    expect(controls.scenario).toBe("crowd");
    expect(controls.state()).toBe(store.getSnapshot());
    store.toggleLocalMute();
    expect(controls.state().localMuted).toBe(true);
  });

  it("forwards every roster and share command to the store", () => {
    const store = new FakeMeetingStore();
    const controls = createFakeControls(store, "pair");

    const ada = controls.addAttendee("Ada", false);
    expect(store.getSnapshot().attendees[0]).toMatchObject({
      id: ada,
      name: "Ada",
    });
    expect(store.getSnapshot().tiles).toHaveLength(0);

    controls.setAttendeeVideo(ada, true);
    expect(store.getSnapshot().tiles).toHaveLength(1);

    controls.setAttendeeMuted(ada, true);
    expect(store.getSnapshot().attendees[0].status.muted).toBe(true);

    controls.startRemoteShare(ada);
    expect(store.getSnapshot().contentShare?.attendeeId).toBe(ada);
    controls.stopRemoteShare();
    expect(store.getSnapshot().contentShare).toBeNull();

    controls.setDenyShare(true);
    expect(store.getSnapshot().denyShare).toBe(true);

    controls.removeAttendee(ada);
    expect(store.getSnapshot().attendees).toHaveLength(0);
  });

  it("forwards connection commands and peer data messages", () => {
    const store = new FakeMeetingStore();
    const controls = createFakeControls(store, "pair");
    const handler = vi.fn();
    store.subscribeTopic("chat", handler);

    controls.setConnection("reconnecting");
    expect(store.getSnapshot().connection).toBe("reconnecting");

    controls.receive("chat", "hello");
    expect(handler).toHaveBeenCalledWith("hello");

    controls.endMeeting();
    expect(store.getSnapshot().connection).toBe("ended");
  });

  it("forwards microphone activity", () => {
    const store = new FakeMeetingStore();
    const controls = createFakeControls(store, "pair");
    const ada = controls.addAttendee("Ada", false);
    const handler = vi.fn();
    store.subscribeSpeaking(ada, handler);
    controls.setSpeaking(ada, true);
    controls.setSpeaking(ada, false);
    expect(handler.mock.calls.map((c) => c[0])).toEqual(["speaking", "quiet"]);
  });
});

describe("createFakeControls — transcription", () => {
  it("flips meeting-wide captions and lets attendees speak", () => {
    const store = new FakeMeetingStore();
    const controls = createFakeControls(store, "pair");
    const handler = vi.fn();
    store.subscribeTranscription(handler);

    controls.setTranscribing(true);
    expect(store.getSnapshot().transcribing).toBe(true);
    expect(handler).toHaveBeenCalledWith({ kind: "status", on: true });

    expect(controls.speak("attendee-1", "hello there", 250)).toBe("result-1");
    expect(handler).toHaveBeenCalledTimes(3);
    expect(handler.mock.calls[2][0].segment).toMatchObject({
      text: "hello there",
      isPartial: false,
      startMs: 250,
    });
    expect(controls.speak("attendee-1", "again")).toBe("result-2");
    expect(handler.mock.calls[4][0].segment).toMatchObject({ startMs: 0 });
  });
});

describe("installFakeControls", () => {
  afterEach(() => {
    delete window.__jpcMeetFake;
  });

  it("publishes the controls on window for Playwright and returns them", () => {
    const store = new FakeMeetingStore();
    const controls = installFakeControls(store, "share");
    expect(window.__jpcMeetFake).toBe(controls);
    expect(window.__jpcMeetFake?.scenario).toBe("share");
  });
});
