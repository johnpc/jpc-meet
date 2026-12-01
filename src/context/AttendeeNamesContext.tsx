import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { useDataMessaging, useMeetingSession, useRoster } from "@meeting-sdk";

interface NameChangePayload {
  attendeeId: string;
  newName: string;
}

interface AttendeeNamesContextValue {
  getAttendeeName: (chimeAttendeeId: string) => string;
  broadcastNameChange: (newName: string) => void;
}

const AttendeeNamesContext = createContext<AttendeeNamesContextValue | null>(null);

export const NAME_CHANGE_TOPIC = "attendee-name-change";

export function displayNameFor(
  attendeeId: string,
  overrides: Record<string, string>,
  roster: ReturnType<typeof useRoster>,
): string {
  if (overrides[attendeeId]) return overrides[attendeeId];
  const entry = roster[attendeeId];
  if (entry?.name) return entry.name;
  return entry?.externalUserId?.split("#")[0] || "Guest";
}

export function AttendeeNamesProvider({ children }: { children: ReactNode }): JSX.Element {
  const messaging = useDataMessaging();
  const { localAttendeeId } = useMeetingSession();
  const roster = useRoster();
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!messaging.ready) return;
    return messaging.subscribe(NAME_CHANGE_TOPIC, (text) => {
      try {
        const payload = JSON.parse(text) as NameChangePayload;
        setOverrides((prev) => ({ ...prev, [payload.attendeeId]: payload.newName }));
      } catch {
        // ignore malformed peers
      }
    });
  }, [messaging]);

  const broadcastNameChange = useCallback(
    (newName: string) => {
      if (!messaging.ready || !localAttendeeId) return;
      const payload: NameChangePayload = { attendeeId: localAttendeeId, newName };
      messaging.send(NAME_CHANGE_TOPIC, JSON.stringify(payload));
      setOverrides((prev) => ({ ...prev, [localAttendeeId]: newName }));
    },
    [messaging, localAttendeeId],
  );

  const getAttendeeName = useCallback(
    (id: string) => displayNameFor(id, overrides, roster),
    [overrides, roster],
  );

  const value = useMemo(() => ({ getAttendeeName, broadcastNameChange }), [getAttendeeName, broadcastNameChange]);
  return <AttendeeNamesContext.Provider value={value}>{children}</AttendeeNamesContext.Provider>;
}

export function useAttendeeNamesContext(): AttendeeNamesContextValue {
  const ctx = useContext(AttendeeNamesContext);
  if (!ctx) throw new Error("useAttendeeNamesContext must be used within AttendeeNamesProvider");
  return ctx;
}
