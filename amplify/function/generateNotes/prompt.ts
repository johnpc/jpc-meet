/** Prompt pieces for meeting-notes generation; pure so they can be unit tested. */

export const NOTES_MODEL_ID = "us.anthropic.claude-haiku-5-5";

/** Keep well under the model context and the AppSync payload limit. */
export const MAX_TRANSCRIPT_CHARS = 200_000;

export const SYSTEM_PROMPT = `You write meeting notes from a raw speech transcript.
The transcript lines look like "Speaker Name: what they said". Speech-to-text errors
are common; infer the intended meaning but never invent facts, names, numbers or
decisions that are not supported by the transcript.

Respond in Markdown with exactly these sections, in this order:
## Summary
Two to four sentences on what the meeting was about and what was concluded.
## Key points
Bulleted; the substantive things discussed, grouped by topic, attributed to speakers where useful.
## Decisions
Bulleted; write "None recorded." if there were none.
## Action items
Bulleted as "- [ ] Owner: task (due date if mentioned)"; write "None recorded." if there were none.
## Open questions
Bulleted; write "None." if there were none.

Be concise and concrete. Do not add a title, preamble or closing remarks.`;

export function clampTranscript(transcript: string): string {
  if (transcript.length <= MAX_TRANSCRIPT_CHARS) return transcript;
  // Keep the end: the conclusions and action items are usually there.
  return `[earlier part of the transcript omitted]\n${transcript.slice(-MAX_TRANSCRIPT_CHARS)}`;
}

export function buildUserMessage(
  meetingName: string,
  transcript: string,
): string {
  return `Meeting: ${meetingName}\n\nTranscript:\n${clampTranscript(transcript)}`;
}

export function notesKey(meetingId: string): string {
  return `public/notes/${meetingId}/notes.md`;
}

export function transcriptKey(meetingId: string): string {
  return `public/notes/${meetingId}/transcript.txt`;
}
