import { z } from "zod";

import {
  align,
  backdrop,
  font,
  gap,
  hex,
  justify,
  label,
  longText,
  presets,
  skin,
  text,
  tokens,
} from "./schema-parts";

/**
 * Every component the model may use. Props are strict Zod schemas — the
 * validator rejects anything else. Optional props use `.nullish()`.
 */
export const defs = {
  // ---- Root ---------------------------------------------------------------
  Specimen: {
    props: z.object({
      tokens,
      font,
      backdrop: backdrop.nullish(),
      backdropColors: z.array(hex).max(3).nullish(),
      presets: presets.nullish(),
      layout: z.enum(["center", "row", "grid"]).nullish(),
    }),
    description:
      "REQUIRED ROOT of every specimen. Sets the whole visual style: colour tokens, font, backdrop and default effect presets applied to every surface inside. Children are the showcased component variants.",
  },

  // ---- Layout & text ----------------------------------------------------
  Stack: {
    props: z.object({ gap: gap.nullish(), align: align.nullish() }),
    description: "Vertical stack of children.",
  },
  Row: {
    props: z.object({ gap: gap.nullish(), align: align.nullish(), justify: justify.nullish(), wrap: z.boolean().nullish() }),
    description: "Horizontal row of children.",
  },
  Heading: {
    props: z.object({ text, level: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullish() }),
    description: "A heading. Level 1 is largest.",
  },
  Text: {
    props: z.object({ text: longText, tone: z.enum(["default", "muted", "accent"]).nullish(), size: z.enum(["xs", "sm", "md"]).nullish() }),
    description: "A short paragraph or caption.",
  },
  Card: {
    props: z.object({ title: text.nullish(), description: longText.nullish(), skin }),
    description: "A surface container with optional title/description. Children render inside.",
  },

  // ---- Controls -----------------------------------------------------------
  Button: {
    props: z.object({
      label,
      variant: z.enum(["primary", "secondary", "outline", "ghost", "destructive"]).nullish(),
      size: z.enum(["sm", "md", "lg"]).nullish(),
      disabled: z.boolean().nullish(),
      skin,
    }),
    description: "A clickable button.",
  },
  Input: {
    props: z.object({
      placeholder: text.nullish(),
      label: label.nullish(),
      value: text.nullish(),
      type: z.enum(["text", "email", "password", "search"]).nullish(),
      disabled: z.boolean().nullish(),
      skin,
    }),
    description: "A single-line text field with optional label and initial value. Viewers can type into it.",
  },
} as const;

export type Defs = typeof defs;
export type PropsOf<K extends keyof Defs> = z.infer<Defs[K]["props"]>;
