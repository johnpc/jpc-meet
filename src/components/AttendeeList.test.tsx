import { describe, it, expect } from "vitest";
import { screen, act } from "@testing-library/react";
import { AttendeeList } from "./AttendeeList";
import { connectFakeMeeting, fakeStore, renderInMeeting } from "../test/meeting";

describe("AttendeeList", () => {
  it("renders a row for the local user and each remote attendee", () => {
    connectFakeMeeting({ localName: "Me", remotes: [{ name: "Ada Lovelace" }, { name: "Grace Hopper", video: false }] });
    renderInMeeting(<AttendeeList />);
    expect(screen.getAllByTestId("roster-cell")).toHaveLength(3);
    expect(screen.getByText("Me (You)")).toBeInTheDocument();
    expect(screen.getByText("Ada Lovelace")).toBeInTheDocument();
    expect(screen.getByText("Grace Hopper")).toBeInTheDocument();
  });

  it("marks a presenting attendee", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<AttendeeList />);
    act(() => fakeStore.startRemoteShare(ada));
    expect(screen.getByText("Presenting")).toBeInTheDocument();
  });

  it("renders a microphone indicator per attendee", () => {
    connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    renderInMeeting(<AttendeeList />);
    expect(screen.getAllByTestId("fake-mic")).toHaveLength(2);
  });
});
