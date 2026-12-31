import { describe, it, expect, vi, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { FakeMeetingProvider, fakeStore } from "./context";
import {
  FAKE_CONNECT_DELAY_MS,
  useAttendeeStatus,
  useConnectionStatus,
  useContentShare,
  useDataMessaging,
  useLocalMute,
  useLocalVideo,
  useMeetingSession,
  useRemoteVideoTiles,
  useRoster,
  useSpeaking,
  useTranscription,
} from "./hooks";
import { LOCAL_ATTENDEE_ID } from "./store";
import { PEOPLE } from "./scenario";

const wrapper = FakeMeetingProvider;

function connected(): void {
  fakeStore.connect("fake-meeting-x", "Me");
  fakeStore.markConnected();
}

describe("useMeetingSession", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("exposes no meeting or attendee id before joining", () => {
    const { result } = renderHook(() => useMeetingSession(), { wrapper });
    expect(result.current.meetingId).toBeNull();
    expect(result.current.localAttendeeId).toBeNull();
  });

  it("join connects, waits for the fake handshake, then seeds the URL scenario", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/?fake=share");
    const { result } = renderHook(() => useMeetingSession(), { wrapper });

    let joined: Promise<void> | undefined;
    act(() => {
      joined = result.current.join({ meetingId: "fake-meeting-room", attendeeName: "Alice" });
    });
    expect(fakeStore.getSnapshot().connection).toBe("connecting");
    expect(result.current.meetingId).toBe("fake-meeting-room");
    // The local id is known as soon as a meeting is being joined.
    expect(result.current.localAttendeeId).toBe(LOCAL_ATTENDEE_ID);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(FAKE_CONNECT_DELAY_MS);
      await joined;
    });

    expect(result.current.localAttendeeId).toBe(LOCAL_ATTENDEE_ID);
    const state = fakeStore.getSnapshot();
    expect(state.connection).toBe("connected");
    expect(state.localName).toBe("Alice");
    expect(state.attendees.map((a) => a.name)).toEqual([PEOPLE[0], PEOPLE[1]]);
    expect(state.contentShare).not.toBeNull();
  });

  it("join with muted connects with the microphone off", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/");
    const { result } = renderHook(() => useMeetingSession(), { wrapper });
    let joined: Promise<void> | undefined;
    act(() => {
      joined = result.current.join({ meetingId: "fake-meeting-room", attendeeName: "Bot" }, { muted: true });
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(FAKE_CONNECT_DELAY_MS);
      await joined;
    });
    expect(fakeStore.getSnapshot()).toMatchObject({ connection: "connected", localMuted: true });
  });

  it("leave resets the room, reports left and forgets the ids", async () => {
    connected();
    const { result } = renderHook(() => useMeetingSession(), { wrapper });
    expect(result.current.localAttendeeId).toBe(LOCAL_ATTENDEE_ID);
    await act(() => result.current.leave());
    expect(fakeStore.getSnapshot().connection).toBe("left");
    expect(result.current.meetingId).toBeNull();
    expect(result.current.localAttendeeId).toBeNull();
  });
});

describe("useConnectionStatus", () => {
  it("mirrors the store connection", () => {
    const { result } = renderHook(() => useConnectionStatus(), { wrapper });
    expect(result.current).toBe("idle");
    act(() => fakeStore.setConnection("reconnecting"));
    expect(result.current).toBe("reconnecting");
  });
});

describe("useLocalVideo / useLocalMute", () => {
  it("toggleVideo flips the local camera", async () => {
    const { result } = renderHook(() => useLocalVideo(), { wrapper });
    expect(result.current.isVideoEnabled).toBe(false);
    await act(() => result.current.toggleVideo());
    expect(result.current.isVideoEnabled).toBe(true);
  });

  it("toggleMute flips the local microphone", () => {
    const { result } = renderHook(() => useLocalMute(), { wrapper });
    expect(result.current.muted).toBe(false);
    act(() => result.current.toggleMute());
    expect(result.current.muted).toBe(true);
  });
});

describe("useRemoteVideoTiles", () => {
  it("lists camera tiles only, mapped to their attendee", () => {
    connected();
    const ada = fakeStore.addAttendee("Ada", true);
    fakeStore.addAttendee("Grace", false);
    fakeStore.startRemoteShare(ada);
    const { result } = renderHook(() => useRemoteVideoTiles(), { wrapper });
    expect(result.current.tiles).toEqual([1]);
    expect(result.current.tileIdToAttendeeId).toEqual({ "1": ada });
  });
});

describe("useRoster", () => {
  it("returns the store roster and updates when attendees change", () => {
    connected();
    const { result } = renderHook(() => useRoster(), { wrapper });
    expect(Object.keys(result.current)).toEqual([LOCAL_ATTENDEE_ID]);
    let ada = "";
    act(() => {
      ada = fakeStore.addAttendee("Ada");
    });
    expect(result.current[ada]?.name).toBe("Ada");
  });
});

