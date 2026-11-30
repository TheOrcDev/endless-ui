"use client";

import { Button as UIButton } from "@ui-sdk/react/button";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input as UIInput } from "@ui-sdk/react/input";

import type { PropsOf } from "@/lib/catalog/defs";
import { iconLabel } from "@/lib/catalog/icon-labels";
import type { Tone } from "@/lib/catalog/schema-parts";
import { useSurface } from "@/lib/catalog/specimen-context";

import { Icon } from "./icon";

const BUTTON_TONE: Record<NonNullable<PropsOf<"Button">["variant"]>, Tone> = {
  primary: "primary",
  secondary: "muted",
  outline: "surface",
  ghost: "surface",
  destructive: "accent",
};
const BUTTON_SIZE = {
  sm: { padding: "0.375em 0.75em", fontSize: "0.8125em", square: "2em" },
  md: { padding: "0.55em 1.1em", fontSize: "0.875em", square: "2.5em" },
  lg: { padding: "0.75em 1.5em", fontSize: "1em", square: "3em" },
} as const;

export function Button({ label, icon, iconPosition, iconOnly: iconOnlyProp, variant, size, disabled, skin, onPress }: PropsOf<"Button"> & { onPress?: () => void }) {
  const v = variant ?? "primary";
  const s = useSurface(skin, BUTTON_TONE[v]);
  const sz = BUTTON_SIZE[size ?? "md"];
  // Icon-only buttons keep their label as the accessible name (older specs without one fall back to the icon's purpose).
  const iconOnly = !!icon && (!!iconOnlyProp || !label);
  const name = label ?? iconLabel(icon) ?? undefined;
  const variantStyle: React.CSSProperties =
    v === "ghost"
      ? { background: "transparent", borderColor: "transparent", color: "var(--foreground)" }
      : v === "outline"
        ? { background: "transparent", color: "var(--foreground)" }
        : v === "destructive"
          ? ({ "--fx-bg": "#dc2626", "--fx-fg": "#ffffff" } as React.CSSProperties)
          : {};
  const iconEl = icon ? <Icon name={icon} /> : null;
  return (
    <UIButton
      disabled={disabled ?? false}
      onClick={onPress}
      aria-label={iconOnly ? name : undefined}
      {...s}
      data-variant={v}
      style={{
        ...s.style,
        padding: iconOnly ? 0 : sz.padding,
        width: iconOnly ? sz.square : undefined,
        height: iconOnly ? sz.square : undefined,
        fontSize: sz.fontSize,
        fontWeight: 600,
        lineHeight: 1.2,
        whiteSpace: "nowrap",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "0.5em",
        ...variantStyle,
      }}
    >
      {iconPosition !== "end" && iconEl}
      {!iconOnly && label}
      {iconPosition === "end" && iconEl}
    </UIButton>
  );
}

export function ButtonGroup({ attached, children }: PropsOf<"ButtonGroup"> & { children?: React.ReactNode }) {
  return (
    <div className={attached ? "btn-group btn-group-attached" : "btn-group"} role="group">
      {children}
    </div>
  );
}

const BADGE_COLORS: Record<NonNullable<PropsOf<"Badge">["tone"]>, string> = {
  primary: "var(--primary)",
  accent: "var(--accent)",
  muted: "var(--muted-foreground)",
  success: "#16a34a",
  warning: "#d97706",
  danger: "#dc2626",
};

export function Badge({ label, icon, variant, tone, skin }: PropsOf<"Badge">) {
  const s = useSurface(skin, "primary");
  const t = tone ?? "primary";
  const c = BADGE_COLORS[t];
  const v = variant ?? "solid";
  const look: React.CSSProperties =
    v === "solid"
      ? ({ "--fx-bg": c, "--fx-fg": t === "primary" ? "var(--primary-foreground)" : t === "accent" ? "var(--accent-foreground)" : "#ffffff", borderColor: "transparent" } as React.CSSProperties)
      : v === "soft"
        ? ({ "--fx-bg": `color-mix(in oklab, ${c} 18%, transparent)`, "--fx-fg": c, borderColor: "transparent" } as React.CSSProperties)
        : ({ "--fx-bg": "transparent", "--fx-fg": c, borderColor: c } as React.CSSProperties);
  return (
    <span
      {...s}
      className={`${s.className} sp-badge`}
      style={{ ...s.style, ...look, display: "inline-flex", alignItems: "center", gap: "0.35em", padding: "0.2em 0.65em", fontSize: "0.75em", fontWeight: 600, lineHeight: 1.4 }}
    >
      {icon && <Icon name={icon} size="1em" />}
      {label}
    </span>
  );
}

export function Input({ placeholder, label, value, icon, type, disabled, skin }: PropsOf<"Input">) {
  const s = useSurface(skin, "surface");
  const field = (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      {icon && (
        <span style={{ position: "absolute", left: "0.75em", display: "inline-flex", color: "var(--muted-foreground)", pointerEvents: "none", zIndex: 1 }}>
          <Icon name={icon} size="1em" />
        </span>
      )}
      <UIInput
        {...s}
        type={type ?? "text"}
        placeholder={placeholder ?? undefined}
        defaultValue={value ?? undefined}
        disabled={disabled ?? false}
        aria-label={label ? undefined : (placeholder ?? "Text field")}
        style={{ ...s.style, padding: icon ? "0.55em 0.8em 0.55em 2.3em" : "0.55em 0.8em", fontSize: "0.875em", minWidth: 220, outline: "none" }}
      />
    </span>
  );
  if (!label) return field;
  return (
    <Field disabled={disabled ?? false} style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
      <FieldLabel style={{ fontSize: "0.8125em", fontWeight: 600 }}>{label}</FieldLabel>
      {field}
    </Field>
  );
}
