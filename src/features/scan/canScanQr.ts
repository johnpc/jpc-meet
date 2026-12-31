export interface ScanHost {
  navigator: Pick<Navigator, "userAgent"> & {
    mediaDevices?: Pick<MediaDevices, "getUserMedia">;
  };
  matchMedia?: (query: string) => { matches: boolean };
}

const MOBILE_UA = /Android|iPhone|iPad|iPod/i;

/**
 * The scan button is for phones and tablets pointed at a TV: a camera must be
 * reachable (secure context) and the device must be touch-first or a mobile UA.
 */
export function canScanQr(host: ScanHost = window): boolean {
  if (typeof host.navigator.mediaDevices?.getUserMedia !== "function")
    return false;
  const coarse = host.matchMedia?.("(pointer: coarse)").matches ?? false;
  return coarse || MOBILE_UA.test(host.navigator.userAgent);
}
