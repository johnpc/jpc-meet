import { AttendeeList } from "../../components/AttendeeList";
import { CopyLink } from "../../components/CopyLink";
import { usePanels } from "./PanelsContext";
import { SidePanel } from "./SidePanel";
import { useRename } from "../rename/RenameContext";
import { RenameTrigger } from "../rename/RenameTrigger";

export function meetingLink(
  meetingId: string,
  loc: Pick<Location, "protocol" | "host"> = window.location,
): string {
  return `${loc.protocol}//${loc.host}/${meetingId}`;
}

export function PeoplePanel({
  meetingId,
}: {
  meetingId: string;
}): JSX.Element | null {
  const { open, close } = usePanels();
  const { name } = useRename();
  if (open !== "people") return null;
  return (
    <SidePanel title="People" onClose={close} testId="people-panel">
      <div className="invite-box">
        <p className="invite-you">
          You appear as{" "}
          <RenameTrigger className="rename-link">
            <strong data-testid="people-your-name">{name}</strong>
          </RenameTrigger>
        </p>
        <p className="invite-pin">
          Meeting PIN: <strong data-testid="meeting-pin">{meetingId}</strong>
        </p>
        <CopyLink link={meetingLink(meetingId)} />
      </div>
      <AttendeeList />
    </SidePanel>
  );
}
