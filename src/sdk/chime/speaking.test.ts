import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { toSpeakingLevel, useSpeaking } from "./speaking";

type VolumeCb = (
  id: string,
  volume: number | null,
  muted: boolean | null,
) => void;

const facade = {
  realtimeSubscribeToVolumeIndicator:
    vi.fn<(id: string, cb: VolumeCb) => void>(),
  realtimeUnsubscribeFromVolumeIndicator:
    vi.fn<(id: string, cb: VolumeCb) => void>(),
};
let current: typeof facade | null = facade;

vi.mock("amazon-chime-sdk-component-library-react", () => ({
  useAudioVideo: (): typeof facade | null => current,
}));

describe("toSpeakingLevel", () => {
  it("maps Chime's partial volume updates onto the contract", () => {
    expect(toSpeakingLevel(0.4, null)).toBe("speaking");
    expect(toSpeakingLevel(0.4, false)).toBe("speaking");
    expect(toSpeakingLevel(0, null)).toBe("quiet");
    expect(toSpeakingLevel(0, false)).toBe("quiet");
    expect(toSpeakingLevel(0, true)).toBe("muted");
    expect(toSpeakingLevel(null, true)).toBe("muted");
    expect(toSpeakingLevel(null, null)).toBeNull();
    expect(toSpeakingLevel(null, false)).toBeNull();
  });
});

describe("useSpeaking (chime)", () => {
  it("subscribes to the attendee's volume indicator and forwards meaningful levels", () => {
    current = facade;
    const { result } = renderHook(() => useSpeaking());
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe("a", handler);
    expect(facade.realtimeSubscribeToVolumeIndicator).toHaveBeenCalledWith(
      "a",
      expect.any(Function),
    );
    const cb = facade.realtimeSubscribeToVolumeIndicator.mock.calls[0][1];

    cb("a", 0.7, null);
    cb("a", null, null);
    cb("a", 0, null);
    cb("a", null, true);
    expect(handler.mock.calls.map((c) => c[0])).toEqual([
      "speaking",
      "quiet",
      "muted",
    ]);

    unsubscribe();
    expect(facade.realtimeUnsubscribeFromVolumeIndicator).toHaveBeenCalledWith(
      "a",
      cb,
    );
  });

  it("is a no-op before the audio/video session exists", () => {
    current = null;
    const { result } = renderHook(() => useSpeaking());
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe("a", handler);
    expect(() => unsubscribe()).not.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });

  it("keeps a stable api object across renders", () => {
    current = facade;
    const { result, rerender } = renderHook(() => useSpeaking());
    const first = result.current;
    act(() => rerender());
    expect(result.current).toBe(first);
  });
});
