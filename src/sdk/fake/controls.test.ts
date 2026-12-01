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
    expect(store.getSnapshot().attendees[0]).toMatchObject({ id: ada, name: "Ada" });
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
