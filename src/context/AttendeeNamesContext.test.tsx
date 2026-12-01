import { describe, it, expect, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { ReactNode } from "react";
import { MeetingProvider } from "@meeting-sdk";
import { connectFakeMeeting, fakeStore } from "../test/meeting";
import { LOCAL_ATTENDEE_ID } from "../sdk/fake/store";
import {
  AttendeeNamesProvider,
  NAME_CHANGE_TOPIC,
  displayNameFor,
  useAttendeeNamesContext,
} from "./AttendeeNamesContext";

function wrapper({ children }: { children: ReactNode }): JSX.Element {
  return (
    <MeetingProvider>
      <AttendeeNamesProvider>{children}</AttendeeNamesProvider>
    </MeetingProvider>
  );
}

function nameChange(attendeeId: string, newName: string): string {
  return JSON.stringify({ attendeeId, newName });
}

describe("displayNameFor", () => {
  const roster = {
    a: { chimeAttendeeId: "a", name: "Ada", externalUserId: "Ada#a" },
    b: { chimeAttendeeId: "b", externalUserId: "Grace#b" },
    c: { chimeAttendeeId: "c", externalUserId: "" },
  };

  it("prefers an override over the roster", () => {
    expect(displayNameFor("a", { a: "Countess" }, roster)).toBe("Countess");
  });

  it("uses the roster name, then the externalUserId prefix, then Guest", () => {
    expect(displayNameFor("a", {}, roster)).toBe("Ada");
    expect(displayNameFor("b", {}, roster)).toBe("Grace");
    expect(displayNameFor("c", {}, roster)).toBe("Guest");
    expect(displayNameFor("missing", {}, roster)).toBe("Guest");
  });
});

describe("AttendeeNamesProvider", () => {
  it("resolves names from the live roster", () => {
    const [bob] = connectFakeMeeting({ localName: "Alice", remotes: [{ name: "Bob" }] });
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    expect(result.current.getAttendeeName(LOCAL_ATTENDEE_ID)).toBe("Alice");
    expect(result.current.getAttendeeName(bob)).toBe("Bob");
    expect(result.current.getAttendeeName("nobody")).toBe("Guest");
  });

  it("follows roster changes", () => {
    connectFakeMeeting({ remotes: [] });
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    let grace = "";
    act(() => {
      grace = fakeStore.addAttendee("Grace", false);
    });
    expect(result.current.getAttendeeName(grace)).toBe("Grace");
  });

  it("broadcastNameChange tells peers and renames the local user immediately", () => {
    connectFakeMeeting({ localName: "Alice" });
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });

    act(() => result.current.broadcastNameChange("NewAlice"));

    expect(sendSpy).toHaveBeenCalledWith(NAME_CHANGE_TOPIC, nameChange(LOCAL_ATTENDEE_ID, "NewAlice"));
    expect(result.current.getAttendeeName(LOCAL_ATTENDEE_ID)).toBe("NewAlice");
    sendSpy.mockRestore();
  });

  it("applies a peer's name change on top of the roster", () => {
    const [bob] = connectFakeMeeting({ remotes: [{ name: "Bob" }] });
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    act(() => fakeStore.receive(NAME_CHANGE_TOPIC, nameChange(bob, "Robert")));
    expect(result.current.getAttendeeName(bob)).toBe("Robert");
  });

  it("ignores malformed name-change messages", () => {
    const [bob] = connectFakeMeeting({ remotes: [{ name: "Bob" }] });
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    act(() => fakeStore.receive(NAME_CHANGE_TOPIC, "not json"));
    expect(result.current.getAttendeeName(bob)).toBe("Bob");
  });

  it("does not broadcast before the session is connected", () => {
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    act(() => result.current.broadcastNameChange("Nope"));
    expect(sendSpy).not.toHaveBeenCalled();
    expect(result.current.getAttendeeName(LOCAL_ATTENDEE_ID)).toBe("Guest");
    sendSpy.mockRestore();
  });

  it("still broadcasts while reconnecting, since the local attendee id is known", () => {
    connectFakeMeeting();
    fakeStore.setConnection("reconnecting");
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    act(() => result.current.broadcastNameChange("Still here"));
    expect(sendSpy).toHaveBeenCalledWith(NAME_CHANGE_TOPIC, nameChange(LOCAL_ATTENDEE_ID, "Still here"));
    sendSpy.mockRestore();
  });

  it("does not broadcast when messaging is up but no meeting id is known", () => {
    // Connected status without a join: messaging is ready but there is no local attendee id.
    fakeStore.setConnection("connected");
    const sendSpy = vi.spyOn(fakeStore, "send");
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    act(() => result.current.broadcastNameChange("Nope"));
    expect(sendSpy).not.toHaveBeenCalled();
    sendSpy.mockRestore();
  });

  it("starts listening for peer renames once the session connects", () => {
    const { result } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    let bob = "";
    act(() => {
      [bob] = connectFakeMeeting({ remotes: [{ name: "Bob" }] });
    });
    act(() => fakeStore.receive(NAME_CHANGE_TOPIC, nameChange(bob, "Robert")));
    expect(result.current.getAttendeeName(bob)).toBe("Robert");
  });

  it("stops listening after unmount", () => {
    const [bob] = connectFakeMeeting({ remotes: [{ name: "Bob" }] });
    const { unmount } = renderHook(() => useAttendeeNamesContext(), { wrapper });
    unmount();
    const probe = vi.fn();
    // With the provider gone the topic has no subscriber, so a fresh one is first in line.
    fakeStore.subscribeTopic(NAME_CHANGE_TOPIC, probe);
    fakeStore.receive(NAME_CHANGE_TOPIC, nameChange(bob, "Robert"));
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("throws when used outside the provider", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useAttendeeNamesContext())).toThrow(
      "useAttendeeNamesContext must be used within AttendeeNamesProvider",
    );
    quiet.mockRestore();
  });
});
