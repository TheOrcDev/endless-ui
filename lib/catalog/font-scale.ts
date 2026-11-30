import type { FontId } from "./schema-parts";

/** Per-font size tweaks: pixel and terminal faces read small or large at the same px size. */
export const FONT_SCALE: Record<FontId, number> = {
  sans: 1,
  geometric: 1,
  pixel: 0.95,
  "pixel-bold": 0.72,
  terminal: 1.3,
  mono: 0.95,
  serif: 1.05,
  rounded: 1,
  groovy: 1.05,
  handwritten: 1.35,
  condensed: 1.08,
  slab: 0.98,
  typewriter: 1,
  wide: 0.88,
  "display-serif": 1.02,
  marker: 1.05,
};
