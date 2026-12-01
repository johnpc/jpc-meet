import { RosterCell } from "amazon-chime-sdk-component-library-react";
import {
  MicrophoneActivity,
  useAttendeeStatus,
  useMeetingSession,
  useRoster,
} from "@meeting-sdk";
import { useAttendeeNamesContext } from "../context/AttendeeNamesContext";

function AttendeeRow({
  attendeeId,
  isYou,
}: {
  attendeeId: string;
  isYou: boolean;
}): JSX.Element {
  const { getAttendeeName } = useAttendeeNamesContext();
  const { muted, videoEnabled, sharingContent } = useAttendeeStatus(attendeeId);

  return (
    <RosterCell
      name={
        isYou
          ? `${getAttendeeName(attendeeId)} (You)`
          : getAttendeeName(attendeeId)
      }
      subtitle={sharingContent ? "Presenting" : undefined}
      muted={muted}
      videoEnabled={videoEnabled}
      sharingContent={sharingContent}
      microphone={<MicrophoneActivity attendeeId={attendeeId} />}
    />
  );
}

export const AttendeeList = (): JSX.Element => {
  const roster = useRoster();
  const { localAttendeeId } = useMeetingSession();
  const attendeeIds = Object.keys(roster);

  return (
    <ul className="attendee-list" aria-label="Participants">
      {attendeeIds.map((id) => (
        <li key={id}>
          <AttendeeRow attendeeId={id} isYou={id === localAttendeeId} />
        </li>
      ))}
    </ul>
  );
};
