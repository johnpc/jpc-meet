import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FAKE_JOIN_DELAY_MS, createFakeBackend } from "./backend";
import type { ScenarioName } from "./scenario";

describe("createFakeBackend", () => {
  let scenario: ScenarioName;
  const backend = createFakeBackend(() => scenario);

  beforeEach(() => {
    scenario = "pair";
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns join fields derived from the meeting and attendee names after a short delay", async () => {
    const promise = backend.getMeetingMetadata("room1", "Alice");
    await vi.advanceTimersByTimeAsync(FAKE_JOIN_DELAY_MS);
    await expect(promise).resolves.toEqual({
      meetingName: "room1",
      meetingId: "fake-meeting-room1",
      attendeeName: "Alice",
      attendeeId: "attendee-local",
      externalUserId: "Alice#local",
      joinToken: "fake-token",
    });
  });

  it("rejects the join in the joinfail scenario", async () => {
    scenario = "joinfail";
    const promise = backend.getMeetingMetadata("room1", "Alice");
    // Attach the rejection handler before advancing so the rejection is observed.
    const assertion = expect(promise).rejects.toThrow("That meeting could not be found.");
    await vi.advanceTimersByTimeAsync(FAKE_JOIN_DELAY_MS);
    await assertion;
  });

  it("startRecording resolves with a fixed recording id", async () => {
    const promise = backend.startRecording("fake-meeting-room1");
    await vi.advanceTimersByTimeAsync(100);
    await expect(promise).resolves.toBe("fake-recording-id");
  });

  it("stopRecording resolves after its delay", async () => {
    const promise = backend.stopRecording("fake-recording-id");
    await vi.advanceTimersByTimeAsync(100);
    await expect(promise).resolves.toBeUndefined();
  });

  it("getRecordingDownloadKey is empty on the first poll and ready on the second", async () => {
    const start = backend.startRecording("m");
    await vi.advanceTimersByTimeAsync(100);
    await start;
    await expect(backend.getRecordingDownloadKey("m")).resolves.toBeUndefined();
    await expect(backend.getRecordingDownloadKey("m")).resolves.toBe("recordings/fake.mp4");
    await expect(backend.getRecordingDownloadKey("m")).resolves.toBe("recordings/fake.mp4");
  });

  it("a new recording restarts the poll counter", async () => {
    const first = backend.startRecording("m");
    await vi.advanceTimersByTimeAsync(100);
    await first;
    await backend.getRecordingDownloadKey("m");
    await backend.getRecordingDownloadKey("m");
    const second = backend.startRecording("m");
    await vi.advanceTimersByTimeAsync(100);
    await second;
    await expect(backend.getRecordingDownloadKey("m")).resolves.toBeUndefined();
  });

  it("getRecordingUrl builds a non-routable URL from the key", async () => {
    await expect(backend.getRecordingUrl("recordings/fake.mp4")).resolves.toBe(
      "https://example.invalid/recordings/fake.mp4",
    );
  });
});
