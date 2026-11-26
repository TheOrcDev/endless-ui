"use client";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";

const GAP = { none: "0", xs: "0.25em", sm: "0.5em", md: "var(--sp-gap)", lg: "calc(var(--sp-gap) * 1.75)" } as const;
const ALIGN = { start: "flex-start", center: "center", end: "flex-end", stretch: "stretch" } as const;
const JUSTIFY = { start: "flex-start", center: "center", between: "space-between", end: "flex-end" } as const;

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
  const Tag = (`h${l}` as "h1" | "h2" | "h3");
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
    <div className={s.className} style={{ ...s.style, padding: "1.25em", display: "flex", flexDirection: "column", gap: "var(--sp-gap)", minWidth: 240 }}>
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
