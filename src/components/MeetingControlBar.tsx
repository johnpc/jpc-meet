import { useState } from "react";
import {
  ControlBar,
  ControlBarButton,
  Dots,
  LeaveMeeting,
  Pause,
  Play,
  Record,
} from "amazon-chime-sdk-component-library-react";
import { Loader } from "@aws-amplify/ui-react";
import {
  AudioInputControl,
  AudioOutputControl,
  VideoInputControl,
} from "@meeting-sdk";
import { useRecording } from "../features/recording/useRecording";
import { ShareButton } from "../features/share/ShareButton";
import { ShareNotice } from "../features/share/ShareNotice";
import { useScreenShare } from "../features/share/useScreenShare";
import { PeopleToggleButton } from "../features/panels/PeopleToggleButton";
import { NotesToggleButton } from "../features/notes/NotesToggleButton";
import ChatToggleButton from "./ChatToggleButton";
import { EditNameButton } from "./EditNameButton";

export interface MeetingControlBarProps {
  attendeeName: string;
  onNameChange: (newName: string) => void;
  onLeave: () => void;
}

const RECORDING_ICONS = {
  record: <Record />,
  pause: <Pause />,
  loader: <Loader />,
  play: <Play />,
};

const MeetingControlBar = ({
  attendeeName,
  onNameChange,
  onLeave,
}: MeetingControlBarProps): JSX.Element => {
  const share = useScreenShare();
  const recording = useRecording();
  const [showMore, setShowMore] = useState(false);

  return (
    <>
      <ShareNotice notice={share.notice} onDismiss={share.dismissNotice} />
      <div className="control-bar-wrapper" data-testid="control-bar">
        <ControlBar showLabels={true} responsive={false} layout="bottom">
          <ControlBarButton
            icon={<LeaveMeeting />}
            onClick={onLeave}
            label="Leave"
          />
          <AudioInputControl />
          <VideoInputControl />
          <ShareButton share={share} />
          <ChatToggleButton />
          <PeopleToggleButton />
          <NotesToggleButton />
          <ControlBarButton
            icon={<Dots />}
            onClick={() => setShowMore(!showMore)}
            label="More"
            isSelected={showMore}
          />
        </ControlBar>
      </div>
      {showMore && (
        <div
          className="more-controls-overlay"
          onClick={() => setShowMore(false)}
          data-testid="more-menu"
        >
          <div
            className="more-controls-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <ControlBar showLabels={true} responsive={false} layout="bottom">
              <ControlBarButton
                icon={RECORDING_ICONS[recording.icon]}
                onClick={() => {
                  void recording.activate();
                  setShowMore(false);
                }}
                label={recording.label}
              />
              <AudioOutputControl />
              <EditNameButton
                attendeeName={attendeeName}
                onNameChange={onNameChange}
              />
            </ControlBar>
            {recording.state.phase === "idle" && recording.state.error && (
              <p className="more-controls-error" role="alert">
                {recording.state.error}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default MeetingControlBar;
