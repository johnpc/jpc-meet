import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { FAKE_JOIN_DELAY_MS, FAKE_NOTES_DELAY_MS, createFakeBackend, fakeNotesFor } from "./backend";
import type { ScenarioName } from "./scenario";
import { FakeMeetingStore } from "./store";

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

describe("fakeNotesFor", () => {
  it("summarizes the speakers and the first five lines of the transcript", () => {
    const transcript = ["Ada: one", "You: two", "Ada: three", "You: four", "Ada: five", "You: six"].join("\n");
    const notes = fakeNotesFor("standup", transcript);
    expect(notes).toContain('A 6-line conversation in "standup" between Ada, You.');
    expect(notes).toContain("- Ada: one\n- You: two\n- Ada: three\n- You: four\n- Ada: five\n## Decisions");
    expect(notes).not.toContain("- You: six");
    expect(notes).toContain("- [ ] Ada: follow up on the discussion");
    expect(notes.split("\n")[0]).toBe("## Summary");
  });

  it("copes with an empty transcript and lines without a speaker", () => {
    const empty = fakeNotesFor("quiet", "   \n");
    expect(empty).toContain("A 0-line conversation in \"quiet\" between nobody.");
    expect(empty).toContain("## Key points\n- Nothing was said.");
    expect(empty).toContain("## Action items\nNone recorded.");

    const anonymous = fakeNotesFor("q", ": no speaker here\nAda: hi");
    expect(anonymous).toContain("between Ada.");
    expect(anonymous).toContain("- : no speaker here");
  });
});

describe("createFakeBackend — transcription and notes", () => {
  let scenario: ScenarioName;
  let store: FakeMeetingStore;
  let backend: ReturnType<typeof createFakeBackend>;

  beforeEach(() => {
    scenario = "pair";
    store = new FakeMeetingStore();
    backend = createFakeBackend(() => scenario, store);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("startTranscription turns captions on for the whole meeting after a short delay", async () => {
    const promise = backend.startTranscription("m");
    expect(store.getSnapshot().transcribing).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    await promise;
    expect(store.getSnapshot().transcribing).toBe(true);
  });

  it("startTranscription fails in the nocaptions scenario and leaves captions off", async () => {
    scenario = "nocaptions";
    const promise = backend.startTranscription("m");
    const assertion = expect(promise).rejects.toThrow("Live captions are not available right now.");
    await vi.advanceTimersByTimeAsync(100);
    await assertion;
    expect(store.getSnapshot().transcribing).toBe(false);
  });

  it("stopTranscription turns captions off", async () => {
    store.setTranscribing(true);
    const promise = backend.stopTranscription("m");
    await vi.advanceTimersByTimeAsync(50);
    await promise;
    expect(store.getSnapshot().transcribing).toBe(false);
  });

  it("generateNotes returns deterministic notes and saves them for getNotes", async () => {
    await expect(backend.getNotes("m")).resolves.toBeNull();
    const promise = backend.generateNotes("m", "standup", "Ada: hello");
    await vi.advanceTimersByTimeAsync(FAKE_NOTES_DELAY_MS);
    const notes = await promise;
    expect(notes).toBe(fakeNotesFor("standup", "Ada: hello"));
    expect(store.getSnapshot().savedNotes).toBe(notes);
    await expect(backend.getNotes("m")).resolves.toBe(notes);
  });

  it("generateNotes refuses an empty transcript", async () => {
    const promise = backend.generateNotes("m", "standup", " \n ");
    const assertion = expect(promise).rejects.toThrow("the transcript is empty");
    await vi.advanceTimersByTimeAsync(FAKE_NOTES_DELAY_MS);
    await assertion;
    expect(store.getSnapshot().savedNotes).toBeNull();
  });

  it("works without a store (nothing to flip or persist)", async () => {
    const detached = createFakeBackend(() => "pair");
    const start = detached.startTranscription("m");
    await vi.advanceTimersByTimeAsync(100);
    await expect(start).resolves.toBeUndefined();
    const stop = detached.stopTranscription("m");
    await vi.advanceTimersByTimeAsync(50);
    await expect(stop).resolves.toBeUndefined();
    const notes = detached.generateNotes("m", "n", "A: b");
    await vi.advanceTimersByTimeAsync(FAKE_NOTES_DELAY_MS);
    await expect(notes).resolves.toContain("## Summary");
    await expect(detached.getNotes("m")).resolves.toBeNull();
  });
});
