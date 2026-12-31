import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { LayoutProbe, readLayout } from "../../test/layout";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../../test/meeting";
import { SPOTLIGHT_SWITCH_QUIET_MS } from "../speaking/speakingMachine";
import { MeetingStage } from "./MeetingStage";

const keys = (): Array<string | null> => screen.getAllByTestId("stage-tile").map((t) => t.getAttribute("data-tile-key"));
const mainKey = (): string | null =>
  within(screen.getByTestId("stage-spotlight").querySelector(".stage-main") as HTMLElement)
    .getByTestId("stage-tile")
    .getAttribute("data-tile-key");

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

  describe("spotlight follows the speaker", () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it("features whoever is talking until someone pins a tile", async () => {
      vi.useFakeTimers();
      const [ada, grace, linus] = connectFakeMeeting({
        remotes: [{ name: "Ada Lovelace" }, { name: "Grace Hopper" }, { name: "Linus Torvalds" }],
      });
      renderInMeeting(
        <>
          <MeetingStage localName="Me" />
          <LayoutProbe />
        </>,
      );
      expect(screen.getByTestId("stage")).not.toHaveAttribute("data-spotlight-source");
      fireEvent.click(screen.getByRole("radio", { name: "Spotlight" }));
      expect(screen.getByTestId("stage")).toHaveAttribute("data-spotlight-source", "auto");
      expect(mainKey()).toBe("local");

      act(() => fakeStore.setSpeaking(grace, true));
      expect(mainKey()).toBe(`attendee:${grace}`);
      expect(screen.getByTestId("stage").querySelector(".stage-main [data-speaking='true']")).not.toBeNull();

      fireEvent.click(screen.getByRole("button", { name: /^Pin Ada Lovelace/ }));
      expect(screen.getByTestId("stage")).toHaveAttribute("data-spotlight-source", "user");
      expect(mainKey()).toBe(`attendee:${ada}`);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(SPOTLIGHT_SWITCH_QUIET_MS + 5);
      });
      act(() => fakeStore.setSpeaking(linus, true));
      expect(readLayout().speakerKey).toBe(`attendee:${linus}`);
      expect(mainKey()).toBe(`attendee:${ada}`);
    });

    it("a screen share keeps the stage no matter who talks", () => {
      const [ada, grace] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }, { name: "Grace Hopper" }] });
      renderInMeeting(<MeetingStage localName="Me" />);
      act(() => fakeStore.startRemoteShare(ada));
      act(() => fakeStore.setSpeaking(grace, true));
      expect(mainKey()).toBe("content");
      expect(screen.getByTestId("stage")).toHaveAttribute("data-spotlight-source", "content");
    });
  });
});
