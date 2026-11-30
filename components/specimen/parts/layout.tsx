"use client";

import { Separator } from "@ui-sdk/react/separator";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";

const GAP = { none: "0", xs: "0.25em", sm: "0.5em", md: "var(--sp-gap)", lg: "calc(var(--sp-gap) * 1.75)" } as const;
const ALIGN = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" } as const;
// `safe`: when a row is wider than its box, keep its start visible instead of centring it off the left edge.
const JUSTIFY = { start: "flex-start", center: "safe center", between: "space-between", end: "safe flex-end" } as const;

type WithChildren<P> = P & { children?: React.ReactNode };

export function Stack({ gap, align, children }: WithChildren<PropsOf<"Stack">>) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: GAP[gap ?? "md"], alignItems: ALIGN[align ?? "stretch"] }}>
      {children}
    </div>
  );
}

export function Row({ gap, align, justify, wrap, children }: WithChildren<PropsOf<"Row">>) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: wrap === false ? "nowrap" : "wrap",
        gap: GAP[gap ?? "md"],
        alignItems: ALIGN[align ?? "center"],
        justifyContent: JUSTIFY[justify ?? "start"],
      }}
    >
      {children}
    </div>
  );
}

const HEADING_SIZE = { 1: "1.75em", 2: "1.3em", 3: "1.05em" } as const;

export function Heading({ text, level }: PropsOf<"Heading">) {
  const l = level ?? 2;
  // `level` sets the visual size; the tag nests under the page <h1> and the card's <h2>.
  const Tag = (`h${l + 2}` as "h3" | "h4" | "h5");
  return <Tag style={{ fontSize: HEADING_SIZE[l], fontWeight: 700, lineHeight: 1.2, margin: 0 }}>{text}</Tag>;
}

const TEXT_SIZE = { xs: "0.75em", sm: "0.875em", md: "1em" } as const;

export function Text({ text, tone, size }: PropsOf<"Text">) {
  const color = tone === "muted" ? "var(--muted-foreground)" : tone === "accent" ? "var(--accent)" : "inherit";
  return <p style={{ margin: 0, fontSize: TEXT_SIZE[size ?? "sm"], color, lineHeight: 1.5 }}>{text}</p>;
}

export function Card({ title, description, skin, children }: WithChildren<PropsOf<"Card">>) {
  const s = useSurface(skin, "surface");
  return (
    // Layout comes from .sp-card in specimen.css (shared with the Code tab): ≥ 240px, never narrower than its content.
    <div {...s} className={`${s.className} sp-card`}>
      {(title || description) && (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.25em" }}>
          {title && <div style={{ fontWeight: 700, fontSize: "1em" }}>{title}</div>}
          {description && <div style={{ fontSize: "0.8125em", color: "var(--muted-foreground)" }}>{description}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export function Label({ text }: PropsOf<"Label">) {
  return (
    <span style={{ fontSize: "0.6875em", fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>
      {text}
    </span>
  );
}

export function Divider({ label }: PropsOf<"Divider">) {
  const rule = <Separator decorative style={{ flex: 1, alignSelf: "center", borderTop: "var(--sp-border-width) solid var(--border)", minWidth: 16 }} />;
  if (!label) return <Separator style={{ border: 0, borderTop: "var(--sp-border-width) solid var(--border)", width: "100%", margin: 0 }} />;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75em", width: "100%", color: "var(--muted-foreground)", fontSize: "0.75em" }}>
      {rule}
      {label}
      {rule}
    </div>
  );
}
