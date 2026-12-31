import { describe, expect, it } from "vitest";
import { canScanQr, type ScanHost } from "./canScanQr";

const phoneUa =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const macUa =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36";
const getUserMedia = async (): Promise<MediaStream> => ({}) as MediaStream;

function host(userAgent: string, camera: boolean, coarse?: boolean): ScanHost {
  return {
    navigator: {
      userAgent,
      mediaDevices: camera ? { getUserMedia } : undefined,
    },
    matchMedia: coarse === undefined ? undefined : () => ({ matches: coarse }),
  };
}

describe("canScanQr", () => {
  it("shows on phones with a camera API", () => {
    expect(canScanQr(host(phoneUa, true, false))).toBe(true);
  });

  it("shows on touch-first devices even with a desktop-looking UA (iPadOS)", () => {
    expect(canScanQr(host(macUa, true, true))).toBe(true);
  });

  it("hides on desktop browsers", () => {
    expect(canScanQr(host(macUa, true, false))).toBe(false);
    expect(canScanQr(host(macUa, true))).toBe(false);
  });

  it("hides when no camera API is reachable (insecure context)", () => {
    expect(canScanQr(host(phoneUa, false, true))).toBe(false);
  });

  it("reads the real window by default", () => {
    expect(typeof canScanQr()).toBe("boolean");
  });
});
