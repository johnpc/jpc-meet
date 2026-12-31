import { useRef } from "react";
import { useQrScanner, type ScannerDeps, type ScanStatus } from "./useQrScanner";

export interface QrScannerModalProps {
  onResult: (pin: string) => void;
  onCancel: () => void;
  /** Test seam: swap the camera / decoder. */
  deps?: Partial<ScannerDeps>;
}

export const STATUS_TEXT: Record<ScanStatus, string> = {
  starting: "Starting camera…",
  scanning: "Point your camera at the QR code on the TV.",
  denied: "Camera access was blocked. Allow the camera for this site, or type the PIN instead.",
  unavailable: "No camera is available on this device. Type the PIN instead.",
};

export const QrScannerModal = ({ onResult, onCancel, deps }: QrScannerModalProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { status, hint } = useQrScanner(videoRef, onResult, deps);
  const failed = status === "denied" || status === "unavailable";

  return (
    <div className="qr-scan-overlay" onClick={onCancel} data-testid="qr-scanner">
      <div
        className="qr-scan-modal"
        role="dialog"
        aria-label="Scan a meeting QR code"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="qr-scan-viewport" data-status={status}>
          <video ref={videoRef} className="qr-scan-video" autoPlay muted playsInline data-testid="qr-video" />
          {!failed && <div className="qr-scan-reticle" aria-hidden="true" />}
        </div>
        <p className="qr-scan-status" role={failed ? "alert" : "status"}>
          {hint || STATUS_TEXT[status]}
        </p>
        <button type="button" className="qr-scan-cancel" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
};
