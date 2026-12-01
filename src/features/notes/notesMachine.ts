/**
 * AI notes for the meeting.
 *   idle ──GENERATE──▶ generating ──READY──▶ ready ──GENERATE──▶ generating …
 *                          │ FAILED
 *                          ▼
 *                        error ──GENERATE──▶ generating
 */
export type NotesState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "generating"; previous: string | null }
  | { phase: "ready"; notes: string; fromEarlier: boolean }
  | { phase: "error"; message: string; previous: string | null };

export type NotesEvent =
  | { type: "LOAD" }
  | { type: "LOADED"; notes: string | null }
  | { type: "GENERATE" }
  | { type: "READY"; notes: string }
  | { type: "FAILED"; message: string };

export const initialNotesState: NotesState = { phase: "idle" };

function previousNotes(state: NotesState): string | null {
  if (state.phase === "ready") return state.notes;
  if (state.phase === "generating" || state.phase === "error")
    return state.previous;
  return null;
}

export function notesReducer(state: NotesState, event: NotesEvent): NotesState {
  switch (event.type) {
    case "LOAD":
      return state.phase === "idle" ? { phase: "loading" } : state;
    case "LOADED":
      if (state.phase !== "loading") return state;
      return event.notes
        ? { phase: "ready", notes: event.notes, fromEarlier: true }
        : { phase: "idle" };
    case "GENERATE":
      if (state.phase === "generating" || state.phase === "loading")
        return state;
      return { phase: "generating", previous: previousNotes(state) };
    case "READY":
      return state.phase === "generating"
        ? { phase: "ready", notes: event.notes, fromEarlier: false }
        : state;
    case "FAILED":
      return state.phase === "generating"
        ? { phase: "error", message: event.message, previous: state.previous }
        : state;
  }
}

/** Notes to display right now (keeps the last good copy while regenerating). */
export function visibleNotes(state: NotesState): string | null {
  return previousNotes(state);
}

export function notesFilename(meetingId: string): string {
  return `meeting-notes-${meetingId}.md`;
}
