import { generateClient } from "aws-amplify/api";
import { getUrl } from "aws-amplify/storage";
import type { Schema } from "../../../amplify/data/resource";
import type { MeetingBackend, MeetingFields } from "../contract";

type Client = ReturnType<typeof generateClient<Schema>>;

let client: Client | null = null;
function getClient(): Client {
  if (!client) client = generateClient<Schema>();
  return client;
}

function throwIfError(value: string | null | undefined, fallback: string): string {
  if (!value) throw new Error(fallback);
  if (value.startsWith("Error:")) throw new Error(value.slice("Error:".length).trim());
  return value;
}

export function createChimeBackend(getApi: () => Client): MeetingBackend {
  return {
    async startTranscription(meetingId) {
      const response = await getApi().queries.startTranscription({ meetingId });
      throwIfError(response.data?.value, "Could not start live captions");
    },
    async stopTranscription(meetingId) {
      const response = await getApi().queries.stopTranscription({ meetingId });
      throwIfError(response.data?.value, "Could not stop live captions");
    },
    async generateNotes(meetingId, meetingName, transcript) {
      const response = await getApi().mutations.generateNotes({ meetingId, meetingName, transcript });
      return throwIfError(response.data?.value, "Could not generate notes");
    },
    async getNotes(meetingId) {
      const response = await getApi().queries.getNotes({ meetingId });
      return response.data?.value ? response.data.value : null;
    },
    async getMeetingMetadata(meetingName, attendeeName) {
      const response = await getApi().queries.getMeetingMetadata({
        meetingName,
        attendeeName,
      });
      if (!response.data) {
        throw new Error("Failed to join meeting. Please try again.");
      }
      return response.data as unknown as MeetingFields;
    },
    async startRecording(meetingId) {
      const response = await getApi().queries.startRecording({ meetingId });
      if (!response.data?.value) {
        throw new Error("Failed to start recording");
      }
      return response.data.value;
    },
    async stopRecording(recordingId) {
      await getApi().queries.stopRecording({ recordingId });
    },
    async getRecordingDownloadKey(meetingId) {
      const response = await getApi().queries.getRecordingDownloadKey({
        recordingId: meetingId,
      });
      return response.data?.value ?? undefined;
    },
    async getRecordingUrl(key) {
      const result = await getUrl({ path: key });
      return result.url.toString();
    },
  };
}

export const backend: MeetingBackend = createChimeBackend(getClient);
