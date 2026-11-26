"use client";

import { Check, ChevronDown } from "lucide-react";
import { Checkbox as RCheckbox, RadioGroup as RRadio, Select, Slider as RSlider, Switch } from "radix-ui";
import { useId, useState } from "react";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSpecimen, useSurface } from "@/lib/catalog/specimen-context";

import { Icon } from "./icon";

const fieldLabel: React.CSSProperties = { fontSize: "0.8125em", fontWeight: 600 };

export function Dropdown({ label, placeholder, options, value, icon, disabled, skin }: PropsOf<"Dropdown">) {
  const { portalContainer } = useSpecimen();
  const trigger = useSurface(skin, "surface");
  const panel = useSurface(skin, "surface");
  const initial = value && options.includes(value) ? value : undefined;
  const control = (
    <Select.Root defaultValue={initial} disabled={disabled ?? false}>
      <Select.Trigger
        {...trigger}
        className={`${trigger.className} sp-select-trigger`}
        style={{ ...trigger.style, display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "0.6em", minWidth: 200, padding: "0.55em 0.8em", fontSize: "0.875em", font: "inherit" }}
      >
        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5em" }}>
          {icon && <Icon name={icon} size="1em" />}
          <Select.Value placeholder={placeholder ?? "Select…"} />
        </span>
        <Select.Icon style={{ display: "inline-flex", opacity: 0.7 }}>
          <ChevronDown style={{ width: "1em", height: "1em" }} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal container={portalContainer}>
        <Select.Content position="popper" sideOffset={6} collisionPadding={8} {...panel} className={`${panel.className} sp-menu`} style={{ ...panel.style, minWidth: "var(--radix-select-trigger-width)", padding: "0.3em", fontFamily: "var(--sp-font)", zIndex: 60 }}>
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item key={o} value={o} className="sp-menu-item">
                <Select.ItemText>{o}</Select.ItemText>
                <Select.ItemIndicator style={{ marginLeft: "auto", display: "inline-flex" }}>
                  <Check style={{ width: "1em", height: "1em" }} />
                </Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
  if (!label) return control;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
      <span style={fieldLabel}>{label}</span>
      {control}
    </div>
  );
}

export function Menu({ title, items, skin }: PropsOf<"Menu">) {
  const s = useSurface(skin, "surface");
  const [checked, setChecked] = useState(() => items.map((i) => i.checked ?? false));
  return (
    <div {...s} className={`${s.className} sp-menu`} role="menu" style={{ ...s.style, minWidth: 220, padding: "0.3em", fontSize: "0.875em" }}>
      {title && <div style={{ padding: "0.4em 0.6em", fontSize: "0.75em", fontWeight: 700, color: "var(--muted-foreground)" }}>{title}</div>}
      {items.map((item, i) => (
        <div key={i}>
          {item.separatorBefore && <div className="sp-menu-sep" />}
          <div
            role="menuitemcheckbox"
            aria-checked={checked[i]}
            tabIndex={0}
            className="sp-menu-item"
            data-destructive={item.destructive ? "" : undefined}
            onClick={() => item.checked != null && setChecked((c) => c.map((v, j) => (j === i ? !v : v)))}
          >
            {item.checked != null ? (
              <span style={{ width: "1em", display: "inline-flex" }}>{checked[i] && <Check style={{ width: "1em", height: "1em" }} />}</span>
            ) : (
              item.icon && <Icon name={item.icon} size="1em" />
            )}
            <span>{item.label}</span>
            {item.shortcut && <kbd className="sp-kbd">{item.shortcut}</kbd>}
          </div>
        </div>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, disabled, skin }: PropsOf<"Toggle">) {
  const s = useSurface(skin, "muted");
  const id = useId();
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6em" }}>
      <Switch.Root id={id} defaultChecked={checked ?? false} disabled={disabled ?? false} className={`${s.className} sp-switch`} data-tone={s["data-tone"]}>
        <Switch.Thumb className="sp-switch-thumb" />
      </Switch.Root>
      {label && (
        <label htmlFor={id} style={{ fontSize: "0.875em" }}>
          {label}
        </label>
      )}
    </span>
  );
}

export function Checkbox({ label, checked, disabled, skin }: PropsOf<"Checkbox">) {
  const s = useSurface(skin, "surface");
  const id = useId();
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.6em" }}>
      <RCheckbox.Root id={id} defaultChecked={checked ?? false} disabled={disabled ?? false} className={`${s.className} sp-check`} data-tone={s["data-tone"]}>
        <RCheckbox.Indicator style={{ display: "inline-flex" }}>
          <Check style={{ width: "0.8em", height: "0.8em" }} strokeWidth={3.5} />
        </RCheckbox.Indicator>
      </RCheckbox.Root>
      <label htmlFor={id} style={{ fontSize: "0.875em" }}>
        {label}
      </label>
    </span>
  );
}

export function RadioGroup({ options, value, orientation, skin }: PropsOf<"RadioGroup">) {
  const s = useSurface(skin, "surface");
  const base = useId();
  const initial = value && options.includes(value) ? value : options[0];
  const horizontal = orientation === "horizontal";
  return (
    <RRadio.Root defaultValue={initial} style={{ display: "flex", flexDirection: horizontal ? "row" : "column", gap: horizontal ? "1.1em" : "0.6em" }}>
      {options.map((o, i) => (
        <span key={o} style={{ display: "inline-flex", alignItems: "center", gap: "0.6em" }}>
          <RRadio.Item id={`${base}-${i}`} value={o} className={`${s.className} sp-radio`} data-tone={s["data-tone"]}>
            <RRadio.Indicator className="sp-radio-dot" />
          </RRadio.Item>
          <label htmlFor={`${base}-${i}`} style={{ fontSize: "0.875em" }}>
            {o}
          </label>
        </span>
      ))}
    </RRadio.Root>
  );
}

export function Slider({ label, value, showValue, skin }: PropsOf<"Slider">) {
  const track = useSurface(skin, "muted");
  const thumb = useSurface(skin, "surface");
  const [v, setV] = useState(value ?? 50);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5em", width: 240 }}>
      {(label || showValue) && (
        <div style={{ display: "flex", justifyContent: "space-between", ...fieldLabel }}>
          <span>{label}</span>
          {showValue && <span style={{ color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{v}</span>}
        </div>
      )}
      <RSlider.Root value={[v]} onValueChange={([n]) => setV(n)} max={100} step={1} className="sp-slider">
        <RSlider.Track {...track} className={`${track.className} sp-slider-track`}>
          <RSlider.Range className="sp-slider-range" />
        </RSlider.Track>
        <RSlider.Thumb {...thumb} className={`${thumb.className} sp-slider-thumb`} aria-label={label ?? "Value"} />
      </RSlider.Root>
    </div>
  );
}
