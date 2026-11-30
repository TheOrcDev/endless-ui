"use client";

import { Check, ChevronDown, CircleAlert, CircleCheck, Info } from "lucide-react";
import { Accordion as UIAccordion, AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from "@ui-sdk/react/accordion";
import { AlertDialog, AlertDialogBackdrop, AlertDialogClose, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger } from "@ui-sdk/react/alert-dialog";
import { Progress as UIProgress, ProgressIndicator, ProgressTrack } from "@ui-sdk/react/progress";
import { Tabs as UITabs, TabsList, TabsPanel, TabsTab } from "@ui-sdk/react/tabs";
import { toast as uiToast } from "@ui-sdk/react/toast";
import { Tooltip as UITooltip, TooltipArrow, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";

import type { PropsOf } from "@/lib/catalog/defs";
import { useSurface } from "@/lib/catalog/specimen-context";
import { useSharedState } from "@/lib/state/client";

import { Button } from "./controls";
import { Icon } from "./icon";

export function Tabs({ tabs, value, variant, skin }: PropsOf<"Tabs">) {
  const list = useSurface(skin, "muted");
  const panel = useSurface(skin, "surface");
  const v = variant ?? "pill";
  const initial = tabs.find((t) => t.label === value)?.label ?? tabs[0].label;
  const [active, setActive] = useSharedState<string | null>("value", initial);
  return (
    <UITabs value={active} onValueChange={(next, d) => setActive(next as string | null, d)} className="sp-tabs" data-variant={v} style={{ width: 320 }}>
      <TabsList aria-label="Tabs" {...(v === "underline" ? {} : list)} className={`${v === "underline" ? "" : list.className} sp-tabs-list`}>
        {tabs.map((t) => (
          <TabsTab key={t.label} value={t.label} className="sp-tab">
            {t.label}
          </TabsTab>
        ))}
      </TabsList>
      {tabs.map((t) => (
        <TabsPanel key={t.label} value={t.label} {...panel} className={`${panel.className} sp-tab-panel`}>
          {t.content}
        </TabsPanel>
      ))}
    </UITabs>
  );
}

export function Accordion({ items, open, skin }: PropsOf<"Accordion">) {
  const s = useSurface(skin, "surface");
  // Item values are their titles, so the agent bridge can address them by name.
  const initial = open != null && open < items.length ? [items[open].title] : [];
  const [expanded, setExpanded] = useSharedState<string[]>("value", initial);
  return (
    <UIAccordion collapsible value={expanded} onValueChange={(next, d) => setExpanded(next as string[], d)} aria-label="Questions" {...s} className={`${s.className} sp-accordion`} style={{ ...s.style, width: 320 }}>
      {items.map((it, i) => (
        <AccordionItem key={i} value={it.title} className="sp-acc-item">
          <AccordionHeader style={{ margin: 0 }}>
            <AccordionTrigger className="sp-acc-trigger">
              {it.title}
              <ChevronDown className="sp-acc-chevron" style={{ width: "1em", height: "1em" }} />
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel className="sp-acc-content">
            <div className="sp-acc-inner">{it.content}</div>
          </AccordionPanel>
        </AccordionItem>
      ))}
    </UIAccordion>
  );
}

export function Progress({ value, label, showValue, skin }: PropsOf<"Progress">) {
  const track = useSurface(skin, "muted");
  return (
    <UIProgress value={value} aria-label={label ?? "Progress"} style={{ display: "flex", flexDirection: "column", gap: "0.45em", width: 260 }}>
      {(label || showValue) && (
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8125em", fontWeight: 600 }}>
          <span>{label}</span>
          {showValue && <span style={{ color: "var(--muted-foreground)", fontVariantNumeric: "tabular-nums" }}>{Math.round(value)}%</span>}
        </div>
      )}
      <ProgressTrack {...track} className={`${track.className} sp-progress`}>
        <ProgressIndicator className="sp-progress-bar" />
      </ProgressTrack>
    </UIProgress>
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
  // The preview shows the design in the feed; its action fires the same toast for real (UI SDK).
  const fire = () => {
    const opts = { description: description ?? undefined };
    if (t === "success") uiToast.success(title, opts);
    else if (t === "danger") uiToast.error(title, opts);
    else uiToast(title, opts);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5em" }}>
      <div {...s} role="status" style={{ ...s.style, display: "flex", alignItems: "flex-start", gap: "0.75em", padding: "0.9em 1em", width: 340 }}>
        <span style={{ color: TOAST_COLOR[t], display: "inline-flex", marginTop: "0.1em" }}>
          {icon ? <Icon name={icon} /> : <ToneIcon style={{ width: "1.1em", height: "1.1em" }} />}
        </span>
        <div style={{ display: "flex", flexDirection: "column", gap: "0.2em", flex: 1 }}>
          <span style={{ fontWeight: 700, fontSize: "0.875em" }}>{title}</span>
          {description && <span style={{ fontSize: "0.8125em", color: "var(--muted-foreground)" }}>{description}</span>}
        </div>
        {action && <Button label={action} variant="outline" size="sm" skin={skin} onPress={fire} />}
      </div>
      {!action && (
        <button type="button" className="sp-link-btn" onClick={fire}>
          Show toast
        </button>
      )}
    </div>
  );
}

export function ModalPreview({ title, description, confirmLabel, cancelLabel, destructive, skin }: PropsOf<"ModalPreview">) {
  const s = useSurface(skin, "surface");
  const ghost = useSurface(skin, "surface");
  const primary = useSurface(skin, destructive ? "accent" : "primary");
  const box = { ...s.style, display: "flex", flexDirection: "column", gap: "0.9em", padding: "1.4em", width: 360, "--fx-sh-drop": "0 24px 48px -16px rgb(0 0 0 / 0.5)" } as React.CSSProperties;
  const btn = { padding: "0.375em 0.75em", fontSize: "0.8125em", fontWeight: 600 } as const;
  const danger = destructive ? ({ "--fx-bg": "#dc2626", "--fx-fg": "#ffffff" } as React.CSSProperties) : {};
  const text = (Title: React.ElementType, Desc: React.ElementType) => (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.35em" }}>
      <Title style={{ fontWeight: 700, fontSize: "1.05em", margin: 0 }}>{title}</Title>
      {description && <Desc style={{ fontSize: "0.8125em", color: "var(--muted-foreground)", lineHeight: 1.5, margin: 0 }}>{description}</Desc>}
    </div>
  );
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "0.6em" }}>
      {/* In-frame preview keeps the design visible in the feed. */}
      <div {...s} inert style={box}>
        {text("span", "span")}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5em" }}>
          {cancelLabel && <Button label={cancelLabel} variant="ghost" size="sm" skin={skin} />}
          <Button label={confirmLabel} variant={destructive ? "destructive" : "primary"} size="sm" skin={skin} />
        </div>
      </div>
      {/* The same dialog, for real: a UI SDK alert dialog themed by this specimen. */}
      <AlertDialog>
        <AlertDialogTrigger className="sp-link-btn">Open dialog</AlertDialogTrigger>
        <AlertDialogBackdrop className="sp-backdrop" />
        <AlertDialogContent {...s} className={`${s.className} sp-dialog`} style={box}>
          {text(AlertDialogTitle, AlertDialogDescription)}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5em" }}>
            {cancelLabel && (
              <AlertDialogClose {...ghost} style={{ ...ghost.style, ...btn, background: "transparent", borderColor: "transparent", color: "var(--foreground)" }}>
                {cancelLabel}
              </AlertDialogClose>
            )}
            <AlertDialogClose value="confirm" {...primary} style={{ ...primary.style, ...btn, ...danger }}>
              {confirmLabel}
            </AlertDialogClose>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function Stepper({ steps, current, skin }: PropsOf<"Stepper">) {
  // State-driven surface: CSS sets --fx-bg per step state, so no inline tone vars.
  const { className, "data-tone": tone } = useSurface(skin, "surface");
  const dot = { className, "data-tone": tone };
  const cur = Math.min(current, steps.length - 1);
  return (
    <ol className="sp-stepper">
      {steps.map((st, i) => {
        const state = i < cur ? "done" : i === cur ? "current" : "todo";
        return (
          <li key={i} className="sp-step" data-state={state} aria-current={state === "current" ? "step" : undefined}>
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
