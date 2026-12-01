import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen } from "@testing-library/react";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../../test/meeting";
import { PresenterBanner } from "./PresenterBanner";
import { LayoutProbe, LayoutSeed, readLayout } from "../../test/layout";

function installDisplayMedia(): void {
  Object.defineProperty(navigator, "mediaDevices", {
    value: { getDisplayMedia: () => Promise.resolve() },
    configurable: true,
  });
}

async function startLocalShare(): Promise<void> {
  let pending: Promise<void> = Promise.resolve();
  act(() => {
    pending = fakeStore.toggleLocalShare();
  });
  expect(screen.queryByTestId("presenter-banner")).not.toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(150);
    await pending;
  });
}

describe("PresenterBanner", () => {
  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(navigator, "mediaDevices");
  });

  it("renders nothing while nobody is presenting", () => {
    connectFakeMeeting();
    renderInMeeting(<PresenterBanner />);
    expect(screen.queryByTestId("presenter-banner")).not.toBeInTheDocument();
  });

  it("names the remote presenter", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<PresenterBanner />);
    act(() => fakeStore.startRemoteShare(ada));
    expect(screen.getByRole("status")).toHaveTextContent("Ada Lovelace is presenting");
    act(() => fakeStore.stopRemoteShare());
    expect(screen.queryByTestId("presenter-banner")).not.toBeInTheDocument();
  });

  it("offers to show a remote share that is not in the spotlight", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(
      <>
        <LayoutSeed keys={["local", "attendee:attendee-1", "content"]} events={[{ type: "PIN", key: "local" }]} />
        <LayoutProbe />
        <PresenterBanner />
      </>,
    );
    act(() => fakeStore.startRemoteShare(ada));
    fireEvent.click(screen.getByRole("button", { name: "Show screen" }));
    expect(readLayout().spotlightKey).toBe("content");
    expect(screen.queryByRole("button", { name: "Show screen" })).not.toBeInTheDocument();
  });

  it("gives the local presenter pause, resume and stop controls", async () => {
    installDisplayMedia();
    vi.useFakeTimers();
    connectFakeMeeting();
    renderInMeeting(<PresenterBanner />);
    await startLocalShare();
    expect(screen.getByRole("status")).toHaveTextContent("You're presenting your screen");

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("status")).toHaveTextContent("Your screen share is paused");
    expect(document.querySelector(".presenter-dot--paused")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    expect(screen.getByRole("status")).toHaveTextContent("You're presenting your screen");

    fireEvent.click(screen.getByRole("button", { name: "Stop sharing" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(screen.queryByTestId("presenter-banner")).not.toBeInTheDocument();
    expect(fakeStore.getSnapshot().contentShare).toBeNull();
  });
});
