import { describe, expect, it } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import {
  connectFakeMeeting,
  fakeStore,
  renderInMeetingSettled,
} from "../../test/meeting";
import { usePanels } from "../panels/PanelsContext";
import { NotesToggleButton } from "./NotesToggleButton";

function OpenPanel(): JSX.Element {
  return <output data-testid="open">{usePanels().open}</output>;
}

describe("NotesToggleButton", () => {
  it("toggles the notes panel open and closed", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(
      <>
        <NotesToggleButton />
        <OpenPanel />
      </>,
    );
    const button = screen.getByRole("button", { name: "Notes" });
    fireEvent.click(button);
    expect(screen.getByTestId("open")).toHaveTextContent("notes");
    fireEvent.click(button);
    expect(screen.getByTestId("open")).toHaveTextContent("none");
  });

  it("lights up while the meeting is being transcribed", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(<NotesToggleButton />);
    const item = screen.getByTestId("notes-toggle");
    expect(item).toHaveAttribute("data-live", "false");
    expect(item).not.toHaveClass("notes-button--live");
    act(() => fakeStore.setTranscribing(true));
    expect(item).toHaveAttribute("data-live", "true");
    expect(item).toHaveClass("notes-button--live");
    act(() => fakeStore.setTranscribing(false));
    expect(item).toHaveAttribute("data-live", "false");
  });
});
