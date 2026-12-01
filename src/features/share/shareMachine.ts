import type { ContentShareApi } from "../../sdk/contract";

/**
 * Presentation state for screen sharing, derived from the SDK's flags plus
 * the one thing the SDK does not model: a user-visible notice when a share
 * could not start (picker cancelled, permission denied, unsupported browser).
 */
export type ShareStatus =
  | { kind: "idle" }
  | { kind: "starting" }
  | { kind: "local"; paused: boolean }
  | { kind: "remote"; attendeeId: string };

export type ShareNotice = "denied" | "unsupported" | "failed" | null;

export function deriveShareStatus(
  share: Pick<
    ContentShareApi,
    "isLocalShareLoading" | "isLocalUserSharing" | "paused" | "sharingAttendeeId" | "tileId"
  >,
): ShareStatus {
  if (share.isLocalUserSharing) return { kind: "local", paused: share.paused };
  if (share.isLocalShareLoading) return { kind: "starting" };
  if (share.tileId !== null && share.sharingAttendeeId) {
    return { kind: "remote", attendeeId: share.sharingAttendeeId };
  }
  return { kind: "idle" };
}

export function classifyShareError(error: unknown): Exclude<ShareNotice, null> {
  if (error instanceof Error) {
    if (error.name === "NotAllowedError" || error.name === "AbortError") return "denied";
    if (error.name === "NotSupportedError" || error.name === "TypeError") return "unsupported";
  }
  return "failed";
}

export const SHARE_NOTICE_TEXT: Record<Exclude<ShareNotice, null>, string> = {
  denied: "Screen share was cancelled or blocked. Try again and pick a window.",
  unsupported: "This browser can't share its screen. Try Chrome, Edge, Firefox or Safari on desktop.",
  failed: "Screen share failed to start. Please try again.",
};

export function isScreenShareSupported(nav: Pick<Navigator, "mediaDevices"> = navigator): boolean {
  return typeof nav.mediaDevices?.getDisplayMedia === "function";
}

export function shareButtonLabel(status: ShareStatus, supported: boolean): string {
  if (!supported) return "Share unavailable";
  switch (status.kind) {
    case "local":
      return "Stop sharing";
    case "starting":
      return "Starting…";
    default:
      return "Share screen";
  }
}
