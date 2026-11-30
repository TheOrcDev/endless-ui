import { z } from "zod";

/** #RRGGBB or #RRGGBBAA — the only colour format the model may use. */
export const hex = z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, "hex colour #RRGGBB or #RRGGBBAA");

export const FONTS = [
  "sans",
  "geometric",
  "pixel",
  "pixel-bold",
  "terminal",
  "mono",
  "serif",
  "rounded",
  "groovy",
  "handwritten",
  // batch 2
  "condensed",
  "slab",
  "typewriter",
  "wide",
  "display-serif",
  "marker",
] as const;
export const font = z.enum(FONTS);
export type FontId = (typeof FONTS)[number];

export const PRESETS = [
  // batch 1
  "glass",
  "pixel-border",
  "pixel-shadow",
  "hard-offset-shadow",
  "neumorphic",
  // batch 2
  "crt-scanlines",
  "neon-glow",
  "bevel-3d",
  "paper",
  "chrome-gradient",
  "clay",
  "noise",
  "outline-only",
  "inset",
  // batch 3
  "gold-foil",
  "gradient-border",
  "sketch",
  "long-shadow",
  "emboss",
  "duotone",
] as const;
export const preset = z.enum(PRESETS);
export type PresetId = (typeof PRESETS)[number];
export const presets = z.array(preset).max(3);

export const BACKDROPS = ["solid", "gradient", "mesh", "grid", "dots", "scanlines", "noise", "starfield", "stripes", "checker", "halftone", "topo", "aurora", "sunburst"] as const;
export const backdrop = z.enum(BACKDROPS);
export type BackdropId = (typeof BACKDROPS)[number];

export const tone = z.enum(["primary", "accent", "muted", "surface"]);
export type Tone = z.infer<typeof tone>;

/** Per-element override of the specimen's default look. */
export const skin = z
  .object({
    presets: presets.nullish(),
    tone: tone.nullish(),
  })
  .nullish();
export type Skin = z.infer<typeof skin>;

export const tokens = z.object({
  background: hex,
  foreground: hex,
  primary: hex,
  primaryForeground: hex.nullish(),
  surface: hex.nullish(),
  muted: hex.nullish(),
  mutedForeground: hex.nullish(),
  accent: hex.nullish(),
  accentForeground: hex.nullish(),
  border: hex.nullish(),
  radius: z.number().min(0).max(32).nullish(),
  borderWidth: z.number().min(0).max(6).nullish(),
  spacing: z.enum(["tight", "normal", "airy"]).nullish(),
  borderStyle: z.enum(["solid", "dashed", "dotted", "double"]).nullish(),
  textCase: z.enum(["normal", "uppercase"]).nullish(),
  tracking: z.enum(["tight", "normal", "wide"]).nullish(),
});
export type Tokens = z.infer<typeof tokens>;

export const gap = z.enum(["none", "xs", "sm", "md", "lg"]);
export const align = z.enum(["start", "center", "end", "stretch"]);
export const justify = z.enum(["start", "center", "between", "end"]);

/** Short visible strings. */
export const label = z.string().min(1).max(30);
export const text = z.string().min(1).max(80);
export const longText = z.string().min(1).max(160);

/** Allowlisted Lucide icons (kebab-case ids). */
export const ICONS = [
  "search", "plus", "check", "x", "chevron-down", "chevron-right", "settings", "user", "heart", "star",
  "bell", "mail", "download", "upload", "trash", "pencil", "play", "pause", "sun", "moon",
  "lock", "zap", "sparkles", "gamepad", "rocket", "music", "calendar", "palette", "arrow-right", "home",
] as const;
export const icon = z.enum(ICONS);
export type IconId = (typeof ICONS)[number];
