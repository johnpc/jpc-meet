import { useCallback, useMemo } from "react";
import { useAudioVideo } from "amazon-chime-sdk-component-library-react";
import type { Transcript, TranscriptEvent, TranscriptionStatus } from "amazon-chime-sdk-js";
import { TranscriptionStatusType } from "amazon-chime-sdk-js";
import type { TranscriptionApi, TranscriptionEvent } from "../contract";

function isStatus(event: TranscriptEvent): event is TranscriptionStatus {
  return "type" in event && !("results" in event);
}

/** Flattens Chime's transcript events into the app's simpler shape. */
export function toTranscriptionEvents(event: TranscriptEvent): TranscriptionEvent[] {
  if (isStatus(event)) {
    const on =
      event.type === TranscriptionStatusType.STARTED || event.type === TranscriptionStatusType.RESUMED;
    return [{ kind: "status", on, message: event.message }];
  }
  const transcript = event as Transcript;
  return (transcript.results ?? []).map((result) => {
    const alternative = result.alternatives?.[0];
    const attendeeId = alternative?.items?.find((i) => i.attendee?.attendeeId)?.attendee.attendeeId ?? null;
    return {
      kind: "segment" as const,
      segment: {
        resultId: result.resultId,
        attendeeId: attendeeId ? attendeeId.split("#")[0] : null,
        text: alternative?.transcript ?? "",
        isPartial: result.isPartial,
        startMs: result.startTimeMs,
        endMs: result.endTimeMs,
      },
    };
  });
}

export function useTranscription(): TranscriptionApi {
  const audioVideo = useAudioVideo();
  const subscribe = useCallback(
    (handler: (event: TranscriptionEvent) => void) => {
      if (!audioVideo) return () => {};
      const cb = (event: TranscriptEvent): void => toTranscriptionEvents(event).forEach(handler);
      audioVideo.transcriptionController?.subscribeToTranscriptEvent(cb);
      return () => audioVideo.transcriptionController?.unsubscribeFromTranscriptEvent(cb);
    },
    [audioVideo],
  );
  return useMemo(() => ({ subscribe }), [subscribe]);
}
