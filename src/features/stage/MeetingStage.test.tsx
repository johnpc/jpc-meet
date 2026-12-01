import { describe, expect, it } from "vitest";
import { act, screen, within } from "@testing-library/react";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../../test/meeting";
import { MeetingStage } from "./MeetingStage";

const keys = (): Array<string | null> => screen.getAllByTestId("stage-tile").map((t) => t.getAttribute("data-tile-key"));

describe("MeetingStage", () => {
  it("lays everyone out in a grid with the toolbar and turns your camera on", () => {
    connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<MeetingStage localName="Me" />);
    const stage = screen.getByRole("region", { name: "Meeting stage" });
    expect(stage).toHaveAttribute("data-layout-mode", "grid");
    expect(screen.getByTestId("stage-toolbar")).toBeInTheDocument();
    expect(screen.getByTestId("stage-grid")).toBeInTheDocument();
    expect(keys()).toEqual(["local", "attendee:attendee-1"]);
    expect(screen.getByText("Me")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.queryByTestId("presenter-banner")).not.toBeInTheDocument();
    expect(fakeStore.getSnapshot().localVideoEnabled).toBe(true);
  });

  it("auto-spotlights a new content share with a presenter banner and restores the grid when it ends", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<MeetingStage localName="Me" />);
    act(() => fakeStore.startRemoteShare(ada));
    expect(screen.getByTestId("stage")).toHaveAttribute("data-layout-mode", "spotlight");
    const main = within(screen.getByTestId("stage-spotlight").querySelector(".stage-main") as HTMLElement).getByTestId("stage-tile");
    expect(main).toHaveAttribute("data-tile-key", "content");
    expect(screen.getByText("Ada Lovelace's screen")).toBeInTheDocument();
    expect(screen.getByTestId("presenter-banner")).toHaveTextContent("Ada Lovelace is presenting");

    act(() => fakeStore.stopRemoteShare());
    expect(screen.getByTestId("stage")).toHaveAttribute("data-layout-mode", "grid");
    expect(screen.getByTestId("stage-grid")).toBeInTheDocument();
    expect(keys()).toEqual(["local", "attendee:attendee-1"]);
  });

  it("adds and removes tiles as attendees come and go", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<MeetingStage localName="Me" />);
    act(() => {
      fakeStore.addAttendee("Grace Hopper", false);
    });
    expect(keys()).toEqual(["local", "attendee:attendee-1", "attendee:attendee-2"]);
    act(() => fakeStore.removeAttendee(ada));
    expect(keys()).toEqual(["local", "attendee:attendee-2"]);
  });
});
