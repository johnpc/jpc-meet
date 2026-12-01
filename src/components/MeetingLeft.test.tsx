import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { LEAVE_MESSAGES, type LeaveReason } from "../features/session/sessionMachine";
import { MeetingLeft } from "./MeetingLeft";

function renderLeft(reason: LeaveReason): { onRejoin: ReturnType<typeof vi.fn>; onHome: ReturnType<typeof vi.fn> } {
  const onRejoin = vi.fn();
  const onHome = vi.fn();
  render(<MeetingLeft reason={reason} meetingId="pin-123" onRejoin={onRejoin} onHome={onHome} />);
  return { onRejoin, onHome };
}

describe("MeetingLeft", () => {
  it.each(Object.keys(LEAVE_MESSAGES) as LeaveReason[])("explains why the user is out of the %s meeting", (reason) => {
    renderLeft(reason);
    expect(screen.getByTestId("meeting-left")).toHaveAttribute("data-reason", reason);
    expect(screen.getByRole("heading", { name: LEAVE_MESSAGES[reason].title })).toBeInTheDocument();
    expect(screen.getByText(LEAVE_MESSAGES[reason].detail)).toBeInTheDocument();
    expect(screen.getByText(/Meeting PIN:/)).toHaveTextContent("pin-123");
  });

  it("offers Rejoin after leaving voluntarily and wires both buttons", () => {
    const { onRejoin, onHome } = renderLeft("left");
    fireEvent.click(screen.getByRole("button", { name: "Rejoin" }));
    fireEvent.click(screen.getByRole("button", { name: "Back to home" }));
    expect(onRejoin).toHaveBeenCalledTimes(1);
    expect(onHome).toHaveBeenCalledTimes(1);
  });

  it("offers Rejoin after a connection failure or a join from another device", () => {
    renderLeft("failed");
    expect(screen.getByRole("button", { name: "Rejoin" })).toBeInTheDocument();
  });

  it("hides Rejoin when the host ended the meeting", () => {
    renderLeft("ended");
    expect(screen.queryByRole("button", { name: "Rejoin" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Back to home" })).toBeInTheDocument();
  });
});
