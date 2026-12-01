import { describe, it, expect, vi, beforeEach } from "vitest";
import { getUrl } from "aws-amplify/storage";
import { backend, createChimeBackend } from "./backend";

// Hoisted so the mock factory can reference it; typed loosely on purpose because
// Amplify's generated client type is too deep for TypeScript to compare against.
const { generateClientMock } = vi.hoisted(() => ({ generateClientMock: vi.fn() }));
vi.mock("aws-amplify/api", () => ({ generateClient: generateClientMock }));
vi.mock("aws-amplify/storage", () => ({ getUrl: vi.fn() }));

type Client = Parameters<typeof createChimeBackend>[0] extends () => infer C ? C : never;

/** The AppSync queries the backend calls, each a spy returning `{ data }`. */
interface QueriesStub {
  getMeetingMetadata: ReturnType<typeof vi.fn>;
  startRecording: ReturnType<typeof vi.fn>;
  stopRecording: ReturnType<typeof vi.fn>;
  getRecordingDownloadKey: ReturnType<typeof vi.fn>;
  startTranscription: ReturnType<typeof vi.fn>;
  stopTranscription: ReturnType<typeof vi.fn>;
  getNotes: ReturnType<typeof vi.fn>;
}

/** The AppSync mutations the backend calls. */
interface MutationsStub {
  generateNotes: ReturnType<typeof vi.fn>;
}

function makeClient(): { client: Client; queries: QueriesStub; mutations: MutationsStub } {
  const queries: QueriesStub = {
    getMeetingMetadata: vi.fn(),
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    getRecordingDownloadKey: vi.fn(),
    startTranscription: vi.fn(),
    stopTranscription: vi.fn(),
    getNotes: vi.fn(),
  };
  const mutations: MutationsStub = { generateNotes: vi.fn() };
  return { client: { queries, mutations } as unknown as Client, queries, mutations };
}

