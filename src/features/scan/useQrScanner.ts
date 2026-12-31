import { useEffect, useState, type RefObject } from "react";
import { loadFrameDecoder, type FrameDecoder } from "./qrDecoder";
import { NOT_A_MEETING_LINK, parseScannedMeeting } from "./parseScannedMeeting";

export type ScanStatus = "starting" | "scanning" | "denied" | "unavailable";

export interface ScannerDeps {
  getStream: () => Promise<MediaStream>;
  loadDecoder: () => Promise<FrameDecoder>;
  captureFrame: (video: HTMLVideoElement) => ImageData | null;
  intervalMs: number;
}

export interface UseQrScannerResult {
  status: ScanStatus;
  /** Transient feedback such as "that isn't a meeting link". */
  hint: string;
}

/** Longest side of the frame handed to the decoder; smaller = faster, still ample for a TV QR. */
export const MAX_FRAME_EDGE = 640;
export const SCAN_INTERVAL_MS = 150;

function openRearCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });
}

/** Draws the current video frame onto a scratch canvas, downscaled, and returns its pixels. */
export function captureVideoFrame(
  video: Pick<HTMLVideoElement, "videoWidth" | "videoHeight"> &
    CanvasImageSource,
  canvas: HTMLCanvasElement = document.createElement("canvas"),
): ImageData | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return null;
  const scale = Math.min(1, MAX_FRAME_EDGE / Math.max(w, h));
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

const defaultDeps: ScannerDeps = {
  getStream: openRearCamera,
  loadDecoder: () => loadFrameDecoder(),
  captureFrame: (video) => captureVideoFrame(video),
  intervalMs: SCAN_INTERVAL_MS,
};

function describeCameraError(err: unknown): ScanStatus {
  const name = err instanceof Error ? err.name : "";
  return name === "NotAllowedError" || name === "SecurityError"
    ? "denied"
    : "unavailable";
}

/**
 * Streams the rear camera into `videoRef`, decodes frames until one holds a
 * meeting link, then stops the camera and reports the PIN. Everything is torn
 * down on unmount, so closing the modal releases the camera.
 */
export function useQrScanner(
  videoRef: RefObject<HTMLVideoElement>,
  onResult: (pin: string) => void,
  deps: Partial<ScannerDeps> = {},
): UseQrScannerResult {
  const [status, setStatus] = useState<ScanStatus>("starting");
  const [hint, setHint] = useState("");
  const { getStream, loadDecoder, captureFrame, intervalMs } = {
    ...defaultDeps,
    ...deps,
  };

  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = null;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };

    const tick = async (decode: FrameDecoder) => {
      const video = videoRef.current;
      if (!video || video.readyState < 2) return;
      const frame = captureFrame(video);
      const text = frame ? await decode(frame) : null;
      if (!text || cancelled) return;
      const pin = parseScannedMeeting(text);
      if (!pin) {
        setHint(NOT_A_MEETING_LINK);
        return;
      }
      cancelled = true;
      stop();
      onResult(pin);
    };

    const start = async () => {
      try {
        const [decode, media] = await Promise.all([loadDecoder(), getStream()]);
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        const video = videoRef.current;
        if (video) {
          video.srcObject = media;
          await video.play().catch(() => undefined);
        }
        setStatus("scanning");
        let busy = false;
        timer = setInterval(() => {
          if (busy) return;
          busy = true;
          void tick(decode).finally(() => {
            busy = false;
          });
        }, intervalMs);
      } catch (err) {
        if (!cancelled) setStatus(describeCameraError(err));
      }
    };

    void start();
    return () => {
      cancelled = true;
      stop();
    };
    // Dependencies are intentionally the mount-time values: the scanner runs once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { status, hint };
}
