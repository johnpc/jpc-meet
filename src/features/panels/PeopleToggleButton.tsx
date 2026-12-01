import { Attendees, ControlBarButton } from "amazon-chime-sdk-component-library-react";
import { useRoster } from "@meeting-sdk";
import { usePanels } from "./PanelsContext";

export function PeopleToggleButton(): JSX.Element {
  const { open, toggle } = usePanels();
  const count = Object.keys(useRoster()).length;
  return (
    <ControlBarButton
      icon={<Attendees />}
      onClick={() => toggle("people")}
      label="People"
      isSelected={open === "people"}
      className="count--neutral"
      data-count={count}
    />
  );
}
