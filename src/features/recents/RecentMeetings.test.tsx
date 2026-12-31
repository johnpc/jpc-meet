import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { installMemoryLocalStorage } from "../../test/storage";
import { RecentMeetings } from "./RecentMeetings";
import { rememberMeeting } from "./recentStore";

installMemoryLocalStorage();

describe("RecentMeetings", () => {
  it("renders nothing when there is no history", () => {
    const { container } = render(<RecentMeetings onJoin={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("lists stored meetings newest first and rejoins on tap", () => {
    rememberMeeting("older", undefined, Date.now() - 2 * 3_600_000);
    rememberMeeting("newer", undefined, Date.now() - 30_000);
    const onJoin = vi.fn();
    render(<RecentMeetings onJoin={onJoin} />);
    const items = screen.getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("newer");
    expect(items[0]).toHaveTextContent("just now");
    expect(items[1]).toHaveTextContent("older");
    expect(items[1]).toHaveTextContent("2 h ago");
    fireEvent.click(screen.getByRole("button", { name: "Rejoin older" }));
    expect(onJoin).toHaveBeenCalledWith("older");
  });

  it("removes an entry from the list and from storage", () => {
    rememberMeeting("a", undefined, 1);
    rememberMeeting("b", undefined, 2);
    render(<RecentMeetings onJoin={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove b from recent meetings" }));
    expect(screen.queryByText("b")).not.toBeInTheDocument();
    expect(screen.getByText("a")).toBeInTheDocument();
    expect(window.localStorage.getItem("jpc-meet.recent-meetings")).not.toContain('"b"');
  });

  it("hides itself once the last entry is removed", () => {
    rememberMeeting("only", undefined, 1);
    render(<RecentMeetings onJoin={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: /Remove only/ }));
    expect(screen.queryByTestId("recent-meetings")).not.toBeInTheDocument();
  });

  it("supports an injected list and disables buttons while connecting", () => {
    const onJoin = vi.fn();
    render(<RecentMeetings onJoin={onJoin} disabled initial={[{ pin: "x", joinedAt: 1 }]} />);
    const join = screen.getByRole("button", { name: "Rejoin x" });
    expect(join).toBeDisabled();
    fireEvent.click(join);
    expect(onJoin).not.toHaveBeenCalled();
  });

  it("removes from an injected list without touching storage", () => {
    render(
      <RecentMeetings
        onJoin={() => {}}
        initial={[
          { pin: "x", joinedAt: 2 },
          { pin: "y", joinedAt: 1 },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Remove x from recent meetings" }));
    expect(screen.queryByText("x")).not.toBeInTheDocument();
    expect(screen.getByText("y")).toBeInTheDocument();
  });
});
