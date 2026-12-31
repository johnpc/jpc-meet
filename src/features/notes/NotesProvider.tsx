import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
  type ReactNode,
} from "react";
import { backend, useMeetingSession, useTranscription } from "@meeting-sdk";
import { useAttendeeNamesContext } from "../../context/AttendeeNamesContext";
import {
  initialTranscriptState,
  transcriptReducer,
  transcriptToText,
  type TranscriptState,
} from "./transcriptMachine";
import {
  initialNotesState,
  notesReducer,
  type NotesState,
} from "./notesMachine";
import { loadCaptionsVisible, saveCaptionsVisible } from "./captionsStorage";

export interface NotesContextValue {
  transcript: TranscriptState;
  notes: NotesState;
  /** Turn live captions on/off for everyone in the meeting. */
  toggleCaptions: () => Promise<void>;
  dismissCaptionsError: () => void;
  /** Whether captions overlay the stage on THIS screen while transcription is on (off by default, remembered). */
  captionsVisible: boolean;
  setCaptionsVisible: (visible: boolean) => void;
  clearTranscript: () => void;
  /** Summarize the current transcript with the backend model. */
  generateNotes: () => Promise<void>;
  /** The transcript as the model sees it ("Speaker: text" lines). */
  transcriptText: () => string;
  nameOf: (attendeeId: string | null) => string;
}

const NotesContext = createContext<NotesContextValue | null>(null);

export function NotesProvider({
  meetingName,
  children,
}: {
  meetingName: string;
  children: ReactNode;
}): JSX.Element {
  const { meetingId, localAttendeeId } = useMeetingSession();
  const transcription = useTranscription();
  const { getAttendeeName } = useAttendeeNamesContext();
  const [transcript, dispatch] = useReducer(
    transcriptReducer,
    initialTranscriptState,
  );
  const [notes, dispatchNotes] = useReducer(notesReducer, initialNotesState);
  const [captionsVisible, setCaptionsVisibleState] = useState(() => loadCaptionsVisible());
  const setCaptionsVisible = useCallback((visible: boolean) => {
    setCaptionsVisibleState(visible);
    saveCaptionsVisible(visible);
  }, []);

  useEffect(
    () =>
      transcription.subscribe((event) => {
        if (event.kind === "status")
          dispatch({ type: "STATUS", on: event.on, message: event.message });
        else dispatch({ type: "SEGMENT", segment: event.segment });
      }),
    [transcription],
  );

  // Pick up notes generated earlier in this meeting (e.g. after a reload).
  useEffect(() => {
    if (!meetingId) return;
    dispatchNotes({ type: "LOAD" });
    backend
      .getNotes(meetingId)
      .then((saved) => dispatchNotes({ type: "LOADED", notes: saved }))
      .catch(() => dispatchNotes({ type: "LOADED", notes: null }));
  }, [meetingId]);

  const nameOf = useCallback(
    (attendeeId: string | null) => {
      if (!attendeeId) return "Someone";
      return attendeeId === localAttendeeId
        ? "You"
        : getAttendeeName(attendeeId);
    },
    [getAttendeeName, localAttendeeId],
  );

  const toggleCaptions = useCallback(async () => {
    if (!meetingId) return;
    const turningOn =
      transcript.status === "off" || transcript.status === "error";
    dispatch({ type: turningOn ? "START" : "STOP" });
    try {
      if (turningOn) await backend.startTranscription(meetingId);
      else await backend.stopTranscription(meetingId);
    } catch (err) {
      dispatch({
        type: "FAILED",
        message: err instanceof Error ? err.message : "Live captions failed",
      });
    }
  }, [meetingId, transcript.status]);

  const transcriptText = useCallback(
    () => transcriptToText(transcript.lines, nameOf),
    [transcript.lines, nameOf],
  );

  const generateNotes = useCallback(async () => {
    if (!meetingId) return;
    dispatchNotes({ type: "GENERATE" });
    try {
      const result = await backend.generateNotes(
        meetingId,
        meetingName,
        transcriptText(),
      );
      dispatchNotes({ type: "READY", notes: result });
    } catch (err) {
      dispatchNotes({
        type: "FAILED",
        message:
          err instanceof Error ? err.message : "Could not generate notes",
      });
    }
  }, [meetingId, meetingName, transcriptText]);

  const value = useMemo<NotesContextValue>(
    () => ({
      transcript,
      notes,
      toggleCaptions,
      dismissCaptionsError: () => dispatch({ type: "DISMISS_ERROR" }),
      captionsVisible,
      setCaptionsVisible,
      clearTranscript: () => dispatch({ type: "CLEAR" }),
      generateNotes,
      transcriptText,
      nameOf,
    }),
    [transcript, notes, toggleCaptions, captionsVisible, setCaptionsVisible, generateNotes, transcriptText, nameOf],
  );

  return (
    <NotesContext.Provider value={value}>{children}</NotesContext.Provider>
  );
}

export function useNotes(): NotesContextValue {
  const ctx = useContext(NotesContext);
  if (!ctx) throw new Error("useNotes must be used within NotesProvider");
  return ctx;
}
