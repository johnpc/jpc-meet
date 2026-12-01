import { Schema } from "../data/resource";
import { S3, GetObjectCommand } from "@aws-sdk/client-s3";
import { env } from "$amplify/env/getNotes";
import { notesKey } from "./generateNotes/prompt";

const s3 = new S3();

/** Returns previously generated notes for a meeting, or an empty string. */
export const handler: Schema["getNotes"]["functionHandler"] = async (input) => {
  try {
    const object = await s3.send(
      new GetObjectCommand({
        Bucket: env.MEETING_RECORDINGS_BUCKET_NAME,
        Key: notesKey(input.arguments.meetingId),
      }),
    );
    return { value: (await object.Body?.transformToString()) ?? "" };
  } catch (error) {
    if ((error as { name?: string }).name === "NoSuchKey") return { value: "" };
    console.error({ error });
    return { value: "" };
  }
};
