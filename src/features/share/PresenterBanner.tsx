import { useScreenShare } from "./useScreenShare";
import { useAttendeeNamesContext } from "../../context/AttendeeNamesContext";
import { useLayoutContext } from "../layout/LayoutContext";
import { CONTENT_KEY } from "../layout/layoutMachine";

/** Tells everyone who is presenting; gives the presenter pause/stop controls. */
export function PresenterBanner(): JSX.Element | null {
  const { status, toggle, togglePause } = useScreenShare();
  const { getAttendeeName } = useAttendeeNamesContext();
  const { layout, dispatch } = useLayoutContext();

  if (status.kind === "idle" || status.kind === "starting") return null;

  const shareInSpotlight = layout.mode === "spotlight" && layout.spotlightKey === CONTENT_KEY;

  if (status.kind === "remote") {
    return (
      <div className="presenter-banner" role="status" data-testid="presenter-banner">
        <span className="presenter-dot" aria-hidden="true" />
        <span>{getAttendeeName(status.attendeeId)} is presenting</span>
        {!shareInSpotlight && (
          <button type="button" className="banner-button" onClick={() => dispatch({ type: "PIN", key: CONTENT_KEY })}>
            Show screen
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="presenter-banner presenter-banner--local" role="status" data-testid="presenter-banner">
      <span className={`presenter-dot ${status.paused ? "presenter-dot--paused" : "presenter-dot--live"}`} aria-hidden="true" />
      <span>{status.paused ? "Your screen share is paused" : "You're presenting your screen"}</span>
      <button type="button" className="banner-button" onClick={togglePause}>
        {status.paused ? "Resume" : "Pause"}
      </button>
      <button type="button" className="banner-button banner-button--danger" onClick={() => void toggle()}>
        Stop sharing
      </button>
    </div>
  );
}
