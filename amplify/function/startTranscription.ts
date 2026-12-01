import { Schema } from "../data/resource";
import {
  ChimeSDKMeetings,
  StartMeetingTranscriptionCommand,
  TranscribeLanguageCode,
  TranscribePartialResultsStability,
  type TranscribeRegion,
} from "@aws-sdk/client-chime-sdk-meetings";
import { env } from "$amplify/env/startTranscription";

const chime = new ChimeSDKMeetings({ region: env.AWS_REGION });

/** Turns on Amazon Transcribe live captions for everyone in the meeting. */
export const handler: Schema["startTranscription"]["functionHandler"] = async (
  input,
) => {
  try {
    await chime.send(
      new StartMeetingTranscriptionCommand({
        MeetingId: input.arguments.meetingId,
        TranscriptionConfiguration: {
          EngineTranscribeSettings: {
            LanguageCode: TranscribeLanguageCode.EN_US,
            Region: env.AWS_REGION as TranscribeRegion,
            EnablePartialResultsStabilization: true,
            PartialResultsStability: TranscribePartialResultsStability.MEDIUM,
          },
        },
      }),
    );
    return { value: "started" };
  } catch (error) {
    console.error({ error });
    return { value: `Error: ${(error as Error).message}` };
  }
};
