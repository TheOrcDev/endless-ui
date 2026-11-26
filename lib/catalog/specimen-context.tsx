"use client";

import { createContext, useContext } from "react";

import type { PresetId, Skin, Tone } from "./schema-parts";

export interface SpecimenContextValue {
  /** Element inside the specimen frame that Radix portals render into. */
  portalContainer: HTMLElement | null;
  /** Presets applied to every surface unless an element's skin overrides them. */
  presets: readonly PresetId[];
}

export const SpecimenContext = createContext<SpecimenContextValue>({ portalContainer: null, presets: [] });

export const useSpecimen = () => useContext(SpecimenContext);

const toneVars: Record<Tone, { bg: string; fg: string }> = {
  primary: { bg: "var(--primary)", fg: "var(--primary-foreground)" },
  accent: { bg: "var(--accent)", fg: "var(--accent-foreground)" },
  muted: { bg: "var(--muted)", fg: "var(--foreground)" },
  surface: { bg: "var(--card)", fg: "var(--card-foreground)" },
};

/**
 * Class + style for a "surface": any visible box (button, input, card, menu).
 * Presets are CSS classes (`fx-*`) that read --fx-bg / --fx-fg.
 */
export function useSurface(skin: Skin | undefined, fallbackTone: Tone) {
  const { presets } = useSpecimen();
  const active = skin?.presets ?? presets;
  const toneId = skin?.tone ?? fallbackTone;
  const t = toneVars[toneId];
  return {
    className: ["sf", ...active.map((p) => `fx-${p}`)].join(" "),
    style: { "--fx-bg": t.bg, "--fx-fg": t.fg } as React.CSSProperties,
    "data-tone": toneId,
  };
}
