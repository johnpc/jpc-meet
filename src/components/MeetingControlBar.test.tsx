import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, fireEvent, act, waitFor, within } from "@testing-library/react";
import { backend } from "@meeting-sdk";
import { usePanels } from "../features/panels/PanelsContext";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../test/meeting";
import MeetingControlBar from "./MeetingControlBar";

/** Exposes which side panel is open so toggles have an observable effect. */
function PanelsProbe(): JSX.Element {
  const { open } = usePanels();
  return <span data-testid="open-panel">{open}</span>;
}

interface Rendered {
  onLeave: ReturnType<typeof vi.fn>;
  onNameChange: ReturnType<typeof vi.fn>;
}

function renderBar(attendeeName = "Alice"): Rendered {
  const onLeave = vi.fn();
  const onNameChange = vi.fn();
  renderInMeeting(
    <>
      <MeetingControlBar attendeeName={attendeeName} onNameChange={onNameChange} onLeave={onLeave} />
      <PanelsProbe />
    </>,
  );
  return { onLeave, onNameChange };
}

/** jsdom has no screen-capture API; opt a test into a "supported" browser. */
function supportScreenShare(): void {
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getDisplayMedia: vi.fn() },
  });
}

/** ControlBarButton puts testid/aria on a wrapper and onClick on the inner button. */
function shareWrapper(): HTMLElement {
  return screen.getByTestId("share-button");
}
function clickShare(): void {
  fireEvent.click(within(shareWrapper()).getByRole("button"));
}

describe("MeetingControlBar", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
  });

  it("offers the core call controls", () => {
    connectFakeMeeting();
    renderBar();
    expect(document.querySelector(".control-bar-wrapper")).toBeInTheDocument();
    for (const name of [/Leave/, /Mute/, /Video/, /Chat/, /People/, /More/]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(shareWrapper()).toBeInTheDocument();
  });

  it("Leave hands off to the session owner", () => {
    connectFakeMeeting();
    const { onLeave } = renderBar();
    fireEvent.click(screen.getByRole("button", { name: /Leave/ }));
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it("the mute control drives the local microphone", () => {
    connectFakeMeeting();
    renderBar();
    fireEvent.click(screen.getByRole("button", { name: /^Mute/ }));
    expect(fakeStore.getSnapshot().localMuted).toBe(true);
    expect(screen.getByRole("button", { name: /Unmute/ })).toBeInTheDocument();
  });

  describe("screen share", () => {
    it("explains that sharing is unavailable in a browser without screen capture", () => {
      connectFakeMeeting();
      renderBar();
      expect(shareWrapper()).toHaveTextContent("Share unavailable");
      expect(shareWrapper()).toHaveAttribute("aria-disabled", "true");
      clickShare();
      expect(screen.getByRole("alert")).toHaveTextContent("This browser can't share its screen");
      fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });

    it("starts and stops a local share, mirroring the label and pressed state", async () => {
      supportScreenShare();
      connectFakeMeeting();
      renderBar();
      expect(shareWrapper()).toHaveTextContent("Share screen");
      expect(shareWrapper()).toHaveAttribute("aria-pressed", "false");

      // Chime renders the label twice (button + caption), so match on the wrapper's text.
      clickShare();
      expect(shareWrapper()).toHaveTextContent("Starting…");
      await waitFor(() => expect(shareWrapper()).toHaveTextContent("Stop sharing"));
      expect(shareWrapper()).toHaveAttribute("aria-pressed", "true");

      clickShare();
      await waitFor(() => expect(shareWrapper()).toHaveTextContent("Share screen"));
      expect(shareWrapper()).toHaveAttribute("aria-pressed", "false");
    });

    it("shows a notice when the user cancels or is denied the picker", async () => {
      supportScreenShare();
      connectFakeMeeting();
      fakeStore.setDenyShare(true);
      renderBar();
      clickShare();
      expect(await screen.findByRole("alert")).toHaveTextContent("Screen share was cancelled or blocked");
      expect(shareWrapper()).toHaveTextContent("Share screen");
    });
  });

  describe("side panels", () => {
    it("People announces the head count and toggles the people panel", () => {
      connectFakeMeeting({ remotes: [{ name: "Ada" }, { name: "Grace", video: false }] });
      renderBar();
      // The head count is a badge driven by data-count on the control's wrapper.
      const button = screen.getByRole("button", { name: /People/ });
      expect(button.closest("[data-count]")).toHaveAttribute("data-count", "3");
      fireEvent.click(button);
      expect(screen.getByTestId("open-panel")).toHaveTextContent("people");
      fireEvent.click(button);
      expect(screen.getByTestId("open-panel")).toHaveTextContent("none");
    });

    it("Chat toggles the chat panel and replaces People when both are requested", () => {
      connectFakeMeeting();
      renderBar();
      fireEvent.click(screen.getByRole("button", { name: /People/ }));
      fireEvent.click(screen.getByRole("button", { name: /Chat/ }));
      expect(screen.getByTestId("open-panel")).toHaveTextContent("chat");
    });
  });

  describe("More menu", () => {
    it("opens with recording, speaker and edit-name controls and closes on backdrop click", () => {
      connectFakeMeeting();
      renderBar("Alice");
      expect(screen.queryByTestId("more-menu")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      const menu = screen.getByTestId("more-menu");
      expect(screen.getByRole("button", { name: /Record/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Speaker/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Change name/ })).toBeInTheDocument();

      // Clicking inside the panel keeps it open; clicking the backdrop closes it.
      fireEvent.click(screen.getByRole("button", { name: /Speaker/ }));
      expect(screen.getByTestId("more-menu")).toBeInTheDocument();
      expect(fakeStore.getSnapshot().audioOn).toBe(false);
      fireEvent.click(menu);
      expect(screen.queryByTestId("more-menu")).not.toBeInTheDocument();
    });

    it("the More button itself toggles the menu closed", () => {
      connectFakeMeeting();
      renderBar();
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      expect(screen.getByTestId("more-menu")).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      expect(screen.queryByTestId("more-menu")).not.toBeInTheDocument();
    });

    it("lets the user rename themselves", () => {
      connectFakeMeeting();
      const { onNameChange } = renderBar("Alice");
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      fireEvent.click(screen.getByRole("button", { name: /Change name/ }));
      const input = screen.getByLabelText("Display Name");
      fireEvent.change(input, { target: { value: "Alicia" } });
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
      expect(onNameChange).toHaveBeenCalledWith("Alicia");
    });

    it("Record starts a recording, closes the menu and then offers to stop", async () => {
      connectFakeMeeting();
      renderBar();
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      fireEvent.click(screen.getByRole("button", { name: /^Record/ }));
      expect(screen.queryByTestId("more-menu")).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      expect(screen.getByRole("button", { name: /Starting…/ })).toBeInTheDocument();
      expect(await screen.findByRole("button", { name: /Stop recording/ })).toBeInTheDocument();
    });

    it("surfaces a recording failure inside the menu", async () => {
      connectFakeMeeting();
      vi.spyOn(backend, "startRecording").mockRejectedValue(new Error("Recorder offline"));
      renderBar();
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: /^Record/ }));
      });
      fireEvent.click(screen.getByRole("button", { name: /More/ }));
      expect(await screen.findByRole("alert")).toHaveTextContent("Recorder offline");
      expect(screen.getByRole("button", { name: /^Record/ })).toBeInTheDocument();
    });
  });
});
