"use client";

import { Check, ChevronDown, CircleAlert, CircleCheck, Info } from "lucide-react";
import { Tooltip as UITooltip, TooltipArrow, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import { Accordion as RAccordion, Progress as RProgress, Tabs as RTabs } from "radix-ui";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";

import { Button } from "./controls";
import { Icon } from "./icon";

export function Tabs({ tabs, value, variant, skin }: PropsOf<"Tabs">) {
  const list = useSurface(skin, "muted");
  const panel = useSurface(skin, "surface");
  const v = variant ?? "pill";
  const initial = tabs.find((t) => t.label === value)?.label ?? tabs[0].label;
  return (
    <RTabs.Root defaultValue={initial} className="sp-tabs" data-variant={v} style={{ width: 320 }}>
      <RTabs.List {...(v === "underline" ? {} : list)} className={`${v === "underline" ? "" : list.className} sp-tabs-list`}>
        {tabs.map((t) => (
          <RTabs.Trigger key={t.label} value={t.label} className="sp-tab">
            {t.label}
          </RTabs.Trigger>
        ))}
      </RTabs.List>
      {tabs.map((t) => (
        <RTabs.Content key={t.label} value={t.label} {...panel} className={`${panel.className} sp-tab-panel`}>
          {t.content}
        </RTabs.Content>
      ))}
    </RTabs.Root>
  );
}

export function Accordion({ items, open, skin }: PropsOf<"Accordion">) {
  const s = useSurface(skin, "surface");
  const initial = open != null && open < items.length ? `item-${open}` : undefined;
  return (
    <RAccordion.Root type="single" collapsible defaultValue={initial} {...s} className={`${s.className} sp-accordion`} style={{ ...s.style, width: 320 }}>
      {items.map((it, i) => (
        <RAccordion.Item key={i} value={`item-${i}`} className="sp-acc-item">
          <RAccordion.Header style={{ margin: 0 }}>
            <RAccordion.Trigger className="sp-acc-trigger">
              {it.title}
              <ChevronDown className="sp-acc-chevron" style={{ width: "1em", height: "1em" }} />
            </RAccordion.Trigger>
          </RAccordion.Header>
          <RAccordion.Content className="sp-acc-content">{it.content}</RAccordion.Content>
        </RAccordion.Item>
      ))}
    </RAccordion.Root>
  );
}

export function Progress({ value, label, showValue, skin }: PropsOf<"Progress">) {
  const track = useSurface(skin, "muted");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.45em", width: 260 }}>
      {(label || showValue) && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125em", fontWeight: 600 }}>
          <span>{label}</span>
          {showValue && <span style={{ color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{Math.round(value)}%</span>}
        </div>
      )}
      <RProgress.Root value={value} {...track} className={`${track.className} sp-progress`}>
        <RProgress.Indicator className="sp-progress-bar" style={{ transform: `translateX(-${100 - value}%)` }} />
      </RProgress.Root>
    </div>
  );
}

export function Tooltip({ trigger, content, side, skin }: PropsOf<"Tooltip">) {
  const btn = useSurface(skin, "surface");
  const bubble = useSurface(skin, "primary");
  return (
    <UITooltip delay={150}>
      <TooltipTrigger {...btn} className={`${btn.className} sp-select-trigger`} style={{ ...btn.style, padding: "0.375em 0.75em", fontSize: "0.8125em", fontWeight: 600 }}>
        {trigger}
      </TooltipTrigger>
      <TooltipContent side={side ?? "top"} sideOffset={8} {...bubble} className={`${bubble.className} sp-tooltip`}>
        {content}
        <TooltipArrow className="sp-tooltip-arrow" />
      </TooltipContent>
    </UITooltip>
  );
}

const TOAST_ICON = { default: Info, success: CircleCheck, danger: CircleAlert } as const;
const TOAST_COLOR = { default: "var(--primary)", success: "#16a34a", danger: "#dc2626" } as const;

export function ToastPreview({ title, description, action, icon, tone, skin }: PropsOf<"ToastPreview">) {
  const s = useSurface(skin, "surface");
  const t = tone ?? "default";
  const ToneIcon = TOAST_ICON[t];
  return (
    <div {...s} role="status" style={{ ...s.style, display: "flex", alignItems: "flex-start", gap: "0.75em", padding: "0.9em 1em", width: 340 }}>
      <span style={{ color: TOAST_COLOR[t], display: "inline-flex", marginTop: "0.1em" }}>
        {icon ? <Icon name={icon} /> : <ToneIcon style={{ width: "1.1em", height: "1.1em" }} />}
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.2em", flex: 1 }}>
        <span style={{ fontWeight: 700, fontSize: "0.875em" }}>{title}</span>
        {description && <span style={{ fontSize: "0.8125em", color: "var(--muted-foreground)" }}>{description}</span>}
      </div>
      {action && <Button label={action} variant="outline" size="sm" skin={skin} />}
    </div>
  );
}

export function ModalPreview({ title, description, confirmLabel, cancelLabel, destructive, skin }: PropsOf<"ModalPreview">) {
  const s = useSurface(skin, "surface");
  return (
    <div {...s} role="dialog" aria-label={title} style={{ ...s.style, display: "flex", flexDirection: "column", gap: "0.9em", padding: "1.4em", width: 360, "--fx-sh-drop": "0 24px 48px -16px rgb(0 0 0 / 0.5)" } as React.CSSProperties}>
      <div style={{ display: "flex", flexDirection: "column", gap: "0.35em" }}>
        <span style={{ fontWeight: 700, fontSize: "1.05em" }}>{title}</span>
        {description && <span style={{ fontSize: "0.8125em", color: "var(--muted-foreground)", lineHeight: 1.5 }}>{description}</span>}
      </div>
      <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5em" }}>
        {cancelLabel && <Button label={cancelLabel} variant="ghost" size="sm" skin={skin} />}
        <Button label={confirmLabel} variant={destructive ? "destructive" : "primary"} size="sm" skin={skin} />
      </div>
    </div>
  );
}

export function Stepper({ steps, current, skin }: PropsOf<"Stepper">) {
  const dot = useSurface(skin, "surface");
  const cur = Math.min(current, steps.length - 1);
  return (
    <ol className="sp-stepper">
      {steps.map((st, i) => {
        const state = i < cur ? "done" : i === cur ? "current" : "todo";
        return (
          <li key={i} className="sp-step" data-state={state}>
            <span {...dot} className={`${dot.className} sp-step-dot`} data-state={state}>
              {state === "done" ? <Check style={{ width: "0.8em", height: "0.8em" }} strokeWidth={3} /> : i + 1}
            </span>
            <span className="sp-step-label">{st}</span>
          </li>
        );
      })}
    </ol>
  );
}
