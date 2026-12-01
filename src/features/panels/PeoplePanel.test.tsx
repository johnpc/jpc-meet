import { describe, expect, it } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { renameCalls, connectFakeMeeting, renderInMeeting } from "../../test/meeting";
import { PeoplePanel, meetingLink } from "./PeoplePanel";
import { PeopleToggleButton } from "./PeopleToggleButton";

describe("meetingLink", () => {
  it("builds an absolute link to the meeting from the given location", () => {
    expect(meetingLink("abc123", { protocol: "https:", host: "meet.example.com" })).toBe("https://meet.example.com/abc123");
  });

  it("defaults to the current page origin", () => {
    expect(meetingLink("abc123")).toBe(`${window.location.protocol}//${window.location.host}/abc123`);
  });
});

describe("PeoplePanel", () => {
  it("is hidden until the people panel is toggled open", () => {
    connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(
      <>
        <PeopleToggleButton />
        <PeoplePanel meetingId="abc123" />
      </>,
    );
    expect(screen.queryByTestId("people-panel")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "People" }));
    expect(screen.getByTestId("people-panel")).toBeInTheDocument();
  });

  it("shows the PIN, an invite link and the attendee list, and closes from its header", () => {
    connectFakeMeeting({ localName: "Me", remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(
      <>
        <PeopleToggleButton />
        <PeoplePanel meetingId="abc123" />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /People/ }));
    expect(screen.getByTestId("meeting-pin")).toHaveTextContent("abc123");
    expect(screen.getByRole("button", { name: /Copy link/ })).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Me (You)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Close people" }));
    expect(screen.queryByTestId("people-panel")).not.toBeInTheDocument();
  });
});

describe("PeoplePanel — rename", () => {
  it("shows how you appear and renames in one click", () => {
    connectFakeMeeting({ localName: "Me" });
    renderInMeeting(
      <>
        <PeopleToggleButton />
        <PeoplePanel meetingId="abc123" />
      </>,
    );
    fireEvent.click(screen.getByRole("button", { name: /People/ }));
    expect(screen.getByTestId("people-your-name")).toHaveTextContent("Test User");
    fireEvent.click(screen.getByRole("button", { name: "Change your name" }));
    fireEvent.change(screen.getByLabelText("Display Name"), { target: { value: "Renamed" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(renameCalls).toEqual(["Renamed"]);
  });
});
