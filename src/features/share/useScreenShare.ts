import { useCallback, useEffect, useMemo, useState } from "react";
import { useContentShare } from "@meeting-sdk";
import {
  classifyShareError,
  deriveShareStatus,
  isScreenShareSupported,
  shareButtonLabel,
  type ShareNotice,
  type ShareStatus,
} from "./shareMachine";

export const SHARE_NOTICE_TTL_MS = 5000;

export interface UseScreenShareResult {
  status: ShareStatus;
  notice: ShareNotice;
  supported: boolean;
  label: string;
  toggle: () => Promise<void>;
  togglePause: () => void;
  dismissNotice: () => void;
}

export function useScreenShare(): UseScreenShareResult {
  const share = useContentShare();
  const [notice, setNotice] = useState<ShareNotice>(null);
  const supported = useMemo(() => isScreenShareSupported(), []);
  const status = useMemo(() => deriveShareStatus(share), [share]);

  const toggle = useCallback(async () => {
    if (!supported) {
      setNotice("unsupported");
      return;
    }
    try {
      await share.toggleContentShare();
    } catch (err) {
      setNotice(classifyShareError(err));
    }
  }, [share, supported]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), SHARE_NOTICE_TTL_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  return {
    status,
    notice,
    supported,
    label: shareButtonLabel(status, supported),
    toggle,
    togglePause: share.togglePauseContentShare,
    dismissNotice: () => setNotice(null),
  };
}
