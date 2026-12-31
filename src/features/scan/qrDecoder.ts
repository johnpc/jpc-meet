/** Decodes one camera frame; resolves with the QR text or null when none is visible. */
export type FrameDecoder = (frame: ImageData) => Promise<string | null>;

interface DetectedBarcode {
  rawValue: string;
}
export interface BarcodeDetectorLike {
  detect(source: ImageData): Promise<DetectedBarcode[]>;
}
export interface BarcodeDetectorCtor {
  new (options: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats(): Promise<string[]>;
}
export interface DecoderHost {
  BarcodeDetector?: BarcodeDetectorCtor;
}

/** Lazy so the landing bundle never pays for jsqr unless someone scans. */
export async function loadJsqrDecoder(): Promise<FrameDecoder> {
  const { default: jsQR } = await import("jsqr");
  return async (frame) =>
    jsQR(frame.data, frame.width, frame.height, {
      inversionAttempts: "dontInvert",
    })?.data ?? null;
}

async function loadNativeDecoder(
  Ctor: BarcodeDetectorCtor | undefined,
): Promise<FrameDecoder | null> {
  if (!Ctor) return null;
  try {
    const formats = await Ctor.getSupportedFormats();
    if (!formats.includes("qr_code")) return null;
    const detector = new Ctor({ formats: ["qr_code"] });
    return async (frame) => (await detector.detect(frame))[0]?.rawValue ?? null;
  } catch {
    return null;
  }
}

/**
 * Prefers the browser's BarcodeDetector (Chrome Android, Safari) and falls back
 * to jsqr. If the native detector throws at runtime (desktop Chromium exposes
 * the class on some platforms without a working backend) we switch to jsqr once.
 */
export async function loadFrameDecoder(
  host: DecoderHost = window as unknown as DecoderHost,
  loadFallback: () => Promise<FrameDecoder> = loadJsqrDecoder,
): Promise<FrameDecoder> {
  const native = await loadNativeDecoder(host.BarcodeDetector);
  if (!native) return loadFallback();
  let fallback: Promise<FrameDecoder> | null = null;
  return async (frame) => {
    if (fallback) return (await fallback)(frame);
    try {
      return await native(frame);
    } catch {
      fallback = loadFallback();
      return (await fallback)(frame);
    }
  };
}
