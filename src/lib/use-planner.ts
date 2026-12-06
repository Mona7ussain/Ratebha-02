import { useSuspenseQuery } from "@tanstack/react-query";

import type { Goal, Item, Profile } from "./model";
import type { DayWindow } from "./schedule";

import { goalQuery, itemsQuery, profileQuery } from "./data";
import { toMin } from "./dates";

export interface Planner {
  items: Array<Item>;
  // Goal tasks meant for any day of their week; kept out of day scheduling.
  weekly: Array<Item>;
  profile: Profile;
  goal: Goal | null;
  hours: DayWindow;
}

// The signed-in user's items, profile and goal, loaded by the signed-in layout.
export function usePlanner(): Planner {
  const { data: all } = useSuspenseQuery(itemsQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: goal } = useSuspenseQuery(goalQuery);
  const items = all.filter((item) => !item.week_anytime);
  const weekly = all.filter((item) => item.week_anytime);
  const hours = { from: toMin(profile.available_from), to: toMin(profile.available_to) };
  return { items, weekly, profile, goal, hours };
}
