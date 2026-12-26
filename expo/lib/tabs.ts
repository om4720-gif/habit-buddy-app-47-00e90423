import type { AndroidSymbol, SFSymbol } from "expo-symbols";

export interface AppTab {
  name: string;
  title: string;
  sf: { default: SFSymbol; selected: SFSymbol };
  md: AndroidSymbol;
  web: AndroidSymbol;
}

/** The app's places, most used first. Both tab layouts map over this list. */
export const appTabs: AppTab[] = [
  { name: "index", title: "Today", sf: { default: "checkmark.circle", selected: "checkmark.circle.fill" }, md: "check_circle", web: "check_circle" },
  { name: "uni", title: "Uni", sf: { default: "graduationcap", selected: "graduationcap.fill" }, md: "school", web: "school" },
  { name: "deadlines", title: "Deadlines", sf: { default: "clock", selected: "clock.fill" }, md: "schedule", web: "schedule" },
  { name: "me", title: "Me", sf: { default: "person.circle", selected: "person.circle.fill" }, md: "account_circle", web: "account_circle" },
];

/** The coral marker, and its pale tint for Android's selected-tab pill. */
export const accent = "#cf3d27";
export const accentTint = "#fbe3de";
