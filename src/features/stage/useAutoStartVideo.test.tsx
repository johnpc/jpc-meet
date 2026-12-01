import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MeetingProviders, connectFakeMeeting, fakeStore } from "../../test/meeting";
import { useAutoStartVideo } from "./useAutoStartVideo";

const videoOn = (): boolean => fakeStore.getSnapshot().localVideoEnabled;

describe("useAutoStartVideo", () => {
  it("leaves the camera alone until the meeting is connected", () => {
    renderHook(() => useAutoStartVideo(), { wrapper: MeetingProviders });
    expect(videoOn()).toBe(false);
    act(() => fakeStore.connect("m", "Me"));
    expect(videoOn()).toBe(false);
    act(() => fakeStore.markConnected());
    expect(videoOn()).toBe(true);
  });

  it("turns the camera on once and respects the user turning it off afterwards", () => {
    connectFakeMeeting();
    renderHook(() => useAutoStartVideo(), { wrapper: MeetingProviders });
    expect(videoOn()).toBe(true);
    act(() => fakeStore.toggleLocalVideo());
    expect(videoOn()).toBe(false);
    act(() => fakeStore.setConnection("reconnecting"));
    act(() => fakeStore.setConnection("connected"));
    expect(videoOn()).toBe(false);
  });

  it("does not toggle a camera that is already on", () => {
    connectFakeMeeting();
    fakeStore.toggleLocalVideo();
    renderHook(() => useAutoStartVideo(), { wrapper: MeetingProviders });
    expect(videoOn()).toBe(true);
  });

  it("starts the camera again for a fresh connection after leaving", () => {
    connectFakeMeeting();
    renderHook(() => useAutoStartVideo(), { wrapper: MeetingProviders });
    act(() => fakeStore.leave());
    expect(videoOn()).toBe(false);
    act(() => {
      fakeStore.connect("m", "Me");
      fakeStore.markConnected();
    });
    expect(videoOn()).toBe(true);
  });
});
