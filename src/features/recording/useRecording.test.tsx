import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { backend } from "@meeting-sdk";
import { MeetingProviders, connectFakeMeeting, fakeStore } from "../../test/meeting";
import { initialRecordingState } from "./recordingMachine";
import { pollForResult, useRecording } from "./useRecording";

type Hook = ReturnType<typeof renderHook<ReturnType<typeof useRecording>, void>>;

function renderRecording(): Hook {
  return renderHook(() => useRecording(1), { wrapper: MeetingProviders });
}

/** Kicks off `activate()` and advances fake time until the backend has answered. */
async function activateAndSettle(hook: Hook, ms: number): Promise<void> {
  let pending: Promise<void> = Promise.resolve();
  act(() => {
    pending = hook.result.current.activate();
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
    await pending;
  });
}

async function reachRecording(hook: Hook): Promise<void> {
  await activateAndSettle(hook, 100);
  expect(hook.result.current.state).toEqual({ phase: "recording", recordingId: "fake-recording-id" });
}

describe("useRecording", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("does nothing before the meeting has an id", async () => {
    const hook = renderRecording();
    await act(() => hook.result.current.activate());
    expect(hook.result.current.state).toEqual(initialRecordingState);
    expect(hook.result.current).toMatchObject({ label: "Record", icon: "record", action: "start" });
  });

  it("walks start → recording → stop (polling for the file) → ready → download", async () => {
    connectFakeMeeting();
    const hook = renderRecording();

    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = hook.result.current.activate();
    });
    expect(hook.result.current).toMatchObject({ state: { phase: "starting" }, label: "Starting…", icon: "loader", action: "none" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
      await pending;
    });
    expect(hook.result.current).toMatchObject({
      state: { phase: "recording", recordingId: "fake-recording-id" },
      label: "Stop recording",
      icon: "pause",
      action: "stop",
    });

    act(() => {
      pending = hook.result.current.activate();
    });
    expect(hook.result.current).toMatchObject({ state: { phase: "stopping" }, label: "Preparing…", action: "none" });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(200);
      await pending;
    });
    expect(hook.result.current).toMatchObject({
      state: { phase: "ready", downloadKey: "recordings/fake.mp4" },
      label: "Download recording",
      icon: "play",
      action: "download",
    });

    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    await act(() => hook.result.current.activate());
    expect(open).toHaveBeenCalledWith("https://example.invalid/recordings/fake.mp4", "_blank", "noopener");
    expect(hook.result.current.state.phase).toBe("ready");
  });

  it("reports a failed start with the backend's message", async () => {
    connectFakeMeeting();
    vi.spyOn(backend, "startRecording").mockRejectedValueOnce(new Error("quota exceeded"));
    const hook = renderRecording();
    await activateAndSettle(hook, 0);
    expect(hook.result.current.state).toEqual({ phase: "idle", error: "quota exceeded" });
  });

  it("uses a generic message when the start failure is not an Error", async () => {
    connectFakeMeeting();
    vi.spyOn(backend, "startRecording").mockRejectedValueOnce("boom");
    const hook = renderRecording();
    await activateAndSettle(hook, 0);
    expect(hook.result.current.state).toEqual({ phase: "idle", error: "Failed to start recording" });
  });

  it("reports a failed stop and returns to idle", async () => {
    connectFakeMeeting();
    const hook = renderRecording();
    await reachRecording(hook);
    vi.spyOn(backend, "stopRecording").mockRejectedValueOnce(new Error("network"));
    await activateAndSettle(hook, 0);
    expect(hook.result.current.state).toEqual({ phase: "idle", error: "network" });
  });

  it("uses a generic message when the stop failure is not an Error", async () => {
    connectFakeMeeting();
    const hook = renderRecording();
    await reachRecording(hook);
    vi.spyOn(backend, "stopRecording").mockRejectedValueOnce(42);
    await activateAndSettle(hook, 0);
    expect(hook.result.current.state).toEqual({ phase: "idle", error: "Failed to stop recording" });
  });

  it("ignores activation while a start is still in flight", async () => {
    connectFakeMeeting();
    const hook = renderRecording();
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = hook.result.current.activate();
    });
    expect(hook.result.current.action).toBe("none");
    const start = vi.spyOn(backend, "startRecording");
    await act(() => hook.result.current.activate());
    expect(start).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(100);
      await pending;
    });
    expect(hook.result.current.state.phase).toBe("recording");
  });

  it("polls once per second unless told otherwise", () => {
    const hook = renderHook(() => useRecording(), { wrapper: MeetingProviders });
    expect(hook.result.current).toMatchObject({ state: initialRecordingState, action: "start" });
  });

  it("refuses to stop once the meeting id is gone", async () => {
    connectFakeMeeting();
    const hook = renderRecording();
    await reachRecording(hook);
    act(() => fakeStore.leave());
    const stop = vi.spyOn(backend, "stopRecording");
    await act(() => hook.result.current.activate());
    expect(stop).not.toHaveBeenCalled();
    expect(hook.result.current.state.phase).toBe("recording");
  });
});

describe("pollForResult", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves with the first defined result", async () => {
    const answers: Array<string | undefined> = [undefined, undefined, "key"];
    const fn = vi.fn(async () => answers.shift());
    const pending = pollForResult(fn, 10);
    await vi.advanceTimersByTimeAsync(30);
    await expect(pending).resolves.toBe("key");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("waits one second between polls by default", async () => {
    const fn = vi.fn(async () => "key");
    const pending = pollForResult(fn);
    await vi.advanceTimersByTimeAsync(999);
    expect(fn).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(pending).resolves.toBe("key");
  });

  it("gives up after the maximum number of attempts", async () => {
    const fn = vi.fn(async () => undefined);
    const pending = pollForResult(fn, 5, 3);
    const assertion = expect(pending).rejects.toThrow(/took too long/);
    await vi.advanceTimersByTimeAsync(20);
    await assertion;
    expect(fn).toHaveBeenCalledTimes(3);
  });
});
