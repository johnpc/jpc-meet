import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { MeetingStatus } from "amazon-chime-sdk-component-library-react";
import { mapMeetingStatus, useConnectionStatus } from "./status";

let currentStatus: MeetingStatus = MeetingStatus.Loading;

vi.mock("amazon-chime-sdk-component-library-react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("amazon-chime-sdk-component-library-react")>();
  return { ...actual, useMeetingStatus: (): MeetingStatus => currentStatus };
});

describe("mapMeetingStatus", () => {
  it.each([
    [MeetingStatus.Loading, "connecting"],
    [MeetingStatus.Succeeded, "connected"],
    [MeetingStatus.Failed, "failed"],
    [MeetingStatus.Ended, "ended"],
    [MeetingStatus.JoinedFromAnotherDevice, "joined-elsewhere"],
    [MeetingStatus.Left, "left"],
    [MeetingStatus.TerminalFailure, "failed"],
    [MeetingStatus.Reconnecting, "reconnecting"],
  ] as const)("maps Chime status %i to %s", (status, expected) => {
    expect(mapMeetingStatus(status)).toBe(expected);
  });

  it("treats an unknown status as idle", () => {
    expect(mapMeetingStatus(99 as MeetingStatus)).toBe("idle");
  });
});

describe("useConnectionStatus", () => {
  it("maps the live Chime meeting status", () => {
    currentStatus = MeetingStatus.Reconnecting;
    const { result, rerender } = renderHook(() => useConnectionStatus());
    expect(result.current).toBe("reconnecting");
    currentStatus = MeetingStatus.Succeeded;
    rerender();
    expect(result.current).toBe("connected");
  });
});
