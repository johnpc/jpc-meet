import { ControlBarButton, ScreenShare } from "amazon-chime-sdk-component-library-react";
import type { UseScreenShareResult } from "./useScreenShare";

/** Control-bar button whose label and selected state mirror the share machine. */
export function ShareButton({ share }: { share: UseScreenShareResult }): JSX.Element {
  const sharing = share.status.kind === "local";
  return (
    <ControlBarButton
      icon={<ScreenShare />}
      onClick={() => void share.toggle()}
      label={share.label}
      isSelected={sharing}
      aria-pressed={sharing}
      aria-disabled={!share.supported}
      data-testid="share-button"
    />
  );
}
