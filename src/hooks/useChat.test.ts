import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { MeetingProvider } from "@meeting-sdk";
import { connectFakeMeeting, fakeStore } from "../test/meeting";
import { CHAT_MESSAGE_TOPIC, CHAT_REACTION_TOPIC, toggleReaction, useChat, type ChatMessage } from "./useChat";

function wrapper({ children }: { children: ReactNode }): JSX.Element {
  return createElement(MeetingProvider, null, children);
}

function peerMessage(id: string, text = "Hi there", senderName = "Remote User"): string {
  return JSON.stringify({ senderName, message: text, messageId: id, timestamp: 1700000000 });
}

function peerReaction(messageId: string, emoji: string, senderName = "Remote User"): string {
  return JSON.stringify({ messageId, emoji, senderName });
}

describe("toggleReaction", () => {
  const base: ChatMessage[] = [
    { id: "1", senderName: "A", text: "x", timestamp: 1, reactions: {} },
    { id: "2", senderName: "B", text: "y", timestamp: 2, reactions: { "👍": ["A"] } },
  ];

  it("adds a reaction for someone who has not reacted yet", () => {
    const next = toggleReaction(base, "1", "🎉", "Bob");
    expect(next[0].reactions).toEqual({ "🎉": ["Bob"] });
    expect(next[1]).toBe(base[1]);
  });

  it("appends to an existing emoji without touching other reactors", () => {
    const next = toggleReaction(base, "2", "👍", "Bob");
    expect(next[1].reactions).toEqual({ "👍": ["A", "Bob"] });
  });

  it("removes the reaction when the same person toggles again and drops empty emojis", () => {
    const next = toggleReaction(base, "2", "👍", "A");
    expect(next[1].reactions).toEqual({});
    expect(base[1].reactions).toEqual({ "👍": ["A"] });
  });

  it("leaves the list untouched when the message id is unknown", () => {
    expect(toggleReaction(base, "nope", "👍", "A")).toEqual(base);
  });
});

describe("useChat", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("sendMessage publishes a trimmed payload with the sender's name and echoes it locally", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat("Custom Name"), { wrapper });

    act(() => {
      result.current.sendMessage("  Hello world  ");
    });

    expect(sendSpy).toHaveBeenCalledTimes(1);
    const [topic, payloadStr] = sendSpy.mock.calls[0];
    expect(topic).toBe(CHAT_MESSAGE_TOPIC);
    const payload = JSON.parse(payloadStr) as { message: string; senderName: string; messageId: string; timestamp: number };
    expect(payload.message).toBe("Hello world");
    expect(payload.senderName).toBe("Custom Name");
    expect(payload.messageId).toBeTruthy();
    expect(payload.timestamp).toBeGreaterThan(0);
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]).toMatchObject({ id: payload.messageId, text: "Hello world", reactions: {} });
  });

  it("generates an attendee name when none is given", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat(), { wrapper });
    expect(result.current.senderName).toMatch(/^\w+ \w+$/);
    act(() => {
      result.current.sendMessage("yo");
    });
    const payload = JSON.parse(sendSpy.mock.calls[0][1]) as { senderName: string };
    expect(payload.senderName).toBe(result.current.senderName);
  });

  it("picks up a later sender name change", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result, rerender } = renderHook(({ name }: { name?: string }) => useChat(name), {
      wrapper,
      initialProps: { name: "First" },
    });
    rerender({ name: "Second" });
    act(() => {
      result.current.sendMessage("yo");
    });
    const payload = JSON.parse(sendSpy.mock.calls[0][1]) as { senderName: string };
    expect(payload.senderName).toBe("Second");
  });

  it("adds an incoming chat message from a peer", () => {
    connectFakeMeeting();
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("msg-123")));
    expect(result.current.messages).toEqual([
      { id: "msg-123", senderName: "Remote User", text: "Hi there", timestamp: 1700000000, reactions: {} },
    ]);
  });

  it("deduplicates incoming messages with the same id", () => {
    connectFakeMeeting();
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("dup-1")));
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("dup-1")));
    expect(result.current.messages).toHaveLength(1);
  });

  it("keeps only the newest 500 messages", () => {
    connectFakeMeeting();
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => {
      for (let i = 0; i < 501; i++) fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage(`m-${i}`));
    });
    expect(result.current.messages).toHaveLength(500);
    expect(result.current.messages[0].id).toBe("m-1");
    expect(result.current.messages[499].id).toBe("m-500");
  });

  it("sendReaction publishes the reaction and toggles it locally", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => {
      result.current.sendMessage("Hello");
    });
    const messageId = result.current.messages[0].id;
    sendSpy.mockClear();

    act(() => result.current.sendReaction(messageId, "👍"));
    expect(sendSpy).toHaveBeenCalledWith(CHAT_REACTION_TOPIC, peerReaction(messageId, "👍", "Me"));
    expect(result.current.messages[0].reactions).toEqual({ "👍": ["Me"] });

    act(() => result.current.sendReaction(messageId, "👍"));
    expect(result.current.messages[0].reactions).toEqual({});
  });

  it("applies and un-applies a peer's reaction", () => {
    connectFakeMeeting();
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("m1")));
    act(() => fakeStore.receive(CHAT_REACTION_TOPIC, peerReaction("m1", "🔥", "Bob")));
    expect(result.current.messages[0].reactions).toEqual({ "🔥": ["Bob"] });
    act(() => fakeStore.receive(CHAT_REACTION_TOPIC, peerReaction("m1", "🔥", "Bob")));
    expect(result.current.messages[0].reactions).toEqual({});
  });

  it("drops malformed chat and reaction payloads with a warning", () => {
    connectFakeMeeting();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, "not valid json {{{"));
    act(() => fakeStore.receive(CHAT_REACTION_TOPIC, "<<<invalid>>>"));
    expect(result.current.messages).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(CHAT_MESSAGE_TOPIC));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining(CHAT_REACTION_TOPIC));
  });

  it("does nothing before the session is connected", () => {
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => {
      result.current.sendMessage("Hello");
      result.current.sendReaction("some-id", "👍");
    });
    expect(sendSpy).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);
  });

  it("subscribes once the session connects and unsubscribes on unmount", () => {
    const { result, unmount } = renderHook(() => useChat("Me"), { wrapper });
    act(() => {
      connectFakeMeeting();
    });
    act(() => fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("late")));
    expect(result.current.messages).toHaveLength(1);

    unmount();
    const probe = vi.fn();
    fakeStore.subscribeTopic(CHAT_MESSAGE_TOPIC, probe);
    fakeStore.subscribeTopic(CHAT_REACTION_TOPIC, probe);
    fakeStore.receive(CHAT_MESSAGE_TOPIC, peerMessage("after"));
    fakeStore.receive(CHAT_REACTION_TOPIC, peerReaction("after", "x"));
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it("refuses to send a message over 2048 bytes", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    let outcome: { error?: string } = {};
    act(() => {
      outcome = result.current.sendMessage("x".repeat(2100));
    });
    expect(outcome.error).toBe("Message is too long to send");
    expect(sendSpy).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);
  });

  it("ignores blank messages", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useChat("Me"), { wrapper });
    act(() => {
      result.current.sendMessage("   ");
    });
    expect(sendSpy).not.toHaveBeenCalled();
    expect(result.current.messages).toHaveLength(0);
  });
});
