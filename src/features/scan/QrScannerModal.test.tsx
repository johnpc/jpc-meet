import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QrScannerModal, STATUS_TEXT } from "./QrScannerModal";
import { NOT_A_MEETING_LINK } from "./parseScannedMeeting";
import { captureVideoFrame, type ScannerDeps } from "./useQrScanner";

const frame = (): ImageData => ({ data: new Uint8ClampedArray(4), width: 1, height: 1, colorSpace: "srgb" }) as ImageData;

function fakeStream() {
  const track = { stop: vi.fn() };
  return { stream: { getTracks: () => [track] } as unknown as MediaStream, track };
}

function deps(overrides: Partial<ScannerDeps> & { texts?: (string | null)[] } = {}): Partial<ScannerDeps> {
  const texts = overrides.texts ?? [];
  return {
    getStream: overrides.getStream ?? (async () => fakeStream().stream),
    loadDecoder: overrides.loadDecoder ?? (async () => async () => texts.shift() ?? null),
    captureFrame: overrides.captureFrame ?? (() => frame()),
    intervalMs: 10,
  };
}

describe("QrScannerModal", () => {
  let readyState: number;
  let play: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    readyState = 4;
    play = vi.fn(() => Promise.resolve());
    Object.defineProperty(HTMLMediaElement.prototype, "readyState", { configurable: true, get: () => readyState });
    Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: play });
    Object.defineProperty(HTMLMediaElement.prototype, "srcObject", { configurable: true, writable: true, value: null });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const flush = async (ms = 50) => {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  };

  it("shows the camera, decodes a TV link and reports the PIN once", async () => {
    const onResult = vi.fn();
    const { stream, track } = fakeStream();
    render(
      <QrScannerModal
        onResult={onResult}
        onCancel={() => {}}
        deps={deps({ getStream: async () => stream, texts: [null, "https://meet.jpc.io/tv-room-42", "https://meet.jpc.io/other"] })}
      />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(STATUS_TEXT.starting);
    await flush(100);
    expect(play).toHaveBeenCalled();
    expect(onResult).toHaveBeenCalledWith("tv-room-42");
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(track.stop).toHaveBeenCalled();
  });

  it("keeps scanning after a QR code that is not a meeting link", async () => {
    const onResult = vi.fn();
    render(<QrScannerModal onResult={onResult} onCancel={() => {}} deps={deps({ texts: ["WIFI:S:x;;"] })} />);
    await flush();
    expect(screen.getByRole("status")).toHaveTextContent(NOT_A_MEETING_LINK);
    expect(onResult).not.toHaveBeenCalled();
  });

  it("waits for the video to have data before decoding", async () => {
    readyState = 0;
    const captureFrame = vi.fn(() => frame());
    render(<QrScannerModal onResult={() => {}} onCancel={() => {}} deps={deps({ captureFrame, texts: ["x"] })} />);
    await flush();
    expect(captureFrame).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(STATUS_TEXT.scanning);
  });

  it("skips frames the canvas could not capture", async () => {
    const decode = vi.fn(async () => "https://meet.jpc.io/x");
    render(
      <QrScannerModal
        onResult={() => {}}
        onCancel={() => {}}
        deps={deps({ captureFrame: () => null, loadDecoder: async () => decode })}
      />,
    );
    await flush();
    expect(decode).not.toHaveBeenCalled();
  });

  it("explains a denied camera permission", async () => {
    const err = Object.assign(new Error("denied"), { name: "NotAllowedError" });
    render(<QrScannerModal onResult={() => {}} onCancel={() => {}} deps={deps({ getStream: () => Promise.reject(err) })} />);
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent(STATUS_TEXT.denied);
  });

  it("explains a missing camera", async () => {
    render(
      <QrScannerModal onResult={() => {}} onCancel={() => {}} deps={deps({ getStream: () => Promise.reject("no cam") })} />,
    );
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent(STATUS_TEXT.unavailable);
  });

  it("stops the camera when closed, even if it was still opening", async () => {
    const { stream, track } = fakeStream();
    let release: (s: MediaStream) => void = () => {};
    const getStream = () => new Promise<MediaStream>((r) => (release = r));
    const onCancel = vi.fn();
    const { unmount } = render(<QrScannerModal onResult={() => {}} onCancel={onCancel} deps={deps({ getStream })} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    unmount();
    release(stream);
    await flush();
    expect(track.stop).toHaveBeenCalled();
  });

  it("closes on backdrop tap but not on taps inside the dialog", async () => {
    const onCancel = vi.fn();
    render(<QrScannerModal onResult={() => {}} onCancel={onCancel} deps={deps()} />);
    await flush();
    fireEvent.click(screen.getByRole("dialog"));
    expect(onCancel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("qr-scanner"));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("tolerates a video element that refuses to autoplay", async () => {
    play.mockImplementation(() => Promise.reject(new Error("NotAllowedError")));
    render(<QrScannerModal onResult={() => {}} onCancel={() => {}} deps={deps()} />);
    await flush();
    expect(screen.getByRole("status")).toHaveTextContent(STATUS_TEXT.scanning);
  });
});

describe("captureVideoFrame", () => {
  const video = (w: number, h: number) => ({ videoWidth: w, videoHeight: h }) as unknown as HTMLVideoElement;

  it("downscales large frames and returns the pixels", () => {
    const ctx = { drawImage: vi.fn(), getImageData: vi.fn(() => frame()) };
    const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
    expect(captureVideoFrame(video(1280, 720), canvas)).toEqual(frame());
    expect(canvas.width).toBe(640);
    expect(canvas.height).toBe(360);
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 640, 360);
  });

  it("keeps small frames at native size", () => {
    const ctx = { drawImage: vi.fn(), getImageData: vi.fn(() => frame()) };
    const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
    captureVideoFrame(video(320, 240), canvas);
    expect([canvas.width, canvas.height]).toEqual([320, 240]);
  });

  it("returns null before the video has dimensions or without a 2d context", () => {
    expect(captureVideoFrame(video(0, 0))).toBeNull();
    expect(captureVideoFrame(video(100, 100))).toBeNull(); // jsdom: getContext → null
  });
});
