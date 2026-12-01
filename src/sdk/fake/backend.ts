import type { MeetingBackend, MeetingFields } from "../contract";
import type { ScenarioName } from "./scenario";
import type { FakeMeetingStore } from "./store";

export const FAKE_JOIN_DELAY_MS = 120;
export const FAKE_NOTES_DELAY_MS = 300;

/** Deterministic stand-in for the Bedrock summary, derived from the transcript. */
export function fakeNotesFor(meetingName: string, transcript: string): string {
  const lines = transcript.split("\n").filter((l) => l.trim());
  const speakers = [...new Set(lines.map((l) => l.split(":")[0].trim()).filter(Boolean))];
  const points = lines.slice(0, 5).map((l) => `- ${l}`);
  return [
    "## Summary",
    `A ${lines.length}-line conversation in "${meetingName}" between ${speakers.join(", ") || "nobody"}.`,
    "## Key points",
    ...(points.length ? points : ["- Nothing was said."]),
    "## Decisions",
    "None recorded.",
    "## Action items",
    speakers.length ? `- [ ] ${speakers[0]}: follow up on the discussion` : "None recorded.",
    "## Open questions",
    "None.",
  ].join("\n");
}

export function createFakeBackend(getScenario: () => ScenarioName, store?: FakeMeetingStore): MeetingBackend {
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
    async startTranscription() {
      await delay(100);
      if (getScenario() === "nocaptions") throw new Error("Live captions are not available right now.");
      store?.setTranscribing(true);
    },
    async stopTranscription() {
      await delay(50);
      store?.setTranscribing(false);
    },
    async generateNotes(_meetingId, meetingName, transcript) {
      await delay(FAKE_NOTES_DELAY_MS);
      if (!transcript.trim()) throw new Error("the transcript is empty");
      const notes = fakeNotesFor(meetingName, transcript);
      store?.saveNotes(notes);
      return notes;
    },
    async getNotes() {
      return store?.getSnapshot().savedNotes ?? null;
    },
  };
}
