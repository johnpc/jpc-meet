import { fakeStore } from "../sdk/fake/context";

/**
 * Emits a single transcript segment. The fake's `speak` always follows a partial
 * with its final, so tests that need to see the in-between state use these.
 * Partials and their final share a resultId (default "result-partial").
 */
export function emitSegment(
  attendeeId: string | null,
  text: string,
  isPartial: boolean,
  resultId = "result-partial",
): void {
  fakeStore["emitTranscription"]({
    kind: "segment",
    segment: { resultId, attendeeId, text, isPartial, startMs: 0, endMs: 500 },
  });
}

export function emitPartial(
  attendeeId: string | null,
  text: string,
  resultId = "result-partial",
): void {
  emitSegment(attendeeId, text, true, resultId);
}
