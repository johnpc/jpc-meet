import { mkdirSync, renameSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";
import QRCode from "qrcode";

/** What the fake phone camera "sees": the TV's invite QR for this meeting. */
export const QR_CAMERA_MEETING = "tv-room-42";
export const QR_CAMERA_URL = `https://meet.jpc.io/${QR_CAMERA_MEETING}`;

const WIDTH = 640;
const HEIGHT = 480;
const FRAMES = 2;

/**
 * Writes a Y4M clip (Chromium's --use-file-for-fake-video-capture format)
 * showing a static QR code, and returns its path. Idempotent and atomic so
 * parallel Playwright workers can all call it.
 */
export function ensureQrCameraClip(dir = resolve(".features-gen")): string {
  const file = resolve(dir, `qr-camera-${QR_CAMERA_MEETING}.y4m`);
  if (existsSync(file)) return file;
  mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, buildClip(QR_CAMERA_URL));
  renameSync(tmp, file);
  return file;
}

function buildClip(text: string): Buffer {
  const qr = QRCode.create(text, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const quiet = 4;
  const scale = Math.floor((HEIGHT * 0.8) / (size + quiet * 2));
  const side = (size + quiet * 2) * scale;
  const x0 = Math.floor((WIDTH - side) / 2);
  const y0 = Math.floor((HEIGHT - side) / 2);

  const y = Buffer.alloc(WIDTH * HEIGHT, 235); // white
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!qr.modules.get(r, c)) continue;
      const px = x0 + (c + quiet) * scale;
      const py = y0 + (r + quiet) * scale;
      for (let dy = 0; dy < scale; dy++) {
        y.fill(16, (py + dy) * WIDTH + px, (py + dy) * WIDTH + px + scale); // black
      }
    }
  }
  const chroma = Buffer.alloc((WIDTH / 2) * (HEIGHT / 2), 128);
  const header = Buffer.from(
    `YUV4MPEG2 W${WIDTH} H${HEIGHT} F30:1 Ip A1:1 C420jpeg\n`,
  );
  const frame = Buffer.concat([Buffer.from("FRAME\n"), y, chroma, chroma]);
  return Buffer.concat([
    header,
    ...Array.from({ length: FRAMES }, () => frame),
  ]);
}
