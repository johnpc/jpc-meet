export const CAPTIONS_VISIBLE_KEY = "jpc-meet.captions-visible";

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Whether this browser overlays captions on the stage while the meeting is
 * being transcribed. Off by default: the transcript still builds for everyone,
 * captions are opt-in per screen.
 */
export function loadCaptionsVisible(
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): boolean {
  try {
    return storage?.getItem(CAPTIONS_VISIBLE_KEY) === "1";
  } catch {
    return false;
  }
}

export function saveCaptionsVisible(
  visible: boolean,
  storage: Pick<Storage, "setItem"> | null = safeStorage(),
): void {
  try {
    storage?.setItem(CAPTIONS_VISIBLE_KEY, visible ? "1" : "0");
  } catch {
    // Private mode / quota: the preference is best-effort.
  }
}
