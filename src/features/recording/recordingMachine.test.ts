import { describe, expect, it } from "vitest";
import {
  initialRecordingState,
  recordingAction,
  recordingIcon,
  recordingLabel,
  recordingReducer,
  type RecordingState,
} from "./recordingMachine";

const starting: RecordingState = { phase: "starting" };
const recording: RecordingState = { phase: "recording", recordingId: "rec-1" };
const stopping: RecordingState = { phase: "stopping", recordingId: "rec-1" };
const ready: RecordingState = { phase: "ready", downloadKey: "k.mp4" };

describe("recordingReducer", () => {
  it("START begins from idle or ready and is ignored mid-flight", () => {
    expect(recordingReducer(initialRecordingState, { type: "START" })).toEqual(starting);
    expect(recordingReducer(ready, { type: "START" })).toEqual(starting);
    expect(recordingReducer(recording, { type: "START" })).toBe(recording);
    expect(recordingReducer(stopping, { type: "START" })).toBe(stopping);
  });

  it("STARTED moves starting to recording with the id", () => {
    expect(recordingReducer(starting, { type: "STARTED", recordingId: "rec-1" })).toEqual(recording);
    expect(recordingReducer(initialRecordingState, { type: "STARTED", recordingId: "rec-1" })).toBe(initialRecordingState);
  });

  it("STOP moves recording to stopping and carries the id", () => {
    expect(recordingReducer(recording, { type: "STOP" })).toEqual(stopping);
    expect(recordingReducer(starting, { type: "STOP" })).toBe(starting);
  });

  it("STOPPED moves stopping to ready with the download key", () => {
    expect(recordingReducer(stopping, { type: "STOPPED", downloadKey: "k.mp4" })).toEqual(ready);
    expect(recordingReducer(recording, { type: "STOPPED", downloadKey: "k.mp4" })).toBe(recording);
  });

  it("FAILED returns to idle with the message from any phase", () => {
    expect(recordingReducer(starting, { type: "FAILED", message: "no" })).toEqual({ phase: "idle", error: "no" });
    expect(recordingReducer(stopping, { type: "FAILED", message: "no" })).toEqual({ phase: "idle", error: "no" });
  });

  it("RESET returns to the initial state", () => {
    expect(recordingReducer(ready, { type: "RESET" })).toBe(initialRecordingState);
  });
});

describe("recording presentation helpers", () => {
  it("labels every phase", () => {
    expect(recordingLabel(initialRecordingState)).toBe("Record");
    expect(recordingLabel(starting)).toBe("Starting…");
    expect(recordingLabel(recording)).toBe("Stop recording");
    expect(recordingLabel(stopping)).toBe("Preparing…");
    expect(recordingLabel(ready)).toBe("Download recording");
  });

  it("picks an icon for every phase", () => {
    expect(recordingIcon(initialRecordingState)).toBe("record");
    expect(recordingIcon(starting)).toBe("loader");
    expect(recordingIcon(stopping)).toBe("loader");
    expect(recordingIcon(recording)).toBe("pause");
    expect(recordingIcon(ready)).toBe("play");
  });

  it("exposes the one action each phase allows", () => {
    expect(recordingAction(initialRecordingState)).toBe("start");
    expect(recordingAction(recording)).toBe("stop");
    expect(recordingAction(ready)).toBe("download");
    expect(recordingAction(starting)).toBe("none");
    expect(recordingAction(stopping)).toBe("none");
  });
});
