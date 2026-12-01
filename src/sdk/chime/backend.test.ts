import { describe, it, expect, vi, beforeEach } from "vitest";
import { getUrl } from "aws-amplify/storage";
import { backend, createChimeBackend } from "./backend";

// Hoisted so the mock factory can reference it; typed loosely on purpose because
// Amplify's generated client type is too deep for TypeScript to compare against.
const { generateClientMock } = vi.hoisted(() => ({ generateClientMock: vi.fn() }));
vi.mock("aws-amplify/api", () => ({ generateClient: generateClientMock }));
vi.mock("aws-amplify/storage", () => ({ getUrl: vi.fn() }));

type Client = Parameters<typeof createChimeBackend>[0] extends () => infer C ? C : never;

/** The four AppSync queries the backend calls, each a spy returning `{ data }`. */
interface QueriesStub {
  getMeetingMetadata: ReturnType<typeof vi.fn>;
  startRecording: ReturnType<typeof vi.fn>;
  stopRecording: ReturnType<typeof vi.fn>;
  getRecordingDownloadKey: ReturnType<typeof vi.fn>;
}

function makeClient(): { client: Client; queries: QueriesStub } {
  const queries: QueriesStub = {
    getMeetingMetadata: vi.fn(),
    startRecording: vi.fn(),
    stopRecording: vi.fn(),
    getRecordingDownloadKey: vi.fn(),
  };
  return { client: { queries } as unknown as Client, queries };
}

describe("createChimeBackend", () => {
  let queries: QueriesStub;
  let api: ReturnType<typeof createChimeBackend>;

  beforeEach(() => {
    const made = makeClient();
    queries = made.queries;
    api = createChimeBackend(() => made.client);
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
