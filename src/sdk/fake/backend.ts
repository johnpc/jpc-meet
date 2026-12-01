import type { MeetingBackend, MeetingFields } from "../contract";
import type { ScenarioName } from "./scenario";

export const FAKE_JOIN_DELAY_MS = 120;

export function createFakeBackend(getScenario: () => ScenarioName): MeetingBackend {
  let recordingPolls = 0;
  const delay = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
  return {
    async getMeetingMetadata(meetingName, attendeeName) {
      await delay(FAKE_JOIN_DELAY_MS);
      if (getScenario() === "joinfail") {
        throw new Error("That meeting could not be found.");
      }
      const fields: MeetingFields = {
        meetingName,
        meetingId: `fake-meeting-${meetingName}`,
        attendeeName,
        attendeeId: "attendee-local",
        externalUserId: `${attendeeName}#local`,
        joinToken: "fake-token",
      };
      return fields;
    },
    async startRecording() {
      await delay(100);
      recordingPolls = 0;
      return "fake-recording-id";
    },
    async stopRecording() {
      await delay(100);
    },
    async getRecordingDownloadKey() {
      recordingPolls += 1;
      return recordingPolls >= 2 ? "recordings/fake.mp4" : undefined;
    },
    async getRecordingUrl(key) {
      return `https://example.invalid/${key}`;
    },
  };
}
