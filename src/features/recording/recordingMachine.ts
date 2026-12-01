/**
 * Recording lifecycle:
 *   idle ─START─▶ starting ─STARTED─▶ recording ─STOP─▶ stopping ─STOPPED─▶ ready ─DOWNLOAD─▶ ready
 *                    │ FAILED                                  │ FAILED
 *                    └────────────────────────▶ idle (with error) ◀──────┘
 */
export type RecordingState =
  | { phase: "idle"; error: string | null }
  | { phase: "starting" }
  | { phase: "recording"; recordingId: string }
  | { phase: "stopping"; recordingId: string }
  | { phase: "ready"; downloadKey: string };

export type RecordingEvent =
  | { type: "START" }
  | { type: "STARTED"; recordingId: string }
  | { type: "STOP" }
  | { type: "STOPPED"; downloadKey: string }
  | { type: "FAILED"; message: string }
  | { type: "RESET" };

export const initialRecordingState: RecordingState = { phase: "idle", error: null };

export function recordingReducer(state: RecordingState, event: RecordingEvent): RecordingState {
  switch (event.type) {
    case "START":
      return state.phase === "idle" || state.phase === "ready" ? { phase: "starting" } : state;
    case "STARTED":
      return state.phase === "starting" ? { phase: "recording", recordingId: event.recordingId } : state;
    case "STOP":
      return state.phase === "recording" ? { phase: "stopping", recordingId: state.recordingId } : state;
    case "STOPPED":
      return state.phase === "stopping" ? { phase: "ready", downloadKey: event.downloadKey } : state;
    case "FAILED":
      return { phase: "idle", error: event.message };
    case "RESET":
      return initialRecordingState;
  }
}

export type RecordingIcon = "record" | "pause" | "loader" | "play";

export function recordingLabel(state: RecordingState): string {
  switch (state.phase) {
    case "idle":
      return "Record";
    case "starting":
      return "Starting…";
    case "recording":
      return "Stop recording";
    case "stopping":
      return "Preparing…";
    case "ready":
      return "Download recording";
  }
}

export function recordingIcon(state: RecordingState): RecordingIcon {
  switch (state.phase) {
    case "idle":
      return "record";
    case "starting":
    case "stopping":
      return "loader";
    case "recording":
      return "pause";
    case "ready":
      return "play";
  }
}

export type RecordingAction = "start" | "stop" | "download" | "none";

export function recordingAction(state: RecordingState): RecordingAction {
  switch (state.phase) {
    case "idle":
      return "start";
    case "recording":
      return "stop";
    case "ready":
      return "download";
    default:
      return "none";
  }
}
