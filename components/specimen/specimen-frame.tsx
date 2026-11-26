"use client";

import { useMemo, useState } from "react";

import { FONT_SCALE } from "@/lib/fonts";
import type { BackdropId, FontId, PresetId, Tokens } from "@/lib/catalog/schema-parts";
import { SpecimenContext } from "@/lib/catalog/specimen-context";

const GAP: Record<NonNullable<Tokens["spacing"]>, string> = { tight: "0.5rem", normal: "0.875rem", airy: "1.375rem" };

function mix(a: string, b: string, pct: number) {
  return `color-mix(in oklab, ${a} ${pct}%, ${b})`;
}

/** Map design tokens onto the shadcn CSS variables (+ our own) for this frame only. */
export function tokensToVars(t: Tokens, font: FontId, backdropColors: readonly string[]): React.CSSProperties {
  const surface = t.surface ?? mix(t.foreground, t.background, 6);
  const muted = t.muted ?? mix(t.foreground, t.background, 10);
  const accent = t.accent ?? t.primary;
  const vars: Record<string, string> = {
    "--background": t.background,
    "--foreground": t.foreground,
    "--card": surface,
    "--card-foreground": t.foreground,
    "--popover": surface,
    "--popover-foreground": t.foreground,
    "--primary": t.primary,
    "--primary-foreground": t.primaryForeground ?? t.background,
    "--secondary": muted,
    "--secondary-foreground": t.foreground,
    "--muted": muted,
    "--muted-foreground": t.mutedForeground ?? mix(t.foreground, t.background, 62),
    "--accent": accent,
    "--accent-foreground": t.accentForeground ?? t.primaryForeground ?? t.background,
    "--border": t.border ?? mix(t.foreground, t.background, 18),
    "--input": t.border ?? mix(t.foreground, t.background, 18),
    "--ring": t.primary,
    "--radius": `${t.radius ?? 10}px`,
    "--sp-border-width": `${t.borderWidth ?? 1}px`,
    "--sp-gap": GAP[t.spacing ?? "normal"],
    "--sp-font": `var(--sp-font-${font})`,
    "--sp-font-scale": String(FONT_SCALE[font]),
    "--bd-1": backdropColors[0] ?? t.primary,
    "--bd-2": backdropColors[1] ?? accent,
    "--bd-3": backdropColors[2] ?? t.foreground,
  };
  return vars as React.CSSProperties;
}

export interface SpecimenFrameProps {
  tokens: Tokens;
  font: FontId;
  backdrop: BackdropId;
  backdropColors: readonly string[];
  presets: readonly PresetId[];
  layout: "center" | "row" | "grid";
  children?: React.ReactNode;
}

export function SpecimenFrame(props: SpecimenFrameProps) {
  const [portal, setPortal] = useState<HTMLDivElement | null>(null);
  const ctx = useMemo(() => ({ portalContainer: portal, presets: props.presets }), [portal, props.presets]);
  return (
    <SpecimenContext.Provider value={ctx}>
      <div
        className={`specimen bd-${props.backdrop}`}
        style={tokensToVars(props.tokens, props.font, props.backdropColors)}
      >
        <div className={`specimen-stage layout-${props.layout}`}>{props.children}</div>
        <div ref={setPortal} className="specimen-portal" />
      </div>
    </SpecimenContext.Provider>
  );
}
