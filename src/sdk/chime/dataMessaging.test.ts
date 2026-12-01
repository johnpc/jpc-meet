import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { DataMessage } from "amazon-chime-sdk-js";
import type { AudioVideoFacade } from "amazon-chime-sdk-js";
import { MESSAGE_LIFETIME_MS, decodeDataMessage, useDataMessaging } from "./dataMessaging";

/** The three realtime calls useDataMessaging makes on the AudioVideoFacade. */
interface AudioVideoStub {
  realtimeSendDataMessage: ReturnType<typeof vi.fn>;
  realtimeSubscribeToReceiveDataMessage: ReturnType<typeof vi.fn>;
  realtimeUnsubscribeFromReceiveDataMessage: ReturnType<typeof vi.fn>;
}

let audioVideo: AudioVideoStub | null;

vi.mock("amazon-chime-sdk-component-library-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("amazon-chime-sdk-component-library-react")>();
  return {
    ...actual,
    useAudioVideo: (): AudioVideoFacade | null => audioVideo as unknown as AudioVideoFacade | null,
  };
});

function dataMessage(topic: string, text: string): DataMessage {
  return new DataMessage(1000, topic, new TextEncoder().encode(text), "attendee-1", "ext-1");
}

describe("decodeDataMessage", () => {
  it("decodes the UTF-8 payload of a Chime data message", () => {
    expect(decodeDataMessage(dataMessage("chat", "héllo"))).toBe("héllo");
  });
});

describe("useDataMessaging", () => {
  beforeEach(() => {
    audioVideo = {
      realtimeSendDataMessage: vi.fn(),
      realtimeSubscribeToReceiveDataMessage: vi.fn(),
      realtimeUnsubscribeFromReceiveDataMessage: vi.fn(),
    };
  });

  it("is not ready, swallows sends and hands out a no-op unsubscribe before media is up", () => {
    audioVideo = null;
    const { result } = renderHook(() => useDataMessaging());
    expect(result.current.ready).toBe(false);
    expect(() => result.current.send("chat", "hi")).not.toThrow();
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe("chat", handler);
    expect(() => unsubscribe()).not.toThrow();
    expect(handler).not.toHaveBeenCalled();
  });

  it("sends with the shared message lifetime once media is up", () => {
    const { result } = renderHook(() => useDataMessaging());
    expect(result.current.ready).toBe(true);
    result.current.send("chat", "hello");
    expect(audioVideo?.realtimeSendDataMessage).toHaveBeenCalledWith("chat", "hello", MESSAGE_LIFETIME_MS);
    expect(MESSAGE_LIFETIME_MS).toBe(300_000);
  });

  it("subscribe decodes incoming messages for the handler and unsubscribes the topic", () => {
    const { result } = renderHook(() => useDataMessaging());
    const handler = vi.fn();
    const unsubscribe = result.current.subscribe("chat", handler);

    const subscribe = audioVideo?.realtimeSubscribeToReceiveDataMessage;
    expect(subscribe).toHaveBeenCalledWith("chat", expect.any(Function));
    const chimeHandler = subscribe?.mock.calls[0][1] as (m: DataMessage) => void;
    chimeHandler(dataMessage("chat", "from peer"));
    expect(handler).toHaveBeenCalledWith("from peer");

    unsubscribe();
    expect(audioVideo?.realtimeUnsubscribeFromReceiveDataMessage).toHaveBeenCalledWith("chat");
  });

  it("keeps a stable api object while the facade is unchanged", () => {
    const { result, rerender } = renderHook(() => useDataMessaging());
    const first = result.current;
    act(() => rerender());
    expect(result.current).toBe(first);
  });
});
