import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { connectFakeMeeting, renderInMeetingSettled } from "../../test/meeting";
import { NotesPanel } from "./NotesPanel";
import { NotesToggleButton } from "./NotesToggleButton";

describe("NotesPanel", () => {
  it("is hidden until the notes panel is toggled open", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(
      <>
        <NotesToggleButton />
        <NotesPanel />
      </>,
    );
    expect(screen.queryByTestId("notes-panel")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    expect(screen.getByTestId("notes-panel")).toBeInTheDocument();
  });

  it("stacks the captions switch, the transcript and the AI notes, and closes from its header", async () => {
    connectFakeMeeting();
    await renderInMeetingSettled(
      <>
        <NotesToggleButton />
        <NotesPanel />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Notes" }));
    expect(screen.getByTestId("captions-switch")).toHaveTextContent(
      "Live transcription",
    );
    expect(screen.getByTestId("captions-visible-switch")).toHaveTextContent(
      "Show captions on my screen: Off",
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "Transcript" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("transcript-empty")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "AI notes" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("notes-view")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close notes" }));
    expect(screen.queryByTestId("notes-panel")).not.toBeInTheDocument();
  });
});
