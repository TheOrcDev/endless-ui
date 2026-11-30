"use client";

import { Check, ChevronDown } from "lucide-react";
import { Checkbox as UICheckbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Radio, RadioGroup as UIRadioGroup, RadioIndicator } from "@ui-sdk/react/radio";
import { Slider as UISlider, SliderControl, SliderIndicator, SliderThumb, SliderTrack } from "@ui-sdk/react/slider";
import { Switch, SwitchThumb } from "@ui-sdk/react/switch";
import { Listbox as UIListbox, ListboxItem, ListboxItemIndicator } from "@ui-sdk/react/listbox";
import { Menu as UIMenu, MenuCheckboxItem, MenuContent, MenuGroup, MenuGroupLabel, MenuItem, MenuItemIndicator, MenuSeparator, MenuTrigger } from "@ui-sdk/react/menu";
import { Select, SelectContent, SelectItem, SelectItemIndicator, SelectItemText, SelectLabel, SelectTrigger, SelectValue } from "@ui-sdk/react/select";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";
import { useSharedState } from "@/lib/state/client";

import { Icon } from "./icon";

const fieldLabel: React.CSSProperties = { fontSize: "0.8125em", fontWeight: 600 };

export function Dropdown({ label, placeholder, options, value, icon, disabled, skin }: PropsOf<"Dropdown">) {
  const trigger = useSurface(skin, "surface");
  const panel = useSurface(skin, "surface");
  const initial = value && options.includes(value) ? value : null;
  const [v, setV] = useSharedState<string | null>("value", initial);
  return (
    <Select items={options} value={v} onValueChange={(next, d) => setV(next as string | null, d)} placeholder={placeholder ?? "Select…"} disabled={disabled ?? false}>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.4em" }}>
        {label && <SelectLabel style={fieldLabel}>{label}</SelectLabel>}
        <SelectTrigger
          {...trigger}
          aria-label={label ? undefined : (placeholder ?? "Select")}
          className={`${trigger.className} sp-select-trigger`}
          style={{ ...trigger.style, display: "inline-flex", alignItems: "center", justifyContent: "space-between", gap: "0.6em", minWidth: 200, padding: "0.55em 0.8em", fontSize: "0.875em" }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.5em" }}>
            {icon && <Icon name={icon} size="1em" />}
            <SelectValue />
          </span>
          <ChevronDown style={{ width: "1em", height: "1em", opacity: 0.7 }} />
        </SelectTrigger>
      </div>
      <SelectContent sideOffset={6} {...panel} className={`${panel.className} sp-menu`} style={{ ...panel.style, minWidth: "var(--anchor-width)" }}>
        {options.map((o) => (
          <SelectItem key={o} value={o} className="sp-menu-item">
            <SelectItemText>{o}</SelectItemText>
            <SelectItemIndicator style={{ marginLeft: "auto", display: "inline-flex" }}>
              <Check style={{ width: "1em", height: "1em" }} />
            </SelectItemIndicator>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function Menu({ trigger, triggerIcon, title, items, skin }: PropsOf<"Menu">) {
  const btn = useSurface(skin, "surface");
  const panel = useSurface(skin, "surface");
  return (
    <UIMenu>
      <MenuTrigger {...btn} className={`${btn.className} sp-select-trigger`} style={{ ...btn.style, display: "inline-flex", alignItems: "center", gap: "0.5em", padding: "0.55em 0.9em", fontSize: "0.875em", fontWeight: 600 }}>
        {triggerIcon && <Icon name={triggerIcon} size="1em" />}
        {trigger ?? title ?? "Open menu"}
        <ChevronDown style={{ width: "1em", height: "1em", opacity: 0.7 }} />
      </MenuTrigger>
      <MenuContent sideOffset={6} {...panel} className={`${panel.className} sp-menu`} style={{ ...panel.style, minWidth: 220 }}>
        {(() => {
          const rows = items.map((item, i) => {
          const content = (
            <>
              {item.checked != null ? (
                <MenuItemIndicator keepMounted style={{ width: "1em", display: "inline-flex" }}>
                  <Check style={{ width: "1em", height: "1em" }} />
                </MenuItemIndicator>
              ) : (
                item.icon && <Icon name={item.icon} size="1em" />
              )}
              <span>{item.label}</span>
              {item.shortcut && <kbd className="sp-kbd">{item.shortcut}</kbd>}
            </>
          );
          return (
            <div key={i} style={{ display: "contents" }}>
              {item.separatorBefore && <MenuSeparator className="sp-menu-sep" />}
              {item.checked != null ? (
                <MenuCheckboxItem value={item.label} defaultChecked={item.checked} className="sp-menu-item">
                  {content}
                </MenuCheckboxItem>
              ) : (
                <MenuItem value={item.label} className="sp-menu-item" data-destructive={item.destructive ? "" : undefined}>
                  {content}
                </MenuItem>
              )}
            </div>
          );
          });
          return title ? (
            <MenuGroup style={{ display: "contents" }}>
              <MenuGroupLabel className="sp-menu-title">{title}</MenuGroupLabel>
              {rows}
            </MenuGroup>
          ) : (
            rows
          );
        })()}
      </MenuContent>
    </UIMenu>
  );
}

export function Listbox({ label, items, value, multiple, skin }: PropsOf<"Listbox">) {
  const s = useSurface(skin, "surface");
  const labels = items.map((i) => i.label);
  const initial = value && labels.includes(value) ? value : null;
  const [v, setV] = useSharedState<string | string[] | null>("value", multiple ? (initial ? [initial] : []) : initial);
  const common = { "aria-label": label ?? "Options", className: `${s.className} sp-menu sp-listbox`, style: { ...s.style, minWidth: 220 } };
  const rows = items.map((item) => (
    <ListboxItem key={item.label} value={item.label} className="sp-menu-item">
      {item.icon && <Icon name={item.icon} size="1em" />}
      <span>{item.label}</span>
      {item.shortcut && <kbd className="sp-kbd">{item.shortcut}</kbd>}
      <ListboxItemIndicator style={{ marginLeft: item.shortcut ? "0.4em" : "auto", display: "inline-flex" }}>
        <Check style={{ width: "1em", height: "1em" }} />
      </ListboxItemIndicator>
    </ListboxItem>
  ));
  return multiple ? (
    <UIListbox multiple value={Array.isArray(v) ? v : []} onValueChange={(next, d) => setV(next as string[], d)} data-tone={s["data-tone"]} {...common}>
      {rows}
    </UIListbox>
  ) : (
    <UIListbox value={Array.isArray(v) ? null : v} onValueChange={(next, d) => setV(next as string | null, d)} data-tone={s["data-tone"]} {...common}>
      {rows}
    </UIListbox>
  );
}

export function Toggle({ label, checked, disabled, skin }: PropsOf<"Toggle">) {
  const s = useSurface(skin, "muted");
  const [on, setOn] = useSharedState<boolean>("checked", checked ?? false);
  const control = (
    <Switch checked={on} onCheckedChange={setOn} disabled={disabled ?? false} aria-label={label ? undefined : "Toggle"} className={`${s.className} sp-switch`} data-tone={s["data-tone"]}>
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
  const [on, setOn] = useSharedState<boolean>("checked", checked ?? false);
  return (
    <label className="sp-choice">
      <UICheckbox checked={on} onCheckedChange={(next, d) => setOn(next === true, d)} disabled={disabled ?? false} className={`${s.className} sp-check`} data-tone={s["data-tone"]}>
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
  const [v, setV] = useSharedState<string | null>("value", initial);
  return (
    <UIRadioGroup value={v} onValueChange={(next, d) => setV(next as string | null, d)} aria-label={label ?? "Options"} style={{ display: "flex", flexDirection: horizontal ? "row" : "column", gap: horizontal ? "1.1em" : "0.6em" }}>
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
  // Mid-drag values also stream to everyone watching this card (presence), the release is saved.
  const [v, setV] = useSharedState<number>("value", value ?? 50, { preview: true, normalize: (x) => (typeof x === "number" ? x : (value ?? 50)) });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5em", width: 240 }}>
      {(label || showValue) && (
        <div style={{ display: "flex", justifyContent: "space-between", ...fieldLabel }}>
          <span>{label}</span>
          {showValue && <span style={{ color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{v}</span>}
        </div>
      )}
      <UISlider value={v} onValueChange={(n, d) => setV(Array.isArray(n) ? n[0] : n, d)} min={0} max={100} step={1} className="sp-slider">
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
