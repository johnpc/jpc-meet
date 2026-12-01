import {
  ControlBarButton,
  Document,
} from "amazon-chime-sdk-component-library-react";
import { usePanels } from "../panels/PanelsContext";
import { useNotes } from "./NotesProvider";

export function NotesToggleButton(): JSX.Element {
  const { open, toggle } = usePanels();
  const { transcript } = useNotes();
  const live = transcript.status === "on";
  return (
    <ControlBarButton
      icon={<Document />}
      onClick={() => toggle("notes")}
      label="Notes"
      isSelected={open === "notes"}
      className={live ? "notes-button--live" : ""}
      data-testid="notes-toggle"
      data-live={live ? "true" : "false"}
    />
  );
}
