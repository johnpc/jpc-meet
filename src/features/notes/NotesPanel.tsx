import { usePanels } from "../panels/PanelsContext";
import { SidePanel } from "../panels/SidePanel";
import { CaptionsToggle } from "./CaptionsToggle";
import { NotesView } from "./NotesView";
import { TranscriptList } from "./TranscriptList";

/** Side panel: live captions switch, running transcript, AI notes. */
export function NotesPanel(): JSX.Element | null {
  const { open, close } = usePanels();
  if (open !== "notes") return null;
  return (
    <SidePanel title="Notes" onClose={close} testId="notes-panel">
      <div className="notes-section">
        <CaptionsToggle />
      </div>
      <div className="notes-section notes-section--grow">
        <h3 className="notes-heading">Transcript</h3>
        <TranscriptList />
      </div>
      <div className="notes-section">
        <h3 className="notes-heading">AI notes</h3>
        <NotesView />
      </div>
    </SidePanel>
  );
}
