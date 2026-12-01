import {
  MeetingStatus,
  useMeetingStatus,
} from "amazon-chime-sdk-component-library-react";
import type { ConnectionStatus } from "../contract";

const STATUS_MAP: Record<MeetingStatus, ConnectionStatus> = {
  [MeetingStatus.Loading]: "connecting",
  [MeetingStatus.Succeeded]: "connected",
  [MeetingStatus.Failed]: "failed",
  [MeetingStatus.Ended]: "ended",
  [MeetingStatus.JoinedFromAnotherDevice]: "joined-elsewhere",
  [MeetingStatus.Left]: "left",
  [MeetingStatus.TerminalFailure]: "failed",
  [MeetingStatus.Reconnecting]: "reconnecting",
};

export function mapMeetingStatus(status: MeetingStatus): ConnectionStatus {
  return STATUS_MAP[status] ?? "idle";
}

export function useConnectionStatus(): ConnectionStatus {
  return mapMeetingStatus(useMeetingStatus());
}
