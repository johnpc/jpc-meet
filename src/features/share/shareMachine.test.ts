import { describe, expect, it } from "vitest";
import {
  SHARE_NOTICE_TEXT,
  classifyShareError,
  deriveShareStatus,
  isScreenShareSupported,
  shareButtonLabel,
} from "./shareMachine";

const idleFlags = { isLocalShareLoading: false, isLocalUserSharing: false, paused: false, sharingAttendeeId: null, tileId: null };

describe("deriveShareStatus", () => {
  it("is idle when nobody shares", () => {
    expect(deriveShareStatus(idleFlags)).toEqual({ kind: "idle" });
  });

  it("reports the local share, including its paused flag", () => {
    expect(deriveShareStatus({ ...idleFlags, isLocalUserSharing: true, tileId: 7, sharingAttendeeId: "me" })).toEqual({
      kind: "local",
      paused: false,
    });
    expect(deriveShareStatus({ ...idleFlags, isLocalUserSharing: true, paused: true })).toEqual({ kind: "local", paused: true });
  });

  it("reports starting while the picker is open", () => {
    expect(deriveShareStatus({ ...idleFlags, isLocalShareLoading: true })).toEqual({ kind: "starting" });
  });

  it("reports a remote presenter when a content tile has a known owner", () => {
    expect(deriveShareStatus({ ...idleFlags, tileId: 3, sharingAttendeeId: "attendee-1" })).toEqual({
      kind: "remote",
      attendeeId: "attendee-1",
    });
  });

  it("stays idle for a content tile without an owner", () => {
    expect(deriveShareStatus({ ...idleFlags, tileId: 3 })).toEqual({ kind: "idle" });
  });
});

describe("classifyShareError", () => {
  const named = (name: string): Error => {
    const err = new Error(name);
    err.name = name;
    return err;
  };

  it("treats permission and picker cancellation as denied", () => {
    expect(classifyShareError(named("NotAllowedError"))).toBe("denied");
    expect(classifyShareError(named("AbortError"))).toBe("denied");
  });

  it("treats missing browser support as unsupported", () => {
    expect(classifyShareError(named("NotSupportedError"))).toBe("unsupported");
    expect(classifyShareError(new TypeError("getDisplayMedia is not a function"))).toBe("unsupported");
  });

  it("falls back to failed for anything else", () => {
    expect(classifyShareError(new Error("boom"))).toBe("failed");
    expect(classifyShareError("string error")).toBe("failed");
    expect(classifyShareError(undefined)).toBe("failed");
  });

  it("has user-facing text for every notice", () => {
    expect(SHARE_NOTICE_TEXT.denied).toMatch(/cancelled or blocked/);
    expect(SHARE_NOTICE_TEXT.unsupported).toMatch(/browser/);
    expect(SHARE_NOTICE_TEXT.failed).toMatch(/try again/i);
  });
});

describe("isScreenShareSupported", () => {
  it("requires navigator.mediaDevices.getDisplayMedia", () => {
    expect(isScreenShareSupported({ mediaDevices: { getDisplayMedia: () => Promise.resolve() } } as unknown as Navigator)).toBe(true);
    expect(isScreenShareSupported({ mediaDevices: {} } as unknown as Navigator)).toBe(false);
    expect(isScreenShareSupported({ mediaDevices: undefined } as unknown as Navigator)).toBe(false);
  });

  it("defaults to the real navigator (jsdom has no mediaDevices)", () => {
    expect(isScreenShareSupported()).toBe(false);
  });
});

describe("shareButtonLabel", () => {
  it("says unavailable when unsupported regardless of status", () => {
    expect(shareButtonLabel({ kind: "local", paused: false }, false)).toBe("Share unavailable");
  });

  it("mirrors the share status when supported", () => {
    expect(shareButtonLabel({ kind: "idle" }, true)).toBe("Share screen");
    expect(shareButtonLabel({ kind: "remote", attendeeId: "x" }, true)).toBe("Share screen");
    expect(shareButtonLabel({ kind: "starting" }, true)).toBe("Starting…");
    expect(shareButtonLabel({ kind: "local", paused: true }, true)).toBe("Stop sharing");
  });
});
