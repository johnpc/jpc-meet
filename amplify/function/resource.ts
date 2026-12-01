import { defineFunction } from "@aws-amplify/backend";

export const getMeetingMetadata = defineFunction({
  name: "getMeetingMetadata",
  entry: "./getMeetingMetadata.ts",
});

export const endMeeting = defineFunction({
  name: "endMeeting",
  entry: "./endMeeting.ts",
});

export const startRecording = defineFunction({
  name: "startRecording",
  entry: "./startRecording.ts",
});

export const stopRecording = defineFunction({
  name: "stopRecording",
  entry: "./stopRecording.ts",
});

export const getRecordingDownloadKey = defineFunction({
  name: "getRecordingDownloadKey",
  entry: "./getRecordingDownloadKey.ts",
});

export const startTranscription = defineFunction({
  name: "startTranscription",
  entry: "./startTranscription.ts",
  runtime: 20,
});

export const stopTranscription = defineFunction({
  name: "stopTranscription",
  entry: "./stopTranscription.ts",
  runtime: 20,
});

export const generateNotes = defineFunction({
  name: "generateNotes",
  entry: "./generateNotes.ts",
  timeoutSeconds: 120,
  runtime: 20,
});

export const getNotes = defineFunction({
  name: "getNotes",
  entry: "./getNotes.ts",
  runtime: 20,
});
