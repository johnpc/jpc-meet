import { describe, expect, it, vi } from "vitest";
import QRCode from "qrcode";
import {
  loadFrameDecoder,
  loadJsqrDecoder,
  type BarcodeDetectorCtor,
  type FrameDecoder,
} from "./qrDecoder";

/** Renders `text` as a QR into RGBA pixels, as the camera canvas would. */
function qrImage(text: string, scale = 6): ImageData {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const quiet = 4;
  const side = (size + quiet * 2) * scale;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!qr.modules.get(r, c)) continue;
      for (let dy = 0; dy < scale; dy++) {
        for (let dx = 0; dx < scale; dx++) {
          const i =
            ((r + quiet) * scale + dy) * side + (c + quiet) * scale + dx;
          data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0;
        }
      }
    }
  }
  return { data, width: side, height: side, colorSpace: "srgb" } as ImageData;
}

const blank = (): ImageData =>
  ({
    data: new Uint8ClampedArray(64 * 64 * 4).fill(255),
    width: 64,
    height: 64,
    colorSpace: "srgb",
  }) as ImageData;

function fakeDetector(
  detect: (frame: ImageData) => Promise<{ rawValue: string }[]>,
  formats = ["qr_code"],
) {
  const ctor = vi.fn(function (this: { detect: typeof detect }) {
    this.detect = detect;
  }) as unknown as BarcodeDetectorCtor & { mock: { calls: unknown[] } };
  (
    ctor as unknown as { getSupportedFormats: () => Promise<string[]> }
  ).getSupportedFormats = async () => formats;
  return ctor;
}

describe("loadJsqrDecoder", () => {
  it("decodes a real QR code and ignores blank frames", async () => {
    const decode = await loadJsqrDecoder();
    await expect(
      decode(qrImage("https://meet.jpc.io/abc123xyz0")),
    ).resolves.toBe("https://meet.jpc.io/abc123xyz0");
    await expect(decode(blank())).resolves.toBeNull();
  });
});

describe("loadFrameDecoder", () => {
  const fallback = vi.fn(
    async (): Promise<FrameDecoder> => async () => "from-jsqr",
  );

  it("uses the native BarcodeDetector when it supports QR codes", async () => {
    fallback.mockClear();
    const decode = await loadFrameDecoder(
      { BarcodeDetector: fakeDetector(async () => [{ rawValue: "native" }]) },
      fallback,
    );
    await expect(decode(blank())).resolves.toBe("native");
    expect(fallback).not.toHaveBeenCalled();
  });

  it("returns null from native when nothing is detected", async () => {
    const decode = await loadFrameDecoder(
      { BarcodeDetector: fakeDetector(async () => []) },
      fallback,
    );
    await expect(decode(blank())).resolves.toBeNull();
  });

  it("falls back to jsqr when there is no native detector or it lacks QR support", async () => {
    await expect((await loadFrameDecoder({}, fallback))(blank())).resolves.toBe(
      "from-jsqr",
    );
    const noQr = fakeDetector(async () => [], ["ean_13"]);
    await expect(
      (await loadFrameDecoder({ BarcodeDetector: noQr }, fallback))(blank()),
    ).resolves.toBe("from-jsqr");
  });

  it("falls back when probing the native detector throws", async () => {
    const broken = fakeDetector(async () => []);
    (
      broken as unknown as { getSupportedFormats: () => Promise<string[]> }
    ).getSupportedFormats = async () => {
      throw new Error("nope");
    };
    await expect(
      (await loadFrameDecoder({ BarcodeDetector: broken }, fallback))(blank()),
    ).resolves.toBe("from-jsqr");
  });

  it("switches to jsqr for good once the native detector throws at runtime", async () => {
    const detect = vi.fn(async (): Promise<{ rawValue: string }[]> => {
      throw new Error("Barcode detection service unavailable");
    });
    fallback.mockClear();
    const decode = await loadFrameDecoder(
      { BarcodeDetector: fakeDetector(detect) },
      fallback,
    );
    await expect(decode(blank())).resolves.toBe("from-jsqr");
    await expect(decode(blank())).resolves.toBe("from-jsqr");
    expect(detect).toHaveBeenCalledTimes(1);
    expect(fallback).toHaveBeenCalledTimes(1);
  });

  it("defaults to the window and the real jsqr fallback", async () => {
    const decode = await loadFrameDecoder();
    await expect(decode(qrImage("https://meet.jpc.io/zzz"))).resolves.toBe(
      "https://meet.jpc.io/zzz",
    );
  });
});