describe("createChimeBackend", () => {
  let queries: QueriesStub;
  let mutations: MutationsStub;
  let api: ReturnType<typeof createChimeBackend>;

  beforeEach(() => {
    const made = makeClient();
    queries = made.queries;
    mutations = made.mutations;
    api = createChimeBackend(() => made.client);
  });

  it("startTranscription resolves on a plain value and unwraps 'Error: …' replies", async () => {
    queries.startTranscription.mockResolvedValue({ data: { value: "started" } });
    await expect(api.startTranscription("m1")).resolves.toBeUndefined();
    expect(queries.startTranscription).toHaveBeenCalledWith({ meetingId: "m1" });
    queries.startTranscription.mockResolvedValue({ data: { value: "Error:  Transcribe is not enabled " } });
    await expect(api.startTranscription("m1")).rejects.toThrow("Transcribe is not enabled");
    queries.startTranscription.mockResolvedValue({ data: null });
    await expect(api.startTranscription("m1")).rejects.toThrow("Could not start live captions");
  });

  it("stopTranscription follows the same convention", async () => {
    queries.stopTranscription.mockResolvedValue({ data: { value: "stopped" } });
    await expect(api.stopTranscription("m1")).resolves.toBeUndefined();
    expect(queries.stopTranscription).toHaveBeenCalledWith({ meetingId: "m1" });
    queries.stopTranscription.mockResolvedValue({ data: { value: "Error: nope" } });
    await expect(api.stopTranscription("m1")).rejects.toThrow("nope");
    queries.stopTranscription.mockResolvedValue({ data: { value: "" } });
    await expect(api.stopTranscription("m1")).rejects.toThrow("Could not stop live captions");
  });

  it("generateNotes returns the Markdown from the mutation or surfaces its error", async () => {
    mutations.generateNotes.mockResolvedValue({ data: { value: "## Summary\nhi" } });
    await expect(api.generateNotes("m1", "standup", "Ada: hi")).resolves.toBe("## Summary\nhi");
    expect(mutations.generateNotes).toHaveBeenCalledWith({ meetingId: "m1", meetingName: "standup", transcript: "Ada: hi" });
    mutations.generateNotes.mockResolvedValue({ data: { value: "Error: the transcript is empty" } });
    await expect(api.generateNotes("m1", "standup", "")).rejects.toThrow("the transcript is empty");
    mutations.generateNotes.mockResolvedValue({ data: undefined });
    await expect(api.generateNotes("m1", "standup", "x")).rejects.toThrow("Could not generate notes");
  });

  it("getNotes returns saved notes or null when there are none", async () => {
    queries.getNotes.mockResolvedValueOnce({ data: { value: "## Earlier" } });
    await expect(api.getNotes("m1")).resolves.toBe("## Earlier");
    expect(queries.getNotes).toHaveBeenCalledWith({ meetingId: "m1" });
    queries.getNotes.mockResolvedValueOnce({ data: { value: null } });
    await expect(api.getNotes("m1")).resolves.toBeNull();
    queries.getNotes.mockResolvedValueOnce({ data: { value: "" } });
    await expect(api.getNotes("m1")).resolves.toBeNull();
    queries.getNotes.mockResolvedValueOnce({ data: null });
    await expect(api.getNotes("m1")).resolves.toBeNull();
  });

  it("getMeetingMetadata returns the join fields from the API", async () => {
    const data = { meetingId: "m1", attendeeId: "a1", joinToken: "t" };
    queries.getMeetingMetadata.mockResolvedValue({ data });
    await expect(api.getMeetingMetadata("room", "Alice")).resolves.toEqual(data);
    expect(queries.getMeetingMetadata).toHaveBeenCalledWith({ meetingName: "room", attendeeName: "Alice" });
  });

  it("getMeetingMetadata fails clearly when the API returns no data", async () => {
    queries.getMeetingMetadata.mockResolvedValue({ data: null });
    await expect(api.getMeetingMetadata("room", "Alice")).rejects.toThrow("Failed to join meeting. Please try again.");
  });

  it("startRecording returns the recording id", async () => {
    queries.startRecording.mockResolvedValue({ data: { value: "rec-1" } });
    await expect(api.startRecording("m1")).resolves.toBe("rec-1");
    expect(queries.startRecording).toHaveBeenCalledWith({ meetingId: "m1" });
  });

  it("startRecording fails when the API returns no id", async () => {
    queries.startRecording.mockResolvedValue({ data: null });
    await expect(api.startRecording("m1")).rejects.toThrow("Failed to start recording");
    queries.startRecording.mockResolvedValue({ data: { value: "" } });
    await expect(api.startRecording("m1")).rejects.toThrow("Failed to start recording");
  });

  it("stopRecording forwards the recording id", async () => {
    queries.stopRecording.mockResolvedValue({ data: { value: "ok" } });
    await expect(api.stopRecording("rec-1")).resolves.toBeUndefined();
    expect(queries.stopRecording).toHaveBeenCalledWith({ recordingId: "rec-1" });
  });

  it("getRecordingDownloadKey returns the key when ready and undefined otherwise", async () => {
    queries.getRecordingDownloadKey.mockResolvedValueOnce({ data: null });
    await expect(api.getRecordingDownloadKey("m1")).resolves.toBeUndefined();
    queries.getRecordingDownloadKey.mockResolvedValueOnce({ data: { value: null } });
    await expect(api.getRecordingDownloadKey("m1")).resolves.toBeUndefined();
    queries.getRecordingDownloadKey.mockResolvedValueOnce({ data: { value: "recordings/x.mp4" } });
    await expect(api.getRecordingDownloadKey("m1")).resolves.toBe("recordings/x.mp4");
    expect(queries.getRecordingDownloadKey).toHaveBeenCalledWith({ recordingId: "m1" });
  });

  it("getRecordingUrl resolves a presigned URL for the storage key", async () => {
    vi.mocked(getUrl).mockResolvedValue({ url: new URL("https://bucket.example/x.mp4?sig=1"), expiresAt: new Date() });
    await expect(api.getRecordingUrl("recordings/x.mp4")).resolves.toBe("https://bucket.example/x.mp4?sig=1");
    expect(getUrl).toHaveBeenCalledWith({ path: "recordings/x.mp4" });
  });
});

describe("default backend", () => {
  it("lazily creates one Amplify data client and reuses it", async () => {
    const { client, queries } = makeClient();
    queries.stopRecording.mockResolvedValue({ data: { value: "ok" } });
    generateClientMock.mockReturnValue(client);

    await backend.stopRecording("rec-1");
    await backend.stopRecording("rec-2");

    expect(generateClientMock).toHaveBeenCalledTimes(1);
    expect(queries.stopRecording).toHaveBeenCalledTimes(2);
  });
});
