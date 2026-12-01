import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ChatMessageItem } from "./ChatMessage";

describe("ChatMessageItem", () => {
  const defaultProps = {
    id: "msg-1",
    senderName: "Alice",
    text: "Hello world",
    timestamp: new Date("2025-01-15T10:30:00").getTime(),
    reactions: {} as Record<string, string[]>,
    onReaction: vi.fn(),
  };

  it("shows who said what and when", () => {
    render(<ChatMessageItem {...defaultProps} />);
    expect(screen.getByText("Alice")).toBeInTheDocument();
    expect(screen.getByText("Hello world")).toBeInTheDocument();
    const expectedTime = new Date(defaultProps.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    expect(screen.getByText(expectedTime)).toBeInTheDocument();
  });

  it("renders markdown, opening links in a new tab safely and dropping images", () => {
    render(
      <ChatMessageItem
        {...defaultProps}
        text={"See **docs** at [the site](https://example.com) ![pic](https://example.com/x.png)"}
      />,
    );
    expect(screen.getByText("docs").tagName).toBe("STRONG");
    const link = screen.getByRole("link", { name: "the site" });
    expect(link).toHaveAttribute("href", "https://example.com");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("lists existing reactions with their count and who reacted", () => {
    render(<ChatMessageItem {...defaultProps} reactions={{ "\u{1F44D}": ["Bob", "Charlie"] }} />);
    const reaction = screen.getByTitle("Bob, Charlie");
    expect(reaction).toHaveTextContent("\u{1F44D} 2");
  });

  it("toggles an existing reaction when it is clicked", () => {
    const onReaction = vi.fn();
    render(<ChatMessageItem {...defaultProps} reactions={{ "\u{1F44D}": ["Bob"] }} onReaction={onReaction} />);
    fireEvent.click(screen.getByTitle("Bob"));
    expect(onReaction).toHaveBeenCalledWith("msg-1", "\u{1F44D}");
  });

  it("the + button opens and closes the emoji picker", () => {
    render(<ChatMessageItem {...defaultProps} />);
    expect(screen.queryByText("\u{1F44D}")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add reaction" }));
    expect(screen.getByText("\u{1F44D}")).toBeInTheDocument();
    expect(screen.getByText("\u{2764}\u{FE0F}")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add reaction" }));
    expect(screen.queryByText("\u{1F44D}")).not.toBeInTheDocument();
  });

  it("picking an emoji reacts and closes the picker", () => {
    const onReaction = vi.fn();
    render(<ChatMessageItem {...defaultProps} onReaction={onReaction} />);
    fireEvent.click(screen.getByRole("button", { name: "Add reaction" }));
    fireEvent.click(screen.getByText("\u{1F525}"));
    expect(onReaction).toHaveBeenCalledWith("msg-1", "\u{1F525}");
    expect(screen.queryByText("\u{1F525}")).not.toBeInTheDocument();
  });
});
