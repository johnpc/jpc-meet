import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MeetingProviders, connectFakeMeeting, fakeStore } from "../../test/meeting";
import { SHARE_NOTICE_TTL_MS, useScreenShare } from "./useScreenShare";

function installDisplayMedia(): void {
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getDisplayMedia: () => Promise.resolve() },
    configurable: true,
  });
}

describe("useScreenShare", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "mediaDevices");
  });

  it("reports unsupported browsers and explains why when you try anyway", async () => {
    connectFakeMeeting();
    const { result } = renderHook(() => useScreenShare(), { wrapper: MeetingProviders });
    expect(result.current.supported).toBe(false);
    expect(result.current.label).toBe("Share unavailable");
    await act(() => result.current.toggle());
    expect(result.current.notice).toBe("unsupported");
    expect(fakeStore.getSnapshot().contentShare).toBeNull();
    act(() => result.current.dismissNotice());
    expect(result.current.notice).toBeNull();
  });

  it("starts, pauses, resumes and stops the local share", async () => {
    installDisplayMedia();
    connectFakeMeeting();
    const { result } = renderHook(() => useScreenShare(), { wrapper: MeetingProviders });
    expect(result.current.supported).toBe(true);
    expect(result.current.status).toEqual({ kind: "idle" });

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.toggle();
    });
    expect(result.current.status).toEqual({ kind: "starting" });
    expect(result.current.label).toBe("Starting…");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
      await pending;
    });
    expect(result.current.status).toEqual({ kind: "local", paused: false });
    expect(result.current.label).toBe("Stop sharing");

    act(() => result.current.togglePause());
    expect(result.current.status).toEqual({ kind: "local", paused: true });
    act(() => result.current.togglePause());
    expect(result.current.status).toEqual({ kind: "local", paused: false });

    await act(() => result.current.toggle());
    expect(result.current.status).toEqual({ kind: "idle" });
    expect(result.current.notice).toBeNull();
  });

  it("shows a denied notice when the picker is blocked and clears it after the TTL", async () => {
    installDisplayMedia();
    connectFakeMeeting();
    fakeStore.setDenyShare(true);
    const { result } = renderHook(() => useScreenShare(), { wrapper: MeetingProviders });
    await act(() => result.current.toggle());
    expect(result.current.notice).toBe("denied");
    expect(result.current.status).toEqual({ kind: "idle" });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(SHARE_NOTICE_TTL_MS - 1);
    });
    expect(result.current.notice).toBe("denied");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(result.current.notice).toBeNull();
  });

  it("reflects a remote presenter", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    const { result } = renderHook(() => useScreenShare(), { wrapper: MeetingProviders });
    act(() => fakeStore.startRemoteShare(ada));
    expect(result.current.status).toEqual({ kind: "remote", attendeeId: ada });
    act(() => fakeStore.stopRemoteShare());
    expect(result.current.status).toEqual({ kind: "idle" });
  });
});
