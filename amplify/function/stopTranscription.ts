import { Schema } from "../data/resource";
import {
  ChimeSDKMeetings,
  StopMeetingTranscriptionCommand,
} from "@aws-sdk/client-chime-sdk-meetings";
import { env } from "$amplify/env/stopTranscription";

const chime = new ChimeSDKMeetings({ region: env.AWS_REGION });

export const handler: Schema["stopTranscription"]["functionHandler"] = async (
  input,
) => {
  try {
    await chime.send(
      new StopMeetingTranscriptionCommand({
        MeetingId: input.arguments.meetingId,
      }),
    );
    return { value: "stopped" };
  } catch (error) {
    console.error({ error });
    return { value: `Error: ${(error as Error).message}` };
  }
};
