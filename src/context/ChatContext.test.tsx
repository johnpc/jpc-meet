import { describe, it, expect, vi } from "vitest";
import { act, render, renderHook, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { MeetingProvider } from "@meeting-sdk";
import { PanelsProvider } from "../features/panels/PanelsContext";
import { connectFakeMeeting, fakeStore } from "../test/meeting";
import { ChatProvider, useChatContext } from "./ChatContext";

function Wrapper({ children }: { children: ReactNode }): JSX.Element {
  return (
    <MeetingProvider>
      <PanelsProvider>
        <ChatProvider senderName="Me">{children}</ChatProvider>
      </PanelsProvider>
    </MeetingProvider>
  );
}

function Consumer(): JSX.Element {
  const { isChatOpen, unreadCount, messages, toggleChat, sendMessage } = useChatContext();
  return (
    <div>
      <span data-testid="is-open">{String(isChatOpen)}</span>
      <span data-testid="unread">{unreadCount}</span>
      <span data-testid="count">{messages.length}</span>
      <button onClick={toggleChat}>toggle</button>
      <button onClick={() => sendMessage("hello")}>send</button>
    </div>
  );
}

function peerMessage(id: string): string {
  return JSON.stringify({ senderName: "Ada", message: `msg ${id}`, messageId: id, timestamp: 1 });
}

describe("ChatContext", () => {
  it("toggleChat opens and closes the chat panel", () => {
    connectFakeMeeting();
    render(<Consumer />, { wrapper: Wrapper });
    expect(screen.getByTestId("is-open").textContent).toBe("false");
    act(() => screen.getByText("toggle").click());
    expect(screen.getByTestId("is-open").textContent).toBe("true");
    act(() => screen.getByText("toggle").click());
    expect(screen.getByTestId("is-open").textContent).toBe("false");
  });

  it("counts peer messages as unread while the panel is closed", () => {
    connectFakeMeeting();
    render(<Consumer />, { wrapper: Wrapper });
    act(() => fakeStore.receive("chat-message", peerMessage("1")));
    act(() => fakeStore.receive("chat-message", peerMessage("2")));
    expect(screen.getByTestId("count").textContent).toBe("2");
    expect(screen.getByTestId("unread").textContent).toBe("2");
  });

  it("opening the panel clears the unread count and new messages stay read while open", () => {
    connectFakeMeeting();
    render(<Consumer />, { wrapper: Wrapper });
    act(() => fakeStore.receive("chat-message", peerMessage("1")));
    expect(screen.getByTestId("unread").textContent).toBe("1");
    act(() => screen.getByText("toggle").click());
    expect(screen.getByTestId("unread").textContent).toBe("0");
    act(() => fakeStore.receive("chat-message", peerMessage("2")));
    expect(screen.getByTestId("count").textContent).toBe("2");
    expect(screen.getByTestId("unread").textContent).toBe("0");
  });

  it("duplicate peer messages do not inflate the unread count", () => {
    connectFakeMeeting();
    render(<Consumer />, { wrapper: Wrapper });
    act(() => fakeStore.receive("chat-message", peerMessage("same")));
    act(() => fakeStore.receive("chat-message", peerMessage("same")));
    expect(screen.getByTestId("unread").textContent).toBe("1");
  });

  it("sendMessage publishes to the meeting and appends locally", () => {
    connectFakeMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");
    render(<Consumer />, { wrapper: Wrapper });
    act(() => screen.getByText("send").click());
    expect(sendSpy).toHaveBeenCalledWith("chat-message", expect.stringContaining('"message":"hello"'));
    expect(screen.getByTestId("count").textContent).toBe("1");
    sendSpy.mockRestore();
  });

  it("useChatContext throws when used outside ChatProvider", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useChatContext())).toThrow(
      "useChatContext must be used within a ChatProvider",
    );
    quiet.mockRestore();
  });
});
