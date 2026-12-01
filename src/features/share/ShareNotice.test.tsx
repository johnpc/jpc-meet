import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { SHARE_NOTICE_TEXT } from "./shareMachine";
import { ShareNotice } from "./ShareNotice";

describe("ShareNotice", () => {
  it("renders nothing without a notice", () => {
    const { container } = render(<ShareNotice notice={null} onDismiss={() => {}} />);
    expect(container.innerHTML).toBe("");
  });

  it("announces the notice text as an alert", () => {
    render(<ShareNotice notice="denied" onDismiss={() => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent(SHARE_NOTICE_TEXT.denied);
  });

  it("dismisses from its close button", () => {
    const onDismiss = vi.fn();
    render(<ShareNotice notice="unsupported" onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
