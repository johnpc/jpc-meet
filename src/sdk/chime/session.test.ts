import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import {
  DeviceLabels,
  type MeetingManager,
} from "amazon-chime-sdk-component-library-react";
import { buildMeetingSessionConfig, useMeetingSession } from "./session";

/** Only the slice of MeetingManager that useMeetingSession touches. */
interface ManagerStub {
  join: ReturnType<typeof vi.fn>;
  start: ReturnType<typeof vi.fn>;
  leave: ReturnType<typeof vi.fn>;
  invokeDeviceProvider: ReturnType<typeof vi.fn>;
  audioVideo: { realtimeMuteLocalAudio: ReturnType<typeof vi.fn> } | undefined;
  meetingId: string | null;
  meetingSessionConfiguration:
    | { credentials?: { attendeeId?: string } }
    | undefined;
}

let manager: ManagerStub;

vi.mock("amazon-chime-sdk-component-library-react", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("amazon-chime-sdk-component-library-react")
    >();
  return {
    ...actual,
    useMeetingManager: (): MeetingManager =>
      manager as unknown as MeetingManager,
  };
});

const fields = {
  meetingId: "meeting-1",
  externalMeetingId: "room",
  mediaRegion: "us-east-1",
  audioFallbackUrl: "wss://fallback",
  audioHostUrl: "wss://audio",
  signalingUrl: "wss://signal",
  turnControlUrl: "https://turn",
  attendeeId: "attendee-9",
  externalUserId: "Alice#9",
  joinToken: "token",
};

describe("buildMeetingSessionConfig", () => {
  it("turns the flat backend fields into a Chime session configuration", () => {
    const config = buildMeetingSessionConfig(fields);
    expect(config.meetingId).toBe("meeting-1");
    expect(config.externalMeetingId).toBe("room");
    expect(config.credentials?.attendeeId).toBe("attendee-9");
    expect(config.credentials?.externalUserId).toBe("Alice#9");
    expect(config.credentials?.joinToken).toBe("token");
    expect(config.urls?.audioHostURL).toBe("wss://audio");
    expect(config.urls?.signalingURL).toBe("wss://signal");
    expect(config.urls?.turnControlURL).toBe("https://turn");
  });
});

describe("useMeetingSession", () => {
  beforeEach(() => {
    manager = {
      join: vi.fn().mockResolvedValue(undefined),
      start: vi.fn().mockResolvedValue(undefined),
      leave: vi.fn().mockResolvedValue(undefined),
      invokeDeviceProvider: vi.fn(),
      audioVideo: { realtimeMuteLocalAudio: vi.fn() },
      meetingId: null,
      meetingSessionConfiguration: undefined,
    };
  });

  it("reports no ids before joining", () => {
    const { result } = renderHook(() => useMeetingSession());
    expect(result.current.meetingId).toBeNull();
    expect(result.current.localAttendeeId).toBeNull();
  });

  it("join configures, joins with audio+video, starts, then asks for devices", async () => {
    const { result } = renderHook(() => useMeetingSession());
    await act(() => result.current.join(fields));
    expect(manager.join).toHaveBeenCalledTimes(1);
    const [config, options] = manager.join.mock.calls[0] as [
      ReturnType<typeof buildMeetingSessionConfig>,
      { deviceLabels: DeviceLabels },
    ];
    expect(config.meetingId).toBe("meeting-1");
    expect(options).toEqual({ deviceLabels: DeviceLabels.AudioAndVideo });
    expect(manager.start).toHaveBeenCalledTimes(1);
    expect(manager.invokeDeviceProvider).toHaveBeenCalledWith(
      DeviceLabels.AudioAndVideo,
    );
    expect(manager.audioVideo?.realtimeMuteLocalAudio).not.toHaveBeenCalled();
  });

  it("join with muted mutes local audio once the session has started", async () => {
    const { result } = renderHook(() => useMeetingSession());
    await act(() => result.current.join(fields, { muted: true }));
    const mute = manager.audioVideo?.realtimeMuteLocalAudio;
    expect(mute).toHaveBeenCalledTimes(1);
    expect(manager.start.mock.invocationCallOrder[0]).toBeLessThan(
      mute?.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("join with muted: false leaves the microphone alone", async () => {
    const { result } = renderHook(() => useMeetingSession());
    await act(() => result.current.join(fields, { muted: false }));
    expect(manager.audioVideo?.realtimeMuteLocalAudio).not.toHaveBeenCalled();
  });

  it("join with muted tolerates a manager without a live audioVideo facade", async () => {
    manager.audioVideo = undefined;
    const { result } = renderHook(() => useMeetingSession());
    await act(() => result.current.join(fields, { muted: true }));
    expect(manager.start).toHaveBeenCalledTimes(1);
    expect(manager.invokeDeviceProvider).toHaveBeenCalledWith(
      DeviceLabels.AudioAndVideo,
    );
  });

  it("leave delegates to the meeting manager", async () => {
    const { result } = renderHook(() => useMeetingSession());
    await act(() => result.current.leave());
    expect(manager.leave).toHaveBeenCalledTimes(1);
  });

  it("exposes the manager's meeting id and local attendee id once known", () => {
    manager.meetingId = "meeting-1";
    manager.meetingSessionConfiguration = {
      credentials: { attendeeId: "attendee-9" },
    };
    const { result } = renderHook(() => useMeetingSession());
    expect(result.current.meetingId).toBe("meeting-1");
    expect(result.current.localAttendeeId).toBe("attendee-9");
  });

  it("treats missing credentials as no local attendee", () => {
    manager.meetingSessionConfiguration = {};
    const { result } = renderHook(() => useMeetingSession());
    expect(result.current.localAttendeeId).toBeNull();
  });
});
