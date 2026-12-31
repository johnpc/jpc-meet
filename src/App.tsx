import { useCallback } from "react";
import { View, useTheme } from "@aws-amplify/ui-react";
import "@aws-amplify/ui-react/styles.css";
import "./App.css";
import { MeetingProvider, configure, isFake } from "@meeting-sdk";
import MeetingControlBar from "./components/MeetingControlBar";
import { Header } from "./components/Header";
import { LandingPage } from "./components/LandingPage";
import { MeetingLeft } from "./components/MeetingLeft";
import { ConnectionBanner } from "./components/ConnectionBanner";
import { ChatPanel } from "./components/ChatPanel";
import {
  AttendeeNamesProvider,
  useAttendeeNamesContext,
} from "./context/AttendeeNamesContext";
import { ChatProvider } from "./context/ChatContext";
import { LayoutProvider } from "./features/layout/LayoutContext";
import { PanelsProvider } from "./features/panels/PanelsContext";
import { PeoplePanel } from "./features/panels/PeoplePanel";
import { RenameProvider } from "./features/rename/RenameContext";
import { NotesPanel } from "./features/notes/NotesPanel";
import { NotesProvider } from "./features/notes/NotesProvider";
import { sanitizeName, useMeeting } from "./features/session/useMeeting";
import type { SessionState } from "./features/session/sessionMachine";
import { SpeakingProvider } from "./features/speaking/SpeakingContext";
import { MeetingStage } from "./features/stage/MeetingStage";

configure();

interface MeetingViewProps {
  session: Extract<SessionState, { phase: "joined" }>;
  attendeeName: string;
  setAttendeeName: (name: string) => void;
  onLeave: () => void;
}

function MeetingView({
  session,
  attendeeName,
  setAttendeeName,
  onLeave,
}: MeetingViewProps): JSX.Element {
  const { broadcastNameChange } = useAttendeeNamesContext();
  const handleNameChange = useCallback(
    (newName: string): void => {
      const clean = sanitizeName(newName);
      setAttendeeName(clean);
      broadcastNameChange(clean);
    },
    [setAttendeeName, broadcastNameChange],
  );

  return (
    <RenameProvider name={attendeeName} onRename={handleNameChange}>
      <PanelsProvider>
        <ChatProvider senderName={attendeeName}>
          <LayoutProvider>
            <SpeakingProvider>
              <NotesProvider meetingName={session.meetingId}>
                <div className="meeting-shell" data-testid="meeting-view">
                  <ConnectionBanner reconnecting={session.reconnecting} />
                  <div className="meeting-body">
                    <MeetingStage localName={attendeeName} />
                    <ChatPanel />
                    <PeoplePanel meetingId={session.meetingId} />
                    <NotesPanel />
                  </div>
                  <MeetingControlBar
                    attendeeName={attendeeName}
                    onNameChange={handleNameChange}
                    onLeave={onLeave}
                  />
                </div>
              </NotesProvider>
            </SpeakingProvider>
          </LayoutProvider>
        </ChatProvider>
      </PanelsProvider>
    </RenameProvider>
  );
}

function MeetingApp(): JSX.Element {
  const { tokens } = useTheme();
  const {
    session,
    attendeeName,
    setAttendeeName,
    startMeeting,
    joinMeeting,
    leaveMeeting,
    goHome,
  } = useMeeting();
  const inMeeting = session.phase === "joined";

  return (
    <div className={`app ${inMeeting ? "app--meeting" : ""}`}>
      <Header compact={inMeeting} />
      {isFake && (
        <div
          className="fake-badge"
          data-testid="fake-badge"
          title="Deterministic in-browser meeting; no network"
        >
          Demo mode
        </div>
      )}
      {session.phase === "joined" ? (
        <AttendeeNamesProvider>
          <MeetingView
            session={session}
            attendeeName={attendeeName}
            setAttendeeName={setAttendeeName}
            onLeave={() => void leaveMeeting()}
          />
        </AttendeeNamesProvider>
      ) : session.phase === "left" ? (
        <MeetingLeft
          reason={session.reason}
          meetingId={session.meetingId}
          onRejoin={() => void joinMeeting(session.meetingId, "join")}
          onHome={goHome}
        />
      ) : (
        <View marginTop={tokens.space.medium}>
          <LandingPage
            onJoinMeeting={joinMeeting}
            onStartMeeting={startMeeting}
            loadingAction={
              session.phase === "connecting" ? session.intent : null
            }
            error={session.phase === "idle" ? (session.error ?? "") : ""}
            attendeeName={attendeeName}
            onAttendeeNameChange={setAttendeeName}
          />
        </View>
      )}
    </div>
  );
}

function App(): JSX.Element {
  return (
    <MeetingProvider>
      <MeetingApp />
    </MeetingProvider>
  );
}

export default App;
