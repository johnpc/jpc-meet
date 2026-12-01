import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../../test/meeting";
import { usePanels } from "./PanelsContext";
import { PeopleToggleButton } from "./PeopleToggleButton";

function OpenPanel(): JSX.Element {
  return <output data-testid="open">{usePanels().open}</output>;
}

describe("PeopleToggleButton", () => {
  it("reads 'People' with a zero count before anyone is in the roster", () => {
    renderInMeeting(<PeopleToggleButton />);
    expect(screen.getByRole("button", { name: "People" })).toBeInTheDocument();
    expect(screen.getByTestId("control-bar-item")).toHaveAttribute("data-count", "0");
  });

  it("shows the live participant count including you", () => {
    connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }, { name: "Grace Hopper" }] });
    renderInMeeting(<PeopleToggleButton />);
    expect(screen.getByTestId("control-bar-item")).toHaveAttribute("data-count", "3");
    act(() => fakeStore.addAttendee("Linus Torvalds"));
    expect(screen.getByTestId("control-bar-item")).toHaveAttribute("data-count", "4");
  });

  it("toggles the people panel open and closed", () => {
    renderInMeeting(
      <>
        <PeopleToggleButton />
        <OpenPanel />
      </>,
    );
    const button = screen.getByRole("button", { name: "People" });
    fireEvent.click(button);
    expect(screen.getByTestId("open")).toHaveTextContent("people");
    fireEvent.click(button);
    expect(screen.getByTestId("open")).toHaveTextContent("none");
  });
});
