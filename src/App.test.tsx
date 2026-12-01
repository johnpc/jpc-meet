import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { ThemeProvider } from "styled-components";
import { lightTheme } from "amazon-chime-sdk-component-library-react";
import { fakeStore } from "./test/meeting";
import { INVALID_PIN_MESSAGE } from "./features/session/useMeeting";
import App from "./App";

/** The real join path waits ~320 ms (fake backend + fake handshake). */
const JOIN_TIMEOUT = { timeout: 4000 };

function renderApp(): void {
  render(
    <ThemeProvider theme={lightTheme}>
      <App />
    </ThemeProvider>,
  );
}

async function startMeeting(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: "Start Meeting" }));
  await screen.findByTestId("meeting-view", {}, JOIN_TIMEOUT);
}

describe("App", () => {
  it("opens on the landing page with the demo badge because the fake SDK is wired in", () => {
    renderApp();
    expect(screen.getByText("Video Conferencing Made Simple")).toBeInTheDocument();
    expect(screen.getByTestId("fake-badge")).toHaveTextContent("Demo mode");
    expect(screen.getByText("Zero-auth video conferencing")).toBeInTheDocument();
    expect(screen.queryByTestId("meeting-view")).not.toBeInTheDocument();
  });

  it("starts a meeting, shows the in-call shell, and compacts the header", async () => {
    renderApp();
    await startMeeting();
    expect(screen.getByRole("button", { name: /Leave/ })).toBeInTheDocument();
    expect(screen.queryByText("Zero-auth video conferencing")).not.toBeInTheDocument();
    expect(fakeStore.getSnapshot().connection).toBe("connected");
    expect(window.location.pathname).toMatch(/^\/[a-z0-9]{10}$/);
    // The pair scenario seeds one remote participant, so the People badge counts two.
    const people = screen.getByRole("button", { name: /People/ });
    expect(people.closest("[data-count]")).toHaveAttribute("data-count", "2");
  });

  it("joins an existing meeting by PIN and deep-links the URL", async () => {
    renderApp();
    fireEvent.change(screen.getByPlaceholderText("Enter meeting PIN"), { target: { value: "room-42" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Meeting" }));
    await screen.findByTestId("meeting-view", {}, JOIN_TIMEOUT);
    expect(window.location.pathname).toBe("/room-42");
    expect(fakeStore.getSnapshot().meetingId).toBe("fake-meeting-room-42");
  });

  it("rejects a PIN with illegal characters without leaving the landing page", () => {
    renderApp();
    fireEvent.change(screen.getByPlaceholderText("Enter meeting PIN"), { target: { value: "bad pin!" } });
    fireEvent.click(screen.getByRole("button", { name: "Join Meeting" }));
    expect(screen.getByText(INVALID_PIN_MESSAGE)).toBeInTheDocument();
    expect(screen.queryByTestId("meeting-view")).not.toBeInTheDocument();
  });

  it("shows the backend's error when the meeting cannot be found", async () => {
    window.history.replaceState(null, "", "/?fake=joinfail");
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Start Meeting" }));
    expect(await screen.findByText("That meeting could not be found.", {}, JOIN_TIMEOUT)).toBeInTheDocument();
    expect(screen.queryByTestId("meeting-view")).not.toBeInTheDocument();
  });

  it("auto-joins when opened on a meeting link", async () => {
    window.history.replaceState(null, "", "/deep-link-pin");
    renderApp();
    expect(screen.getByText("Connecting to meeting...")).toBeInTheDocument();
    await screen.findByTestId("meeting-view", {}, JOIN_TIMEOUT);
    expect(fakeStore.getSnapshot().meetingId).toBe("fake-meeting-deep-link-pin");
  });

  it("after leaving, shows the left screen and can rejoin or go home", async () => {
    renderApp();
    await startMeeting();
    fireEvent.click(screen.getByRole("button", { name: /Leave/ }));

    const left = await screen.findByTestId("meeting-left");
    expect(left).toHaveAttribute("data-reason", "left");
    expect(screen.getByText("You left the meeting")).toBeInTheDocument();
    expect(fakeStore.getSnapshot().connection).toBe("left");

    fireEvent.click(screen.getByRole("button", { name: "Rejoin" }));
    await screen.findByTestId("meeting-view", {}, JOIN_TIMEOUT);

    fireEvent.click(screen.getByRole("button", { name: /Leave/ }));
    await screen.findByTestId("meeting-left");
    fireEvent.click(screen.getByRole("button", { name: "Back to home" }));
    expect(screen.getByText("Video Conferencing Made Simple")).toBeInTheDocument();
    expect(window.location.pathname).toBe("/");
  });

  it("when the host ends the meeting, explains it and offers no rejoin", async () => {
    renderApp();
    await startMeeting();
    act(() => fakeStore.endMeeting());
    const left = await screen.findByTestId("meeting-left");
    expect(left).toHaveAttribute("data-reason", "ended");
    expect(screen.getByText("The meeting has ended")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rejoin" })).not.toBeInTheDocument();
  });

  it("shows a reconnecting banner while the connection recovers", async () => {
    renderApp();
    await startMeeting();
    expect(screen.queryByTestId("reconnecting-banner")).not.toBeInTheDocument();
    act(() => fakeStore.setConnection("reconnecting"));
    expect(await screen.findByTestId("reconnecting-banner")).toHaveTextContent("Reconnecting…");
    act(() => fakeStore.setConnection("connected"));
    await waitFor(() => expect(screen.queryByTestId("reconnecting-banner")).not.toBeInTheDocument());
    expect(screen.getByTestId("meeting-view")).toBeInTheDocument();
  });

  it("renaming yourself updates the UI and tells peers", async () => {
    renderApp();
    await startMeeting();
    const sendSpy = vi.spyOn(fakeStore, "send");

    fireEvent.click(screen.getByRole("button", { name: /More/ }));
    const nameButtons = screen.getAllByRole("button").filter((b) => b.closest(".more-controls-panel"));
    // Edit-name is the third control in the More panel (record, speaker, name).
    fireEvent.click(nameButtons[2]);
    fireEvent.change(screen.getByLabelText("Display Name"), { target: { value: "Renamed Person" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(sendSpy).toHaveBeenCalledWith(
      "attendee-name-change",
      JSON.stringify({ attendeeId: "attendee-local", newName: "Renamed Person" }),
    );
    expect(screen.getByText("Renamed Person")).toBeInTheDocument();
    sendSpy.mockRestore();
  });
});
