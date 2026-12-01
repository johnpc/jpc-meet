import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { lightTheme } from "amazon-chime-sdk-component-library-react";
import { ChatContext } from "../context/ChatContext";
import ChatToggleButton from "./ChatToggleButton";

type ChatValue = NonNullable<React.ContextType<typeof ChatContext>>;

function renderWithChat(overrides: Partial<ChatValue> = {}): { toggleChat: ReturnType<typeof vi.fn> } {
  const toggleChat = vi.fn();
  const value: ChatValue = {
    messages: [],
    sendMessage: () => ({}),
    sendReaction: () => {},
    unreadCount: 0,
    isChatOpen: false,
    toggleChat,
    ...overrides,
  };
  render(
    <ThemeProvider theme={lightTheme}>
      <ChatContext.Provider value={value}>
        <ChatToggleButton />
      </ChatContext.Provider>
    </ThemeProvider>,
  );
  return { toggleChat };
}

describe("ChatToggleButton", () => {
  it("renders nothing outside a ChatProvider", () => {
    const { container } = render(
      <ThemeProvider theme={lightTheme}>
        <ChatToggleButton />
      </ThemeProvider>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("reads 'Chat' when there is nothing unread", () => {
    renderWithChat();
    expect(screen.getByRole("button", { name: /^Chat$/ })).toBeInTheDocument();
  });

  it("shows the unread count as a badge, keeping the label short", () => {
    renderWithChat({ unreadCount: 3 });
    expect(screen.getByRole("button", { name: /^Chat$/ })).toBeInTheDocument();
    expect(screen.getByTestId("chat-toggle")).toHaveAttribute("data-count", "3");
  });

  it("toggles the chat panel when clicked", () => {
    const { toggleChat } = renderWithChat();
    fireEvent.click(screen.getByRole("button", { name: /Chat/ }));
    expect(toggleChat).toHaveBeenCalledTimes(1);
  });
});
