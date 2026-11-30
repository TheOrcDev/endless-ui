import { FONT_SCALE } from "./font-scale";
import type { FontId, Tokens } from "./schema-parts";

const GAP: Record<NonNullable<Tokens["spacing"]>, string> = { tight: "0.5rem", normal: "0.875rem", airy: "1.375rem" };
const TRACKING: Record<NonNullable<Tokens["tracking"]>, string> = { tight: "-0.02em", normal: "0", wide: "0.08em" };

function mix(a: string, b: string, pct: number) {
  return `color-mix(in oklab, ${a} ${pct}%, ${b})`;
}

export type ResolvedColors = {
  background: string;
  foreground: string;
  surface: string;
  muted: string;
  mutedForeground: string;
  primary: string;
  primaryForeground: string;
  accent: string;
  accentForeground: string;
  border: string;
};

/**
 * Fill in every optional colour token the way the frame renders it. `mixer`
 * decides how a fallback blend is expressed: a CSS color-mix() string for the
 * frame, or a computed hex for contrast checks (lib/ui-rules).
 */
export function resolveColors(t: Tokens, mixer: (a: string, b: string, pct: number) => string = mix): ResolvedColors {
  return {
    background: t.background,
    foreground: t.foreground,
    surface: t.surface ?? mixer(t.foreground, t.background, 6),
    muted: t.muted ?? mixer(t.foreground, t.background, 10),
    mutedForeground: t.mutedForeground ?? mixer(t.foreground, t.background, 62),
    primary: t.primary,
    primaryForeground: t.primaryForeground ?? t.background,
    accent: t.accent ?? t.primary,
    accentForeground: t.accentForeground ?? t.primaryForeground ?? t.background,
    border: t.border ?? mixer(t.foreground, t.background, 18),
  };
}

/** Map design tokens onto the shadcn CSS variables (+ our own) for this frame only. */
export function tokensToVars(t: Tokens, font: FontId, backdropColors: readonly string[], opts: { fontVar?: boolean } = {}): Record<string, string> {
  const c = resolveColors(t);
  const { surface, muted, accent } = c;
  const vars: Record<string, string> = {
    "--background": t.background,
    "--foreground": t.foreground,
    "--card": surface,
    "--card-foreground": t.foreground,
    "--popover": surface,
    "--popover-foreground": t.foreground,
    "--primary": t.primary,
    "--primary-foreground": c.primaryForeground,
    "--secondary": muted,
    "--secondary-foreground": t.foreground,
    "--muted": muted,
    "--muted-foreground": c.mutedForeground,
    "--accent": accent,
    "--accent-foreground": c.accentForeground,
    "--border": c.border,
    "--input": c.border,
    "--ring": t.primary,
    "--radius": `${t.radius ?? 10}px`,
    "--sp-border-width": `${t.borderWidth ?? 1}px`,
    "--sp-gap": GAP[t.spacing ?? "normal"],
    "--sp-border-style": t.borderStyle ?? "solid",
    "--sp-text-case": t.textCase === "uppercase" ? "uppercase" : "none",
    "--sp-tracking": TRACKING[t.tracking ?? "normal"],
    ...(opts.fontVar === false ? {} : { "--sp-font": `var(--sp-font-${font})` }),
    "--sp-font-scale": String(FONT_SCALE[font]),
    "--bd-1": backdropColors[0] ?? t.primary,
    "--bd-2": backdropColors[1] ?? accent,
    "--bd-3": backdropColors[2] ?? t.foreground,
  };
  return vars;
}
