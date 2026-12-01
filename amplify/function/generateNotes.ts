import { Schema } from "../data/resource";
import {
  BedrockRuntimeClient,
  ConverseCommand,
} from "@aws-sdk/client-bedrock-runtime";
import { S3, PutObjectCommand } from "@aws-sdk/client-s3";
import { env } from "$amplify/env/generateNotes";
import {
  NOTES_MODEL_ID,
  SYSTEM_PROMPT,
  buildUserMessage,
  notesKey,
  transcriptKey,
} from "./generateNotes/prompt";

const bedrock = new BedrockRuntimeClient({ region: env.AWS_REGION });
const s3 = new S3();

/**
 * Summarizes a transcript with Bedrock and stores both the transcript and the
 * notes next to the meeting's recordings so anyone with the meeting link can
 * fetch them later via getNotes.
 */
export const handler: Schema["generateNotes"]["functionHandler"] = async (
  input,
) => {
  const { meetingId, meetingName, transcript } = input.arguments;
  if (!transcript.trim()) {
    return { value: "Error: the transcript is empty" };
  }
  try {
    const response = await bedrock.send(
      new ConverseCommand({
        modelId: NOTES_MODEL_ID,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [
          {
            role: "user",
            content: [{ text: buildUserMessage(meetingName, transcript) }],
          },
        ],
        // Newer Anthropic models reject `temperature`; the prompt is deterministic enough.
        inferenceConfig: { maxTokens: 1500 },
      }),
    );
    const notes = response.output?.message?.content
      ?.map((c) => c.text ?? "")
      .join("")
      .trim();
    if (!notes) {
      return { value: "Error: the model returned no notes" };
    }
    const bucket = env.MEETING_RECORDINGS_BUCKET_NAME;
    await Promise.all([
      s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: notesKey(meetingId),
          Body: notes,
          ContentType: "text/markdown; charset=utf-8",
        }),
      ),
      s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: transcriptKey(meetingId),
          Body: transcript,
          ContentType: "text/plain; charset=utf-8",
        }),
      ),
    ]);
    return { value: notes };
  } catch (error) {
    console.error({ error });
    return { value: `Error: ${(error as Error).message}` };
  }
};
