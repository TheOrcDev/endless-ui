import type { IconId } from "./schema-parts";

/** Accessible name for an icon-only control, by what the icon usually does. */
export const ICON_LABELS: Record<IconId, string> = {
  search: "Search",
  plus: "Add",
  check: "Confirm",
  x: "Close",
  "chevron-down": "Expand",
  "chevron-right": "Next",
  settings: "Settings",
  user: "Account",
  heart: "Favorite",
  star: "Star",
  bell: "Notifications",
  mail: "Mail",
  download: "Download",
  upload: "Upload",
  trash: "Delete",
  pencil: "Edit",
  play: "Play",
  pause: "Pause",
  sun: "Light mode",
  moon: "Dark mode",
  lock: "Lock",
  zap: "Boost",
  sparkles: "Magic",
  gamepad: "Play game",
  rocket: "Launch",
  music: "Music",
  calendar: "Calendar",
  palette: "Theme",
  "arrow-right": "Continue",
  home: "Home",
};

export const iconLabel = (icon: unknown): string | undefined => (typeof icon === "string" ? ICON_LABELS[icon as IconId] : undefined);
