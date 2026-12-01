import { describe, expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { MeetingProviders, connectFakeMeeting, fakeStore } from "../../test/meeting";
import { useStageTiles } from "./useStageTiles";

describe("useStageTiles", () => {
  it("shows only your own tile before the meeting connects", () => {
    const { result } = renderHook(() => useStageTiles("Me"), { wrapper: MeetingProviders });
    expect(result.current).toEqual([
      { key: "local", kind: "local", name: "Me", attendeeId: null, tileId: null, isSharing: false, paused: false },
    ]);
  });

  it("lists you first, then remote attendees with their video tiles and roster names", () => {
    const [ada, grace] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace", video: true }, { name: "Grace Hopper", video: false }] });
    const { result } = renderHook(() => useStageTiles("Me"), { wrapper: MeetingProviders });
    expect(result.current.map((t) => t.key)).toEqual(["local", `attendee:${ada}`, `attendee:${grace}`]);
    expect(result.current[0]).toMatchObject({ kind: "local", attendeeId: "attendee-local" });
    expect(result.current[1]).toMatchObject({ name: "Ada Lovelace", tileId: 1 });
    expect(result.current[2]).toMatchObject({ name: "Grace Hopper", tileId: null });
  });

  it("follows the arranged order and appends newcomers at the end", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    const { result } = renderHook(() => useStageTiles("Me"), { wrapper: MeetingProviders });
    let grace = "";
    act(() => {
      grace = fakeStore.addAttendee("Grace Hopper");
    });
    expect(result.current.map((t) => t.key)).toEqual(["local", `attendee:${ada}`, `attendee:${grace}`]);
    act(() => fakeStore.removeAttendee(ada));
    expect(result.current.map((t) => t.key)).toEqual(["local", `attendee:${grace}`]);
  });

  it("adds a content tile while someone shares and removes it afterwards", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace" }] });
    const { result } = renderHook(() => useStageTiles("Me"), { wrapper: MeetingProviders });
    act(() => fakeStore.startRemoteShare(ada));
    const content = result.current.find((t) => t.kind === "content");
    expect(content).toMatchObject({ key: "content", name: "Ada Lovelace's screen", attendeeId: ada, isSharing: true });
    expect(result.current.find((t) => t.attendeeId === ada && t.kind === "attendee")?.isSharing).toBe(true);
    act(() => fakeStore.stopRemoteShare());
    expect(result.current.some((t) => t.kind === "content")).toBe(false);
  });

  it("picks up camera toggles", () => {
    const [ada] = connectFakeMeeting({ remotes: [{ name: "Ada Lovelace", video: false }] });
    const { result } = renderHook(() => useStageTiles("Me"), { wrapper: MeetingProviders });
    expect(result.current[1].tileId).toBeNull();
    act(() => fakeStore.setAttendeeVideo(ada, true));
    expect(result.current[1].tileId).not.toBeNull();
  });
});
