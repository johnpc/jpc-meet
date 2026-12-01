import type { TranscriptSegment } from "../../sdk/contract";

/**
 * Live transcription for the meeting.
 *
 *   off ──START──▶ starting ──STATUS(on)──▶ on ──STOP──▶ stopping ──STATUS(off)──▶ off
 *                     │ FAILED                 │ STATUS(off) (someone else stopped it)
 *                     ▼                        ▼
 *                   error ◀──────────────── FAILED
 *
 * Segments accumulate while on; a partial result is replaced in place by later
 * partials/finals with the same resultId. Everyone in the meeting receives the
 * same segments, so the transcript is the same on every screen.
 */
export type TranscriptionStatus =
  | "off"
  | "starting"
  | "on"
  | "stopping"
  | "error";

export interface TranscriptLine {
  id: string;
  attendeeId: string | null;
  text: string;
  isPartial: boolean;
  startMs: number;
}

export interface TranscriptState {
  status: TranscriptionStatus;
  error: string | null;
  lines: TranscriptLine[];
}

export type TranscriptEvent =
  | { type: "START" }
  | { type: "STOP" }
  | { type: "STATUS"; on: boolean; message?: string }
  | { type: "FAILED"; message: string }
  | { type: "SEGMENT"; segment: TranscriptSegment }
  | { type: "CLEAR" }
  | { type: "DISMISS_ERROR" };

export const MAX_LINES = 2000;

export const initialTranscriptState: TranscriptState = {
  status: "off",
  error: null,
  lines: [],
};

function mergeSegment(
  lines: TranscriptLine[],
  segment: TranscriptSegment,
): TranscriptLine[] {
  const text = segment.text.trim();
  const line: TranscriptLine = {
    id: segment.resultId,
    attendeeId: segment.attendeeId,
    text,
    isPartial: segment.isPartial,
    startMs: segment.startMs,
  };
  const idx = lines.findIndex((l) => l.id === segment.resultId);
  if (idx >= 0) {
    if (!text) return lines.filter((_, i) => i !== idx);
    const next = [...lines];
    next[idx] = line;
    return next;
  }
  if (!text) return lines;
  const next = [...lines, line];
  return next.length > MAX_LINES ? next.slice(-MAX_LINES) : next;
}

export function transcriptReducer(
  state: TranscriptState,
  event: TranscriptEvent,
): TranscriptState {
  switch (event.type) {
    case "START":
      return state.status === "off" || state.status === "error"
        ? { ...state, status: "starting", error: null }
        : state;
    case "STOP":
      return state.status === "on" ? { ...state, status: "stopping" } : state;
    case "STATUS":
      if (event.on) return { ...state, status: "on", error: null };
      return state.status === "error" ? state : { ...state, status: "off" };
    case "FAILED":
      return { ...state, status: "error", error: event.message };
    case "SEGMENT":
      return { ...state, lines: mergeSegment(state.lines, event.segment) };
    case "CLEAR":
      return { ...state, lines: [] };
    case "DISMISS_ERROR":
      return state.status === "error"
        ? { ...state, status: "off", error: null }
        : state;
  }
}

/** Final lines as "Speaker: text", one per line; what the notes model reads. */
export function transcriptToText(
  lines: TranscriptLine[],
  nameOf: (attendeeId: string | null) => string,
): string {
  return lines
    .filter((l) => !l.isPartial && l.text)
    .map((l) => `${nameOf(l.attendeeId)}: ${l.text}`)
    .join("\n");
}

/** Captions show at most this many characters per line (the tail, where the new words are). */
export const CAPTION_MAX_CHARS = 160;

export function tailOf(text: string, max = CAPTION_MAX_CHARS): string {
  if (text.length <= max) return text;
  const cut = text.slice(-max);
  const space = cut.indexOf(" ");
  return `…${space > 0 && space < 24 ? cut.slice(space + 1) : cut}`;
}

/** The most recent lines to show as captions (newest last), each clipped to its tail. */
export function captionLines(
  lines: TranscriptLine[],
  count = 2,
): TranscriptLine[] {
  return lines.slice(-count).map((l) => ({ ...l, text: tailOf(l.text) }));
}
