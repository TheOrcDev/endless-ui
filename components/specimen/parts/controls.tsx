"use client";

import type { PropsOf } from "@/lib/catalog/defs";
import type { Tone } from "@/lib/catalog/schema-parts";
import { useSurface } from "@/lib/catalog/specimen-context";

const BUTTON_TONE: Record<NonNullable<PropsOf<"Button">["variant"]>, Tone> = {
  primary: "primary",
  secondary: "muted",
  outline: "surface",
  ghost: "surface",
  destructive: "accent",
};
const BUTTON_SIZE = {
  sm: { padding: "0.375rem 0.75rem", fontSize: "0.8125rem" },
  md: { padding: "0.55rem 1.1rem", fontSize: "0.875rem" },
  lg: { padding: "0.75rem 1.5rem", fontSize: "1rem" },
} as const;

export function Button({ label, variant, size, disabled, skin, onPress }: PropsOf<"Button"> & { onPress?: () => void }) {
  const v = variant ?? "primary";
  const s = useSurface(skin, BUTTON_TONE[v]);
  const variantStyle: React.CSSProperties =
    v === "ghost"
      ? { background: "transparent", borderColor: "transparent", color: "var(--foreground)" }
      : v === "outline"
        ? { background: "transparent", color: "var(--foreground)" }
        : v === "destructive"
          ? { "--fx-bg": "#dc2626", "--fx-fg": "#ffffff" } as React.CSSProperties
          : {};
  return (
    <button
      type="button"
      disabled={disabled ?? false}
      onClick={onPress}
      className={s.className}
      data-variant={v}
      style={{ ...s.style, ...BUTTON_SIZE[size ?? "md"], fontWeight: 600, lineHeight: 1.2, whiteSpace: "nowrap", ...variantStyle }}
    >
      {label}
    </button>
  );
}
