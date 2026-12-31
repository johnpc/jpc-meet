import { describe, it, expect, vi, afterEach } from "vitest";
import * as fake from "./index";
import { FakeMeetingProvider } from "./context";

describe("fake meeting sdk entry point", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("identifies itself as the fake and configure is a no-op", () => {
    expect(fake.isFake).toBe(true);
    expect(fake.sdk.isFake).toBe(true);
    expect(() => fake.configure()).not.toThrow();
    expect(fake.MeetingProvider).toBe(FakeMeetingProvider);
  });

  it("exposes every member of the shared contract", () => {
    const keys: Array<keyof typeof fake.sdk> = [
      "configure",
      "isFake",
      "MeetingProvider",
      "useMeetingSession",
      "useConnectionStatus",
      "useLocalVideo",
      "useLocalMute",
      "useRemoteVideoTiles",
      "useRoster",
      "useAttendeeStatus",
      "useContentShare",
      "useDataMessaging",
      "useTranscription",
      "useSpeaking",
      "backend",
      "LocalVideo",
      "RemoteVideo",
      "ContentShare",
      "AudioInputControl",
      "VideoInputControl",
      "AudioOutputControl",
      "MicrophoneActivity",
    ];
    for (const key of keys) {
      expect(fake.sdk[key], key).toBeDefined();
    }
    expect(fake.sdk.useRoster).toBe(fake.useRoster);
    expect(fake.sdk.RemoteVideo).toBe(fake.RemoteVideo);
  });

  it("backend reads the scenario from the current URL at call time", async () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/?fake=joinfail");
    const failing = fake.backend.getMeetingMetadata("room", "Me");
    const assertion = expect(failing).rejects.toThrow("That meeting could not be found.");
    await vi.advanceTimersByTimeAsync(200);
    await assertion;

    window.history.replaceState(null, "", "/");
    const ok = fake.backend.getMeetingMetadata("room", "Me");
    await vi.advanceTimersByTimeAsync(200);
    await expect(ok).resolves.toMatchObject({ meetingId: "fake-meeting-room" });
  });
});
