import {
  isValidMeetingName,
  parseMeetingPinFromPath,
} from "../../utils/meeting";

/** Hosts whose QR codes we trust as meeting links (the TV app encodes meet.jpc.io). */
export const MEETING_HOSTS = new Set(["meet.jpc.io"]);

export const NOT_A_MEETING_LINK =
  "That QR code isn't a meeting link. Point the camera at the code on the TV.";

/**
 * Turns the text inside a scanned QR code into a meeting PIN.
 * Accepts `https://meet.jpc.io/<pin>` (or the same path on the host the app
 * is currently served from, so dev builds work). Anything else → null.
 */
export function parseScannedMeeting(
  text: string,
  currentHost = window.location.host,
): string | null {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!MEETING_HOSTS.has(url.host) && url.host !== currentHost) return null;
  const pin = parseMeetingPinFromPath(url.pathname);
  return pin.length && isValidMeetingName(pin) ? pin : null;
}