describe("useAttendeeStatus", () => {
  it("reports the local user's own media flags", async () => {
    connected();
    const { result } = renderHook(() => useAttendeeStatus(LOCAL_ATTENDEE_ID), { wrapper });
    expect(result.current).toEqual({ muted: false, videoEnabled: false, sharingContent: false });
    act(() => {
      fakeStore.toggleLocalMute();
      fakeStore.toggleLocalVideo();
    });
    expect(result.current).toMatchObject({ muted: true, videoEnabled: true });

    vi.useFakeTimers();
    await act(async () => {
      const p = fakeStore.toggleLocalShare();
      await vi.advanceTimersByTimeAsync(150);
      await p;
    });
    vi.useRealTimers();
    expect(result.current.sharingContent).toBe(true);
  });

  it("reports a remote attendee's flags and an offline default for strangers", () => {
    connected();
    const ada = fakeStore.addAttendee("Ada", true);
    fakeStore.setAttendeeMuted(ada, true);
    const { result: adaStatus } = renderHook(() => useAttendeeStatus(ada), { wrapper });
    expect(adaStatus.current).toEqual({ muted: true, videoEnabled: true, sharingContent: false });
    const { result: ghost } = renderHook(() => useAttendeeStatus("nobody"), { wrapper });
    expect(ghost.current).toEqual({ muted: false, videoEnabled: false, sharingContent: false });
  });
});

describe("useContentShare", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("is idle with no share", () => {
    const { result } = renderHook(() => useContentShare(), { wrapper });
    expect(result.current).toMatchObject({
      tileId: null,
      paused: false,
      isLocalUserSharing: false,
      isLocalShareLoading: false,
      sharingAttendeeId: null,
    });
  });

  it("describes a remote share", () => {
    connected();
    const ada = fakeStore.addAttendee("Ada", false);
    fakeStore.startRemoteShare(ada);
    const { result } = renderHook(() => useContentShare(), { wrapper });
    expect(result.current).toMatchObject({ tileId: 1, isLocalUserSharing: false, sharingAttendeeId: ada });
  });

  it("toggles and pauses the local share through the store", async () => {
    vi.useFakeTimers();
    connected();
    const { result } = renderHook(() => useContentShare(), { wrapper });
    let toggled: Promise<void> | undefined;
    act(() => {
      toggled = result.current.toggleContentShare();
    });
    expect(result.current.isLocalShareLoading).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
      await toggled;
    });
    expect(result.current.isLocalUserSharing).toBe(true);
    expect(result.current.sharingAttendeeId).toBe(LOCAL_ATTENDEE_ID);
    act(() => result.current.togglePauseContentShare());
    expect(result.current.paused).toBe(true);
  });
});

describe("useDataMessaging", () => {
  it("is not ready until the session is connected", () => {
    const { result } = renderHook(() => useDataMessaging(), { wrapper });
    expect(result.current.ready).toBe(false);
    act(() => connected());
    expect(result.current.ready).toBe(true);
    act(() => fakeStore.setConnection("reconnecting"));
    expect(result.current.ready).toBe(true);
    act(() => fakeStore.setConnection("ended"));
    expect(result.current.ready).toBe(false);
  });

  it("send forwards to the store and subscribe receives peer messages", () => {
    connected();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useDataMessaging(), { wrapper });
    result.current.send("chat", "hi");
    expect(sendSpy).toHaveBeenCalledWith("chat", "hi");

    const handler = vi.fn();
    const unsubscribe = result.current.subscribe("chat", handler);
    fakeStore.receive("chat", "from peer");
    expect(handler).toHaveBeenCalledWith("from peer");
    unsubscribe();
    fakeStore.receive("chat", "after");
    expect(handler).toHaveBeenCalledTimes(1);
    sendSpy.mockRestore();
  });
});

describe("useTranscription", () => {
  it("delivers status and segment events from the store until unsubscribed", () => {
    connected();
    const { result } = renderHook(() => useTranscription(), { wrapper });
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe(handler);
    fakeStore.setTranscribing(true);
    fakeStore.speak("attendee-1", "hello world");
    expect(handler.mock.calls.map((c) => c[0].kind)).toEqual(["status", "segment", "segment"]);
    unsubscribe();
    fakeStore.setTranscribing(false);
    expect(handler).toHaveBeenCalledTimes(3);
  });

  it("keeps a stable api object across renders", () => {
    const { result, rerender } = renderHook(() => useTranscription(), { wrapper });
    const first = result.current;
    act(() => rerender());
    expect(result.current).toBe(first);
  });
});

describe("useSpeaking", () => {
  it("delivers raw microphone activity per attendee until unsubscribed", () => {
    connected();
    const ada = fakeStore.addAttendee("Ada", false);
    const { result } = renderHook(() => useSpeaking(), { wrapper });
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe(ada, handler);
    fakeStore.setSpeaking(ada, true);
    fakeStore.setSpeaking(ada, false);
    fakeStore.setSpeaking(LOCAL_ATTENDEE_ID, true);
    expect(handler.mock.calls.map((c) => c[0])).toEqual(["speaking", "quiet"]);
    unsubscribe();
    fakeStore.setSpeaking(ada, true);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("keeps a stable api object across renders", () => {
    const { result, rerender } = renderHook(() => useSpeaking(), { wrapper });
    const first = result.current;
    act(() => rerender());
    expect(result.current).toBe(first);
  });
});
