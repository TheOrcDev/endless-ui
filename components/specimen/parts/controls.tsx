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
  sm: { padding: "0.375em 0.75em", fontSize: "0.8125em" },
  md: { padding: "0.55em 1.1em", fontSize: "0.875em" },
  lg: { padding: "0.75em 1.5em", fontSize: "1em" },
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
