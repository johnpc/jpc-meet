import { useCallback, useReducer } from "react";
import { backend, useMeetingSession } from "@meeting-sdk";
import {
  initialRecordingState,
  recordingAction,
  recordingIcon,
  recordingLabel,
  recordingReducer,
  type RecordingAction,
  type RecordingIcon,
  type RecordingState,
} from "./recordingMachine";

export interface UseRecordingResult {
  state: RecordingState;
  label: string;
  icon: RecordingIcon;
  action: RecordingAction;
  /** Performs whatever the current state allows (start / stop / download). */
  activate: () => Promise<void>;
}

export async function pollForResult<T>(
  fn: () => Promise<T | undefined>,
  intervalMs = 1000,
  maxAttempts = 120,
): Promise<T> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, intervalMs));
    const result = await fn();
    if (result) return result;
  }
  throw new Error("Recording took too long to prepare.");
}

export function useRecording(pollIntervalMs = 1000): UseRecordingResult {
  const { meetingId } = useMeetingSession();
  const [state, dispatch] = useReducer(recordingReducer, initialRecordingState);

  const start = useCallback(async () => {
    if (!meetingId) return;
    dispatch({ type: "START" });
    try {
      const recordingId = await backend.startRecording(meetingId);
      dispatch({ type: "STARTED", recordingId });
    } catch (err) {
      dispatch({ type: "FAILED", message: err instanceof Error ? err.message : "Failed to start recording" });
    }
  }, [meetingId]);

  const stop = useCallback(async () => {
    if (state.phase !== "recording" || !meetingId) return;
    dispatch({ type: "STOP" });
    try {
      await backend.stopRecording(state.recordingId);
      const key = await pollForResult(() => backend.getRecordingDownloadKey(meetingId), pollIntervalMs);
      dispatch({ type: "STOPPED", downloadKey: key });
    } catch (err) {
      dispatch({ type: "FAILED", message: err instanceof Error ? err.message : "Failed to stop recording" });
    }
  }, [state, meetingId, pollIntervalMs]);

  const download = useCallback(async () => {
    if (state.phase !== "ready") return;
    const url = await backend.getRecordingUrl(state.downloadKey);
    window.open(url, "_blank", "noopener");
  }, [state]);

  const action = recordingAction(state);
  const activate = useCallback(async () => {
    if (action === "start") await start();
    else if (action === "stop") await stop();
    else if (action === "download") await download();
  }, [action, start, stop, download]);

  return { state, label: recordingLabel(state), icon: recordingIcon(state), action, activate };
}
