import { useCallback, useMemo } from "react";
import {
  DeviceLabels,
  useMeetingManager,
} from "amazon-chime-sdk-component-library-react";
import { MeetingSessionConfiguration } from "amazon-chime-sdk-js";
import type {
  JoinOptions,
  MeetingFields,
  MeetingSessionApi,
} from "../contract";

export function buildMeetingSessionConfig(
  meetingFields: MeetingFields,
): MeetingSessionConfiguration {
  return new MeetingSessionConfiguration(
    {
      ...meetingFields,
      mediaPlacement: {
        ...meetingFields,
        audioFallbackUrl: meetingFields.audioFallbackUrl,
        audioHostUrl: meetingFields.audioHostUrl,
        signalingUrl: meetingFields.signalingUrl,
        turnControlUrl: meetingFields.turnControlUrl,
      },
    },
    { ...meetingFields },
  );
}

export function useMeetingSession(): MeetingSessionApi {
  const meetingManager = useMeetingManager();

  const join = useCallback(
    async (fields: MeetingFields, options?: JoinOptions) => {
      await meetingManager.join(buildMeetingSessionConfig(fields), {
        deviceLabels: DeviceLabels.AudioAndVideo,
      });
      await meetingManager.start();
      // Mute before devices come up; useToggleLocalMute observes this, so the
      // Mute button shows the muted state right away.
      if (options?.muted) meetingManager.audioVideo?.realtimeMuteLocalAudio();
      meetingManager.invokeDeviceProvider(DeviceLabels.AudioAndVideo);
    },
    [meetingManager],
  );

  const leave = useCallback(() => meetingManager.leave(), [meetingManager]);

  return useMemo(
    () => ({
      join,
      leave,
      meetingId: meetingManager.meetingId,
      localAttendeeId:
        meetingManager.meetingSessionConfiguration?.credentials?.attendeeId ??
        null,
    }),
    [join, leave, meetingManager],
  );
}
