import { describe, expect, it } from "vitest";
import { parseScannedMeeting } from "./parseScannedMeeting";

describe("parseScannedMeeting", () => {
  it("reads the PIN out of a TV invite link", () => {
    expect(
      parseScannedMeeting("https://meet.jpc.io/abc123xyz0", "localhost"),
    ).toBe("abc123xyz0");
    expect(
      parseScannedMeeting("  https://meet.jpc.io/tv-room_42/ \n", "localhost"),
    ).toBe("tv-room_42");
  });

  it("accepts links to the host the app is served from (dev builds)", () => {
    expect(
      parseScannedMeeting("http://localhost:5174/devpin", "localhost:5174"),
    ).toBe("devpin");
    expect(
      parseScannedMeeting("http://localhost:5174/devpin", "meet.example"),
    ).toBeNull();
  });

  it("rejects anything that is not a meeting link", () => {
    expect(parseScannedMeeting("abc123xyz0", "x")).toBeNull();
    expect(parseScannedMeeting("WIFI:S:home;P:pw;;", "x")).toBeNull();
    expect(parseScannedMeeting("https://example.com/abc123", "x")).toBeNull();
    expect(parseScannedMeeting("mailto:hi@meet.jpc.io", "x")).toBeNull();
    expect(parseScannedMeeting("https://meet.jpc.io/", "x")).toBeNull();
    expect(parseScannedMeeting("https://meet.jpc.io/a/b", "x")).toBeNull();
    expect(
      parseScannedMeeting("https://meet.jpc.io/bad%20pin", "x"),
    ).toBeNull();
  });

  it("defaults the trusted host to the current page", () => {
    expect(parseScannedMeeting(`http://${window.location.host}/here`)).toBe(
      "here",
    );
  });
});
