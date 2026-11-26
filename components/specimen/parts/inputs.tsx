"use client";

import { Check, ChevronDown } from "lucide-react";
import { Checkbox as UICheckbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Radio, RadioGroup as UIRadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { Slider as UISlider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/react/slider";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Select } from "radix-ui";
import { useState } from "react";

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
  const control = (
    <Switch defaultChecked={checked ?? false} disabled={disabled ?? false} aria-label={label ? undefined : "Toggle"} className={`${s.className} sp-switch`} data-tone={s["data-tone"]}>
      <SwitchThumb className="sp-switch-thumb" />
    </Switch>
  );
  if (!label) return control;
  return (
    <label className="sp-choice">
      {control}
      <span>{label}</span>
    </label>
  );
}

export function Checkbox({ label, checked, disabled, skin }: PropsOf<"Checkbox">) {
  const s = useSurface(skin, "surface");
  return (
    <label className="sp-choice">
      <UICheckbox defaultChecked={checked ?? false} disabled={disabled ?? false} className={`${s.className} sp-check`} data-tone={s["data-tone"]}>
        <CheckboxIndicator aria-hidden="true" style={{ display: "inline-flex" }}>
          <Check style={{ width: "0.8em", height: "0.8em" }} strokeWidth={3.5} />
        </CheckboxIndicator>
      </UICheckbox>
      <span>{label}</span>
    </label>
  );
}

export function RadioGroup({ label, options, value, orientation, skin }: PropsOf<"RadioGroup">) {
  const s = useSurface(skin, "surface");
  const initial = value && options.includes(value) ? value : options[0];
  const horizontal = orientation === "horizontal";
  return (
    <UIRadioGroup defaultValue={initial} aria-label={label ?? "Options"} style={{ display: "flex", flexDirection: horizontal ? "row" : "column", gap: horizontal ? "1.1em" : "0.6em" }}>
      {options.map((o) => (
        <label key={o} className="sp-choice">
          <Radio value={o} className={`${s.className} sp-radio`} data-tone={s["data-tone"]}>
            <RadioIndicator className="sp-radio-dot" />
          </Radio>
          <span>{o}</span>
        </label>
      ))}
    </UIRadioGroup>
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
      <UISlider value={v} onValueChange={(n) => setV(Array.isArray(n) ? n[0] : n)} min={0} max={100} step={1} className="sp-slider">
        <SliderControl className="sp-slider-control">
          <SliderTrack {...track} className={`${track.className} sp-slider-track`}>
            <SliderIndicator className="sp-slider-range" />
            <SliderThumb {...thumb} className={`${thumb.className} sp-slider-thumb`} aria-label={label ?? "Value"} />
          </SliderTrack>
        </SliderControl>
      </UISlider>
    </div>
  );
}
