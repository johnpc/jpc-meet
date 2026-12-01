import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SidePanel } from "./SidePanel";

describe("SidePanel", () => {
  it("renders a labelled aside with a heading and its children", () => {
    render(
      <SidePanel title="People" onClose={() => {}} testId="people-panel">
        <p>body</p>
      </SidePanel>,
    );
    const aside = screen.getByTestId("people-panel");
    expect(aside).toHaveAttribute("aria-label", "People");
    expect(screen.getByRole("heading", { name: "People" })).toBeInTheDocument();
    expect(screen.getByText("body")).toBeInTheDocument();
  });

  it("calls onClose from an accessible close button", () => {
    const onClose = vi.fn();
    render(
      <SidePanel title="Chat" onClose={onClose} testId="chat-panel">
        x
      </SidePanel>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Close chat" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
