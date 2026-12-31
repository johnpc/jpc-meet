import { useState } from "react";
import { describeJoinedAt, forgetMeeting, loadRecentMeetings, type RecentMeeting } from "./recentStore";

export interface RecentMeetingsProps {
  onJoin: (pin: string) => void;
  disabled?: boolean;
  /** Test seam; defaults to localStorage. */
  initial?: RecentMeeting[];
}

/** One-tap rejoin list for meetings this browser has been in, newest first. */
export const RecentMeetings = ({ onJoin, disabled = false, initial }: RecentMeetingsProps) => {
  const [recents, setRecents] = useState<RecentMeeting[]>(() => initial ?? loadRecentMeetings());
  if (recents.length === 0) return null;

  const forget = (pin: string) => setRecents(initial ? recents.filter((m) => m.pin !== pin) : forgetMeeting(pin));

  return (
    <section className="recent-meetings" aria-labelledby="recent-meetings-title" data-testid="recent-meetings">
      <h3 id="recent-meetings-title" className="recent-meetings__title">
        Recent meetings
      </h3>
      <ul className="recent-meetings__list">
        {recents.map((m) => (
          <li key={m.pin} className="recent-meetings__item">
            <button
              type="button"
              className="recent-meetings__join"
              onClick={() => onJoin(m.pin)}
              disabled={disabled}
              aria-label={`Rejoin ${m.pin}`}
            >
              <span className="recent-meetings__pin">{m.pin}</span>
              <span className="recent-meetings__when">{describeJoinedAt(m.joinedAt)}</span>
            </button>
            <button
              type="button"
              className="recent-meetings__forget"
              onClick={() => forget(m.pin)}
              disabled={disabled}
              aria-label={`Remove ${m.pin} from recent meetings`}
              title="Remove"
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
