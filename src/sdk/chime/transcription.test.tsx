import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { TranscriptionStatusType } from "amazon-chime-sdk-js";
import type {
  AudioVideoFacade,
  Transcript,
  TranscriptEvent,
  TranscriptItem,
  TranscriptResult,
  TranscriptionStatus,
} from "amazon-chime-sdk-js";
import { toTranscriptionEvents, useTranscription } from "./transcription";

interface ControllerStub {
  subscribeToTranscriptEvent: ReturnType<typeof vi.fn>;
  unsubscribeFromTranscriptEvent: ReturnType<typeof vi.fn>;
}

let audioVideo: { transcriptionController?: ControllerStub } | null;

vi.mock("amazon-chime-sdk-component-library-react", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("amazon-chime-sdk-component-library-react")
    >();
  return {
    ...actual,
    useAudioVideo: (): AudioVideoFacade | null =>
      audioVideo as unknown as AudioVideoFacade | null,
  };
});

function status(
  type: TranscriptionStatusType,
  message?: string,
): TranscriptionStatus {
  return {
    type,
    eventTimeMs: 1,
    transcriptionRegion: "us-east-1",
    transcriptionConfiguration: "{}",
    message,
  };
}

function item(attendeeId: string | undefined, content: string): TranscriptItem {
  return {
    type: "pronunciation",
    startTimeMs: 0,
    endTimeMs: 10,
    content,
    attendee: { attendeeId: attendeeId ?? "", externalUserId: "ext" },
  } as unknown as TranscriptItem;
}

function transcriptResult(
  overrides: Partial<TranscriptResult>,
): TranscriptResult {
  return {
    resultId: "r1",
    isPartial: false,
    startTimeMs: 100,
    endTimeMs: 900,
    alternatives: [
      { transcript: "hello there", items: [item("att-1#content", "hello")] },
    ],
    ...overrides,
  } as TranscriptResult;
}

describe("toTranscriptionEvents", () => {
  it("maps STARTED and RESUMED to on, everything else to off, keeping the message", () => {
    expect(
      toTranscriptionEvents(status(TranscriptionStatusType.STARTED)),
    ).toEqual([{ kind: "status", on: true, message: undefined }]);
    expect(
      toTranscriptionEvents(status(TranscriptionStatusType.RESUMED)),
    ).toEqual([{ kind: "status", on: true, message: undefined }]);
    expect(
      toTranscriptionEvents(status(TranscriptionStatusType.STOPPED, "bye")),
    ).toEqual([{ kind: "status", on: false, message: "bye" }]);
    expect(
      toTranscriptionEvents(status(TranscriptionStatusType.FAILED, "quota")),
    ).toEqual([{ kind: "status", on: false, message: "quota" }]);
    expect(
      toTranscriptionEvents(status(TranscriptionStatusType.INTERRUPTED)),
    ).toEqual([{ kind: "status", on: false, message: undefined }]);
  });

  it("flattens transcript results into segments, stripping the #content suffix from the speaker", () => {
    const transcript: Transcript = {
      results: [
        transcriptResult({}),
        transcriptResult({
          resultId: "r2",
          isPartial: true,
          startTimeMs: 1000,
          endTimeMs: 1200,
          alternatives: [{ transcript: "and", items: [item("att-2", "and")] }],
        }),
      ],
    };
    expect(toTranscriptionEvents(transcript)).toEqual([
      {
        kind: "segment",
        segment: {
          resultId: "r1",
          attendeeId: "att-1",
          text: "hello there",
          isPartial: false,
          startMs: 100,
          endMs: 900,
        },
      },
      {
        kind: "segment",
        segment: {
          resultId: "r2",
          attendeeId: "att-2",
          text: "and",
          isPartial: true,
          startMs: 1000,
          endMs: 1200,
        },
      },
    ]);
  });

  it("uses the first item that names an attendee and null when none does", () => {
    const transcript: Transcript = {
      results: [
        transcriptResult({
          alternatives: [
            {
              transcript: "x",
              items: [item(undefined, "x"), item("att-9", "x")],
            },
          ],
        }),
        transcriptResult({
          resultId: "r2",
          alternatives: [{ transcript: "y", items: [item(undefined, "y")] }],
        }),
        transcriptResult({
          resultId: "r3",
          alternatives: [{ transcript: "z", items: [] }],
        }),
      ],
    };
    expect(
      toTranscriptionEvents(transcript).map((e) =>
        e.kind === "segment" ? e.segment.attendeeId : null,
      ),
    ).toEqual(["att-9", null, null]);
  });

  it("tolerates results without alternatives or items and transcripts without results", () => {
    const bare = {
      results: [
        transcriptResult({ alternatives: [] }),
        transcriptResult({
          resultId: "r2",
          alternatives: [
            {
              transcript: "no items",
            } as unknown as TranscriptResult["alternatives"][0],
          ],
        }),
      ],
    };
    const events = toTranscriptionEvents(bare);
    expect(
      events.map((e) =>
        e.kind === "segment" ? [e.segment.text, e.segment.attendeeId] : [],
      ),
    ).toEqual([
      ["", null],
      ["no items", null],
    ]);
    expect(toTranscriptionEvents({} as TranscriptEvent)).toEqual([]);
  });
});

describe("useTranscription", () => {
  let controller: ControllerStub;

  beforeEach(() => {
    controller = {
      subscribeToTranscriptEvent: vi.fn(),
      unsubscribeFromTranscriptEvent: vi.fn(),
    };
    audioVideo = { transcriptionController: controller };
  });

  it("hands out a no-op unsubscribe before media is up", () => {
    audioVideo = null;
    const { result } = renderHook(() => useTranscription());
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe(handler);
    expect(() => unsubscribe()).not.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });

  it("subscribes to Chime transcript events, flattens them for the handler and unsubscribes the same callback", () => {
    const { result } = renderHook(() => useTranscription());
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe(handler);

    expect(controller.subscribeToTranscriptEvent).toHaveBeenCalledWith(
      expect.any(Function),
    );
    const cb = controller.subscribeToTranscriptEvent.mock.calls[0][0] as (
      event: TranscriptEvent,
    ) => void;
    cb(status(TranscriptionStatusType.STARTED));
    cb({
      results: [transcriptResult({}), transcriptResult({ resultId: "r2" })],
    });
    expect(handler.mock.calls.map((c) => c[0].kind)).toEqual([
      "status",
      "segment",
      "segment",
    ]);

    unsubscribe();
    expect(controller.unsubscribeFromTranscriptEvent).toHaveBeenCalledWith(cb);
  });

  it("does nothing when the facade has no transcription controller", () => {
    audioVideo = {};
    const { result } = renderHook(() => useTranscription());
    const unsubscribe = result.current.subscribe(vi.fn());
    expect(() => unsubscribe()).not.toThrow();
  });

  it("keeps a stable api object while the facade is unchanged", () => {
    const { result, rerender } = renderHook(() => useTranscription());
    const first = result.current;
    act(() => rerender());
    expect(result.current).toBe(first);
  });
});
