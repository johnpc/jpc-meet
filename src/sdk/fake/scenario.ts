import type { FakeMeetingStore } from "./store";

export type ScenarioName =
  | "solo"
  | "pair"
  | "crowd"
  | "share"
  | "denied"
  | "joinfail"
  | "nocaptions";

export const PEOPLE = [
  "Ada Lovelace",
  "Grace Hopper",
  "Linus Torvalds",
  "Margaret Hamilton",
  "Alan Turing",
  "Katherine Johnson",
  "Dennis Ritchie",
  "Barbara Liskov",
];

export function parseScenario(search: string): ScenarioName {
  const value = new URLSearchParams(search).get("fake") ?? "pair";
  const known: ScenarioName[] = ["solo", "pair", "crowd", "share", "denied", "joinfail", "nocaptions"];
  return known.includes(value as ScenarioName) ? (value as ScenarioName) : "pair";
}

/** Populate the store right after a successful connect. */
export function applyScenario(store: FakeMeetingStore, name: ScenarioName): void {
  switch (name) {
    case "solo":
      return;
    case "pair":
      store.addAttendee(PEOPLE[0], true);
      return;
    case "crowd":
      PEOPLE.slice(0, 6).forEach((p, i) => store.addAttendee(p, i % 3 !== 2));
      return;
    case "share": {
      const a = store.addAttendee(PEOPLE[0], true);
      store.addAttendee(PEOPLE[1], true);
      store.startRemoteShare(a);
      return;
    }
    case "denied":
      store.addAttendee(PEOPLE[0], true);
      store.setDenyShare(true);
      return;
    case "joinfail":
      return;
    case "nocaptions":
      store.addAttendee(PEOPLE[0], true);
      return;
  }
}
