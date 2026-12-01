import { useLayoutContext } from "../layout/LayoutContext";
import { PresenterBanner } from "../share/PresenterBanner";
import { CaptionsBar } from "../notes/CaptionsBar";
import { TranscribingBadge } from "../notes/TranscribingBadge";
import { GridLayout } from "./GridLayout";
import { SpotlightLayout } from "./SpotlightLayout";
import { StageToolbar } from "./StageToolbar";
import { useAutoStartVideo } from "./useAutoStartVideo";
import { useStageTiles } from "./useStageTiles";

/** The video area: toolbar, presenter banner and the active layout. */
export function MeetingStage({
  localName,
}: {
  localName: string;
}): JSX.Element {
  useAutoStartVideo();
  const tiles = useStageTiles(localName);
  const { layout } = useLayoutContext();
  const spotlight =
    layout.mode === "spotlight" && layout.spotlightKey
      ? layout.spotlightKey
      : null;

  return (
    <section
      className="stage"
      aria-label="Meeting stage"
      data-testid="stage"
      data-layout-mode={layout.mode}
    >
      <div className="stage-top">
        <div className="stage-banners">
          <PresenterBanner />
          <TranscribingBadge />
        </div>
        <StageToolbar tileCount={tiles.length} />
      </div>
      <div className="stage-body">
        {spotlight ? (
          <SpotlightLayout tiles={tiles} spotlightKey={spotlight} />
        ) : (
          <GridLayout tiles={tiles} />
        )}
        <CaptionsBar />
      </div>
    </section>
  );
}
